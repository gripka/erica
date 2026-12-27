import { AppointmentModality, AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { google } from 'googleapis';
import { DateTime } from 'luxon';
import { randomUUID } from 'node:crypto';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { decryptSecret, encryptSecret } from '../../lib/crypto';
import { dateOnlyIsoToUtcDate } from '../../lib/date';
import {
  IntegrationOutboxService,
  OutboxJobRow,
  PermanentOutboxError,
} from '../../lib/integration-outbox';
import {
  BusyAppointmentInput,
  calculateAvailableDays,
  calculateSlotsForDate,
} from '../../modules/scheduling/slot-calculator';
import { HolidaysService } from '../../services/holidays.service';
import {
  AvailableDay,
  CalendarProvider,
  CancelCalendarEventInput,
  CreateCalendarEventInput,
  CreatedCalendarEvent,
  CreateDedicatedGoogleCalendarInput,
  GoogleCalendarEventSnapshot,
  GoogleCalendarListItem,
  GoogleReconcileResult,
  GoogleReminderOverride,
  normalizeGoogleCalendarReminders,
  resolveGoogleCalendarForegroundColor,
  SyncApprovedEventInput,
  TimeSlot,
  UpdateCalendarEventInput,
  UpdateGoogleCalendarColorInput,
} from './calendar.provider';
import {
  GoogleBusyInterval,
  GoogleCalendarNotFoundError,
  isGoogleNotFoundError,
} from './google-calendar.client';
export { GoogleCalendarNotFoundError, isGoogleNotFoundError };
import {
  LocalCalendarProvider,
  SlotUnavailableError,
} from './local-calendar.provider';

export interface OAuthGoogleCalendarApi {
  queryFreeBusy(params: {
    calendarId: string;
    timeMin: Date;
    timeMax: Date;
    timeZone: string;
  }): Promise<GoogleBusyInterval[]>;

  insertEvent(params: {
    calendarId: string;
    summary: string;
    description?: string;
    location?: string;
    startsAt: Date;
    endsAt: Date;
    timeZone: string;
    visibility?: 'private' | 'default' | 'public' | 'confidential';
    createGoogleMeet?: boolean;
    reminders?:
      | { useDefault: true }
      | { useDefault: false; overrides: GoogleReminderOverride[] };
    attendees?: Array<{ email: string; displayName?: string }>;
    sendUpdates?: 'all' | 'none';
  }): Promise<{ eventId: string; meetingUrl: string | null }>;

  deleteEvent(params: {
    calendarId: string;
    eventId: string;
    sendUpdates?: 'all' | 'none';
  }): Promise<void>;

  patchEvent?(params: {
    calendarId: string;
    eventId: string;
    summary?: string;
    description?: string;
    location?: string;
    startsAt: Date;
    endsAt: Date;
    timeZone: string;
    sendUpdates?: 'all' | 'none';
    createGoogleMeet?: boolean;
  }): Promise<{ meetingUrl?: string | null } | void>;

  listEvents?(params: {
    calendarId: string;
    timeMin: Date;
    timeMax: Date;
  }): Promise<GoogleCalendarEventSnapshot[]>;

  getEvent?(params: {
    calendarId: string;
    eventId: string;
  }): Promise<GoogleCalendarEventSnapshot | null>;

  listCalendars?(): Promise<GoogleCalendarListItem[]>;

  createDedicatedCalendar?(
    params: CreateDedicatedGoogleCalendarInput,
  ): Promise<GoogleCalendarListItem>;

  updateCalendarColor?(
    params: UpdateGoogleCalendarColorInput,
  ): Promise<GoogleCalendarListItem>;
}

export class GoogleCalendarScopeError extends Error {
  constructor(
    message = 'Sua conta Google conectada ainda não possui permissão para criar calendários. Reconecte sua conta para autorizar o acesso completo ao Google Calendar.',
  ) {
    super(message);
    this.name = 'GoogleCalendarScopeError';
  }
}

export function isGoogleInsufficientScopeError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const status = getHttpStatusCode(error);
  const parts: string[] = [];
  const errObj = error as {
    message?: unknown;
    reason?: unknown;
    errors?: Array<{ reason?: unknown; message?: unknown }>;
    response?: {
      data?: {
        error?: {
          message?: unknown;
          status?: unknown;
          errors?: Array<{ reason?: unknown; message?: unknown }>;
        };
      };
    };
  };
  if (typeof errObj.message === 'string') parts.push(errObj.message);
  if (typeof errObj.reason === 'string') parts.push(errObj.reason);
  if (Array.isArray(errObj.errors)) {
    for (const item of errObj.errors) {
      if (typeof item?.reason === 'string') parts.push(item.reason);
      if (typeof item?.message === 'string') parts.push(item.message);
    }
  }
  const respErr = errObj.response?.data?.error;
  if (respErr) {
    if (typeof respErr.message === 'string') parts.push(respErr.message);
    if (typeof respErr.status === 'string') parts.push(respErr.status);
    if (Array.isArray(respErr.errors)) {
      for (const item of respErr.errors) {
        if (typeof item?.reason === 'string') parts.push(item.reason);
        if (typeof item?.message === 'string') parts.push(item.message);
      }
    }
  }
  const combined = parts.join(' ').toLowerCase();
  if (
    combined.includes('insufficient') ||
    combined.includes('access_token_scope_insufficient') ||
    combined.includes('scope') ||
    combined.includes('insufficientpermissions')
  ) {
    return true;
  }
  return status === 403;
}

export type OAuthCalendarApiFactory = (
  professional: Professional,
) => Promise<OAuthGoogleCalendarApi>;

export interface CalendarLogger {
  warn?(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

const defaultLogger: CalendarLogger = {
  warn(obj, msg) {
    console.warn(JSON.stringify({ level: 'warn', msg, ...obj }));
  },
  error(obj, msg) {
    console.error(JSON.stringify({ level: 'error', msg, ...obj }));
  },
};

export function isGoogleRevokedTokenError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    const raw = String(error ?? '').toLowerCase();
    return (
      raw.includes('invalid_grant') ||
      raw.includes('token has been expired or revoked') ||
      raw.includes('invalid_credentials')
    );
  }
  const status = getHttpStatusCode(error);
  if (status === 401) {
    return true;
  }
  const errObj = error as {
    message?: unknown;
    code?: unknown;
    response?: {
      data?: {
        error?: unknown;
        error_description?: unknown;
      };
    };
  };
  const parts = [
    typeof errObj.message === 'string' ? errObj.message : '',
    typeof errObj.code === 'string' ? errObj.code : '',
    typeof errObj.response?.data?.error === 'string' ? errObj.response.data.error : '',
    typeof errObj.response?.data?.error === 'object' && errObj.response?.data?.error
      ? JSON.stringify(errObj.response.data.error)
      : '',
    typeof errObj.response?.data?.error_description === 'string'
      ? errObj.response.data.error_description
      : '',
  ]
    .join(' ')
    .toLowerCase();

  return (
    parts.includes('invalid_grant') ||
    parts.includes('token has been expired or revoked') ||
    parts.includes('invalid_credentials') ||
    parts.includes('unauthenticated')
  );
}

export function sanitizeGoogleSyncErrorCode(error: unknown): string {
  if (isGoogleRevokedTokenError(error)) return 'invalid_grant';
  if (error instanceof GoogleCalendarNotFoundError || isGoogleNotFoundError(error)) {
    return 'calendar_not_found';
  }
  if (error instanceof GoogleCalendarScopeError) {
    return 'insufficient_scope';
  }
  const status = getHttpStatusCode(error);
  if (status === 429) return 'http_429';
  if (status === 408 || status === 504) return 'timeout';
  if (typeof status === 'number' && status >= 500) return 'http_5xx';
  if (typeof status === 'number' && status >= 400 && status < 500) return 'http_4xx';

  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  if (msg.includes('tempo esgotado') || msg.includes('timeout') || msg.includes('abort')) {
    return 'timeout';
  }
  if (msg.includes('econn') || msg.includes('enotfound') || msg.includes('socket') || msg.includes('network')) {
    return 'network_error';
  }
  return 'sync_error';
}

function isPermanentGoogleSyncError(error: unknown): boolean {
  if (isGoogleRevokedTokenError(error)) return true;
  if (error instanceof GoogleCalendarNotFoundError || isGoogleNotFoundError(error)) return true;
  if (error instanceof GoogleCalendarScopeError) return true;
  const status = getHttpStatusCode(error);
  if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return true;
  }
  return false;
}

const DEFAULT_OAUTH_REFRESH_TIMEOUT_MS = 5500;

async function withPromiseTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  if (timeoutMs <= 0) {
    return promise;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(label)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getHttpStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const err = error as {
    code?: unknown;
    status?: unknown;
    response?: { status?: unknown };
  };
  if (typeof err.code === 'number') return err.code;
  if (typeof err.status === 'number') return err.status;
  if (typeof err.response?.status === 'number') return err.response.status;
  return undefined;
}

function filterSafeGoogleAttendees(
  attendees: Array<{ email: string; displayName?: string }> | undefined,
  options: {
    calendarId: string;
    ownerEmail?: string | null;
    publicEmail?: string | null;
  },
): Array<{ email: string; displayName?: string }> {
  if (!Array.isArray(attendees) || attendees.length === 0) {
    return [];
  }
  const excluded = new Set<string>();
  const ownerEmail = options.ownerEmail?.trim().toLowerCase();
  const publicEmail = options.publicEmail?.trim().toLowerCase();
  const calendarId = options.calendarId.trim().toLowerCase();
  if (ownerEmail) excluded.add(ownerEmail);
  if (publicEmail) excluded.add(publicEmail);
  if (calendarId && calendarId !== 'primary') excluded.add(calendarId);

  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const seen = new Set<string>();
  const safe: Array<{ email: string; displayName?: string }> = [];
  for (const item of attendees) {
    const trimmed = item?.email?.trim();
    if (!trimmed || !emailRe.test(trimmed)) continue;
    const lower = trimmed.toLowerCase();
    if (excluded.has(lower) || seen.has(lower)) continue;
    seen.add(lower);
    safe.push({
      email: trimmed,
      ...(item.displayName ? { displayName: item.displayName } : {}),
    });
  }
  return safe;
}

export function createPrismaOAuthCalendarApiFactory(params: {
  prisma: PrismaClient;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  encryptionKey: string;
}): OAuthCalendarApiFactory {
  return async (professional: Professional): Promise<OAuthGoogleCalendarApi> => {
    const accessToken = professional.googleAccessTokenEnc
      ? decryptSecret(professional.googleAccessTokenEnc, params.encryptionKey)
      : undefined;
    const refreshToken = professional.googleRefreshTokenEnc
      ? decryptSecret(professional.googleRefreshTokenEnc, params.encryptionKey)
      : undefined;

    if (!accessToken && !refreshToken) {
      throw new Error('Profissional sem tokens OAuth do Google salvos.');
    }

    const oauth2Client = new google.auth.OAuth2(
      params.clientId,
      params.clientSecret,
      params.redirectUri,
    );

    oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
      expiry_date: professional.googleTokenExpiresAt?.getTime(),
    });

    const persistTokens = async (tokens: {
      access_token?: string | null;
      refresh_token?: string | null;
      expiry_date?: number | null;
    }) => {
      const updateData: {
        googleAccessTokenEnc?: string;
        googleRefreshTokenEnc?: string;
        googleTokenExpiresAt?: Date | null;
      } = {};

      if (tokens.access_token) {
        updateData.googleAccessTokenEnc = encryptSecret(
          tokens.access_token,
          params.encryptionKey,
        );
      }
      if (tokens.refresh_token) {
        updateData.googleRefreshTokenEnc = encryptSecret(
          tokens.refresh_token,
          params.encryptionKey,
        );
      }
      if (typeof tokens.expiry_date === 'number') {
        updateData.googleTokenExpiresAt = new Date(tokens.expiry_date);
      }

      if (Object.keys(updateData).length > 0) {
        await params.prisma.professional.update({
          where: { id: professional.id },
          data: updateData,
        });
      }
    };

    const expiresAtMs = professional.googleTokenExpiresAt?.getTime() ?? 0;
    const needsRefresh =
      !accessToken || (expiresAtMs > 0 && Date.now() >= expiresAtMs - 60_000);

    if (needsRefresh && refreshToken) {
      const refreshed = await withPromiseTimeout(
        oauth2Client.refreshAccessToken(),
        DEFAULT_OAUTH_REFRESH_TIMEOUT_MS,
        'Tempo esgotado ao renovar token OAuth do Google Calendar',
      );
      oauth2Client.setCredentials(refreshed.credentials);
      await persistTokens(refreshed.credentials);
    }

    oauth2Client.on('tokens', (tokens) => {
      void persistTokens(tokens).catch(() => undefined);
    });

    const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

    return {
      async queryFreeBusy(input) {
        const response = await calendar.freebusy.query({
          requestBody: {
            timeMin: input.timeMin.toISOString(),
            timeMax: input.timeMax.toISOString(),
            timeZone: input.timeZone,
            items: [{ id: input.calendarId }],
          },
        });

        const calendarEntry = response.data.calendars?.[input.calendarId];
        const hasMissingError = (calendarEntry?.errors ?? []).some(
          (item) => item?.reason === 'notFound' || item?.reason === 'deleted',
        );
        if (hasMissingError && input.calendarId !== 'primary') {
          throw new GoogleCalendarNotFoundError(input.calendarId);
        }
        const busyList = calendarEntry?.busy ?? [];

        return busyList
          .filter((item): item is { start: string; end: string } =>
            Boolean(item.start && item.end),
          )
          .map((item) => ({
            start: new Date(item.start),
            end: new Date(item.end),
          }));
      },

      async insertEvent(input) {
        const safeAttendees = filterSafeGoogleAttendees(input.attendees, {
          calendarId: input.calendarId,
          ownerEmail: professional.email,
          publicEmail: professional.publicEmail,
        });
        const hasAttendees = safeAttendees.length > 0;
        const sendUpdates: 'all' | 'none' =
          input.sendUpdates === 'all' && hasAttendees ? 'all' : 'none';
        const includeAttendees = sendUpdates === 'all' && hasAttendees;

        let response;
        try {
          response = await calendar.events.insert({
            calendarId: input.calendarId,
            conferenceDataVersion: input.createGoogleMeet ? 1 : undefined,
            sendUpdates,
            requestBody: {
              summary: input.summary,
              description: input.description,
              visibility: input.visibility ?? 'private',
              ...(input.location ? { location: input.location } : {}),
              start: {
                dateTime: input.startsAt.toISOString(),
                timeZone: input.timeZone,
              },
              end: {
                dateTime: input.endsAt.toISOString(),
                timeZone: input.timeZone,
              },
              ...(input.reminders ? { reminders: input.reminders } : {}),
              ...(includeAttendees
                ? { attendees: safeAttendees }
                : {}),
              ...(input.createGoogleMeet
                ? {
                    conferenceData: {
                      createRequest: {
                        requestId: randomUUID(),
                        conferenceSolutionKey: { type: 'hangoutsMeet' },
                      },
                    },
                  }
                : {}),
            },
          });
        } catch (error) {
          if (isGoogleNotFoundError(error) && input.calendarId !== 'primary') {
            throw new GoogleCalendarNotFoundError(input.calendarId);
          }
          throw error;
        }

        const eventId = response.data.id;
        if (!eventId) {
          throw new Error('Google Calendar não retornou o ID do evento criado.');
        }

        const videoEntryPoint = response.data.conferenceData?.entryPoints?.find(
          (entry) => entry.entryPointType === 'video' && Boolean(entry.uri),
        );
        const meetingUrl =
          response.data.hangoutLink ?? videoEntryPoint?.uri ?? null;

        return { eventId, meetingUrl };
      },

      async deleteEvent(input) {
        const sendUpdates = input.sendUpdates ?? 'none';
        try {
          await calendar.events.delete({
            calendarId: input.calendarId,
            eventId: input.eventId,
            sendUpdates,
          });
        } catch (error) {
          const status = getHttpStatusCode(error);
          if (status === 404 || status === 410) {
            if (input.calendarId !== 'primary') {
              try {
                await calendar.events.delete({
                  calendarId: 'primary',
                  eventId: input.eventId,
                  sendUpdates,
                });
              } catch (fallbackError) {
                const fallbackStatus = getHttpStatusCode(fallbackError);
                if (fallbackStatus === 404 || fallbackStatus === 410) {
                  return;
                }
                throw fallbackError;
              }
            }
            return;
          }
          throw error;
        }
      },

      async patchEvent(input) {
        const sendUpdates = input.sendUpdates ?? 'none';
        const requestBody: Record<string, unknown> = {
          ...(input.summary ? { summary: input.summary } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
          ...(input.location !== undefined ? { location: input.location } : {}),
          start: {
            dateTime: input.startsAt.toISOString(),
            timeZone: input.timeZone,
          },
          end: {
            dateTime: input.endsAt.toISOString(),
            timeZone: input.timeZone,
          },
          ...(input.createGoogleMeet
            ? {
                conferenceData: {
                  createRequest: {
                    requestId: randomUUID(),
                    conferenceSolutionKey: { type: 'hangoutsMeet' },
                  },
                },
              }
            : {}),
        };
        const extractMeetingUrl = (data: {
          hangoutLink?: string | null;
          conferenceData?: {
            entryPoints?: Array<{ entryPointType?: string | null; uri?: string | null }> | null;
          } | null;
        }): string | null => {
          const videoEntryPoint = data.conferenceData?.entryPoints?.find(
            (ep) => ep.entryPointType === 'video' && Boolean(ep.uri),
          );
          return data.hangoutLink ?? videoEntryPoint?.uri ?? null;
        };
        const patchParams = {
          eventId: input.eventId,
          sendUpdates,
          ...(input.createGoogleMeet ? { conferenceDataVersion: 1 } : {}),
          requestBody,
        };
        try {
          const res = await calendar.events.patch({
            calendarId: input.calendarId,
            ...patchParams,
          });
          return input.createGoogleMeet ? { meetingUrl: extractMeetingUrl(res.data) } : undefined;
        } catch (error) {
          const status = getHttpStatusCode(error);
          if ((status === 404 || status === 410) && input.calendarId !== 'primary') {
            const fallbackRes = await calendar.events.patch({
              calendarId: 'primary',
              ...patchParams,
            });
            return input.createGoogleMeet ? { meetingUrl: extractMeetingUrl(fallbackRes.data) } : undefined;
          }
          throw error;
        }
      },

      async listEvents(input) {
        const mapEvent = (item: {
          id?: string | null;
          status?: string | null;
          start?: { dateTime?: string | null; date?: string | null } | null;
          end?: { dateTime?: string | null; date?: string | null } | null;
        }): GoogleCalendarEventSnapshot | null => {
          if (!item.id) return null;
          const startRaw = item.start?.dateTime ?? null;
          const endRaw = item.end?.dateTime ?? null;
          const startsAt = startRaw ? new Date(startRaw) : null;
          const endsAt = endRaw ? new Date(endRaw) : null;
          return {
            id: item.id,
            status: item.status || 'confirmed',
            startsAt: startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt : null,
            endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
          };
        };
        const response = await calendar.events.list({
          calendarId: input.calendarId,
          timeMin: input.timeMin.toISOString(),
          timeMax: input.timeMax.toISOString(),
          singleEvents: true,
          showDeleted: true,
          maxResults: 250,
        });
        return (response.data.items ?? [])
          .map(mapEvent)
          .filter((item): item is GoogleCalendarEventSnapshot => item !== null);
      },

      async getEvent(input) {
        const mapEvent = (item: {
          id?: string | null;
          status?: string | null;
          start?: { dateTime?: string | null; date?: string | null } | null;
          end?: { dateTime?: string | null; date?: string | null } | null;
        }): GoogleCalendarEventSnapshot | null => {
          if (!item.id) return null;
          const startRaw = item.start?.dateTime ?? null;
          const endRaw = item.end?.dateTime ?? null;
          const startsAt = startRaw ? new Date(startRaw) : null;
          const endsAt = endRaw ? new Date(endRaw) : null;
          return {
            id: item.id,
            status: item.status || 'confirmed',
            startsAt: startsAt && !Number.isNaN(startsAt.getTime()) ? startsAt : null,
            endsAt: endsAt && !Number.isNaN(endsAt.getTime()) ? endsAt : null,
          };
        };
        try {
          const response = await calendar.events.get({
            calendarId: input.calendarId,
            eventId: input.eventId,
          });
          return mapEvent(response.data);
        } catch (error) {
          const status = getHttpStatusCode(error);
          if (status === 404 || status === 410) {
            if (input.calendarId !== 'primary') {
              try {
                const fallbackRes = await calendar.events.get({
                  calendarId: 'primary',
                  eventId: input.eventId,
                });
                return mapEvent(fallbackRes.data);
              } catch (fallbackError) {
                const fbStatus = getHttpStatusCode(fallbackError);
                if (fbStatus === 404 || fbStatus === 410) {
                  return { id: input.eventId, status: 'cancelled', startsAt: null, endsAt: null };
                }
                throw fallbackError;
              }
            }
            return { id: input.eventId, status: 'cancelled', startsAt: null, endsAt: null };
          }
          throw error;
        }
      },

      async listCalendars() {
        const response = await calendar.calendarList.list({
          minAccessRole: 'writer',
        });
        const items = response.data.items ?? [];
        return items
          .filter(
            (item): item is typeof item & { id: string; accessRole: 'owner' | 'writer' } =>
              Boolean(item.id) &&
              (item.accessRole === 'owner' || item.accessRole === 'writer') &&
              !isGoogleFamilyCalendar(item.id ?? ''),
          )
          .map((item) => ({
            id: item.id,
            summary: item.summary || item.id,
            primary: Boolean(item.primary),
            backgroundColor: item.backgroundColor ?? null,
            accessRole: item.accessRole,
          }))
          .sort((a, b) => {
            if (a.primary !== b.primary) return a.primary ? -1 : 1;
            return a.summary.localeCompare(b.summary, 'pt-BR');
          });
      },

      async createDedicatedCalendar(input) {
        try {
          const created = await calendar.calendars.insert({
            requestBody: {
              summary: input.summary,
              description: input.description,
              timeZone: input.timeZone,
            },
          });

          const createdId = created.data.id;
          if (!createdId) {
            throw new Error('Google Calendar não retornou o ID da agenda criada.');
          }

          const patched = await calendar.calendarList.patch({
            calendarId: createdId,
            colorRgbFormat: true,
            requestBody: {
              selected: true,
              ...(input.backgroundColor
                ? {
                    backgroundColor: input.backgroundColor,
                    foregroundColor:
                      input.foregroundColor ??
                      resolveGoogleCalendarForegroundColor(input.backgroundColor),
                  }
                : {}),
              ...(input.defaultReminders
                ? { defaultReminders: input.defaultReminders }
                : {}),
            },
          });

          return {
            id: createdId,
            summary: created.data.summary || input.summary,
            primary: false,
            backgroundColor:
              patched.data.backgroundColor ?? input.backgroundColor ?? null,
            accessRole: 'owner',
          };
        } catch (error) {
          if (isGoogleInsufficientScopeError(error)) {
            throw new GoogleCalendarScopeError();
          }
          throw error;
        }
      },

      async updateCalendarColor(input) {
        try {
          const patched = await calendar.calendarList.patch({
            calendarId: input.calendarId,
            colorRgbFormat: true,
            requestBody: {
              backgroundColor: input.backgroundColor,
              foregroundColor:
                input.foregroundColor ??
                resolveGoogleCalendarForegroundColor(input.backgroundColor),
            },
          });
          return {
            id: patched.data.id || input.calendarId,
            summary: patched.data.summary || input.calendarId,
            primary: Boolean(patched.data.primary),
            backgroundColor:
              patched.data.backgroundColor ?? input.backgroundColor ?? null,
            accessRole:
              patched.data.accessRole === 'writer' ? 'writer' : 'owner',
          };
        } catch (error) {
          if (isGoogleInsufficientScopeError(error)) {
            throw new GoogleCalendarScopeError(
              'Sua conta Google conectada ainda não tem permissão para atualizar a cor desta agenda. Reconecte sua conta para autorizar o acesso completo ao Google Calendar.',
            );
          }
          if (isGoogleNotFoundError(error)) {
            throw new GoogleCalendarNotFoundError(input.calendarId);
          }
          throw error;
        }
      },
    };
  };
}

export function isGoogleFamilyCalendar(id: string): boolean {
  return /^family\d+@group\.calendar\.google\.com$/i.test(id.trim());
}

export interface OAuthGoogleCalendarProviderOptions {
  freeBusyCacheTtlMs?: number;
  freeBusyTimeoutMs?: number;
  writeTimeoutMs?: number;
  outbox?: IntegrationOutboxService;
}

const DEFAULT_FREEBUSY_CACHE_TTL_MS = 3 * 60 * 1000;
const DEFAULT_FREEBUSY_TIMEOUT_MS = 3500;
const DEFAULT_WRITE_TIMEOUT_MS = 5500;

interface FreeBusyCacheEntry {
  professionalId: string;
  calendarId: string;
  timeMinMs: number;
  timeMaxMs: number;
  expiresAtMs: number;
  periods: GoogleBusyInterval[];
}

export class OAuthGoogleCalendarProvider implements CalendarProvider {
  private readonly logger: CalendarLogger;
  private readonly freeBusyCache = new Map<string, FreeBusyCacheEntry>();
  private readonly missingCalendarByProfessionalId = new Map<string, string>();
  private readonly reconcileLastRunByProf = new Map<string, number>();
  private readonly freeBusyCacheTtlMs: number;
  private readonly freeBusyTimeoutMs: number;
  private readonly writeTimeoutMs: number;
  private readonly outbox?: IntegrationOutboxService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly localProvider: LocalCalendarProvider,
    private readonly apiFactory: OAuthCalendarApiFactory,
    logger?: CalendarLogger,
    private readonly holidaysService?: HolidaysService,
    options?: OAuthGoogleCalendarProviderOptions,
  ) {
    this.logger = logger ?? defaultLogger;
    this.freeBusyCacheTtlMs =
      options?.freeBusyCacheTtlMs ?? DEFAULT_FREEBUSY_CACHE_TTL_MS;
    this.freeBusyTimeoutMs =
      options?.freeBusyTimeoutMs ?? DEFAULT_FREEBUSY_TIMEOUT_MS;
    this.writeTimeoutMs =
      options?.writeTimeoutMs ?? DEFAULT_WRITE_TIMEOUT_MS;
    this.outbox = options?.outbox;
  }

  private needsReconnect(professional: Professional): boolean {
    return Boolean((professional as { googleNeedsReconnect?: boolean }).googleNeedsReconnect);
  }

  private async runWithWriteTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
    return withPromiseTimeout(promise, this.writeTimeoutMs, label);
  }

  private async markProfessionalNeedsReconnect(
    professionalId: string,
    errorCode: string,
  ): Promise<void> {
    if (typeof this.prisma.professional?.updateMany !== 'function') {
      return;
    }
    await this.prisma.professional
      .updateMany({
        where: { id: professionalId },
        data: {
          googleNeedsReconnect: true,
          googleLastSyncError: errorCode.slice(0, 80),
        },
      })
      .catch(() => undefined);
  }

  private async updateAppointmentSyncState(
    appointmentId: string,
    status: 'NOT_APPLICABLE' | 'SYNCED' | 'PENDING' | 'FAILED',
    errorCode: string | null,
    extra?: { googleEventId?: string | null; meetingUrl?: string | null },
  ): Promise<void> {
    if (typeof this.prisma.appointment?.updateMany !== 'function') {
      return;
    }
    await this.prisma.appointment
      .updateMany({
        where: { id: appointmentId },
        data: {
          googleSyncStatus: status,
          googleSyncError: errorCode ? errorCode.slice(0, 80) : null,
          ...(extra?.googleEventId !== undefined ? { googleEventId: extra.googleEventId } : {}),
          ...(extra?.meetingUrl !== undefined ? { meetingUrl: extra.meetingUrl } : {}),
        },
      })
      .catch(() => undefined);
  }

  private getCalendarId(professional: Professional): string {
    return professional.googleCalendarId?.trim() || 'primary';
  }

  getMissingCalendarId(professionalId: string): string | null {
    return this.missingCalendarByProfessionalId.get(professionalId) ?? null;
  }

  clearMissingCalendar(professionalId: string): void {
    this.missingCalendarByProfessionalId.delete(professionalId);
  }

  markMissingCalendar(professionalId: string, calendarId: string): void {
    const trimmed = calendarId.trim();
    if (!trimmed || trimmed === 'primary') return;
    this.missingCalendarByProfessionalId.set(professionalId, trimmed);
  }

  invalidateFreeBusyCache(professionalId?: string): void {
    if (!professionalId) {
      this.freeBusyCache.clear();
      return;
    }
    for (const [key, entry] of this.freeBusyCache.entries()) {
      if (entry.professionalId === professionalId) {
        this.freeBusyCache.delete(key);
      }
    }
  }

  private async runWithTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
    if (this.freeBusyTimeoutMs <= 0) {
      return promise;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(label)), this.freeBusyTimeoutMs);
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private async loadBlockingAgendaIntervals(
    professionalId: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<BusyAppointmentInput[]> {
    const agendaRepo = (
      this.prisma as unknown as {
        agendaItem?: {
          findMany?: (args: {
            where: {
              professionalId: string;
              blocksAvailability: boolean;
              endAt: { gt: Date };
              startAt: { lt: Date };
            };
            select: { startAt: true; endAt: true };
          }) => Promise<Array<{ startAt: Date; endAt: Date }>>;
        };
      }
    ).agendaItem;

    if (typeof agendaRepo?.findMany !== 'function') {
      return [];
    }

    const items = await agendaRepo.findMany({
      where: {
        professionalId,
        blocksAvailability: true,
        endAt: { gt: rangeStart },
        startAt: { lt: rangeEnd },
      },
      select: { startAt: true, endAt: true },
    });

    return items.map((item) => ({
      startsAt: item.startAt,
      endsAt: item.endAt,
    }));
  }

  private async queryFreeBusyWithCache(
    professional: Professional,
    range: {
      timeMin: Date;
      timeMax: Date;
      bypassCache?: boolean;
      rethrowOnConflictOnly?: boolean;
    },
  ): Promise<{ api: OAuthGoogleCalendarApi | null; periods: GoogleBusyInterval[] }> {
    const calendarId = this.getCalendarId(professional);
    const timeMinMs = range.timeMin.getTime();
    const timeMaxMs = range.timeMax.getTime();
    const nowMs = Date.now();

    if (!range.bypassCache && this.freeBusyCacheTtlMs > 0) {
      for (const [key, entry] of this.freeBusyCache.entries()) {
        if (entry.expiresAtMs <= nowMs) {
          this.freeBusyCache.delete(key);
          continue;
        }
        if (
          entry.professionalId === professional.id &&
          entry.calendarId === calendarId &&
          entry.timeMinMs <= timeMinMs &&
          entry.timeMaxMs >= timeMaxMs
        ) {
          return {
            api: null,
            periods: entry.periods.filter(
              (p) => p.end.getTime() > timeMinMs && p.start.getTime() < timeMaxMs,
            ),
          };
        }
      }
    }

    const api = await this.runWithTimeout(
      this.apiFactory(professional),
      'Tempo esgotado ao autenticar no Google Calendar',
    );
    let periods: GoogleBusyInterval[];
    try {
      periods = await this.runWithTimeout(
        api.queryFreeBusy({
          calendarId,
          timeMin: range.timeMin,
          timeMax: range.timeMax,
          timeZone: professional.timezone,
        }),
        'Tempo esgotado ao consultar FreeBusy no Google Calendar',
      );
      if (calendarId !== 'primary') {
        this.clearMissingCalendar(professional.id);
      }
    } catch (error) {
      if (
        (error instanceof GoogleCalendarNotFoundError ||
          isGoogleNotFoundError(error)) &&
        calendarId !== 'primary'
      ) {
        this.markMissingCalendar(professional.id, calendarId);
      }
      throw error;
    }

    if (this.freeBusyCacheTtlMs > 0) {
      const cacheKey = `${professional.id}:${calendarId}:${timeMinMs}:${timeMaxMs}`;
      this.freeBusyCache.set(cacheKey, {
        professionalId: professional.id,
        calendarId,
        timeMinMs,
        timeMaxMs,
        expiresAtMs: Date.now() + this.freeBusyCacheTtlMs,
        periods,
      });
    }

    return { api, periods };
  }

  async getExternalBusyIntervals(
    professional: Professional,
    range: { timeMin: Date; timeMax: Date },
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>> {
    const agendaBusy = await this.loadBlockingAgendaIntervals(
      professional.id,
      range.timeMin,
      range.timeMax,
    );

    if (!professional.googleCalendarConnected || this.needsReconnect(professional)) {
      return agendaBusy;
    }

    let googleBusy: Array<{ startsAt: Date; endsAt: Date }> = [];
    try {
      const { periods } = await this.queryFreeBusyWithCache(professional, range);
      googleBusy = periods.map((b) => ({
        startsAt: b.start,
        endsAt: b.end,
      }));
    } catch (error) {
      this.logger.error(
        {
          professionalSlug: professional.slug,
          err: error instanceof Error ? error.message : String(error),
        },
        'Falha ao consultar FreeBusy OAuth do Google Calendar (usando disponibilidade local)',
      );
    }

    return [...googleBusy, ...agendaBusy];
  }

  private async resolvePatientEmail(
    patientId: string | null,
    providedEmail?: string | null,
  ): Promise<string | null> {
    if (providedEmail !== undefined) {
      return providedEmail;
    }
    if (!patientId) {
      return null;
    }
    const patient = await this.prisma.patient
      ?.findUnique?.({
        where: { id: patientId },
        select: { email: true },
      })
      .catch(() => null);
    return patient?.email ?? null;
  }

  private buildEventInsertPayload(params: {
    professional: Professional;
    patientName: string;
    patientEmail?: string | null;
    startsAt: Date;
    endsAt: Date;
    modality?: AppointmentModality;
    notes?: string | null;
  }) {
    const { professional } = params;
    const modality = params.modality ?? AppointmentModality.ONLINE;
    const createGoogleMeet =
      modality === AppointmentModality.ONLINE && professional.autoCreateGoogleMeet;
    const location =
      modality === AppointmentModality.IN_PERSON && professional.clinicAddress
        ? professional.clinicAddress
        : undefined;
    const modalityLabel =
      modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
    const baseDescription = `Atendimento psicológico (${modalityLabel}) agendado com ${professional.name}.`;
    const description =
      params.notes && params.notes.trim().length > 0
        ? `${baseDescription}\nObservações: ${params.notes.trim()}`
        : baseDescription;

    const rem = normalizeGoogleCalendarReminders(
      professional.googleCalendarReminders,
    );
    const reminders = rem.useDefault
      ? { useDefault: true as const }
      : { useDefault: false as const, overrides: rem.overrides };

    const calendarId = this.getCalendarId(professional);
    const trimmedEmail = params.patientEmail?.trim();
    const safeAttendees = professional.invitePatientToGoogleEvent && trimmedEmail
      ? filterSafeGoogleAttendees(
          [{ email: trimmedEmail, displayName: params.patientName }],
          {
            calendarId,
            ownerEmail: professional.email,
            publicEmail: professional.publicEmail,
          },
        )
      : [];
    const shouldInvite = safeAttendees.length > 0;

    return {
      calendarId,
      summary: `Consulta (${modalityLabel}) - ${params.patientName}`,
      description,
      location,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      timeZone: professional.timezone,
      visibility: 'private' as const,
      createGoogleMeet,
      reminders,
      ...(shouldInvite
        ? {
            attendees: safeAttendees,
            sendUpdates: 'all' as const,
          }
        : {
            sendUpdates: 'none' as const,
          }),
    };
  }

  async listCalendars(
    professional: Professional,
  ): Promise<GoogleCalendarListItem[]> {
    if (!professional.googleCalendarConnected) {
      return [];
    }
    const api = await this.apiFactory(professional);
    if (!api.listCalendars) {
      return [];
    }
    const selectedId = this.getCalendarId(professional);
    const items = await api.listCalendars();
    const visibleItems = items.filter(
      (item) => item.id === selectedId || !isGoogleFamilyCalendar(item.id),
    );
    if (selectedId !== 'primary') {
      const exists = visibleItems.some((item) => item.id === selectedId);
      if (exists) {
        this.clearMissingCalendar(professional.id);
      } else {
        this.markMissingCalendar(professional.id, selectedId);
      }
    } else {
      this.clearMissingCalendar(professional.id);
    }
    return visibleItems;
  }

  async createDedicatedCalendar(
    professional: Professional,
    input: CreateDedicatedGoogleCalendarInput,
  ): Promise<GoogleCalendarListItem> {
    if (!professional.googleCalendarConnected) {
      throw new Error('Conta Google não conectada.');
    }
    const api = await this.apiFactory(professional);
    if (!api.createDedicatedCalendar) {
      throw new Error('Criação de calendário dedicado indisponível neste provedor.');
    }
    try {
      const created = await api.createDedicatedCalendar(input);
      this.clearMissingCalendar(professional.id);
      return created;
    } catch (error) {
      if (isGoogleInsufficientScopeError(error)) {
        throw new GoogleCalendarScopeError();
      }
      throw error;
    }
  }

  async updateCalendarColor(
    professional: Professional,
    input: UpdateGoogleCalendarColorInput,
  ): Promise<GoogleCalendarListItem> {
    if (!professional.googleCalendarConnected) {
      throw new Error('Conta Google não conectada.');
    }
    const api = await this.apiFactory(professional);
    if (!api.updateCalendarColor) {
      throw new Error('Atualização de cor indisponível neste provedor.');
    }
    try {
      const updated = await api.updateCalendarColor(input);
      if (input.calendarId === this.getCalendarId(professional)) {
        this.clearMissingCalendar(professional.id);
      }
      return updated;
    } catch (error) {
      if (
        error instanceof GoogleCalendarNotFoundError ||
        isGoogleNotFoundError(error)
      ) {
        if (input.calendarId !== 'primary') {
          this.markMissingCalendar(professional.id, input.calendarId);
        }
        if (error instanceof GoogleCalendarNotFoundError) {
          throw error;
        }
        throw new GoogleCalendarNotFoundError(input.calendarId);
      }
      if (isGoogleInsufficientScopeError(error)) {
        throw new GoogleCalendarScopeError(
          'Sua conta Google conectada ainda não tem permissão para atualizar a cor desta agenda. Reconecte sua conta para autorizar o acesso completo ao Google Calendar.',
        );
      }
      throw error;
    }
  }

  async getAvailableDays(
    professional: Professional,
    maxDays = MAX_OFFERED_DAYS,
    now = new Date(),
  ): Promise<AvailableDay[]> {
    if (!professional.isBookingOpen) {
      return [];
    }

    if (!professional.googleCalendarConnected || this.needsReconnect(professional)) {
      return this.localProvider.getAvailableDays(professional, maxDays, now);
    }

    const todayDt = DateTime.fromJSDate(now, { zone: professional.timezone }).startOf('day');
    const windowEndDt = todayDt.plus({
      days: Math.max(0, professional.bookingWindowDays) + 1,
    });

    const todayDateOnly = dateOnlyIsoToUtcDate(todayDt.toISODate()!);
    const windowEndDateOnly = dateOnlyIsoToUtcDate(windowEndDt.toISODate()!);

    const [
      rules,
      overrides,
      appointments,
      blockingAgendaIntervals,
      holidayDates,
    ] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: {
            gte: todayDateOnly,
            lte: windowEndDateOnly,
          },
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gte: now },
          startsAt: { lte: windowEndDt.toJSDate() },
        },
        select: { startsAt: true, endsAt: true },
      }),
      this.loadBlockingAgendaIntervals(
        professional.id,
        now,
        windowEndDt.toJSDate(),
      ),
      this.holidaysService
        ? this.holidaysService.getHolidayDateSetForRange(
            todayDt.toISODate()!,
            windowEndDt.toISODate()!,
            professional.id,
          )
        : Promise.resolve(undefined),
    ]);

    let googleBusyIntervals: BusyAppointmentInput[] = [];
    try {
      const { periods } = await this.queryFreeBusyWithCache(professional, {
        timeMin: now,
        timeMax: windowEndDt.toJSDate(),
      });
      googleBusyIntervals = periods.map((b) => ({
        startsAt: b.start,
        endsAt: b.end,
      }));
    } catch (error) {
      this.logger.error(
        {
          professionalSlug: professional.slug,
          err: error instanceof Error ? error.message : String(error),
        },
        'Falha ao consultar FreeBusy OAuth do Google Calendar (usando disponibilidade local)',
      );
    }

    return calculateAvailableDays({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals: [...googleBusyIntervals, ...blockingAgendaIntervals],
      holidayDates,
      maxDays,
      now,
    });
  }

  async getAvailableSlots(
    professional: Professional,
    dateIso: string,
    now = new Date(),
  ): Promise<TimeSlot[]> {
    if (!professional.isBookingOpen) {
      return [];
    }

    if (!professional.googleCalendarConnected || this.needsReconnect(professional)) {
      return this.localProvider.getAvailableSlots(professional, dateIso, now);
    }

    const dayStartDt = DateTime.fromISO(dateIso, { zone: professional.timezone }).startOf('day');
    if (!dayStartDt.isValid) {
      return [];
    }
    const dayEndDt = dayStartDt.plus({ days: 1 });
    const targetDateOnly = dateOnlyIsoToUtcDate(dateIso);

    const [
      rules,
      overrides,
      appointments,
      blockingAgendaIntervals,
      holidayDates,
    ] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: {
          professionalId: professional.id,
          dayOfWeek: dayStartDt.weekday,
          isActive: true,
        },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: targetDateOnly,
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: dayStartDt.toJSDate() },
          startsAt: { lt: dayEndDt.toJSDate() },
        },
        select: { startsAt: true, endsAt: true },
      }),
      this.loadBlockingAgendaIntervals(
        professional.id,
        dayStartDt.toJSDate(),
        dayEndDt.toJSDate(),
      ),
      this.holidaysService
        ? this.holidaysService.getHolidayDateSetForRange(
            dateIso,
            dateIso,
            professional.id,
          )
        : Promise.resolve(undefined),
    ]);

    let googleBusyIntervals: BusyAppointmentInput[] = [];
    try {
      const { periods } = await this.queryFreeBusyWithCache(professional, {
        timeMin: dayStartDt.toJSDate(),
        timeMax: dayEndDt.toJSDate(),
      });
      googleBusyIntervals = periods.map((b) => ({
        startsAt: b.start,
        endsAt: b.end,
      }));
    } catch (error) {
      this.logger.error(
        {
          professionalSlug: professional.slug,
          dateIso,
          err: error instanceof Error ? error.message : String(error),
        },
        'Falha ao consultar slots no Google Calendar OAuth (usando disponibilidade local)',
      );
    }

    return calculateSlotsForDate({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals: [...googleBusyIntervals, ...blockingAgendaIntervals],
      holidayDates,
      dateIso,
      now,
    });
  }

  async createEvent(input: CreateCalendarEventInput): Promise<CreatedCalendarEvent> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: input.professionalId },
    });

    if (!professional || !professional.isActive) {
      throw new SlotUnavailableError('Profissional não encontrado ou inativo.');
    }

    if (!input.bypassScheduleRules && !professional.isBookingOpen) {
      throw new SlotUnavailableError('A agenda está fechada no momento.');
    }

    if (!professional.googleCalendarConnected) {
      return this.localProvider.createEvent(input);
    }

    if (this.needsReconnect(professional)) {
      const localOnly = await this.localProvider.createEvent(input);
      await this.updateAppointmentSyncState(localOnly.appointmentId, 'FAILED', 'invalid_grant');
      return {
        ...localOnly,
        googleSyncStatus: 'FAILED',
        googleSyncError: 'invalid_grant',
      };
    }

    let api: OAuthGoogleCalendarApi | null = null;
    try {
      const freeBusy = await this.queryFreeBusyWithCache(professional, {
        timeMin: input.startsAt,
        timeMax: input.endsAt,
        bypassCache: true,
      });
      api = freeBusy.api;

      const hasExternalConflict = freeBusy.periods.some(
        (b) =>
          input.startsAt.getTime() < b.end.getTime() &&
          input.endsAt.getTime() > b.start.getTime(),
      );

      if (hasExternalConflict) {
        throw new SlotUnavailableError();
      }
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        throw error;
      }
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        const localOnly = await this.localProvider.createEvent(input);
        await this.updateAppointmentSyncState(localOnly.appointmentId, 'FAILED', 'invalid_grant');
        return {
          ...localOnly,
          googleSyncStatus: 'FAILED',
          googleSyncError: 'invalid_grant',
        };
      }
      this.logger.error(
        {
          professionalSlug: professional.slug,
          err: sanitizeGoogleSyncErrorCode(error),
        },
        'Falha ao verificar FreeBusy no Google Calendar OAuth antes do agendamento (mantendo fluxo local)',
      );
    }

    const localEvent = await this.localProvider.createEvent(input);
    this.invalidateFreeBusyCache(professional.id);
    const initialStatus = input.initialStatus ?? AppointmentStatus.CONFIRMED;
    if (initialStatus === AppointmentStatus.PENDING) {
      // Hold slot locally while awaiting professional approval; sync to Google Calendar only upon approval
      return localEvent;
    }

    const patientEmail = await this.resolvePatientEmail(
      input.patientId,
      input.patientEmail,
    );
    const insertPayload = this.buildEventInsertPayload({
      professional,
      patientName: input.patientName,
      patientEmail,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      modality: input.modality,
      notes: input.notes,
    });

    try {
      const calendarApi =
        api ??
        (await this.runWithWriteTimeout(
          this.apiFactory(professional),
          'Tempo esgotado ao autenticar no Google Calendar',
        ));
      const { eventId, meetingUrl } = await this.runWithWriteTimeout(
        calendarApi.insertEvent(insertPayload),
        'Tempo esgotado ao criar evento no Google Calendar',
      );

      await this.prisma.appointment.update({
        where: { id: localEvent.appointmentId },
        data: {
          googleEventId: eventId,
          meetingUrl,
          googleSyncStatus: 'SYNCED',
          googleSyncError: null,
        },
      });

      return {
        ...localEvent,
        googleEventId: eventId,
        meetingUrl,
        googleSyncStatus: 'SYNCED',
        googleSyncError: null,
      };
    } catch (error) {
      const errCode = sanitizeGoogleSyncErrorCode(error);
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        await this.updateAppointmentSyncState(localEvent.appointmentId, 'FAILED', 'invalid_grant');
        return {
          ...localEvent,
          googleSyncStatus: 'FAILED',
          googleSyncError: 'invalid_grant',
        };
      }
      // Do NOT roll back local PostgreSQL booking if Google Calendar fails temporarily
      if (
        (error instanceof GoogleCalendarNotFoundError ||
          isGoogleNotFoundError(error)) &&
        insertPayload.calendarId !== 'primary'
      ) {
        this.markMissingCalendar(professional.id, insertPayload.calendarId);
      }
      const permanent = isPermanentGoogleSyncError(error);
      await this.updateAppointmentSyncState(
        localEvent.appointmentId,
        permanent ? 'FAILED' : 'PENDING',
        errCode,
      );
      if (!permanent && this.outbox?.isAvailable()) {
        await this.outbox.enqueue({
          kind: 'GOOGLE_SYNC',
          action: 'google_create',
          professionalId: professional.id,
          appointmentId: localEvent.appointmentId,
          dedupeKey: `gcal:create:${localEvent.appointmentId}`,
          payload: { appointmentId: localEvent.appointmentId },
        });
      }
      this.logger.error(
        {
          appointmentId: localEvent.appointmentId,
          professionalSlug: professional.slug,
          errCode,
          permanent,
        },
        'Falha ao criar evento no Google Calendar OAuth (agendamento local preservado)',
      );
      return {
        ...localEvent,
        googleSyncStatus: permanent ? 'FAILED' : 'PENDING',
        googleSyncError: errCode,
      };
    }
  }

  async syncApprovedEvent(
    input: SyncApprovedEventInput,
  ): Promise<{
    googleEventId: string | null;
    meetingUrl: string | null;
    googleSyncStatus?: 'NOT_APPLICABLE' | 'SYNCED' | 'PENDING' | 'FAILED';
    googleSyncError?: string | null;
  }> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: input.professionalId },
    });

    if (!professional || !professional.isActive || !professional.googleCalendarConnected) {
      return { googleEventId: null, meetingUrl: null, googleSyncStatus: 'NOT_APPLICABLE', googleSyncError: null };
    }

    if (this.needsReconnect(professional)) {
      await this.updateAppointmentSyncState(input.appointmentId, 'FAILED', 'invalid_grant');
      return { googleEventId: null, meetingUrl: null, googleSyncStatus: 'FAILED', googleSyncError: 'invalid_grant' };
    }

    if (typeof this.prisma.appointment?.findUnique === 'function') {
      const existingAppt = await this.prisma.appointment
        .findUnique({
          where: { id: input.appointmentId },
          select: { googleEventId: true, meetingUrl: true },
        })
        .catch(() => null);
      if (existingAppt?.googleEventId) {
        return {
          googleEventId: existingAppt.googleEventId,
          meetingUrl: existingAppt.meetingUrl ?? null,
          googleSyncStatus: 'SYNCED',
          googleSyncError: null,
        };
      }
    }

    const insertPayload = this.buildEventInsertPayload({
      professional,
      patientName: input.patientName,
      patientEmail: input.patientEmail,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      modality: input.modality,
      notes: input.notes,
    });

    try {
      const api = await this.runWithWriteTimeout(
        this.apiFactory(professional),
        'Tempo esgotado ao autenticar no Google Calendar',
      );
      const { eventId, meetingUrl } = await this.runWithWriteTimeout(
        api.insertEvent(insertPayload),
        'Tempo esgotado ao criar evento aprovado no Google Calendar',
      );

      await this.prisma.appointment.update({
        where: { id: input.appointmentId },
        data: {
          googleEventId: eventId,
          meetingUrl,
          googleSyncStatus: 'SYNCED',
          googleSyncError: null,
        },
      });
      this.invalidateFreeBusyCache(professional.id);

      return {
        googleEventId: eventId,
        meetingUrl,
        googleSyncStatus: 'SYNCED',
        googleSyncError: null,
      };
    } catch (error) {
      const errCode = sanitizeGoogleSyncErrorCode(error);
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        await this.updateAppointmentSyncState(input.appointmentId, 'FAILED', 'invalid_grant');
        return { googleEventId: null, meetingUrl: null, googleSyncStatus: 'FAILED', googleSyncError: 'invalid_grant' };
      }
      if (
        (error instanceof GoogleCalendarNotFoundError ||
          isGoogleNotFoundError(error)) &&
        insertPayload.calendarId !== 'primary'
      ) {
        this.markMissingCalendar(professional.id, insertPayload.calendarId);
      }
      const permanent = isPermanentGoogleSyncError(error);
      await this.updateAppointmentSyncState(
        input.appointmentId,
        permanent ? 'FAILED' : 'PENDING',
        errCode,
      );
      if (!permanent && this.outbox?.isAvailable()) {
        await this.outbox.enqueue({
          kind: 'GOOGLE_SYNC',
          action: 'google_create',
          professionalId: professional.id,
          appointmentId: input.appointmentId,
          dedupeKey: `gcal:create:${input.appointmentId}`,
          payload: { appointmentId: input.appointmentId },
        });
      }
      this.logger.error(
        {
          appointmentId: input.appointmentId,
          professionalSlug: professional.slug,
          errCode,
          permanent,
        },
        'Falha ao sincronizar evento aprovado no Google Calendar OAuth',
      );
      return {
        googleEventId: null,
        meetingUrl: null,
        googleSyncStatus: permanent ? 'FAILED' : 'PENDING',
        googleSyncError: errCode,
      };
    }
  }

  async updateEvent(
    input: UpdateCalendarEventInput,
  ): Promise<{
    googleEventId: string | null;
    meetingUrl?: string | null;
    googleSyncStatus?: 'NOT_APPLICABLE' | 'SYNCED' | 'PENDING' | 'FAILED';
    googleSyncError?: string | null;
  }> {
    this.invalidateFreeBusyCache(input.professionalId);

    if (!input.googleEventId) {
      return { googleEventId: null, googleSyncStatus: 'NOT_APPLICABLE', googleSyncError: null };
    }

    const professional = await this.prisma.professional.findUnique({
      where: { id: input.professionalId },
    });

    if (!professional || !professional.isActive || !professional.googleCalendarConnected) {
      return { googleEventId: input.googleEventId, googleSyncStatus: 'NOT_APPLICABLE', googleSyncError: null };
    }

    if (this.needsReconnect(professional)) {
      await this.updateAppointmentSyncState(input.appointmentId, 'FAILED', 'invalid_grant');
      return { googleEventId: input.googleEventId, googleSyncStatus: 'FAILED', googleSyncError: 'invalid_grant' };
    }

    const insertPayload = this.buildEventInsertPayload({
      professional,
      patientName: input.patientName,
      patientEmail: input.patientEmail,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      modality: input.modality,
      notes: input.notes,
    });

    try {
      const api = await this.runWithWriteTimeout(
        this.apiFactory(professional),
        'Tempo esgotado ao autenticar no Google Calendar',
      );
      let meetingUrl: string | null | undefined;
      if (typeof api.patchEvent === 'function') {
        const patchResult = await this.runWithWriteTimeout(
          api.patchEvent({
            calendarId: insertPayload.calendarId,
            eventId: input.googleEventId,
            summary: insertPayload.summary,
            description: insertPayload.description,
            location: insertPayload.location,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            timeZone: professional.timezone,
            sendUpdates: insertPayload.sendUpdates,
            ...(input.createGoogleMeet ? { createGoogleMeet: true } : {}),
          }),
          'Tempo esgotado ao atualizar evento no Google Calendar',
        );
        meetingUrl =
          patchResult && typeof patchResult === 'object' ? patchResult.meetingUrl ?? null : undefined;
      }
      await this.updateAppointmentSyncState(
        input.appointmentId,
        'SYNCED',
        null,
        meetingUrl ? { meetingUrl } : undefined,
      );
      return {
        googleEventId: input.googleEventId,
        ...(meetingUrl ? { meetingUrl } : {}),
        googleSyncStatus: 'SYNCED',
        googleSyncError: null,
      };
    } catch (error) {
      const errCode = sanitizeGoogleSyncErrorCode(error);
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        await this.updateAppointmentSyncState(input.appointmentId, 'FAILED', 'invalid_grant');
        return { googleEventId: input.googleEventId, googleSyncStatus: 'FAILED', googleSyncError: 'invalid_grant' };
      }
      if (
        error instanceof GoogleCalendarNotFoundError &&
        insertPayload.calendarId !== 'primary'
      ) {
        this.markMissingCalendar(professional.id, insertPayload.calendarId);
      }
      const permanent = isPermanentGoogleSyncError(error);
      await this.updateAppointmentSyncState(
        input.appointmentId,
        permanent ? 'FAILED' : 'PENDING',
        errCode,
      );
      if (!permanent && this.outbox?.isAvailable()) {
        await this.outbox.enqueue({
          kind: 'GOOGLE_SYNC',
          action: 'google_update',
          professionalId: professional.id,
          appointmentId: input.appointmentId,
          dedupeKey: `gcal:update:${input.appointmentId}:${Math.floor(Date.now() / 1000)}`,
          payload: {
            appointmentId: input.appointmentId,
            googleEventId: input.googleEventId,
          },
        });
      }
      this.logger.error(
        {
          appointmentId: input.appointmentId,
          professionalSlug: professional.slug,
          errCode,
          permanent,
        },
        'Falha ao atualizar evento reagendado no Google Calendar OAuth',
      );
      return {
        googleEventId: input.googleEventId,
        googleSyncStatus: permanent ? 'FAILED' : 'PENDING',
        googleSyncError: errCode,
      };
    }
  }

  async cancelEvent(input: CancelCalendarEventInput): Promise<void> {
    this.invalidateFreeBusyCache(input.professionalId);
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: input.appointmentId,
        professionalId: input.professionalId,
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
      include: {
        professional: true,
      },
    });

    await this.localProvider.cancelEvent(input);

    if (
      appointment?.googleEventId &&
      appointment.professional.googleCalendarConnected
    ) {
      if (this.needsReconnect(appointment.professional)) {
        return;
      }
      const calendarId = this.getCalendarId(appointment.professional);
      const sendUpdates = appointment.professional.invitePatientToGoogleEvent
        ? ('all' as const)
        : ('none' as const);
      try {
        const api = await this.runWithWriteTimeout(
          this.apiFactory(appointment.professional),
          'Tempo esgotado ao autenticar no Google Calendar',
        );
        try {
          await this.runWithWriteTimeout(
            api.deleteEvent({
              calendarId,
              eventId: appointment.googleEventId,
              sendUpdates,
            }),
            'Tempo esgotado ao remover evento no Google Calendar',
          );
        } catch (err) {
          const status = getHttpStatusCode(err);
          if (status === 404 || status === 410) {
            if (calendarId !== 'primary') {
              await this.runWithWriteTimeout(
                api.deleteEvent({
                  calendarId: 'primary',
                  eventId: appointment.googleEventId,
                  sendUpdates,
                }),
                'Tempo esgotado ao remover evento no Google Calendar',
              ).catch(() => undefined);
            }
            return;
          }
          throw err;
        }
      } catch (error) {
        const errCode = sanitizeGoogleSyncErrorCode(error);
        if (isGoogleRevokedTokenError(error)) {
          await this.markProfessionalNeedsReconnect(appointment.professional.id, 'invalid_grant');
          return;
        }
        if (!isPermanentGoogleSyncError(error) && this.outbox?.isAvailable()) {
          await this.outbox.enqueue({
            kind: 'GOOGLE_SYNC',
            action: 'google_delete',
            professionalId: appointment.professional.id,
            appointmentId: appointment.id,
            dedupeKey: `gcal:delete:${appointment.id}`,
            payload: {
              appointmentId: appointment.id,
              googleEventId: appointment.googleEventId,
              calendarId,
            },
          });
        }
        this.logger.error(
          {
            appointmentId: appointment.id,
            professionalSlug: appointment.professional.slug,
            errCode,
          },
          'Falha ao remover evento no Google Calendar OAuth durante cancelamento',
        );
      }
    }
  }

  async processOutboxSyncJob(job: OutboxJobRow): Promise<void> {
    const appointmentId = String(job.appointmentId ?? job.payload.appointmentId ?? '');
    if (!appointmentId || !job.professionalId) {
      throw new PermanentOutboxError('missing_appointment_or_professional');
    }

    const professional = await this.prisma.professional.findUnique({
      where: { id: job.professionalId },
    });
    if (!professional || !professional.isActive || !professional.googleCalendarConnected) {
      throw new PermanentOutboxError('google_disconnected');
    }
    if (this.needsReconnect(professional)) {
      await this.updateAppointmentSyncState(appointmentId, 'FAILED', 'invalid_grant');
      throw new PermanentOutboxError('invalid_grant');
    }

    const appt = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, professionalId: professional.id },
      include: {
        patient: { select: { name: true, email: true } },
      },
    });
    if (!appt) {
      throw new PermanentOutboxError('appointment_not_found');
    }

    try {
      const api = await this.runWithWriteTimeout(
        this.apiFactory(professional),
        'Tempo esgotado ao autenticar no Google Calendar',
      );
      const calendarId = String(job.payload.calendarId || this.getCalendarId(professional));

      if (job.action === 'google_create') {
        if (appt.googleEventId) {
          await this.updateAppointmentSyncState(appt.id, 'SYNCED', null);
          return;
        }
        if (appt.status === AppointmentStatus.CANCELLED) {
          await this.updateAppointmentSyncState(appt.id, 'NOT_APPLICABLE', null);
          return;
        }
        const insertPayload = this.buildEventInsertPayload({
          professional,
          patientName: appt.patient?.name ?? 'Paciente',
          patientEmail: appt.patient?.email ?? null,
          startsAt: appt.startsAt,
          endsAt: appt.endsAt,
          modality: appt.modality,
          notes: appt.notes,
        });
        const { eventId, meetingUrl } = await this.runWithWriteTimeout(
          api.insertEvent(insertPayload),
          'Tempo esgotado ao criar evento no Google Calendar',
        );
        await this.updateAppointmentSyncState(appt.id, 'SYNCED', null, {
          googleEventId: eventId,
          meetingUrl,
        });
        this.invalidateFreeBusyCache(professional.id);
        return;
      }

      if (job.action === 'google_update') {
        const eventId = String(job.payload.googleEventId || appt.googleEventId || '');
        if (!eventId) {
          throw new PermanentOutboxError('missing_google_event_id');
        }
        let meetingUrl: string | null | undefined;
        if (typeof api.patchEvent === 'function') {
          const insertPayload = this.buildEventInsertPayload({
            professional,
            patientName: appt.patient?.name ?? 'Paciente',
            patientEmail: appt.patient?.email ?? null,
            startsAt: appt.startsAt,
            endsAt: appt.endsAt,
            modality: appt.modality,
            notes: appt.notes,
          });
          const shouldCreateMeet =
            appt.modality === AppointmentModality.ONLINE &&
            !appt.meetingUrl &&
            Boolean(professional.autoCreateGoogleMeet);
          const patchResult = await this.runWithWriteTimeout(
            api.patchEvent({
              calendarId,
              eventId,
              summary: insertPayload.summary,
              description: insertPayload.description,
              location: insertPayload.location,
              startsAt: appt.startsAt,
              endsAt: appt.endsAt,
              timeZone: professional.timezone,
              sendUpdates: insertPayload.sendUpdates,
              ...(shouldCreateMeet ? { createGoogleMeet: true } : {}),
            }),
            'Tempo esgotado ao atualizar evento no Google Calendar',
          );
          meetingUrl =
            patchResult && typeof patchResult === 'object' ? patchResult.meetingUrl ?? null : undefined;
        }
        await this.updateAppointmentSyncState(
          appt.id,
          'SYNCED',
          null,
          meetingUrl ? { meetingUrl } : undefined,
        );
        this.invalidateFreeBusyCache(professional.id);
        return;
      }

      if (job.action === 'google_delete') {
        const eventId = String(job.payload.googleEventId || appt.googleEventId || '');
        if (!eventId) return;
        const sendUpdates = professional.invitePatientToGoogleEvent
          ? ('all' as const)
          : ('none' as const);
        await this.runWithWriteTimeout(
          api.deleteEvent({ calendarId, eventId, sendUpdates }),
          'Tempo esgotado ao remover evento no Google Calendar',
        );
        this.invalidateFreeBusyCache(professional.id);
        return;
      }

      throw new PermanentOutboxError(`unknown_google_action:${job.action}`);
    } catch (error) {
      if (error instanceof PermanentOutboxError) {
        throw error;
      }
      const errCode = sanitizeGoogleSyncErrorCode(error);
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        await this.updateAppointmentSyncState(appt.id, 'FAILED', 'invalid_grant');
        throw new PermanentOutboxError('invalid_grant');
      }
      if (isPermanentGoogleSyncError(error)) {
        await this.updateAppointmentSyncState(appt.id, 'FAILED', errCode);
        throw new PermanentOutboxError(errCode);
      }
      await this.updateAppointmentSyncState(appt.id, 'PENDING', errCode);
      throw new Error(errCode);
    }
  }

  async enqueueGoogleSync(params: {
    professional: Professional;
    appointmentId: string;
    action: 'google_create' | 'google_update' | 'google_delete';
    googleEventId?: string | null;
  }): Promise<boolean> {
    if (!params.professional.googleCalendarConnected) {
      return false;
    }
    if (this.needsReconnect(params.professional)) {
      if (params.action !== 'google_delete') {
        await this.updateAppointmentSyncState(params.appointmentId, 'FAILED', 'invalid_grant');
      }
      return false;
    }
    if (!this.outbox?.isAvailable()) {
      return false;
    }
    if (params.action !== 'google_delete') {
      await this.updateAppointmentSyncState(params.appointmentId, 'PENDING', null);
    }
    const shortAction =
      params.action === 'google_create'
        ? 'create'
        : params.action === 'google_delete'
          ? 'delete'
          : 'update';
    await this.outbox.enqueue({
      kind: 'GOOGLE_SYNC',
      action: params.action,
      professionalId: params.professional.id,
      appointmentId: params.appointmentId,
      dedupeKey: `gcal:${shortAction}:${params.appointmentId}:${Math.floor(Date.now() / 1000)}`,
      payload: {
        appointmentId: params.appointmentId,
        calendarId: this.getCalendarId(params.professional),
        ...(params.googleEventId ? { googleEventId: params.googleEventId } : {}),
      },
    });
    return true;
  }

  async reconcileUpcomingGoogleEvents(
    professionalId: string,
    options?: { now?: Date; force?: boolean; cooldownMs?: number },
  ): Promise<GoogleReconcileResult> {
    const now = options?.now ?? new Date();
    const cooldownMs = options?.cooldownMs ?? 120_000;
    const nowMs = now.getTime();
    const lastRunMs = this.reconcileLastRunByProf.get(professionalId) ?? 0;

    if (!options?.force && cooldownMs > 0 && lastRunMs > 0 && nowMs - lastRunMs < cooldownMs) {
      const existingConflicts =
        typeof this.prisma.appointment?.count === 'function'
          ? await this.prisma.appointment.count({
              where: {
                professionalId,
                googleConflictType: { not: null },
                status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
              },
            })
          : 0;
      const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - (nowMs - lastRunMs)) / 1000));
      return {
        connected: true,
        checked: 0,
        conflictsFound: existingConflicts,
        cleared: 0,
        skippedCooldown: true,
        retryAfterSeconds,
        needsReconnect: false,
      };
    }

    const professional = await this.prisma.professional.findUnique({
      where: { id: professionalId },
    });
    if (!professional || !professional.isActive || !professional.googleCalendarConnected) {
      return {
        connected: false,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: false,
      };
    }
    if (this.needsReconnect(professional)) {
      return {
        connected: true,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: true,
        error: 'invalid_grant',
      };
    }

    const rangeMin = new Date(nowMs - 60 * 60_000);
    const rangeMax = new Date(nowMs + 7 * 24 * 60 * 60_000);
    const upcoming = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        googleEventId: { not: null },
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
        startsAt: { gte: rangeMin, lte: rangeMax },
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        googleEventId: true,
        googleConflictType: true,
      },
      orderBy: { startsAt: 'asc' },
      take: 100,
    });

    this.reconcileLastRunByProf.set(professionalId, nowMs);

    if (upcoming.length === 0) {
      return {
        connected: true,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: false,
      };
    }

    const calendarId = this.getCalendarId(professional);
    const remoteById = new Map<string, GoogleCalendarEventSnapshot>();

    try {
      const api = await this.runWithWriteTimeout(
        this.apiFactory(professional),
        'Tempo esgotado ao autenticar no Google Calendar',
      );
      if (typeof api.listEvents === 'function') {
        const listed = await this.runWithWriteTimeout(
          api.listEvents({
            calendarId,
            timeMin: new Date(nowMs - 24 * 60 * 60_000),
            timeMax: new Date(nowMs + 8 * 24 * 60 * 60_000),
          }),
          'Tempo esgotado ao consultar eventos no Google Calendar',
        );
        for (const ev of listed) {
          remoteById.set(ev.id, ev);
        }
      }

      if (typeof api.getEvent === 'function') {
        const missingLocal = upcoming
          .filter((a) => a.googleEventId && !remoteById.has(a.googleEventId))
          .slice(0, 15);
        for (const appt of missingLocal) {
          const eventId = appt.googleEventId!;
          const fetched = await this.runWithWriteTimeout(
            api.getEvent({ calendarId, eventId }),
            'Tempo esgotado ao verificar evento no Google Calendar',
          );
          if (fetched) {
            remoteById.set(eventId, fetched);
          } else {
            remoteById.set(eventId, {
              id: eventId,
              status: 'cancelled',
              startsAt: null,
              endsAt: null,
            });
          }
        }
      }
    } catch (error) {
      const errCode = sanitizeGoogleSyncErrorCode(error);
      if (isGoogleRevokedTokenError(error)) {
        await this.markProfessionalNeedsReconnect(professional.id, 'invalid_grant');
        return {
          connected: true,
          checked: 0,
          conflictsFound: 0,
          cleared: 0,
          skippedCooldown: false,
          needsReconnect: true,
          error: 'invalid_grant',
        };
      }
      this.logger.warn?.(
        { professionalSlug: professional.slug, errCode },
        'Falha transitória ao reconciliar eventos do Google Calendar',
      );
      return {
        connected: true,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: false,
        error: errCode,
      };
    }

    let conflictsFound = 0;
    let cleared = 0;
    const DIFF_THRESHOLD_MS = 60_000;

    for (const appt of upcoming) {
      const eventId = appt.googleEventId;
      if (!eventId) continue;
      const remote = remoteById.get(eventId) ?? null;

      if (!remote || remote.status === 'cancelled') {
        await this.prisma.appointment.updateMany({
          where: { id: appt.id, professionalId },
          data: {
            googleConflictType: 'EXTERNAL_CANCELLED',
            googleConflictStartsAt: null,
            googleConflictEndsAt: null,
            googleConflictDetectedAt: now,
          },
        });
        conflictsFound += 1;
        continue;
      }

      if (
        remote.startsAt &&
        remote.endsAt &&
        (Math.abs(remote.startsAt.getTime() - appt.startsAt.getTime()) >= DIFF_THRESHOLD_MS ||
          Math.abs(remote.endsAt.getTime() - appt.endsAt.getTime()) >= DIFF_THRESHOLD_MS)
      ) {
        await this.prisma.appointment.updateMany({
          where: { id: appt.id, professionalId },
          data: {
            googleConflictType: 'EXTERNAL_MOVED',
            googleConflictStartsAt: remote.startsAt,
            googleConflictEndsAt: remote.endsAt,
            googleConflictDetectedAt: now,
          },
        });
        conflictsFound += 1;
        continue;
      }

      if (appt.googleConflictType) {
        await this.prisma.appointment.updateMany({
          where: { id: appt.id, professionalId },
          data: {
            googleConflictType: null,
            googleConflictStartsAt: null,
            googleConflictEndsAt: null,
            googleConflictDetectedAt: null,
          },
        });
        cleared += 1;
      }
    }

    return {
      connected: true,
      checked: upcoming.length,
      conflictsFound,
      cleared,
      skippedCooldown: false,
      needsReconnect: false,
    };
  }

  reconcileUpcomingEvents(
    professionalId: string,
    options?: { now?: Date; force?: boolean; cooldownMs?: number },
  ): Promise<GoogleReconcileResult> {
    return this.reconcileUpcomingGoogleEvents(professionalId, options);
  }
}
