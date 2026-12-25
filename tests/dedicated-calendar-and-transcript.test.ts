import {
  AppointmentModality,
  AppointmentStatus,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  ClinicalCryptoError,
  CLINICAL_CIPHER_PREFIX,
  decryptClinicalText,
  encryptSecret,
  resolveClinicalEncryptionKeys,
  signToken,
} from '../src/lib/crypto';
import { GOOGLE_OAUTH_SCOPES } from '../src/modules/auth/google-oauth.client';
import {
  CreateDedicatedGoogleCalendarInput,
  DEFAULT_DEDICATED_CALENDAR_REMINDERS,
} from '../src/providers/calendar/calendar.provider';
import { LocalCalendarProvider } from '../src/providers/calendar/local-calendar.provider';
import {
  OAuthGoogleCalendarApi,
  OAuthGoogleCalendarProvider,
} from '../src/providers/calendar/oauth-google-calendar.provider';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'http://127.0.0.1:3010',
    GOOGLE_OAUTH_CLIENT_ID: 'client-id.apps.googleusercontent.com',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_ENC_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Dra. Camila Costa',
    slug: 'dra-camila',
    email: 'camila@exemplo.com',
    googleSub: 'sub-camila',
    avatarUrl: null,
    crp: '06/12345',
    whatsappInstance: null,
    phone: '5511988887777',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'GOOGLE',
    googleCalendarId: 'primary',
    googleAccessTokenEnc: encryptSecret('access-1', TEST_ENC_KEY),
    googleRefreshTokenEnc: encryptSecret('refresh-1', TEST_ENC_KEY),
    googleTokenExpiresAt: new Date(Date.now() + 3600_000),
    googleCalendarConnected: true,
    autoCreateGoogleMeet: true,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 100',
    defaultSessionPriceCents: 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Dedicated Google Calendar & Encrypted Session Transcripts', () => {
  it('requests full Google Calendar scope for secondary calendar creation', () => {
    expect(GOOGLE_OAUTH_SCOPES).toContain(
      'https://www.googleapis.com/auth/calendar',
    );
  });

  it('creates dedicated secondary Google calendar with color/reminders, isolates per professional_id, and handles 403 insufficient scope gracefully', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
      googleCalendarId: 'primary',
      googleCalendarReminders: null,
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-bruna',
      googleCalendarId: 'primary',
      googleCalendarReminders: null,
    });

    const profMap = new Map<string, Professional>([
      [profA.id, profA],
      [profB.id, profB],
    ]);

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) => {
            return where.id ? (profMap.get(where.id) ?? null) : null;
          }),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id: string } }) => {
            return profMap.get(where.id) ?? null;
          }),
        update: vi
          .fn()
          .mockImplementation(
            async ({
              where,
              data,
            }: {
              where: { id: string };
              data: Partial<Professional>;
            }) => {
              const current = profMap.get(where.id)!;
              const next = { ...current, ...data, updatedAt: new Date() };
              profMap.set(where.id, next);
              return next;
            },
          ),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const dedicatedInputs: Array<{
      pid: string;
      input: CreateDedicatedGoogleCalendarInput;
    }> = [];
    const insertCalls: Array<{
      calendarId: string;
      visibility?: string;
      reminders?: unknown;
    }> = [];
    let simulateInsufficientScopeForB = false;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async (prof): Promise<OAuthGoogleCalendarApi> => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: vi.fn().mockImplementation(async (params) => {
          insertCalls.push({
            calendarId: params.calendarId,
            visibility: params.visibility,
            reminders: params.reminders,
          });
          return { eventId: 'evt-dedicated-1', meetingUrl: null };
        }),
        deleteEvent: vi.fn().mockResolvedValue(undefined),
        listCalendars: vi.fn().mockResolvedValue([
          {
            id: 'primary',
            summary: 'Agenda Principal',
            primary: true,
            backgroundColor: '#039be5',
            accessRole: 'owner',
          },
        ]),
        createDedicatedCalendar: vi
          .fn()
          .mockImplementation(async (input: CreateDedicatedGoogleCalendarInput) => {
            if (prof.id === profB.id && simulateInsufficientScopeForB) {
              const err = Object.assign(
                new Error('Request had insufficient authentication scopes.'),
                { code: 403 },
              );
              throw err;
            }
            dedicatedInputs.push({ pid: prof.id, input });
            return {
              id: `dedicated-${prof.id.slice(0, 4)}@group.calendar.google.com`,
              summary: input.summary,
              primary: false,
              backgroundColor: input.backgroundColor ?? null,
              accessRole: 'owner' as const,
            };
          }),
      }),
    });

    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Unauthenticated request blocked
    const unauth = await app.inject({
      method: 'POST',
      url: '/api/panel/google-calendar/create-dedicated',
      payload: { name: 'Pacientes', backgroundColor: '#1f6f5b' },
    });
    expect(unauth.statusCode).toBe(401);

    // 2. Prof A creates dedicated calendar with custom name & color
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/panel/google-calendar/create-dedicated',
      headers: { cookie: cookieA },
      payload: {
        name: 'Consultório Pacientes',
        backgroundColor: '#7c3aed',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const body = createRes.json();
    expect(body.calendar).toEqual({
      id: 'dedicated-aaaa@group.calendar.google.com',
      summary: 'Consultório Pacientes',
      primary: false,
      backgroundColor: '#7c3aed',
      accessRole: 'owner',
    });
    expect(body.selectedCalendarId).toBe(
      'dedicated-aaaa@group.calendar.google.com',
    );
    expect(body.profile.googleCalendarReminders).toEqual({
      useDefault: false,
      overrides: DEFAULT_DEDICATED_CALENDAR_REMINDERS,
    });
    expect(dedicatedInputs[0]?.input).toMatchObject({
      summary: 'Consultório Pacientes',
      timeZone: 'America/Sao_Paulo',
      backgroundColor: '#7c3aed',
      defaultReminders: [
        { method: 'popup', minutes: 30 },
        { method: 'popup', minutes: 10 },
      ],
    });

    // Tenant isolation: Prof B stays on 'primary'
    expect(profMap.get(profA.id)?.googleCalendarId).toBe(
      'dedicated-aaaa@group.calendar.google.com',
    );
    expect(profMap.get(profB.id)?.googleCalendarId).toBe('primary');

    // 3. Events inserted via OAuthGoogleCalendarProvider for Prof A use new calendar, private visibility, and 30/10 min reminders
    const oauthProvider = new OAuthGoogleCalendarProvider(
      prisma,
      new LocalCalendarProvider(prisma),
      async (prof) => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: vi.fn().mockImplementation(async (params) => {
          insertCalls.push({
            calendarId: params.calendarId,
            visibility: params.visibility,
            reminders: params.reminders,
          });
          return { eventId: 'evt-priv-1', meetingUrl: null };
        }),
        deleteEvent: vi.fn(),
      }),
      { warn: vi.fn(), error: vi.fn() },
    );

    const updatedProfA = profMap.get(profA.id)!;
    const localCreateSpy = vi
      .spyOn(LocalCalendarProvider.prototype, 'createEvent')
      .mockResolvedValue({
        appointmentId: 'appt-dedicated-1',
        googleEventId: null,
        startsAt: DateTime.fromISO('2026-12-20T10:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO('2026-12-20T10:50:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
      });
    const apptUpdateMock = vi.fn().mockResolvedValue({});
    (prisma.appointment as unknown as { update: typeof apptUpdateMock }).update =
      apptUpdateMock;

    await oauthProvider.createEvent({
      professionalId: updatedProfA.id,
      patientId: 'pat-1',
      patientName: 'Paciente Teste',
      startsAt: DateTime.fromISO('2026-12-20T10:00:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-20T10:50:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      bypassScheduleRules: true,
    });
    localCreateSpy.mockRestore();

    expect(insertCalls[0]).toEqual({
      calendarId: 'dedicated-aaaa@group.calendar.google.com',
      visibility: 'private',
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'popup', minutes: 10 },
        ],
      },
    });

    // 4. Insufficient OAuth scope returns clear Portuguese 403 instructing reconnect without mutating googleCalendarId
    simulateInsufficientScopeForB = true;
    const scopeFailRes = await app.inject({
      method: 'POST',
      url: '/api/panel/google-calendar/create-dedicated',
      headers: { cookie: cookieB },
      payload: {},
    });
    expect(scopeFailRes.statusCode).toBe(403);
    expect(scopeFailRes.json().error).toContain('Reconectar');
    expect(profMap.get(profB.id)?.googleCalendarId).toBe('primary');
  });

  it('encrypts/decrypts appointment sessionTranscript with enc:v1: and professionalId AAD, enforces multi-tenant isolation, and omits plaintext from list endpoints', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-bruna',
    });

    const patientA = {
      id: 'pat-a-1111-4111-8111-111111111111',
      professionalId: profA.id,
      name: 'Lucas Ferreira',
      phone: '5511977776666',
      email: 'lucas@exemplo.com',
      cpf: null,
    };

    const apptA: {
      id: string;
      professionalId: string;
      patientId: string;
      startsAt: Date;
      endsAt: Date;
      status: AppointmentStatus;
      modality: AppointmentModality;
      googleEventId: string | null;
      meetingUrl: string | null;
      notes: string | null;
      sessionTranscript: string | null;
      rejectionReason: string | null;
      priceCents: number | null;
      paymentStatus: string;
      paymentMethod: string | null;
      paidAt: Date | null;
      paymentNotes: string | null;
      lgpdConsentAt: Date | null;
      patient: typeof patientA;
    } = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      professionalId: profA.id,
      patientId: patientA.id,
      startsAt: DateTime.fromISO('2026-12-18T14:00:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-18T14:50:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      googleEventId: null,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      notes: null,
      sessionTranscript: null,
      rejectionReason: null,
      priceCents: 20000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      lgpdConsentAt: new Date(),
      patient: patientA,
    };

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) => {
            if (where.id === profA.id) return profA;
            if (where.id === profB.id) return profB;
            return null;
          }),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id: string } }) => {
            if (where.id === profA.id) return profA;
            if (where.id === profB.id) return profB;
            return null;
          }),
      },
      appointment: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { id?: string; professionalId?: string };
            }) => {
              if (
                where.id === apptA.id &&
                where.professionalId === apptA.professionalId
              ) {
                return apptA;
              }
              return null;
            },
          ),
        findMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { professionalId?: string };
            }) => {
              return where.professionalId === apptA.professionalId ? [apptA] : [];
            },
          ),
        updateMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
              data,
            }: {
              where: { id?: string; professionalId?: string };
              data: { sessionTranscript?: string | null };
            }) => {
              if (
                where.id === apptA.id &&
                where.professionalId === apptA.professionalId
              ) {
                if ('sessionTranscript' in data) {
                  apptA.sessionTranscript = data.sessionTranscript ?? null;
                }
                return { count: 1 };
              }
              return { count: 0 };
            },
          ),
      },
      clinicalEvolution: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const secretTranscript =
      'Paciente relatou insônia recorrente e melhora após técnicas de respiração.';

    // 1. Prof B cannot read or modify Prof A's transcript
    const forbiddenWrite = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptA.id}/transcript`,
      headers: { cookie: cookieB },
      payload: { sessionTranscript: 'Tentativa indevida' },
    });
    expect(forbiddenWrite.statusCode).toBe(404);
    expect(apptA.sessionTranscript).toBeNull();

    const forbiddenRead = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptA.id}`,
      headers: { cookie: cookieB },
    });
    expect(forbiddenRead.statusCode).toBe(404);

    // 2. Prof A saves transcript -> encrypted at rest with enc:v1: and AAD=profA.id
    const saveRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptA.id}/transcript`,
      headers: { cookie: cookieA },
      payload: { sessionTranscript: secretTranscript },
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.headers['cache-control']).toBe('no-store');
    expect(saveRes.json()).toEqual({
      id: apptA.id,
      hasTranscript: true,
      sessionTranscript: secretTranscript,
    });

    expect(apptA.sessionTranscript).not.toBeNull();
    expect(apptA.sessionTranscript!.startsWith(CLINICAL_CIPHER_PREFIX)).toBe(
      true,
    );
    expect(apptA.sessionTranscript).not.toContain('insônia');

    const keys = resolveClinicalEncryptionKeys(makeEnv());
    expect(
      decryptClinicalText(apptA.sessionTranscript!, keys.primaryKey, {
        aad: profA.id,
        fallbackKeys: keys.fallbackKeys,
      }),
    ).toBe(secretTranscript);
    expect(() =>
      decryptClinicalText(apptA.sessionTranscript!, keys.primaryKey, {
        aad: profB.id,
        fallbackKeys: keys.fallbackKeys,
      }),
    ).toThrow(ClinicalCryptoError);

    // 3. Appointment detail returns decrypted transcript only for Prof A
    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptA.id}`,
      headers: { cookie: cookieA },
    });
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.headers['cache-control']).toBe('no-store');
    expect(detailRes.json().sessionTranscript).toBe(secretTranscript);
    expect(detailRes.json().appointment.hasTranscript).toBe(true);

    // 4. Appointments listing exposes hasTranscript boolean without leaking transcript text
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/panel/appointments',
      headers: { cookie: cookieA },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().appointments[0]?.hasTranscript).toBe(true);
    expect(listRes.json().appointments[0]?.sessionTranscript).toBeUndefined();
  });

  it('renders /painel with dedicated Google calendar creation UI, collapsible transcript controls with Privacy Blur, zero emojis, valid JS, and matching DOM IDs', async () => {
    const prof = makeProfessional();
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const res = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    const html = res.body;

    const appJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=17' });
    expect(appJsRes.statusCode).toBe(200);
    const appJs = appJsRes.body;

    // Dedicated calendar UI
    expect(html).toContain('id="cfg-gcal-create-dedicated-btn"');
    expect(html).toContain('id="cfg-gcal-new-name"');
    expect(html).toContain('id="cfg-gcal-dedicated-msg"');
    expect(html).toContain('color-swatch');
    expect(appJs).toContain('/api/panel/google-calendar/create-dedicated');

    // Collapsible transcript section + Privacy Mode blur
    expect(html).toContain('Transcrição / Conteúdo da sessão');
    expect(html).toContain('id="ad-transcript-toggle"');
    expect(html).toContain('id="ad-transcript-badge"');
    expect(html).toContain('id="ad-transcript-panel"');
    expect(html).toContain('id="ad-transcript-upload-btn"');
    expect(html).toContain('id="ad-transcript-file"');
    expect(html).toContain('id="ad-transcript-input"');
    expect(html).toContain('ad-transcript-textarea privacy-blur');
    expect(html).toContain('id="ad-transcript-save-btn"');
    expect(html).toContain('id="ad-transcript-to-evo-btn"');
    expect(appJs).toContain('/transcript');

    // Zero decorative emojis
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(appJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const scripts = Array.from(
      html.matchAll(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/g),
    ).map((m) => m[1]!);
    expect(scripts.length).toBeGreaterThan(0);
    for (const scriptContent of [...scripts, appJs]) {
      expect(() => new Function(scriptContent)).not.toThrow();
    }

    const idsInHtml = new Set(
      Array.from(html.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]!),
    );
    const referencedIds = Array.from(
      appJs.matchAll(/document\.getElementById\('([^']+)'\)/g),
    ).map((m) => m[1]!);
    expect(referencedIds.length).toBeGreaterThan(0);
    for (const id of referencedIds) {
      expect(idsInHtml.has(id)).toBe(true);
    }
  });

  it('updates calendar color via PATCH /api/panel/google-calendar/color with contrast and isolates per professional_id', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
      googleCalendarId: 'cal-a@group.calendar.google.com',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-bruna',
      googleCalendarId: 'cal-b@group.calendar.google.com',
    });

    const profMap = new Map<string, Professional>([
      [profA.id, profA],
      [profB.id, profB],
    ]);
    const colorPatchCalls: Array<{
      pid: string;
      calendarId: string;
      backgroundColor: string;
      foregroundColor?: string;
    }> = [];

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id ? (profMap.get(where.id) ?? null) : null,
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id: string } }) =>
            profMap.get(where.id) ?? null,
          ),
      },
      availabilityRule: { findMany: vi.fn().mockResolvedValue([]) },
      availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async (prof): Promise<OAuthGoogleCalendarApi> => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: vi.fn().mockResolvedValue({ eventId: 'evt-1', meetingUrl: null }),
        deleteEvent: vi.fn().mockResolvedValue(undefined),
        listCalendars: vi.fn().mockResolvedValue([
          {
            id: prof.googleCalendarId!,
            summary: `Agenda ${prof.slug}`,
            primary: false,
            backgroundColor: '#134a31',
            accessRole: 'owner',
          },
        ]),
        updateCalendarColor: vi.fn().mockImplementation(async (input) => {
          if (input.calendarId === 'missing@group.calendar.google.com') {
            const err = Object.assign(new Error('Not Found'), { code: 404 });
            throw err;
          }
          colorPatchCalls.push({
            pid: prof.id,
            calendarId: input.calendarId,
            backgroundColor: input.backgroundColor,
            foregroundColor: input.foregroundColor,
          });
          return {
            id: input.calendarId,
            summary: `Agenda ${prof.slug}`,
            primary: false,
            backgroundColor: input.backgroundColor,
            accessRole: 'owner' as const,
          };
        }),
      }),
    });

    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const invalidRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/google-calendar/color',
      headers: { cookie: cookieA },
      payload: { backgroundColor: 'not-a-color' },
    });
    expect(invalidRes.statusCode).toBe(400);

    const okRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/google-calendar/color',
      headers: { cookie: cookieA },
      payload: { backgroundColor: '#2563eb' },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json()).toMatchObject({
      selectedCalendarId: 'cal-a@group.calendar.google.com',
      calendar: {
        id: 'cal-a@group.calendar.google.com',
        backgroundColor: '#2563eb',
      },
    });
    expect(colorPatchCalls).toEqual([
      {
        pid: profA.id,
        calendarId: 'cal-a@group.calendar.google.com',
        backgroundColor: '#2563eb',
        foregroundColor: '#ffffff',
      },
    ]);

    // 404 from Google Calendar returns clear message and marks calendar missing ONLY for caller tenant
    const notFoundRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/google-calendar/color',
      headers: { cookie: cookieB },
      payload: {
        calendarId: 'missing@group.calendar.google.com',
        backgroundColor: '#7c3aed',
      },
    });
    expect(notFoundRes.statusCode).toBe(404);
    expect(notFoundRes.json().error).toContain('excluída');
  });

  it('detects deleted Google calendar in GET /api/panel/google-calendars and on 404/410 sync while preserving local bookings', async () => {
    const profDeleted = makeProfessional({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      slug: 'prof-deleted',
      googleCalendarId: 'deleted-cal@group.calendar.google.com',
    });
    const profHealthy = makeProfessional({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      slug: 'prof-healthy',
      email: 'healthy@exemplo.com',
      googleSub: 'sub-healthy',
      googleCalendarId: 'primary',
    });

    const profMap = new Map<string, Professional>([
      [profDeleted.id, profDeleted],
      [profHealthy.id, profHealthy],
    ]);

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id ? (profMap.get(where.id) ?? null) : null,
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id: string } }) =>
            profMap.get(where.id) ?? null,
          ),
        update: vi
          .fn()
          .mockImplementation(
            async ({ where, data }: { where: { id: string }; data: Partial<Professional> }) => {
              const cur = profMap.get(where.id)!;
              const next = { ...cur, ...data };
              profMap.set(where.id, next);
              return next;
            },
          ),
      },
      availabilityRule: { findMany: vi.fn().mockResolvedValue([]) },
      availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async (): Promise<OAuthGoogleCalendarApi> => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: vi.fn().mockResolvedValue({ eventId: 'evt-1', meetingUrl: null }),
        deleteEvent: vi.fn().mockResolvedValue(undefined),
        listCalendars: vi.fn().mockResolvedValue([
          {
            id: 'primary',
            summary: 'Agenda Principal',
            primary: true,
            backgroundColor: '#039be5',
            accessRole: 'owner',
          },
        ]),
      }),
    });

    const cookieDeleted = `agenda_session=${signToken({ pid: profDeleted.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieHealthy = `agenda_session=${signToken({ pid: profHealthy.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const resDeleted = await app.inject({
      method: 'GET',
      url: '/api/panel/google-calendars',
      headers: { cookie: cookieDeleted },
    });
    expect(resDeleted.statusCode).toBe(200);
    expect(resDeleted.json()).toMatchObject({
      connected: true,
      selectedCalendarId: 'deleted-cal@group.calendar.google.com',
      selectedCalendarMissing: true,
      missingCalendarId: 'deleted-cal@group.calendar.google.com',
      syncPaused: true,
      calendars: [
        {
          id: 'primary',
          summary: 'Agenda Principal',
          primary: true,
        },
      ],
    });

    // Tenant isolation: Prof Healthy stays healthy
    const resHealthy = await app.inject({
      method: 'GET',
      url: '/api/panel/google-calendars',
      headers: { cookie: cookieHealthy },
    });
    expect(resHealthy.statusCode).toBe(200);
    expect(resHealthy.json().selectedCalendarMissing).toBe(false);

    // Anti-duplication: dedicated calendar receives exactly 1 insertEvent, NEVER 'primary', and NEVER self email in attendees
    const dedProf = makeProfessional({
      googleCalendarId: 'cal-consultorio@group.calendar.google.com',
      email: 'dra.ana@gmail.com',
      publicEmail: 'contato@ana.psi.br',
      invitePatientToGoogleEvent: true,
    });
    const dedInsertMock = vi.fn().mockResolvedValue({
      eventId: 'evt-ded-unique-1',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
    });
    const dedPrisma: any = {
      ...prisma,
      professional: {
        findUnique: vi.fn().mockResolvedValue(dedProf),
      },
      appointment: {
        update: vi.fn().mockResolvedValue({ id: 'appt-ded-1' }),
        findUnique: vi.fn().mockResolvedValue({
          googleEventId: 'evt-ded-unique-1',
          meetingUrl: 'https://meet.google.com/abc-defg-hij',
        }),
      },
    };
    const dedProvider = new OAuthGoogleCalendarProvider(
      dedPrisma,
      new LocalCalendarProvider(dedPrisma),
      async () => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: dedInsertMock,
        deleteEvent: vi.fn(),
      }),
      { warn: vi.fn(), error: vi.fn() },
    );
    const dedLocalSpy = vi
      .spyOn(LocalCalendarProvider.prototype, 'createEvent')
      .mockResolvedValue({
        appointmentId: 'appt-ded-1',
        googleEventId: null,
        startsAt: DateTime.fromISO('2026-12-23T14:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
        endsAt: DateTime.fromISO('2026-12-23T14:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      });

    await dedProvider.createEvent({
      professionalId: dedProf.id,
      patientId: 'pat-1',
      patientName: 'Paciente Teste',
      patientEmail: 'paciente@exemplo.com',
      startsAt: DateTime.fromISO('2026-12-23T14:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-23T14:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      modality: AppointmentModality.ONLINE,
      bypassScheduleRules: true,
    });
    expect(dedInsertMock).toHaveBeenCalledTimes(1);
    const firstCallArg = dedInsertMock.mock.calls[0]![0];
    expect(firstCallArg.calendarId).toBe('cal-consultorio@group.calendar.google.com');
    expect(firstCallArg.attendees).toEqual([
      { email: 'paciente@exemplo.com', displayName: 'Paciente Teste' },
    ]);
    expect(JSON.stringify(firstCallArg.attendees)).not.toContain('dra.ana@gmail.com');
    expect(JSON.stringify(firstCallArg.attendees)).not.toContain('cal-consultorio@group.calendar.google.com');

    // If patientEmail matches professional's own email, attendees MUST be omitted so Google never mirrors to primary
    dedInsertMock.mockClear();
    await dedProvider.createEvent({
      professionalId: dedProf.id,
      patientId: 'pat-self',
      patientName: 'Auto Teste',
      patientEmail: 'dra.ana@gmail.com',
      startsAt: DateTime.fromISO('2026-12-24T14:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-24T14:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      modality: AppointmentModality.ONLINE,
      bypassScheduleRules: true,
    });
    expect(dedInsertMock).toHaveBeenCalledTimes(1);
    expect(dedInsertMock.mock.calls[0]![0].attendees).toBeUndefined();
    expect(dedInsertMock.mock.calls[0]![0].sendUpdates).toBe('none');

    // syncApprovedEvent must NOT insert a duplicate when googleEventId already exists
    dedInsertMock.mockClear();
    const skippedSync = await dedProvider.syncApprovedEvent({
      professionalId: dedProf.id,
      appointmentId: 'appt-ded-1',
      patientName: 'Paciente Teste',
      patientEmail: 'paciente@exemplo.com',
      startsAt: DateTime.fromISO('2026-12-23T14:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-23T14:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
    });
    expect(skippedSync.googleEventId).toBe('evt-ded-unique-1');
    expect(dedInsertMock).not.toHaveBeenCalled();
    dedLocalSpy.mockRestore();

    // OAuthGoogleCalendarProvider marks calendar missing on 404 insertEvent without rolling back local appointment
    const oauthProvider = new OAuthGoogleCalendarProvider(
      prisma,
      new LocalCalendarProvider(prisma),
      async () => ({
        queryFreeBusy: vi.fn().mockResolvedValue([]),
        insertEvent: vi.fn().mockRejectedValue(Object.assign(new Error('Not Found'), { code: 404 })),
        deleteEvent: vi.fn(),
      }),
      { warn: vi.fn(), error: vi.fn() },
    );

    const localCreateSpy = vi
      .spyOn(LocalCalendarProvider.prototype, 'createEvent')
      .mockResolvedValue({
        appointmentId: 'appt-local-kept',
        googleEventId: null,
        startsAt: DateTime.fromISO('2026-12-22T10:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO('2026-12-22T10:50:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
      });

    const created = await oauthProvider.createEvent({
      professionalId: profDeleted.id,
      patientId: 'pat-1',
      patientName: 'Paciente Preservado',
      startsAt: DateTime.fromISO('2026-12-22T10:00:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-22T10:50:00', {
        zone: 'America/Sao_Paulo',
      }).toJSDate(),
      bypassScheduleRules: true,
    });
    localCreateSpy.mockRestore();

    expect(created.appointmentId).toBe('appt-local-kept');
    expect(created.googleEventId).toBeNull();
    expect(oauthProvider.getMissingCalendarId(profDeleted.id)).toBe(
      'deleted-cal@group.calendar.google.com',
    );
    expect(oauthProvider.getMissingCalendarId(profHealthy.id)).toBeNull();
  });
});
