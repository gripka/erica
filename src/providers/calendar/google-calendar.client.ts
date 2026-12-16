import { calendar_v3, google } from 'googleapis';
import { resolveGoogleCalendarForegroundColor } from './calendar.provider';

export interface GoogleBusyInterval {
  start: Date;
  end: Date;
}

export interface GoogleCalendarClient {
  queryFreeBusy(params: {
    calendarId: string;
    timeMin: Date;
    timeMax: Date;
    timeZone: string;
  }): Promise<GoogleBusyInterval[]>;

  insertEvent(params: {
    calendarId: string;
    summary: string;
    startsAt: Date;
    endsAt: Date;
    timeZone: string;
  }): Promise<{ eventId: string }>;

  deleteEvent(params: {
    calendarId: string;
    eventId: string;
  }): Promise<void>;

  updateCalendarColor?(params: {
    calendarId: string;
    backgroundColor: string;
    foregroundColor?: string;
  }): Promise<{ id: string; summary: string; backgroundColor: string | null }>;
}

export class GoogleCalendarNotFoundError extends Error {
  readonly calendarId: string;

  constructor(
    calendarId: string,
    message = 'A agenda vinculada não foi encontrada no Google Calendar.',
  ) {
    super(message);
    this.name = 'GoogleCalendarNotFoundError';
    this.calendarId = calendarId;
  }
}

export function isGoogleNotFoundError(error: unknown): boolean {
  const status = getHttpStatusCode(error);
  return status === 404 || status === 410;
}

export interface GoogleServiceAccountConfig {
  keyFile?: string;
  clientEmail?: string;
  privateKey?: string;
}

function getHttpStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const err = error as { code?: unknown; status?: unknown; response?: { status?: unknown } };
  if (typeof err.code === 'number') return err.code;
  if (typeof err.status === 'number') return err.status;
  if (typeof err.response?.status === 'number') return err.response.status;
  return undefined;
}

export class GoogleApisCalendarClient implements GoogleCalendarClient {
  private readonly calendar: calendar_v3.Calendar;

  constructor(config: GoogleServiceAccountConfig) {
    const scopes = ['https://www.googleapis.com/auth/calendar'];

    const auth = config.keyFile
      ? new google.auth.GoogleAuth({
          keyFile: config.keyFile,
          scopes,
        })
      : new google.auth.GoogleAuth({
          credentials: {
            client_email: config.clientEmail,
            private_key: config.privateKey?.replace(/\\n/g, '\n'),
          },
          scopes,
        });

    this.calendar = google.calendar({
      version: 'v3',
      auth,
    });
  }

  async queryFreeBusy(params: {
    calendarId: string;
    timeMin: Date;
    timeMax: Date;
    timeZone: string;
  }): Promise<GoogleBusyInterval[]> {
    const response = await this.calendar.freebusy.query({
      requestBody: {
        timeMin: params.timeMin.toISOString(),
        timeMax: params.timeMax.toISOString(),
        timeZone: params.timeZone,
        items: [{ id: params.calendarId }],
      },
    });

    const calendarEntry = response.data.calendars?.[params.calendarId];
    const hasMissingError = (calendarEntry?.errors ?? []).some(
      (item) => item?.reason === 'notFound' || item?.reason === 'deleted',
    );
    if (hasMissingError && params.calendarId !== 'primary') {
      throw new GoogleCalendarNotFoundError(params.calendarId);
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
  }

  async insertEvent(params: {
    calendarId: string;
    summary: string;
    startsAt: Date;
    endsAt: Date;
    timeZone: string;
  }): Promise<{ eventId: string }> {
    const response = await this.calendar.events.insert({
      calendarId: params.calendarId,
      sendUpdates: 'none',
      requestBody: {
        summary: params.summary,
        start: {
          dateTime: params.startsAt.toISOString(),
          timeZone: params.timeZone,
        },
        end: {
          dateTime: params.endsAt.toISOString(),
          timeZone: params.timeZone,
        },
      },
    });

    const eventId = response.data.id;
    if (!eventId) {
      throw new Error('Google Calendar não retornou o ID do evento criado.');
    }

    return { eventId };
  }

  async deleteEvent(params: {
    calendarId: string;
    eventId: string;
  }): Promise<void> {
    try {
      await this.calendar.events.delete({
        calendarId: params.calendarId,
        eventId: params.eventId,
        sendUpdates: 'none',
      });
    } catch (error) {
      const status = getHttpStatusCode(error);
      if (status === 404 || status === 410) {
        return;
      }
      throw error;
    }
  }

  async updateCalendarColor(params: {
    calendarId: string;
    backgroundColor: string;
    foregroundColor?: string;
  }): Promise<{ id: string; summary: string; backgroundColor: string | null }> {
    try {
      const patched = await this.calendar.calendarList.patch({
        calendarId: params.calendarId,
        colorRgbFormat: true,
        requestBody: {
          backgroundColor: params.backgroundColor,
          foregroundColor:
            params.foregroundColor ??
            resolveGoogleCalendarForegroundColor(params.backgroundColor),
        },
      });
      return {
        id: patched.data.id || params.calendarId,
        summary: patched.data.summary || params.calendarId,
        backgroundColor: patched.data.backgroundColor ?? params.backgroundColor,
      };
    } catch (error) {
      if (isGoogleNotFoundError(error)) {
        throw new GoogleCalendarNotFoundError(params.calendarId);
      }
      throw error;
    }
  }
}
