import { PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { isSecureCookieEnv } from '../src/lib/cookies';
import {
  decryptSecret,
  encryptSecret,
  signToken,
  verifySignedToken,
} from '../src/lib/crypto';
import {
  formatTimeForMode,
  parseStrictTimeInput,
  splitTimeForInput,
} from '../src/lib/time-format';
import {
  buildReceitaSaudePdf,
  RECEITA_SAUDE_DISCLAIMER,
  RECEITA_SAUDE_DISCLAIMER_LINE_1,
  RECEITA_SAUDE_DISCLAIMER_LINE_2,
} from '../src/modules/finance/receita-saude-pdf';
import { computeBrazilNationalHolidaysFallback } from '../src/services/holidays.service';
import {
  AuthService,
  hashSessionToken,
  maskIpAddress,
  parseDeviceLabel,
  SESSION_IDLE_TTL_SECONDS,
  SESSION_LAST_SEEN_THROTTLE_MS,
  SESSION_TTL_SECONDS,
} from '../src/modules/auth/auth.service';
import { GoogleOAuthClient } from '../src/modules/auth/google-oauth.client';
import { LocalCalendarProvider } from '../src/providers/calendar/local-calendar.provider';
import {
  isGoogleFamilyCalendar,
  OAuthGoogleCalendarApi,
  OAuthGoogleCalendarProvider,
} from '../src/providers/calendar/oauth-google-calendar.provider';
import { HolidaysService } from '../src/services/holidays.service';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Dra. Camila Costa',
    slug: 'dra-camila-costa',
    email: 'camila@exemplo.com',
    googleSub: 'google-sub-camila',
    avatarUrl: 'https://example.com/camila.jpg',
    crp: '06/99999',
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
    googleRefreshTokenEnc: encryptSecret('refresh-initial', TEST_ENC_KEY),
    googleTokenExpiresAt: new Date(Date.now() + 3600_000),
    googleCalendarConnected: true,
    autoCreateGoogleMeet: true,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: true,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua das Flores, 100 - Centro',
    defaultSessionPriceCents: null,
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

function makeEnv(overrides: Record<string, string> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    ENABLE_DEV_ROUTES: 'false',
    APP_BASE_URL: 'https://agenda.ngtserver.com.br',
    GOOGLE_OAUTH_CLIENT_ID: 'client-id.apps.googleusercontent.com',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_ENC_KEY,
    ...overrides,
  });
}

describe('Crypto & Cookie Security Helpers', () => {
  it('encrypts and decrypts OAuth tokens using AES-256-GCM and rejects tampering', () => {
    const encrypted = encryptSecret('my-refresh-token-123', TEST_ENC_KEY);
    expect(encrypted).toMatch(/^v1\./);
    expect(encrypted).not.toContain('my-refresh-token-123');
    expect(decryptSecret(encrypted, TEST_ENC_KEY)).toBe('my-refresh-token-123');

    const tampered = `${encrypted.slice(0, -2)}xx`;
    expect(() => decryptSecret(tampered, TEST_ENC_KEY)).toThrow();
  });

  it('signs and verifies session tokens and rejects expired or tampered tokens', () => {
    const valid = signToken(
      { pid: 'prof-1', exp: Date.now() + 60_000 },
      TEST_SESSION_SECRET,
    );
    expect(verifySignedToken<{ pid: string }>(valid, TEST_SESSION_SECRET)?.pid).toBe(
      'prof-1',
    );

    const expired = signToken(
      { pid: 'prof-1', exp: Date.now() - 1000 },
      TEST_SESSION_SECRET,
    );
    expect(verifySignedToken(expired, TEST_SESSION_SECRET)).toBeNull();
    expect(verifySignedToken(`${valid}tamper`, TEST_SESSION_SECRET)).toBeNull();
  });

  it('sets Secure cookie flag based on NODE_ENV=production or https APP_BASE_URL', () => {
    expect(
      isSecureCookieEnv({
        NODE_ENV: 'production',
        APP_BASE_URL: 'http://127.0.0.1:3010',
      }),
    ).toBe(true);
    expect(
      isSecureCookieEnv({
        NODE_ENV: 'test',
        APP_BASE_URL: 'https://agenda.ngtserver.com.br',
      }),
    ).toBe(true);
    expect(
      isSecureCookieEnv({
        NODE_ENV: 'development',
        APP_BASE_URL: 'http://127.0.0.1:3010',
      }),
    ).toBe(false);
  });
});

describe('Google OAuth Login & Refresh Token Preservation', () => {
  it('creates professional on first login, preserves existing refresh token when omitted on relogin, and sets Secure HttpOnly cookie', async () => {
    let savedProfessional: Professional | null = null;
    const createdRules: unknown[] = [];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async () => savedProfessional),
        findUnique: vi.fn().mockImplementation(async (args: { where: { id?: string; slug?: string } }) => {
          if (args.where.slug && savedProfessional?.slug === args.where.slug) {
            return savedProfessional;
          }
          if (args.where.id && savedProfessional?.id === args.where.id) {
            return savedProfessional;
          }
          return null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          savedProfessional = makeProfessional({
            ...data,
            id: '22222222-2222-4222-8222-222222222222',
          } as Partial<Professional>);
          return savedProfessional;
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          savedProfessional = {
            ...savedProfessional!,
            ...data,
          } as Professional;
          return savedProfessional;
        }),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(createdRules.length),
        createMany: vi.fn().mockImplementation(async ({ data }: { data: unknown[] }) => {
          createdRules.push(...data);
          return { count: data.length };
        }),
      },
    } as unknown as PrismaClient;

    let returnRefreshToken: string | undefined = 'initial-refresh-token';
    const oauthClient: GoogleOAuthClient = {
      generateAuthUrl: (state) =>
        `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
      exchangeCode: vi.fn().mockImplementation(async () => ({
        accessToken: 'access-token-new',
        refreshToken: returnRefreshToken,
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: 'sub-erica',
          email: 'erica@clinica.com',
          emailVerified: true,
          name: 'Dra. Érica Oliveira',
          avatarUrl: 'https://example.com/erica.png',
        },
      })),
    };

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      googleOAuthClient: oauthClient,
    });

    const startRes = await app.inject({ method: 'GET', url: '/auth/google' });
    expect(startRes.statusCode).toBe(302);
    const location = startRes.headers.location!;
    const state = new URL(location).searchParams.get('state')!;
    const stateCookieHeader = startRes.headers['set-cookie'] as string;
    expect(stateCookieHeader).toContain('HttpOnly');
    expect(stateCookieHeader).toContain('Secure');
    expect(stateCookieHeader).toContain('SameSite=Lax');

    const stateCookiePair = stateCookieHeader.split(';')[0]!;

    // First login: creates professional with unique slug & encrypted refresh token
    const cb1 = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-1&state=${encodeURIComponent(state)}`,
      headers: { cookie: stateCookiePair },
    });
    expect(cb1.statusCode).toBe(302);
    expect(cb1.headers.location).toBe('/painel');
    expect(savedProfessional?.slug).toBe('dra-erica-oliveira');
    expect(createdRules.length).toBe(10);
    const firstRefreshEnc = savedProfessional!.googleRefreshTokenEnc!;
    expect(decryptSecret(firstRefreshEnc, TEST_ENC_KEY)).toBe(
      'initial-refresh-token',
    );

    const setCookies = cb1.headers['set-cookie'] as string[];
    const sessionCookie = setCookies.find((c) => c.startsWith('agenda_session='))!;
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('Secure');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(sessionCookie).not.toMatch(/Domain=/i);

    // Second login WITHOUT refreshToken returned by Google: MUST preserve existing refresh token
    returnRefreshToken = undefined;
    const startRes2 = await app.inject({ method: 'GET', url: '/auth/google' });
    const state2 = new URL(startRes2.headers.location!).searchParams.get('state')!;
    const stateCookie2 = (startRes2.headers['set-cookie'] as string).split(';')[0]!;

    const cb2 = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-2&state=${encodeURIComponent(state2)}`,
      headers: { cookie: stateCookie2 },
    });
    expect(cb2.statusCode).toBe(302);
    expect(savedProfessional?.googleRefreshTokenEnc).toBe(firstRefreshEnc);

    // OAuth flow with ?next=/painel/agenda preserves destination on callback
    const startWithNext = await app.inject({
      method: 'GET',
      url: '/auth/google?next=%2Fpainel%2Fagenda',
    });
    expect(startWithNext.statusCode).toBe(302);
    const stateNext = new URL(startWithNext.headers.location!).searchParams.get('state')!;
    const stateNextCookie = (startWithNext.headers['set-cookie'] as string).split(';')[0]!;
    const cbNext = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-next&state=${encodeURIComponent(stateNext)}`,
      headers: { cookie: stateNextCookie },
    });
    expect(cbNext.statusCode).toBe(302);
    expect(cbNext.headers.location).toBe('/painel/agenda');

    // Open redirect attempt falls back safely to /painel
    const startUnsafeNext = await app.inject({
      method: 'GET',
      url: '/auth/google?next=https://evil.example/steal',
    });
    expect(startUnsafeNext.statusCode).toBe(302);
    const stateUnsafe = new URL(startUnsafeNext.headers.location!).searchParams.get('state')!;
    const stateUnsafeCookie = (startUnsafeNext.headers['set-cookie'] as string).split(';')[0]!;
    const cbUnsafe = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-unsafe&state=${encodeURIComponent(stateUnsafe)}`,
      headers: { cookie: stateUnsafeCookie },
    });
    expect(cbUnsafe.statusCode).toBe(302);
    expect(cbUnsafe.headers.location).toBe('/painel');
  });
});

describe('OAuthGoogleCalendarProvider', () => {
  it('filters Google FreeBusy slots, inserts Meet event, and preserves local booking if Google fails', async () => {
    const professional = makeProfessional({ autoCreateGoogleMeet: true });
    let futureMonday = DateTime.now()
      .setZone('America/Sao_Paulo')
      .startOf('day')
      .plus({ days: 7 });
    while (futureMonday.weekday !== 1) {
      futureMonday = futureMonday.plus({ days: 1 });
    }
    const targetDate = futureMonday.toISODate()!;
    const now = futureMonday
      .minus({ days: 1 })
      .set({ hour: 10, minute: 0, second: 0, millisecond: 0 })
      .toJSDate();
    const busyStart = DateTime.fromISO(`${targetDate}T10:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const busyEnd = DateTime.fromISO(`${targetDate}T11:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const bookStart = DateTime.fromISO(`${targetDate}T09:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const bookEnd = DateTime.fromISO(`${targetDate}T09:50:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const updatedAppointments: Array<Record<string, unknown>> = [];
    const rules = [
      { dayOfWeek: 1, startTime: '09:00', endTime: '12:00', isActive: true },
    ];

    const prismaMock = {
      professional: { findUnique: vi.fn().mockResolvedValue(professional) },
      availabilityRule: { findMany: vi.fn().mockResolvedValue(rules) },
      availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue({
          id: 'appt-1',
          googleEventId: 'gcal-ev-1',
          professional,
        }),
        create: vi.fn().mockResolvedValue({
          id: 'appt-1',
          googleEventId: null,
          startsAt: bookStart,
          endsAt: bookEnd,
        }),
        update: vi.fn().mockImplementation(async (args: { data: Record<string, unknown> }) => {
          updatedAppointments.push(args.data);
          return args.data;
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(prismaMock),
      ),
    } as unknown as PrismaClient;

    let shouldFailInsert = false;
    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([{ start: busyStart, end: busyEnd }]),
      insertEvent: vi.fn().mockImplementation(async () => {
        if (shouldFailInsert) {
          throw new Error('Google Calendar 503 temporary outage');
        }
        return {
          eventId: 'gcal-ev-1',
          meetingUrl: 'https://meet.google.com/abc-defg-hij',
        };
      }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const localProvider = new LocalCalendarProvider(prismaMock);
    const provider = new OAuthGoogleCalendarProvider(
      prismaMock,
      localProvider,
      async () => fakeApi,
      { warn: vi.fn(), error: vi.fn() },
    );

    // 10:00 is blocked by Google FreeBusy
    const slots = await provider.getAvailableSlots(professional, targetDate, now);
    expect(slots.map((s) => s.label)).toEqual(['09:00', '11:00']);

    // Successful Google Meet creation
    const created = await provider.createEvent({
      professionalId: professional.id,
      patientId: 'pat-1',
      patientName: 'Lucas Mendes',
      startsAt: bookStart,
      endsAt: bookEnd,
      lgpdConsentAt: new Date(),
    });
    expect(created.googleEventId).toBe('gcal-ev-1');
    expect(created.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');
    expect(updatedAppointments[0]?.meetingUrl).toBe(
      'https://meet.google.com/abc-defg-hij',
    );

    // Transient Google failure preserves local PostgreSQL booking
    shouldFailInsert = true;
    const fallbackCreated = await provider.createEvent({
      professionalId: professional.id,
      patientId: 'pat-1',
      patientName: 'Lucas Mendes',
      startsAt: bookStart,
      endsAt: bookEnd,
    });
    expect(fallbackCreated.appointmentId).toBe('appt-1');
    expect(fallbackCreated.googleEventId).toBeNull();
  });
});

describe('Panel Private API (/api/panel/*) & Multi-Tenant Isolation', () => {
  it('enforces authentication and isolates data strictly by session professional.id', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-alice',
      name: 'Dra. Alice',
    });
    const profBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

    const apptBelongsToA = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      professionalId: profA.id,
      startsAt: new Date('2026-12-14T12:00:00.000Z'),
      endsAt: new Date('2026-12-14T12:50:00.000Z'),
      status: 'CONFIRMED',
      modality: 'ONLINE',
      googleEventId: 'g-ev-a',
      meetingUrl: 'https://meet.google.com/aaa-bbbb-ccc',
      lgpdConsentAt: new Date(),
      professional: profA,
      patient: {
        id: 'pat-a',
        name: 'Paciente A',
        phone: '5511999991111',
        email: 'a@exemplo.com',
      },
    };

    const appointmentsStore = [apptBelongsToA];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string; slug?: string } }) => {
          if (args.where.id === profA.id) return profA;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async (args: { where: { id?: string } }) => {
          if (args.where.id === profA.id) return profA;
          return null;
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          ...profA,
          ...data,
        })),
      },
      appointment: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
          appointmentsStore.filter((a) => a.professionalId === where.professionalId),
        ),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) =>
          appointmentsStore.find(
            (a) => a.id === where.id && a.professionalId === where.professionalId,
          ) ?? null,
        ),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      patient: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'pat-a',
            name: 'Paciente A',
            phone: '5511999991111',
            email: 'a@exemplo.com',
            appointments: [
              {
                id: apptBelongsToA.id,
                startsAt: apptBelongsToA.startsAt,
                status: 'CONFIRMED',
              },
            ],
          },
        ]),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
    });

    // Unauthenticated rejected
    const unauth = await app.inject({ method: 'GET', url: '/api/panel/me' });
    expect(unauth.statusCode).toBe(401);

    // Unauthenticated /painel redirects to /login; /login renders public login HTML
    const unauthPanel = await app.inject({ method: 'GET', url: '/painel' });
    expect(unauthPanel.statusCode).toBe(302);
    expect(unauthPanel.headers.location).toBe('/login');

    const loginHtml = await app.inject({ method: 'GET', url: '/login' });
    expect(loginHtml.statusCode).toBe(200);
    expect(loginHtml.headers['content-type']).toContain('text/html');
    expect(loginHtml.body).toContain('Continuar com Google');
    expect(loginHtml.body.length).toBeLessThan(20_000);

    // Valid session for profA
    const sessionA = signToken(
      { pid: profA.id, exp: Date.now() + 60_000 },
      TEST_SESSION_SECRET,
    );

    const panelHtml = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: `agenda_session=${sessionA}` },
    });
    expect(panelHtml.statusCode).toBe(200);
    expect(panelHtml.headers['content-type']).toContain('text/html');
    const panelAppJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=10' });
    expect(panelAppJsRes.statusCode).toBe(200);
    expect(panelAppJsRes.body).toContain('/\\D/g');
    expect(panelAppJsRes.body).not.toContain('.replace(/D/g');
    expect(panelAppJsRes.body).toContain('scheduleIntentPrefetch');
    expect(panelAppJsRes.body).toContain('TAB_ATOMIC_HOLD_MS');
    expect(panelAppJsRes.body).toContain('revealTabSectionDom');
    expect(panelAppJsRes.body).toContain('createDocumentFragment');
    expect(panelHtml.body).toContain('src="/panel-app.js?v=53"');
    expect(loginHtml.body).not.toContain('panel-app.js');
    expect(loginHtml.body.length).toBeLessThan(panelHtml.body.length / 5);

    const meRes = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: `agenda_session=${sessionA}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().slug).toBe('dra-alice');
    expect(meRes.json().googleAccessTokenEnc).toBeUndefined();
    expect(meRes.json().googleRefreshTokenEnc).toBeUndefined();

    const apptsRes = await app.inject({
      method: 'GET',
      url: '/api/panel/appointments',
      headers: { cookie: `agenda_session=${sessionA}` },
    });
    expect(apptsRes.statusCode).toBe(200);
    expect(apptsRes.json().appointments).toHaveLength(1);
    expect(apptsRes.json().appointments[0].meetingUrl).toBe(
      'https://meet.google.com/aaa-bbbb-ccc',
    );

    const patientsRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients',
      headers: { cookie: `agenda_session=${sessionA}` },
    });
    expect(patientsRes.statusCode).toBe(200);
    expect(patientsRes.json().patients[0].whatsappUrl).toBe(
      'https://wa.me/5511999991111',
    );

    // Cross-tenant attempt (profB session trying to cancel profA's appointment)
    const sessionB = signToken(
      { pid: profBId, exp: Date.now() + 60_000 },
      TEST_SESSION_SECRET,
    );
    const crossTenant = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptBelongsToA.id}/status`,
      headers: { cookie: `agenda_session=${sessionB}` },
      payload: { status: 'CANCELLED' },
    });
    expect(crossTenant.statusCode).toBe(401);

    // Non-existent appointment ID belonging to another professional returns 404 for profA
    const missingAppt = await app.inject({
      method: 'PATCH',
      url: '/api/panel/appointments/dddddddd-dddd-4ddd-8ddd-dddddddddddd/status',
      headers: { cookie: `agenda_session=${sessionA}` },
      payload: { status: 'CANCELLED' },
    });
    expect(missingAppt.statusCode).toBe(404);
  });

  it('supports summary metrics, Patient CRM CRUD, manual appointment creation, and IN_PERSON Google Calendar location without Meet', async () => {
    const prof = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-alice',
      name: 'Dra. Alice',
      autoCreateGoogleMeet: true,
      clinicAddress: 'Rua das Flores, 100 - Centro',
    });

    const patientsStore: Array<Record<string, unknown>> = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        professionalId: prof.id,
        name: 'Paciente Existente',
        phone: '5511999991111',
        email: 'existente@exemplo.com',
        cpf: '12345678901',
        birthDate: new Date('1990-05-10T00:00:00.000Z'),
        notes: 'Prefere manhã',
        preferredModality: 'IN_PERSON',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const appointmentsStore: Array<Record<string, unknown>> = [];
    const insertCalls: Array<Record<string, unknown>> = [];

    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockImplementation(async (params) => {
        insertCalls.push(params as unknown as Record<string, unknown>);
        return {
          eventId: `g-ev-${insertCalls.length}`,
          meetingUrl: params.createGoogleMeet
            ? 'https://meet.google.com/new-meet'
            : null,
        };
      }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string } }) =>
          args.where.id === prof.id ? prof : null,
        ),
        findUnique: vi.fn().mockImplementation(async (args: { where: { id?: string } }) =>
          args.where.id === prof.id ? prof : null,
        ),
      },
      patient: {
        count: vi.fn().mockImplementation(async () => patientsStore.length),
        findMany: vi.fn().mockImplementation(async () =>
          patientsStore.map((p) => ({ ...p, appointments: [] })),
        ),
        findUnique: vi.fn().mockImplementation(async (args: { where: { professionalId_phone?: { phone: string } } }) =>
          patientsStore.find((p) => p.phone === args.where.professionalId_phone?.phone) ?? null,
        ),
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string; professionalId?: string } }) => {
          const found = patientsStore.find(
            (p) =>
              p.id === args.where.id &&
              p.professionalId === args.where.professionalId,
          );
          return found ? { ...found, appointments: [] } : null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: '22222222-2222-4222-8222-222222222222',
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          patientsStore.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = patientsStore.findIndex((p) => p.id === where.id);
          const cleaned = Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          );
          patientsStore[idx] = { ...patientsStore[idx], ...cleaned };
          return patientsStore[idx];
        }),
      },
      appointment: {
        count: vi.fn().mockImplementation(async () => appointmentsStore.length),
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockImplementation(async (args: { where?: { id?: string; status?: string } }) => {
          if (args.where?.id) {
            const appt = appointmentsStore.find((a) => a.id === args.where?.id);
            return appt
              ? { ...appt, patient: patientsStore[0] }
              : null;
          }
          return null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const appt = {
            id: `33333333-3333-4333-8333-33333333333${appointmentsStore.length + 1}`,
            googleEventId: null,
            meetingUrl: null,
            lgpdConsentAt: null,
            ...data,
          };
          appointmentsStore.push(appt);
          return appt;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = appointmentsStore.findIndex((a) => a.id === where.id);
          if (idx >= 0) {
            appointmentsStore[idx] = { ...appointmentsStore[idx], ...data };
          }
          return appointmentsStore[idx];
        }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async () => fakeApi,
    });

    const session = signToken(
      { pid: prof.id, exp: Date.now() + 60_000 },
      TEST_SESSION_SECRET,
    );
    const cookie = `agenda_session=${session}`;

    // Summary
    const summaryRes = await app.inject({
      method: 'GET',
      url: '/api/panel/summary',
      headers: { cookie },
    });
    expect(summaryRes.statusCode).toBe(200);
    expect(summaryRes.json().metrics.totalPatients).toBe(1);

    // Create patient
    const createPat = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie },
      payload: {
        name: 'Novo Paciente',
        phone: '(11) 97777-6666',
        email: 'novo@exemplo.com',
        cpf: '987.654.321-00',
        preferredModality: 'ONLINE',
      },
    });
    expect(createPat.statusCode).toBe(201);
    expect(createPat.json().patient.cpf).toBe('98765432100');

    // Update patient
    const updatePat = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${createPat.json().patient.id}`,
      headers: { cookie },
      payload: { notes: 'Atendimento quinzenal' },
    });
    expect(updatePat.statusCode).toBe(200);
    expect(updatePat.json().patient.notes).toBe('Atendimento quinzenal');

    // Manual IN_PERSON appointment -> Google Calendar receives location and NO Google Meet
    const manualInPerson = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie },
      payload: {
        patientId: '11111111-1111-4111-8111-111111111111',
        date: '2026-12-20',
        time: '15:00',
        modality: 'IN_PERSON',
      },
    });
    expect(manualInPerson.statusCode).toBe(201);
    expect(manualInPerson.json().appointment.modality).toBe('IN_PERSON');
    expect(manualInPerson.json().appointment.meetingUrl).toBeNull();
    expect(insertCalls[0]?.createGoogleMeet).toBe(false);
    expect(insertCalls[0]?.location).toBe('Rua das Flores, 100 - Centro');

    // Manual ONLINE appointment -> Google Calendar generates Meet
    const manualOnline = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie },
      payload: {
        patientId: '11111111-1111-4111-8111-111111111111',
        date: '2026-12-21',
        time: '16:00',
        modality: 'ONLINE',
      },
    });
    expect(manualOnline.statusCode).toBe(201);
    expect(manualOnline.json().appointment.meetingUrl).toBe(
      'https://meet.google.com/new-meet',
    );
    expect(insertCalls[1]?.createGoogleMeet).toBe(true);
    expect(insertCalls[1]?.location).toBeUndefined();
  });

  it('renders syntactically valid JS and all DOM IDs on authenticated GET /painel', async () => {
    const prof = makeProfessional({ id: 'panel-html-prof-1' });
    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) =>
          where.id === prof.id ? prof : null,
        ),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;
    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const sessionCookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const res = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: sessionCookie },
    });
    expect(res.statusCode).toBe(200);
    const html = res.body;

    // External base stylesheet (/panel-base.css?v=53) consolidated single source of truth, strictly BEFORE /panel-motion.css?v=35
    const baseCssRes = await app.inject({ method: 'GET', url: '/panel-base.css?v=53' });
    expect(baseCssRes.statusCode).toBe(200);
    expect(baseCssRes.headers['content-type']).toContain('text/css');
    expect(baseCssRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(baseCssRes.headers['x-content-type-options']).toBe('nosniff');
    expect(baseCssRes.headers['etag']).toBeTruthy();
    expect(baseCssRes.body.match(/\{/g)?.length).toBe(baseCssRes.body.match(/\}/g)?.length);
    expect(baseCssRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const baseCss304 = await app.inject({
      method: 'GET',
      url: '/panel-base.css?v=53',
      headers: { 'if-none-match': String(baseCssRes.headers['etag']) },
    });
    expect(baseCss304.statusCode).toBe(304);
    const baseCss = baseCssRes.body;
    const appJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=53' });
    expect(appJsRes.statusCode).toBe(200);
    expect(appJsRes.headers['content-type']).toContain('application/javascript');
    expect(appJsRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(appJsRes.headers['x-content-type-options']).toBe('nosniff');
    expect(appJsRes.headers['etag']).toBeTruthy();
    expect(appJsRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const appJs304 = await app.inject({
      method: 'GET',
      url: '/panel-app.js?v=53',
      headers: { 'if-none-match': String(appJsRes.headers['etag']) },
    });
    expect(appJs304.statusCode).toBe(304);
    const appJs = appJsRes.body;
    expect(appJs).toContain('vernapsi-boot');
    expect(appJs).toContain('function setFinanceFilter(');
    expect(html).toContain('<link rel="stylesheet" href="/panel-base.css?v=53" />');
    expect(html.indexOf('/panel-base.css?v=53')).toBeLessThan(html.indexOf('/panel-motion.css?v=35'));
    expect(html).not.toContain('<style>');
    expect(html).toMatch(/<script\s+nonce="[^"]+"\s+type="application\/json"\s+id="vernapsi-boot">/);
    expect(html).toMatch(/<script\s+nonce="[^"]+"\s+src="\/panel-app\.js\?v=53"><\/script>/);
    expect(html.indexOf('/vendor/gsap.min.js?v=1')).toBeLessThan(html.indexOf('/panel-motion.js?v=15'));
    expect(html.indexOf('/vendor/gsap-flip.min.js?v=1')).toBeLessThan(html.indexOf('/panel-motion.js?v=15'));
    expect(html.indexOf('/panel-motion.js?v=15')).toBeLessThan(html.indexOf('/panel-editor.js?v=1'));
    expect(html.indexOf('/panel-editor.js?v=1')).toBeLessThan(html.indexOf('id="vernapsi-boot"'));
    expect(html.indexOf('id="vernapsi-boot"')).toBeLessThan(html.indexOf('src="/panel-app.js?v=53"'));
    const bootTag = html.match(/<script\s+nonce="[^"]+"\s+type="application\/json"\s+id="vernapsi-boot">([\s\S]*?)<\/script>/);
    expect(bootTag).not.toBeNull();
    expect(bootTag![1]).not.toContain('</script>');
    expect(JSON.parse(bootTag![1]!)).toMatchObject({
      initialTab: 'overview',
      initialView: 'app',
      isAdmin: false,
      ssrShell: expect.objectContaining({
        greeting: expect.any(String),
        todayDateLabel: expect.any(String),
        currentMonthLabel: expect.any(String),
        pendingRequestsCount: expect.any(Number),
      }),
    });

    // Immediate App Shell on GET /painel + MPA View Transition + preload font + clean CSS tab transitions (no vt-active double flicker) + parallel init
    expect(html).toContain('<div id="app-view" class="shell">');
    expect(html).toContain('<section id="tab-overview">');
    expect(baseCss).toContain('@view-transition');
    expect(html).toContain('rel="preload" as="style"');
    expect(html).not.toContain('vt-active');
    expect(html).not.toContain('startViewTransition');
    expect(baseCss).toContain('transform: translateY(10px);');
    expect(baseCss).toContain('animation: uiEnterSlide 250ms cubic-bezier(0.16, 1, 0.3, 1) both;');
    expect(appJs).toContain('animateSectionEnter');
    expect(appJs).toContain('Promise.allSettled');
    expect(appJs).toContain('loadTabData');
    expect(appJs).toContain("if (el.loginView && !el.loginView.classList.contains('hidden'))");

    expect(html).not.toContain('.replace(/D/g');
    expect(html).not.toContain('window.confirm');
    expect(appJs).toContain('/\\D/g');
    expect(html).toContain('id="confirm-action-modal"');
    expect(html).toContain('id="cm-confirm-btn"');
    expect(html).toContain('id="cm-reason"');
    expect(html).toContain('id="tab-overview"');
    expect(html).toContain('id="ovw-today-count"');
    expect(html).toContain('id="ovw-pending-count"');
    expect(html).toContain('id="ovw-month-received"');
    expect(html).toContain('id="ovw-month-pending"');
    expect(html).toContain('id="myday-queue-list"');
    expect(html).toContain('id="ovw-pending-list"');
    expect(html).not.toContain('id="ovw-copy-link-btn"');
    expect(html).toContain('id="copy-link-btn"');
    expect(html).toContain('id="ovw-focus-toggle-btn"');
    expect(html).not.toContain('id="ovw-refresh-btn"');
    expect(html).not.toContain('id="ovw-new-appt-btn"');
    expect(html).toContain('id="mobile-quick-add-btn"');
    expect(html).toContain('id="mobile-bottom-nav"');
    expect(html).toContain('Fila do dia');
    expect(html).toContain('Modo Foco');
    expect(html).toContain('Anotação rápida pós-sessão');
    expect(html).toContain('Aguardando aprovação');
    expect(html).toContain('Copiar link');
    expect(html).toContain('id="tab-new-appointment"');
    expect(html).toContain('id="tab-requests"');
    expect(html).toContain('id="agenda-month-pane"');
    expect(html).toContain('id="month-selected-day-panel"');
    expect(html).toContain('id="month-selected-day-title"');
    expect(html).toContain('id="month-selected-day-sub"');
    expect(html).toContain('id="month-selected-day-list"');
    expect(html).toContain('id="month-selected-open-day-btn"');
    expect(html).toContain('id="month-selected-new-btn"');
    expect(html).toContain('class="wd-compact"');
    expect(appJs).toContain('month-mobile-indicators');
    expect(appJs).toContain('month-dot');
    expect(appJs).toContain('month-count-badge');
    expect(baseCss).toContain('@media (max-width: 640px)');
    expect(html).toContain('Agenda do dia');
    expect(html).toContain('id="ptbr-cal-popover"');
    expect(html).toContain('id="cfg-gcal-id"');
    expect(html).toContain('id="cfg-rem-default"');
    expect(html).toContain('id="cfg-rem-custom"');
    expect(html).toContain('id="cfg-invite-patient"');
    expect(html).toContain('id="cfg-nav-profile"');
    expect(html).toContain('id="cfg-nav-link"');
    expect(html).toContain('id="cfg-nav-schedule"');
    expect(html).toContain('id="cfg-nav-gcal"');
    expect(html).toContain('id="cfg-nav-finance"');
    expect(html).toContain('id="cfg-nav-documents"');
    expect(html).toContain('id="cfg-pane-profile"');
    expect(html).toContain('id="cfg-pane-link"');
    expect(html).toContain('id="cfg-pane-schedule"');
    expect(html).toContain('id="cfg-pane-gcal"');
    expect(html).toContain('id="cfg-pane-finance"');
    expect(html).toContain('id="cfg-pane-documents"');
    expect(html).toContain('id="pf-pane-records"');
    expect(html).toContain('id="pf-pane-documents"');
    expect(html).toContain('id="doc-template-modal"');
    expect(html).toContain('id="doc-view-modal"');
    expect(html).toContain('Modelos de documento');
    expect(html).toContain('Res. CFP 06/2019');
    expect(html).toContain('Prontuário');
    expect(html).toContain('Emitir e salvar');
    expect(html).toContain('id="cfg-default-price"');
    expect(html).toContain('id="tab-finance"');
    expect(html).toContain('id="fin-tbody"');
    expect(html).toContain('id="pf-custom-price"');
    expect(html).toContain('id="nc-price"');
    expect(html).toContain('id="pix-charge-modal"');
    expect(html).toContain('id="pay-modal"');
    expect(html).toContain('id="receipt-modal"');
    expect(html).toContain('id="rc-print-btn"');
    expect(html).toContain('id="cfg-public-url-preview"');
    expect(html).toContain('id="cfg-copy-link-btn"');
    expect(html).toContain('id="cfg-open-link-btn"');
    expect(html).toContain('id="cfg-gcal-status-badge"');
    expect(html).toContain('id="cfg-gcal-connect-btn"');
    expect(html).not.toContain('Gerencie as configurações do seu consultório');
    expect(html).not.toContain('Cadastre, filtre e acompanhe a ficha completa de todos os seus pacientes.');
    expect(html).toContain('Perfil e endereço');
    expect(html).toContain('Link público');
    expect(html).toContain('Atendimento e horários');
    expect(html).toContain('Salvar alterações');
    expect(html).toContain('id="tab-patient-form"');
    expect(html).toContain('id="patients-tbody"');
    expect(html).toContain('id="patient-cols-btn"');
    expect(html).toContain('id="pf-form"');
    expect(html).toContain('id="pf-zip"');
    expect(html).toContain('id="pf-tags-list"');
    expect(html).toContain('id="pf-sessions-list"');
    expect(html).toContain('id="ov-reason"');
    expect(html).not.toContain('<datalist');
    expect(html).not.toContain('id="ov-reason-options"');
    expect(html).toContain('id="brand-home-btn"');
    expect(html).toContain('class="brand-icon-mini" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('<span class="brand-wordmark">VernaPsi</span>');
    expect(html).toContain('data-tab="requests" href="/painel/pedidos" data-vm-tooltip="Pedidos de agendamento"');
    expect(html).toContain('<span class="nav-label">Pedidos</span>');
    expect(html).toContain('class="login-logo" src="/vernapsilogo2.png?v=2"');
    expect(html).toContain('src="/vernapsiicon.png?v=2"');
    expect(html).toContain('Acesse seu consultório');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('id="nc-start-ampm"');
    expect(html).toContain('id="ov-start-ampm"');
    expect(html).toContain('id="cfg-slug-error"');
    expect(html).toContain('id="cfg-time-format"');
    expect(html).toContain('id="cal-pop-month"');
    expect(html).toContain('id="cal-pop-year"');
    expect(html).toContain('class="holidays-rows"');
    expect(baseCss).toContain('--appt-grid-cols-date');
    expect(appJs).toContain('week-pay-inline');
    expect(appJs).toContain('appt-col-status');
    expect(appJs).toContain('parseStrictTimeInput');
    expect(appJs).toContain('getTimeInput24h');
    expect(appJs).toContain('formatTimeDisplay');
    expect(baseCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(baseCss).toContain('@keyframes uiEnterSlide');
    expect(baseCss).toContain('@keyframes contentEnterSlide');
    expect(baseCss).toContain('transition: opacity 240ms cubic-bezier(0.16, 1, 0.3, 1), transform 240ms cubic-bezier(0.16, 1, 0.3, 1);');
    expect(baseCss).toContain('transition: opacity 200ms ease-out, transform 200ms ease-out;');
    expect(baseCss).toContain('.btn.is-copied');
    expect(appJs).toContain('flashButtonCopied');
    expect(html).toContain('id="pf-export-btn"');
    expect(html).toContain('Exportar dados');
    expect(appJs).toContain('createPaymentBadge');
    expect(baseCss).toContain('pay-badge-PENDING');
    expect(baseCss).toContain('pay-badge-EXEMPT');
    expect(appJs).toContain('refreshAfterPaymentChange');
    expect(html).toContain('id="pf-header-new-appt-btn"');
    expect(html).toContain('id="nc-price-hint"');
    expect(appJs).toContain('openNewAppointmentForCurrentPatient');
    expect(appJs).toContain('createEmptyState');
    expect(appJs).toContain('Valor combinado do paciente.');
    expect(html).toContain('id="holidays-year-select"');
    expect(html).toContain('id="holidays-refresh-btn"');
    expect(html).toContain('id="holidays-list"');
    expect(html).toContain('data-avail-pane="holidays">Feriados</button>');
    expect(html).toContain('id="holidays-import-open-btn"');
    expect(html).toContain('id="holidays-custom-open-btn"');
    expect(appJs).toContain('loadHolidays');
    expect(html).toContain('data-ov-reason="Recesso"');
    expect(html).toContain('data-ov-reason="Congresso / Evento"');
    expect(html).toContain('data-ov-reason="Viagem"');
    expect(html).toContain('data-ov-reason="Compromisso pessoal"');
    expect(html).toContain('data-ov-reason="Abertura extra de horário"');
    expect(html).toContain('data-ov-reason="Feriado"');
    expect(html).toContain('Situação');
    expect(html).toContain('Etiquetas');
    expect(baseCss).toContain('max-height: 90dvh');
    expect(baseCss).toContain('@media (max-width: 768px)');
    expect(baseCss).toContain('@media (max-width: 480px)');
    expect(html).toContain('metrics-grid-3');
    expect(baseCss).toContain('min-height: 44px');
    expect(baseCss).toContain('overflow-x: clip');
    expect(baseCss).toContain('.agenda-header-controls');
    expect(baseCss).toContain('.fin-month-controls');
    expect(baseCss).toContain('.inline-input-row');
    expect(baseCss).toContain('.shift-row select');
    expect(baseCss).not.toContain('minmax(90px, 1fr)');

    // Stage 2: Agenda Robusta (Ano, Filtros, + Novo, Tarefas, Reagendamento SINGLE/FUTURE, Bloqueio período, Agora, Evolução pendente, Lembrete WhatsApp)
    expect(html).toContain('id="view-year-btn"');
    expect(html).toContain('id="agenda-year-pane"');
    expect(html).toContain('id="year-grid"');
    expect(appJs).toContain('/api/panel/calendar/annual');
    expect(appJs).toContain('is-adjacent-year');
    expect(html).toContain('id="agenda-type-all"');
    expect(html).toContain('id="agenda-type-sessions"');
    expect(html).toContain('id="agenda-type-tasks"');
    expect(html).toContain('id="agenda-filters-btn"');
    expect(html).toContain('id="agenda-filters-popover"');
    expect(html).not.toContain('id="agenda-new-btn"');
    expect(html).toContain('id="agenda-utils-btn"');
    expect(html).toContain('id="agenda-copy-free-btn"');
    expect(html).toContain('id="af-show-24h"');
    expect(baseCss).toContain('.cal-sticky-top');
    expect(baseCss).toContain('var(--hour-count, 24)');
    expect(baseCss).toContain('.timeline-hover-ghost');
    expect(baseCss).toContain('.evo-pending-badge.is-compact');
    expect(appJs).toContain('computeTimelineHourBounds');
    expect(appJs).toContain('win.startMin');
    expect(appJs).toContain('win.endMin');
    expect(appJs).toContain('m.isTargetYear === true');
    expect(appJs).toContain('/^\\d{4}-\\d{2}$/');
    expect(appJs).toContain('formatFreeSlotsForWhatsApp');
    expect(appJs).toContain("lower === 't' && el.calTodayBtn");
    expect(html).not.toContain('id="agenda-new-session-btn"');
    expect(html).toContain('id="agenda-new-task-btn"');
    expect(html).toContain('id="agenda-waitlist-btn"');
    expect(html).toContain('id="agenda-block-range-btn"');
    expect(html).toContain('id="agenda-conflicts-banner"');
    expect(html).toContain('id="agenda-item-modal"');
    expect(html).toContain('id="ai-blocks-availability"');
    expect(appJs).toContain('/api/panel/agenda-items');
    expect(html).toContain('id="block-range-modal"');
    expect(appJs).toContain('/api/panel/availability/block-range');
    expect(appJs).toContain('confirmWithAppointments');
    expect(html).toContain('id="reschedule-modal"');
    expect(html).toContain('id="rs-scope-single"');
    expect(html).toContain('id="rs-scope-future"');
    expect(appJs).toContain('/reschedule');
    expect(appJs).toContain('now-time-line');
    expect(appJs).toContain('week-mobile-list');
    expect(appJs).toContain('evo-pending-badge');
    expect(html).toContain('Sem evolução');
    expect(appJs).toContain('Registrar evolução');
    expect(appJs).toContain('Lembrete WhatsApp');
    expect(appJs).toContain('https://wa.me/');

    // Agenda polish pass: pt-BR 24h forced, Sunday-first week, Lista in segmented control, hierarchy & clean Agenda do dia
    expect(appJs).toContain('hour12: false');
    expect(appJs).toContain("Intl.DateTimeFormat('pt-BR'");
    expect(appJs).toContain('getSundayIsoFromIso');
    expect(appJs).toContain('WEEKDAYS_SHORT_SUN');
    expect(html).toMatch(/id="view-day-btn"[^>]*>Dia<\/button>\s*<button id="view-list-btn"/);
    expect(html).toContain('id="month-selected-new-btn" class="btn btn-secondary btn-sm"');
    expect(appJs).toContain('month-day-empty');

    // List view toolbar alignment + timeline drag/resize/drag-create interactions
    expect(baseCss).toMatch(/\.agenda-header-controls\s*\{[^}]*margin-left:\s*auto;/);
    expect(appJs).toContain('timeline-resize-handle');
    expect(appJs).toContain('timeline-drag-ghost');
    expect(appJs).toContain('timeline-create-preview');
    expect(appJs).toContain('attachTimelineEventInteractions');
    expect(appJs).toContain('attachTimelineColumnDragCreate');
    expect(appJs).toContain('snapMinutes15');
    expect(appJs).toContain("pointerType === 'mouse'");

    // Proportional variable-scale 24h grid (default 60px/hour via --hour-h) + :30 dashed sub-line + Alt 5-min snap + clicked slot rounding
    expect(baseCss).toMatch(/\.timeline-hour-slot\s*\{[^}]*height:\s*var\(--hour-h,\s*60px\);/);
    expect(baseCss).toMatch(/\.timeline-col\s*\{[^}]*height:\s*calc\(var\(--hour-h,\s*60px\)\s*\*\s*var\(--hour-count,\s*24\)\);/);
    expect(baseCss).toMatch(/\.timeline-hour-slot::after\s*\{[^}]*border-top:\s*1px dashed/);
    expect(appJs).toContain('function snapMinutes(mins, step)');
    expect(appJs).toContain('getSnapStep');
    expect(appJs).toContain('ev.altKey');
    expect(appJs).toContain('getClickedSlotTime');
    expect(appJs).toContain('WEEK_START_HOUR = weekBounds.startHour');
    expect(appJs).toContain('WEEK_END_HOUR = weekBounds.endHour');
    expect(appJs).toContain('DAY_START_HOUR = dayBounds.startHour');
    expect(appJs).toContain('DAY_END_HOUR = dayBounds.endHour');
    expect(appJs).toContain('WEEK_PX_PER_HOUR = 60');
    expect(appJs).toContain('DAY_PX_PER_HOUR = timeScale === 15 ? 120 : (timeScale === 60 ? 48 : 60)');
    expect(appJs).toContain('scrollTimelineToSmartPosition');
    expect(appJs).toContain('timeline-offhours-band');
    expect(appJs).toContain('is-off-day');
    expect(appJs).toContain('ensureNowTimeLineInterval');
    expect(appJs).toContain('stopNowTimeLineInterval');
    expect(html).toContain('id="sq-block-btn"');
    expect(html).toContain('id="sq-cancel-btn"');
    expect(appJs).toContain('openBlockCreateModal');
    expect(appJs).toContain('/api/panel/availability/overrides');

    // Mobile <= 768px fixes: Week view cascade order, clean 3-row Agenda toolbar, Pacientes gap reset, and top safe-area breathing room
    expect(baseCss).toContain('env(safe-area-inset-top, 0px)');
    expect(baseCss).toMatch(/\.patients-search-wrap,[\s\S]*?flex:\s*0 0 auto;/);
    expect(baseCss).toMatch(/#tab-agenda \.agenda-top-bar\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
    expect(baseCss).toMatch(/#tab-agenda \.view-toggle button\s*\{[^}]*flex:\s*1 1 0;[^}]*white-space:\s*nowrap;/);
    const weekMobileNoneIdx = baseCss.indexOf('.week-mobile-list {\n      display: none;');
    const weekMobileFlexIdx = baseCss.lastIndexOf('.week-mobile-list {\n        display: flex;');
    expect(weekMobileNoneIdx).toBeGreaterThan(-1);
    expect(weekMobileFlexIdx).toBeGreaterThan(weekMobileNoneIdx);

    // Adaptive timeline card density + VernaPsi assets across mobile/receipt
    expect(baseCss).toContain('timeline-event-short');
    expect(baseCss).toContain('timeline-event-medium');
    expect(baseCss).toContain('timeline-event-long');
    expect(appJs).toContain('timeline-ev-short-row');
    expect(appJs).toContain('timeline-ev-primary-row');
    expect(html).toContain('receipt-brand-logo');
    expect(html).toContain('topbar-mobile-icon');

    // Real sub-routes (pushState/popstate/title), full-size .brand-home-btn, Meu Dia default label, and zero hardcoded legacy domain
    expect(html).toContain('<title>Meu Dia · VernaPsi</title>');
    expect(html).toContain('<a class="nav-item active" data-tab="overview" href="/painel">');
    expect(html).toContain('<span class="nav-label">Meu Dia</span>');
    expect(html).toContain('<h1 id="top-name" class="prof-name">Dra. Camila Costa</h1>');
    expect(html).toContain('Dra. Camila!');
    expect(html).not.toContain('<a class="nav-item" data-tab="new-appointment" href="/painel/nova-consulta">');
    expect(html).toContain('id="new-appt-open-btn"');
    expect(html).toContain('<a class="nav-item" data-tab="agenda" href="/painel/agenda">');
    expect(html).toContain('<a class="nav-item" data-tab="requests" href="/painel/pedidos" data-vm-tooltip="Pedidos de agendamento" title="Pedidos de agendamento">');
    expect(html).toContain('<a class="nav-item" data-tab="patients" href="/painel/pacientes">');
    expect(html).toContain('<a class="nav-item" data-tab="finance" href="/painel/financeiro">');
    expect(html).toContain('<a class="nav-item" data-tab="availability" href="/painel/horarios">');
    expect(html).toContain('<a class="nav-item" data-tab="settings" href="/painel/configuracoes">');
    expect(appJs).toContain('history.pushState');

    // Visible blocks and holidays across all 5 Agenda views
    expect(baseCss).toContain('repeating-linear-gradient');
    expect(appJs).toContain('timeline-block-event');
    expect(html).toContain('id="block-edit-modal"');
    expect(html).toContain('is-day-blocked');
    expect(appJs).toContain('month-block-chip');
    expect(appJs).toContain('list-block-row');
    expect(appJs).toContain('agenda-block-allday-chip');
    expect(appJs).toContain("window.addEventListener('popstate'");
    expect(appJs).toContain('resolveTabFromPathname');
    expect(appJs).toContain('document.title');
    expect(baseCss).toMatch(/\.brand-home-btn\s*\{[^}]*flex:\s*1 1 auto;[^}]*min-width:\s*0;[^}]*height:\s*44px;[^}]*padding:\s*0;/);
    expect(html).not.toContain('agenda.ngtserver.com.br');

    // Scrollbar stability, layout shift prevention, shimmer skeletons, transitions, and LGPD-safe RAM SWR cache
    expect(baseCss).toContain('scrollbar-gutter: stable;');
    expect(appJs).toContain('panelMemoryCache = new Map()');
    expect(appJs).toContain('PANEL_CACHE_TTL_MS');
    expect(appJs).toContain('stableJsonFingerprint');
    expect(appJs).toContain('function swrFetch(');
    expect(appJs).toContain('function swrFetchAll(');
    expect(appJs).toContain('function clearPanelMemoryCache(');
    expect(appJs).toContain('function renderLoadingSkeleton(');
    expect(appJs).toContain('function getVisiblePatientCols(');
    expect(html).not.toContain('calculateAgeFromIso(');
    expect(html).not.toContain('updateRequestsBadge(');
    expect(baseCss).toContain('@keyframes skeletonShimmer');
    expect(baseCss).toContain('.skeleton-shimmer');
    expect(appJs).toContain('renderPatientsTableSkeleton');
    expect(appJs).toContain('renderFinanceTableSkeleton');
    expect(appJs).toContain('renderAgendaSkeleton');
    expect(appJs).toContain('setMetricCardsLoading');
    expect(baseCss).toContain('.empty-state-icon');
    expect(html).toContain('skeleton-line');
    expect(baseCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(appJs).toContain('SKELETON_DELAY_MS');
    expect(appJs).toContain('SKELETON_MIN_SHOW_MS');
    expect(appJs).toContain('triggerContentReveal');
    expect(baseCss).toContain('contentEnterSlide');
    expect(baseCss).toContain('cubic-bezier(0.16, 1, 0.3, 1)');
    expect(baseCss).toContain('.table-scroll-wrap.is-loading');
    expect(baseCss).not.toMatch(/#tab-patients\s+\.table-scroll-wrap,\s*#tab-finance\s+\.table-scroll-wrap\s*\{\s*min-height:\s*260px;/);
    expect(baseCss).toContain('.sidebar-mobile-controls');
    expect(html).toContain('id="mobile-privacy-toggle-btn"');
    expect(html).toContain('id="mobile-logout-btn"');
    expect(html).toContain('id="mobile-gcal-badge"');
    expect(html).toContain('id="nc-end-preview"');
    expect(html).toContain('id="agenda-mobile-more-btn"');
    expect(appJs).toContain('pt-cell-main');
    expect(appJs).toContain('fin-cell-value');
    expect(html).toContain('id="top-avatar"');
    expect(html).toContain('id="top-avatar-initials" class="avatar-initials topbar-identity" aria-hidden="true">CC<');
    expect(baseCss).toContain('.avatar-brand-icon');
    expect(baseCss).toContain('.gcal-status-quiet');
    expect(baseCss).toContain('#global-alert.visible');
    expect(baseCss).toContain('position: fixed');
    expect(html).toContain('id="px-qr-img" class="pix-qr-img" width="220" height="220"');
    expect(html).toContain('<link rel="manifest" href="/manifest.json" />');
    expect(html).toContain('<meta name="theme-color" content="#134a31" />');
    expect(html).not.toContain('id="tab-my-day"');
    expect(html).not.toContain('href="/painel/meu-dia"');
    expect(html).toContain('id="ovw-focus-toggle-btn"');
    expect(html).toContain('ovw-unified-grid');
    expect(appJs).toContain('is-focus-mode');
    expect(html).toContain('id="ovw-day-card"');
    expect(html).toContain('id="myday-active-wrap"');
    expect(html).toContain('myday-queue-strip');
    expect(html).toContain('id="myday-focus-empty"');
    expect(html).toContain('id="myday-focus-body"');
    expect(html).toContain('id="myday-queue-list"');
    expect(html).not.toContain('Fila vazia hoje');
    expect(html).toContain('id="ovw-pending-list"');
    expect(html).toContain('id="ovw-birthdays-list"');
    expect(html).toContain('id="rec-evo-template"');
    expect(html).toContain('id="fin-closing-btn"');
    expect(html).toContain('id="cfg-charge-no-show"');

    // Patient session history responsive wrap, PT-BR Competência modal selects, equal subbar chips, and Receita Saúde disclaimer
    expect(baseCss).toMatch(/#pf-sessions-list\s+\.appt-row[\s\S]*?flex-wrap:\s*wrap/);
    expect(baseCss).toContain('modal-card-closing');
    expect(html).toContain('id="mc-month-select"');
    expect(html).toContain('id="mc-year-select"');
    expect(html).toContain('<option value="01">Janeiro</option>');
    expect(html).toContain('<option value="12">Dezembro</option>');
    expect(html).not.toContain('id="mc-month"');
    expect(html).not.toContain('type="month"');
    expect(baseCss).toMatch(/\.subbar-chip\s*\{[^}]*height:\s*36px;/);
    expect(html).toContain(RECEITA_SAUDE_DISCLAIMER);

    const samplePdf = buildReceitaSaudePdf({
      month: '2026-04',
      monthLabel: 'Abril de 2026',
      professionalName: 'Dra. Camila Costa',
      professionalCrp: '06/99999',
      generatedAtLabel: '15/04/2026',
      totalCents: 0,
      totalFormatted: 'R$ 0,00',
      entries: [],
    }).toString('latin1');
    const hexLine1 = Buffer.from(RECEITA_SAUDE_DISCLAIMER_LINE_1, 'latin1').toString('hex');
    const hexLine2 = Buffer.from(RECEITA_SAUDE_DISCLAIMER_LINE_2, 'latin1').toString('hex');
    expect(samplePdf).toContain(`<${hexLine1}>`);
    expect(samplePdf).toContain(`<${hexLine2}>`);

    expect(appJs).toContain("navigator.serviceWorker.register('/sw.js')");

    // Native mobile polish: light-only color-scheme, edge-to-edge topbar, borderless canvas, bottom nav, and decluttered controls
    expect(html).toContain('<meta name="color-scheme" content="light only" />');
    expect(baseCss).toContain('color-scheme: light only;');
    expect(html).toContain('id="mobile-screen-title"');
    expect(html).toContain('id="mbn-more-btn"');
    expect(html).toContain('id="mbn-more-badge"');
    expect(baseCss).toContain('.main-area > section.panel-card');
    expect(baseCss).toContain('.ovw-action-chip');
    expect(baseCss).toContain('.btn-icon-remove');
    expect(appJs).toContain('createIconRemoveButton');
    expect(appJs).toContain('updateOverviewGreeting');
    expect(html).not.toContain('Olá, Profissional!');
    expect(html).not.toContain("split(' ')[0] || 'Profissional'");
    expect(html).not.toContain("'+ Nova consulta em '");
    expect(baseCss).toMatch(/@media\s*\(max-width:\s*860px\)[\s\S]*?\.settings-nav[\s\S]*?overflow-x:\s*auto/);

    // 5 PWA & mobile fixes: standalone isolation, tap-highlight removal, accordion patients + aligned Colunas, reorganized Financeiro, side-by-side Bloqueios times
    const manifestJson = JSON.parse(
      readFileSync(path.resolve(process.cwd(), 'public', 'manifest.json'), 'utf8'),
    ) as { start_url: string; scope: string; display: string };
    expect(manifestJson.start_url).toBe('/painel');
    expect(manifestJson.scope).toBe('/');
    expect(manifestJson.display).toBe('standalone');

    const homeRes = await app.inject({ method: 'GET', url: '/' });
    expect(homeRes.statusCode).toBe(200);
    expect(homeRes.body).toContain("window.matchMedia('(display-mode: standalone)')");
    expect(homeRes.body).toContain("window.location.replace('/painel')");

    expect(appJs).toContain('isStandalonePwa');
    expect(appJs).toContain('enforcePwaStandaloneNav');
    expect(baseCss).toContain('-webkit-tap-highlight-color: transparent;');
    expect(baseCss).toMatch(/\*\s*,\s*\*::before\s*,\s*\*::after\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent;/);
    expect(baseCss).toMatch(/:focus:not\(:focus-visible\)\s*\{[^}]*outline:\s*none\s*!important;/);
    expect(baseCss).toContain('-webkit-user-select: none;');
    expect(appJs).toContain('pt-mobile-head-right');
    expect(appJs).toContain('pt-accordion-chevron');
    expect(appJs).toContain('pt-mobile-accordion-cell');
    expect(appJs).toContain('pt-cell-mobile-action');
    expect(baseCss).toContain('grid-template-rows: 0fr;');
    expect(baseCss).toContain('grid-template-rows: 1fr;');
    expect(html).toContain('ad-transcript-inner');
    expect(appJs).toContain('function openOverlay(node)');
    expect(appJs).toContain('function closeOverlay(node, immediate)');
    expect(appJs).toContain('function isOverlayOpen(node)');
    expect(appJs).toContain('function animateSectionEnter(container, staggerSelector)');
    expect(appJs).toContain('function animateContentEnter(container, staggerSelector)');
    expect(appJs).toContain("node.addEventListener('transitionend'");
    expect(appJs).toContain('void container.offsetWidth;');
    expect(baseCss).toContain('scale(0.97)');
    expect(baseCss).toContain('scale(0.96)');
    expect(baseCss).toContain('translateY(24px)');
    expect(appJs).toContain('--stagger-delay');
    expect(baseCss).toContain('250ms cubic-bezier(0.16, 1, 0.3, 1)');
    expect(baseCss).toContain('220ms cubic-bezier(0.16, 1, 0.3, 1)');
    expect(baseCss).toContain('scale(0.98)');
    expect(appJs).toContain('Abrir ficha');
    expect(appJs).toContain("tr.classList.toggle('is-expanded'");
    expect(baseCss).toContain('.patients-toolbar input:not([type="checkbox"])');
    expect(baseCss).toMatch(/\.cols-popover\s+label\s*\{[^}]*display:\s*flex\s*!important;[^}]*flex-direction:\s*row\s*!important;[^}]*align-items:\s*center\s*!important;[^}]*justify-content:\s*flex-start\s*!important;[^}]*white-space:\s*nowrap;[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;/);
    expect(baseCss).toMatch(/\.cols-popover\s+input\[type="checkbox"\]\s*\{[^}]*width:\s*18px\s*!important;[^}]*height:\s*18px\s*!important;[^}]*min-width:\s*18px;[^}]*flex:\s*0 0 18px;/);
    expect(baseCss).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*\.cols-popover\s*\{[^}]*left:\s*0;[^}]*right:\s*0;[^}]*width:\s*100%;[^}]*max-width:\s*100%;[^}]*box-sizing:\s*border-box;/);
    expect(baseCss).not.toMatch(/#tab-patients\s+\.patients-table\s+tbody\s+tr:active\s*\{[^}]*transform:\s*scale/);
    expect(html).toContain('class="fin-month-nav"');
    expect(html).toContain('class="fin-primary-row"');
    expect(html).toContain('class="fin-export-wrap"');
    expect(html.indexOf('class="metrics-grid metrics-grid-3"')).toBeLessThan(
      html.indexOf('<p class="fin-fiscal-note">'),
    );
    expect(html).toContain('class="ov-time-pair"');
    expect(baseCss).toMatch(/\.ov-time-pair\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(html).not.toContain('sessionStorage');
    expect(appJs).not.toContain('sessionStorage');
    const localStorageKeys = Array.from(
      appJs.matchAll(/localStorage\.(?:getItem|setItem)\(([^,)]+)/g),
      (m) => m[1]!.trim(),
    );
    expect(localStorageKeys.length).toBeGreaterThan(0);
    for (const keyExpr of localStorageKeys) {
      expect([
        'PRIVACY_MODE_STORAGE_KEY',
        'PATIENT_COLS_STORAGE_KEY',
        'SIDEBAR_MINI_STORAGE_KEY',
        'AGENDA_SIDEBAR_STORAGE_KEY',
        'AGENDA_LAYERS_STORAGE_KEY',
        'AGENDA_DAY_COUNT_STORAGE_KEY',
        'AGENDA_TIME_SCALE_STORAGE_KEY',
        'AI_BRIEF_COLLAPSED_STORAGE_KEY',
      ]).toContain(keyExpr);
    }
    expect(html).toContain('id="sidebar-collapse-btn"');
    expect(baseCss).toContain('.shell.sidebar-mini .sidebar');
    expect(html).toContain('class="brand-icon-mini"');
    expect(html).toContain('class="nav-item-icon"');
    expect(appJs).toContain('function applySidebarMini(mini, persist)');
    expect(baseCss).toContain('font-variant-numeric: tabular-nums;');
    expect(html).toContain('id="cfg-nav-sessions"');
    expect(html).toContain('id="cfg-pane-sessions"');
    expect(html).toContain('id="cfg-sessions-list"');
    expect(html).toContain('id="cfg-revoke-other-sessions-btn"');
    expect(appJs).toContain('Este dispositivo');
    expect(html).toContain('Encerrar todas as outras sessões');
    expect(html).toContain('sessões sem atividade por 24 horas');
    expect(html).not.toContain('login-security-note');
    const loginBlockMatch = html.match(/<section id="login-view"[\s\S]*?<\/section>/);
    expect(loginBlockMatch?.[0]).toBeTruthy();
    expect(loginBlockMatch?.[0]).not.toContain('24 horas sem atividade');

    expect(html).toContain('<html lang="pt-BR">');
    expect(res.headers['content-language']).toBe('pt-BR');
    expect(html).toContain('<link rel="stylesheet" href="/panel-editor.css?v=1" />');
    expect(html).toMatch(/<script\s+nonce="[^"]+"\s+src="\/panel-editor\.js\?v=1"><\/script>/);
    expect(html).toContain('<textarea id="rec-evo-content" rows="5" maxlength="25000" lang="pt-BR" spellcheck="true"');
    expect(html).toContain('<textarea id="pdoc-content" rows="9" maxlength="45000" lang="pt-BR" spellcheck="true"');
    expect(html).toContain('<textarea id="rec-anamnesis" rows="4" maxlength="25000" lang="pt-BR" spellcheck="true"');
    expect(html).toContain('<textarea id="nc-notes" rows="3" maxlength="1000" lang="pt-BR" spellcheck="true"');
    expect(html).toContain('<input id="pf-cpf" type="text" inputmode="numeric" spellcheck="false"');
    expect(html).toContain('<input id="pf-email" type="email" spellcheck="false"');
    expect(html).toContain('<input id="cfg-crp" type="text" maxlength="40" spellcheck="false"');
    expect(html).toContain('<input id="cfg-slug" type="text" required minlength="3" maxlength="60" spellcheck="false"');
    expect(html).toContain('<input id="cfg-pix-key" type="text" maxlength="140" spellcheck="false"');
    expect(html).toContain('<input id="patient-search" type="text" spellcheck="false"');
    expect(appJs).toContain('function setRichFieldValue(textareaEl, rawValue)');
    expect(appJs).toContain('function renderRichContent(targetEl, rawValue)');

    const forbiddenPanelStrings = [
      'Bloqueio (BLOCK)',
      'Abertura extra (OPEN)',
      'opcional p/ BLOCK',
      'Notificação (popup)',
      'Pendentes (aprovação)',
      '1. Quem (Paciente)',
      'Agenda principal (Principal)',
      'Todos os status',
      'Idade (calculada)',
      'realizada (concluída)',
      'Falta (não comparecimento)',
      'Estado (UF)',
      'Qntd. Sessões',
      'alt="Avatar"',
    ];
    for (const forbidden of forbiddenPanelStrings) {
      expect(html).not.toContain(forbidden);
    }

    expect(html).toContain('id="patients-pagination"');
    expect(html).toContain('id="patients-prev-page"');
    expect(html).toContain('id="patients-next-page"');
    expect(html).toContain('id="ptbr-cal-backdrop"');
    expect(html).toContain('id="cal-pop-close"');
    expect(appJs).toContain('function positionPickerPopover()');
    expect(appJs).toContain('function positionAgendaFiltersPopover()');
    expect(baseCss).toMatch(/\.ptbr-cal-popover\s*\{[^}]*width:\s*296px;[^}]*max-width:\s*calc\(100vw - 24px\);[^}]*box-sizing:\s*border-box;/);
    expect(baseCss).toContain('.ptbr-cal-popover.is-flipped');
    expect(baseCss).toMatch(/\.ptbr-cal-weekdays,\s*\.ptbr-cal-grid\s*\{[^}]*grid-template-columns:\s*repeat\(7,\s*minmax\(0,\s*1fr\)\);/);
    expect(baseCss).toContain('grid-template-rows: repeat(6, 34px);');
    expect(baseCss).toContain('@keyframes ptbrCalFade');
    expect(baseCss).toContain('140ms ease-out both');
    expect(baseCss).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*\.ptbr-cal-popover\s*\{[^}]*left:\s*0\s*!important;[^}]*right:\s*0\s*!important;[^}]*bottom:\s*0\s*!important;[^}]*border-radius:\s*16px 16px 0 0;[^}]*env\(safe-area-inset-bottom/);
    expect(baseCss).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*\.ptbr-cal-day\s*\{[^}]*min-height:\s*40px;/);
    expect(baseCss).toMatch(/\.slot-quick-menu\s*\{[^}]*max-width:\s*calc\(100vw - 24px\);/);
    expect(baseCss).toMatch(/\.agenda-filters-popover\s*\{[^}]*position:\s*fixed;[^}]*max-width:\s*calc\(100vw - 24px\);/);
    expect(html).toContain('id="agenda-side-toggle-btn"');
    expect(html).toContain('id="agenda-side-panel"');
    expect(html).toContain('id="agenda-mini-grid"');
    expect(html).toContain('id="layer-sessions"');
    expect(html).toContain('id="layer-pending"');
    expect(html).toContain('id="layer-tasks"');
    expect(html).toContain('id="layer-blocks"');
    expect(html).toContain('id="layer-gcal"');
    expect(html).toContain('id="agenda-side-summary-free"');
    expect(html).toContain('id="agenda-day-opts-btn"');
    expect(html).toContain('id="agenda-day-opts-popover"');
    expect(html).toContain('data-day-mode="workweek"');
    expect(html).toContain('data-time-scale="15"');
    expect(appJs).toContain("className = 'day-multi-head'");
    expect(baseCss).toContain('.day-multi-head');
    expect(appJs).toContain('timeline-event-rich');
    expect(baseCss).toMatch(/\.now-time-line\s*\{[^}]*background:\s*var\(--primary\);/);
    expect(baseCss).toMatch(/@media\s*\(max-width:\s*768px\)[\s\S]*\.agenda-day-opts-btn/);

    // Agenda fluidity (RAM window cache, CSS-only layer toggle, proportional scroll preservation) & multi-day/mini-cal drag-and-drop with optimistic update + rollback
    expect(appJs).toContain('AGENDA_WINDOW_CACHE_PREFIX');
    expect(appJs).toContain('function computeAgendaWindowRange(fromIso, toIso)');
    expect(appJs).toContain('function findCoveringAgendaWindowEntry(fromIso, toIso)');
    expect(appJs).toContain('async function loadAgendaWindowRange(fromIso, toIso, onRender, options)');
    expect(appJs).toContain('function invalidatePanelCachesForMutation(url)');
    expect(appJs).toContain('function applyAgendaLayerAttributes()');
    expect(baseCss).toContain('data-hide-sessions="1"');
    expect(baseCss).toContain('data-hide-pending="1"');
    expect(baseCss).toContain('data-hide-tasks="1"');
    expect(baseCss).toContain('data-hide-blocks="1"');
    expect(baseCss).toContain('data-hide-gcal="1"');
    expect(appJs).toContain('data-agenda-layer');
    expect(appJs).toContain('pendingAgendaScrollTop');
    expect(appJs).toContain("col.setAttribute('data-date', dayIso)");
    expect(appJs).toContain("dCol.setAttribute('data-date', colDateIso)");
    expect(baseCss).toContain('.agenda-mini-day.is-drop-target');
    expect(baseCss).toContain('.timeline-drag-floating-ghost');
    expect(appJs).toContain('Math.hypot(dx, dy) < 5');
    expect(appJs).toContain('snapshotAgendaWindowCaches');
    expect(appJs).toContain('applyOptimisticAgendaMove');
    expect(appJs).toContain('restoreAgendaWindowCaches');
    expect(appJs).toContain('skipCacheInvalidation: true');

    // Drag-and-drop confirmation modal, right-click context menu, Google Calendar color editor & deleted-calendar recovery
    expect(html).toContain('id="agenda-move-confirm-modal"');
    expect(appJs).toContain('function openAgendaMoveConfirmModal(movePayload)');
    expect(appJs).toContain('function closeAgendaMoveConfirmModal(cancelRevert)');
    expect(appJs).toContain('agendaDragInProgress');
    expect(html).toContain('id="agenda-context-menu"');
    expect(appJs).toContain('function openAgendaContextMenu(ev, target)');
    expect(appJs).toContain('function closeAgendaContextMenu()');
    expect(appJs).toContain("addEventListener('contextmenu'");
    expect(html).toContain('id="cfg-gcal-current-color-dot"');
    expect(html).toContain('data-gcal-edit-color="#134a31"');
    expect(appJs).toContain('/api/panel/google-calendar/color');
    expect(html).toContain('id="cfg-gcal-missing-banner"');
    expect(html).toContain('id="agenda-gcal-missing-banner"');
    expect(appJs).toContain('selectedCalendarMissing');
    expect(appJs).toContain('function syncGoogleCalendarMissingBanners()');

    // Stage 1 Unified Design System tokens, native <select> chevron, .vm-segmented & desktop resize guards
    expect(baseCss).toContain('--ctrl-h: 38px;');
    expect(baseCss).toContain('--ctrl-h-sm: 32px;');
    expect(baseCss).toContain('--radius-ctrl: 10px;');
    expect(baseCss).toContain('--radius-inner: 7px;');
    expect(baseCss).toContain('--radius-card: 14px;');
    expect(baseCss).toContain('--radius-popover: 12px;');
    expect(baseCss).toContain('--radius-modal: 16px;');
    expect(baseCss).toContain('appearance: none;');
    expect(baseCss).toContain('.vm-segmented--primary');
    expect(html).toContain('id="agenda-view-toggle" class="view-toggle vm-segmented vm-segmented--primary"');
    expect(html).toContain('id="type-filter-toggle" class="type-filter-toggle vm-segmented"');
    expect(html).toContain('class="availability-subtabs vm-segmented"');
    expect(html).toContain('class="dur-pills vm-segmented vm-segmented--primary"');
    expect(html).toContain('class="cfg-avatar-pills vm-segmented"');
    expect(html).not.toContain('id="agenda-requests-btn" class="subbar-chip btn-warn"');
    // Stage 1 closure: mobile-only Ações hidden on desktop, unified sliding pill & subpane motion + skeleton
    expect(baseCss).toMatch(/\/\* Mobile-only "Ações"[\s\S]*?\.agenda-mobile-more-btn\s*\{\s*display:\s*none;\s*\}/);
    expect(appJs).toContain('function initAllSlidingPills()');
    expect(appJs).toContain('function syncSlidingPill(container, immediate)');
    expect(appJs).toContain('function animateSubpaneEnter(paneEl)');
    expect(appJs).toContain('function runSubpaneWithSkeleton(');
    expect(appJs).toContain("clearProps: 'transform,opacity'");

    // Centralized motion engine (/panel-motion.css & /panel-motion.js), zero-pop F5 boot & SSR bootstrap
    expect(html).toContain('href="/panel-motion.css?v=35"');
    expect(html).toContain('src="/panel-motion.js?v=15"');
    expect(html).toContain('width="32" height="32"');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(html).toContain("docEl.classList.add('vm-booting')");
    expect(html).toContain("docEl.classList.add('vm-sidebar-mini')");
    expect(html).toContain("docEl.classList.add('vm-privacy-mode', 'privacy-mode')");
    expect(html).toContain("docEl.classList.add('vm-agenda-side-collapsed')");
    expect(appJs).toContain('function setPrivacySafeTitle(');
    expect(appJs).toContain('function syncPrivacyTooltips(');
    expect(appJs).toContain('data-privacy-full-title');
    expect(appJs).toContain('data-privacy-safe-title');
    expect(html).toMatch(/<head>[\s\S]*?<script\s+nonce="[^"]+">[\s\S]*?vm-booting[\s\S]*?<\/script>[\s\S]*?<\/head>/);
    expect(html).toMatch(/<script\s+nonce="[^"]+"\s+id="vm-ssr-bootstrap"\s+type="application\/json">/);
    expect(appJs).toContain('function consumeSsrBootstrap()');
    expect(appJs).toContain('function scheduleSmartSkeleton(');
    expect(appJs).toContain('var SKELETON_DELAY_MS = 150;');
    expect(appJs).toContain('window.VernaMotion');
    expect(appJs).toContain('window.VernaMotion.scheduleSkeleton');
    expect(appJs).toContain('window.VernaMotion.collapseAndRemove');
    expect(appJs).toContain('window.VernaMotion.flashCopied');
    expect(appJs).toContain('window.VernaMotion.pulseUpdated');
    expect(appJs).toContain('window.VernaMotion.animateDirectionalSwap');
    expect(appJs).toContain('window.VernaMotion.animateDirectionalDrill');
    expect(appJs).toContain('window.VernaMotion.animateInsert');
    expect(appJs).toContain('window.VernaMotion.shakeField');
    expect(appJs).toContain('window.VernaMotion.bumpBadge');
    expect(appJs).toContain('window.VernaMotion.syncNavIndicators');
    expect(html).toContain('class="agenda-side-inner"');
    expect(html).toContain('id="fin-status-tabs"');
    expect(html).toContain('agenda-mini-section');
    expect(appJs).toContain("setAttribute('data-agenda-view', state.agendaView)");
    expect(html).toContain('<label for="patient-search"');
    expect(html).toContain('<label for="ad-transcript-input"');
    expect(appJs).toContain('function attachModalBackdropClose(');
    expect(appJs).toContain('ensureBodyOverlayMount(el.slotQuickMenu)');
    expect(appJs).toContain('.main-area > section[id^="tab-"]');
    expect(appJs).toContain('window.VernaMotion.cancelSectionAnimation');
    expect(appJs).toContain('window.VernaMotion.guardRouteFirstMount');
    expect(appJs).toContain('state.mountedTabs');
    expect(baseCss).not.toMatch(/:focus:not\(:focus-visible\)\s*\{[^}]*box-shadow:\s*none/);
    expect(baseCss).not.toMatch(/\.modal-backdrop(?:\.is-open)?\s*\{[^}]*transition:[^;]*backdrop-filter/);
    expect(baseCss).not.toMatch(/\.color-swatch:hover\s*\{[^}]*transform:\s*scale\(/);

    const motionCssRes = await app.inject({ method: 'GET', url: '/panel-motion.css?v=35' });
    expect(motionCssRes.statusCode).toBe(200);
    expect(motionCssRes.headers['content-type']).toContain('text/css');
    expect(motionCssRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(motionCssRes.headers['etag']).toBeTruthy();
    expect(motionCssRes.body).toContain('html.vm-booting *');
    expect(motionCssRes.body).toContain('html.vm-sidebar-mini');
    expect(motionCssRes.body).toContain('html.vm-privacy-mode .privacy-blur');
    expect(motionCssRes.body).toContain('html.privacy-mode .privacy-blur');
    expect(motionCssRes.body).toContain('[data-privacy-sensitive="true"]');
    // Comprehensive Privacy Mode coverage across Meu Dia, Agenda, Pedidos, Pacientes/Prontuário/Docs, Financeiro/Pix & Configurações
    for (const privacySelector of [
      '#tab-overview .metric-value',
      '#myday-patient-name',
      '#myday-session-meta',
      '#myday-evo-title',
      '#myday-evo-content',
      '.timeline-event .timeline-ev-title',
      '.month-pill .pill-title',
      '.appt-row-name',
      '.appt-row-meta',
      '#wl-body .waiting-list-item-main',
      '#appt-detail-modal .ad-transcript-panel textarea',
      '#nc-autocomplete .autocomplete-item',
      '#tab-requests .appt-row-name',
      '#tab-patients .pt-cell-field',
      '#pf-title',
      '#pf-cpf',
      '#rec-anamnesis',
      '#rec-evo-list .evo-content',
      '#pdoc-content',
      '#dv-doc-body',
      '#pf-pane-records .ve-content',
      '#tab-finance .metric-value',
      '#px-summary',
      '#px-brcode',
      '#rc-patient-name',
      '#rc-amount',
      '#mc-brcode',
      '#cfg-pix-key',
    ]) {
      expect(motionCssRes.body).toContain(privacySelector);
    }
    expect(motionCssRes.body).toContain('html.vm-agenda-side-collapsed');
    expect(motionCssRes.body).toContain('--ease-standard: cubic-bezier(0.2, 0, 0, 1)');
    expect(motionCssRes.body).toContain('--ease-exit: cubic-bezier(0.4, 0, 1, 1)');
    expect(motionCssRes.body).not.toContain('cubic-bezier(0.34, 1.4');
    expect(motionCssRes.body).not.toContain('--ease-spring');
    expect(motionCssRes.body).not.toContain('linear(');
    expect(motionCssRes.body).not.toMatch(/cubic-bezier\([^)]*1\.[0-9]/);
    expect(motionCssRes.body).toContain('scrollbar-gutter: stable');
    expect(motionCssRes.body).toContain('.vm-route-mounting');
    expect(motionCssRes.body).toContain('translateY(24px)');
    expect(motionCssRes.body).toContain('scale(0.985)');
    expect(motionCssRes.body).toContain('backdrop-filter: blur(4px)');
    expect(motionCssRes.body).toContain('.modal-backdrop.is-closing');
    expect(motionCssRes.body).toContain('190ms var(--ease-out-quint)');
    expect(motionCssRes.body).toContain('130ms var(--ease-exit)');
    expect(motionCssRes.body).toContain('140ms var(--ease-standard)');
    expect(motionCssRes.body).toContain('210ms var(--ease-standard)');
    expect(motionCssRes.body).toContain('145ms var(--ease-exit)');
    expect(baseCssRes.body).toContain('.main-area > section.panel-card');
    expect(baseCssRes.body).toContain('#ovw-kpi-strip');
    expect(baseCssRes.body).toContain('#tab-finance .metrics-grid-3');
    expect(motionCssRes.body).not.toContain('10c. Canvas-First Design System');
    expect(motionCssRes.body).not.toContain('.cfg-profile-photo-box');
    expect(baseCssRes.body.match(/\{/g)?.length).toBe(baseCssRes.body.match(/\}/g)?.length);
    expect(motionCssRes.body.match(/\{/g)?.length).toBe(motionCssRes.body.match(/\}/g)?.length);
    expect(motionCssRes.body).toContain('vmSectionEnter');
    expect(motionCssRes.body).toContain('vmDirSwapPrev');
    expect(motionCssRes.body).toContain('vmDirSwapNext');
    expect(motionCssRes.body).toContain('vmDrillForward');
    expect(motionCssRes.body).toContain('vmDrillBack');
    expect(motionCssRes.body).toContain('vmItemInsert');
    expect(motionCssRes.body).toContain('vmFieldShake');
    expect(motionCssRes.body).toContain('vmBadgeBump');
    expect(motionCssRes.body).toContain('.vm-row-collapsing');
    expect(motionCssRes.body).toContain('.vm-sheet-grabber');
    expect(motionCssRes.body).toContain('.vm-drawer-grabber');
    expect(baseCssRes.body).not.toContain('inset 3px 0 0');
    expect(motionCssRes.body).not.toContain('inset 3px 0 0');
    expect(motionCssRes.body).not.toContain('.vm-sidebar-active-pill');
    expect(baseCssRes.body).toContain('rgba(19, 74, 49, 0.055)');
    expect(baseCssRes.body).toContain('rgba(19, 74, 49, 0.10)');
    expect(motionCssRes.body).toContain('.vm-mbn-pill');
    expect(motionCssRes.body).toContain('rgba(248, 247, 243, 0.88)');
    expect(motionCssRes.body).toContain('backdrop-filter: blur(10px)');
    expect(motionCssRes.body).toContain('.day-toggle input[type="checkbox"]');
    expect(motionCssRes.body).toContain('input[type="checkbox"]:not(.day-toggle input[type="checkbox"])');
    expect(motionCssRes.body).toContain('input[type="radio"]');
    expect(motionCssRes.body).toContain('appearance: none');
    expect(motionCssRes.body).toContain('.vm-btn-done-check');
    expect(motionCssRes.body).toContain('prefers-reduced-motion');
    expect(motionCssRes.body).toContain('.vm-pill-indicator');
    expect(motionCssRes.body).not.toContain('.settings-nav.vm-segmented');
    expect(motionCssRes.body).not.toContain('.pf-nav.vm-segmented');
    expect(motionCssRes.body).not.toContain('.pf-nav .pf-nav-btn::before');
    expect(motionCssRes.body).not.toContain('.settings-nav .settings-nav-btn::before');
    expect(motionCssRes.body).toMatch(/\.settings-nav \.settings-nav-btn\.active\s*\{[^}]*background:\s*rgba\(19,\s*74,\s*49,\s*0\.08\);[^}]*font-weight:\s*600;/);
    expect(motionCssRes.body).toContain('.vm-glide-bg');
    expect(motionCssRes.body).not.toMatch(/\.vm-glide-menu\s*\{[^}]*position:\s*relative/);
    expect(motionCssRes.body).toMatch(/\.shell\.sidebar-mini\s+\.nav-item\s*\{[^}]*width:\s*100%[^}]*height:\s*40px[^}]*min-height:\s*40px[^}]*justify-content:\s*flex-start/);
    expect(baseCssRes.body).toMatch(/\.brand-icon-mini\s*\{[^}]*width:\s*32px[^}]*height:\s*32px/);
    expect(motionCssRes.body).toContain('.brand-wordmark');
    expect(motionCssRes.body).toContain('.main-area > section[id^="tab-"].hidden');
    expect(motionCssRes.body).toContain('.settings-pane.hidden');
    expect(motionCssRes.body).toContain('.pf-pane.hidden');
    expect(motionCssRes.body).toContain('.vm-alert-check-path');
    expect(motionCssRes.body).toContain('aria-busy="true"');
    expect(motionCssRes.body).toContain('#agenda-layout[data-agenda-view="month"] .agenda-mini-section');
    expect(motionCssRes.body).toContain('@media (hover: none), (pointer: coarse)');
    expect(motionCssRes.body).toContain('width 220ms var(--vm-ease-fluid)');
    expect(motionCssRes.body).toContain('.vm-sidebar-tooltip');
    expect(motionCssRes.body).toContain('.agenda-side-inner');
    expect(motionCssRes.body).toContain('grid-template-rows 220ms var(--vm-ease-fluid)');
    expect(motionCssRes.body).toContain('.vm-toast-stack');
    expect(motionCssRes.body).toContain('.vm-pulse-updated');
    expect(motionCssRes.body).toContain('scale(0.99)');
    expect(motionCssRes.body).toContain('#efeadd');
    expect(motionCssRes.body).toContain('scrollbar-width: thin');
    expect(motionCssRes.body).toContain('env(safe-area-inset-bottom');
    expect(motionCssRes.body).toContain('.is-stuck');
    expect(motionCssRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const motionCss304 = await app.inject({
      method: 'GET',
      url: '/panel-motion.css?v=35',
      headers: { 'if-none-match': String(motionCssRes.headers['etag']) },
    });
    expect(motionCss304.statusCode).toBe(304);
    expect(motionCss304.headers['cache-control']).toBe('public, max-age=31536000, immutable');

    const motionJsRes = await app.inject({ method: 'GET', url: '/panel-motion.js?v=15' });
    expect(motionJsRes.statusCode).toBe(200);
    expect(motionJsRes.headers['content-type']).toContain('application/javascript');
    expect(motionJsRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(motionJsRes.headers['etag']).toBeTruthy();
    expect(() => new Function(motionJsRes.body)).not.toThrow();
    expect(motionJsRes.body).toContain('VernaMotion');
    expect(motionJsRes.body).toContain('animateSectionEnter');
    expect(motionJsRes.body).toContain('cancelSectionAnimation');
    expect(motionJsRes.body).toContain('guardRouteFirstMount');
    expect(motionJsRes.body).toContain('mountedSections');
    expect(motionJsRes.body).toContain('lastAnimateAt');
    expect(motionJsRes.body).toContain('lastMetricValues');
    expect(motionJsRes.body).toContain('pillInit');
    expect(motionJsRes.body).toContain('ResizeObserver');
    expect(motionJsRes.body).toContain('MutationObserver');
    expect(motionJsRes.body).toContain("attributeFilter: ['class']");
    expect(motionJsRes.body).toContain("willChange = 'opacity'");
    expect(motionJsRes.body).toContain('duration: 0.18');
    expect(motionJsRes.body).toContain('document.fonts');
    expect(motionJsRes.body).toContain('< 250');
    expect(motionJsRes.body).toContain('scheduleSkeleton');
    expect(motionJsRes.body).toContain('collapseAndRemove');
    expect(motionJsRes.body).toContain('animateRemove');
    expect(motionJsRes.body).toContain('animateInsert');
    expect(motionJsRes.body).toContain('animateDirectionalSwap');
    expect(motionJsRes.body).toContain('animateDirectionalDrill');
    expect(motionJsRes.body).toContain('shakeField');
    expect(motionJsRes.body).toContain('bumpBadge');
    expect(motionJsRes.body).toContain('flashButtonSuccess');
    expect(motionJsRes.body).not.toContain('initSidebarActiveIndicator');
    expect(motionJsRes.body).not.toContain('.pf-nav');
    expect(motionJsRes.body).toContain('initMobileBottomNavIndicator');
    expect(motionJsRes.body).toContain('syncNavIndicators');
    expect(motionJsRes.body).toContain('initMobileSwipeDismiss');
    expect(motionJsRes.body).toContain('is-closing');
    expect(motionJsRes.body).toContain('openOverlay');
    expect(motionJsRes.body).toContain('closeOverlay');
    expect(motionJsRes.body).toContain('animateMetricValue');
    expect(motionJsRes.body).toContain('var duration = 220;');
    expect(motionJsRes.body).toContain('setButtonBusy');
    expect(motionJsRes.body).toContain('createAnimatedCheckSvg');
    expect(motionJsRes.body).toContain('showToast');
    expect(motionJsRes.body).toContain('flashCopied');
    expect(motionJsRes.body).toContain('pulseUpdated');
    expect(motionJsRes.body).toContain('initSidebarTooltips');
    expect(motionJsRes.body).toContain('initStickyDepthObservers');
    expect(motionJsRes.body).toContain('initGlidingMenus');
    expect(motionJsRes.body).toContain('syncSegmentedControls');
    expect(motionJsRes.body).not.toContain('.settings-nav');
    expect(motionJsRes.body).not.toContain('localStorage');
    expect(motionJsRes.body).not.toContain('sessionStorage');
    expect(motionJsRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const panelMarkupOnly = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    const hasInlineHandlers =
      /\son[a-z]+\s*=/i.test(panelMarkupOnly) ||
      /\b(onclick|onchange|onsubmit|oninput)\s*=/i.test(html) ||
      /javascript\s*:/i.test(html);
    expect(hasInlineHandlers).toBe(false);
    expect(panelMarkupOnly).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toMatch(/\b(onclick|onchange|onsubmit|oninput)\s*=/i);
    expect(html).not.toMatch(/javascript\s*:/i);

    const scripts = Array.from(
      html.matchAll(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/g),
    ).map((m) => m[1]!);
    expect(scripts.length).toBeGreaterThan(0);
    for (const scriptContent of [...scripts, appJs]) {
      expect(() => new Function(scriptContent)).not.toThrow();

      // Static call check (strip comments + quoted strings, ensure no undefined direct function calls)
      let cleanJs = '';
      for (let i = 0; i < scriptContent.length; i += 1) {
        const ch = scriptContent[i]!;
        const nx = scriptContent[i + 1];
        if (ch === '/' && nx === '/') {
          while (i < scriptContent.length && scriptContent[i] !== '\n') i += 1;
          cleanJs += '\n';
        } else if (ch === '/' && nx === '*') {
          i += 2;
          while (
            i + 1 < scriptContent.length &&
            !(scriptContent[i] === '*' && scriptContent[i + 1] === '/')
          ) {
            i += 1;
          }
          i += 1;
          cleanJs += ' ';
        } else if (ch === "'" || ch === '"') {
          cleanJs += ' ';
          i += 1;
          while (i < scriptContent.length) {
            if (scriptContent[i] === '\\') {
              i += 2;
              continue;
            }
            if (scriptContent[i] === ch) break;
            i += 1;
          }
        } else {
          cleanJs += ch;
        }
      }

      const decls = new Set<string>();
      for (const m of cleanJs.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
        decls.add(m[1]!);
      }
      for (const m of cleanJs.matchAll(/\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)/g)) {
        decls.add(m[1]!);
      }
      for (const m of cleanJs.matchAll(/\bfunction(?:\s+[A-Za-z_$][\w$]*)?\s*\(([^)]*)\)/g)) {
        for (const p of m[1]!.split(',')) {
          const trimmed = p.trim();
          if (trimmed) decls.add(trimmed);
        }
      }

      const allowedGlobals = new Set([
        'if', 'for', 'while', 'switch', 'catch', 'return', 'typeof', 'function', 'new', 'throw',
        'delete', 'void', 'Number', 'String', 'Boolean', 'Array', 'Object', 'Date', 'Math',
        'JSON', 'RegExp', 'Error', 'Map', 'Set', 'Promise', 'URLSearchParams', 'FormData',
        'FileReader', 'Blob', 'URL', 'Event', 'AbortController', 'Intl', 'encodeURIComponent',
        'decodeURIComponent', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'setTimeout',
        'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
        'cancelAnimationFrame', 'fetch', 'alert', 'confirm', 'prompt', 'console', 'window',
        'document', 'navigator', 'history', 'location', 'localStorage',
      ]);

      const unresolvedCalls: string[] = [];
      for (const m of cleanJs.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) {
        const name = m[1]!;
        const start = m.index ?? 0;
        const prefix = cleanJs.slice(Math.max(0, start - 12), start);
        if (/\bfunction\s+$/.test(prefix)) continue;
        if (!decls.has(name) && !allowedGlobals.has(name) && !unresolvedCalls.includes(name)) {
          unresolvedCalls.push(name);
        }
      }
      expect(unresolvedCalls).toEqual([]);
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

  it('serves /login and all /painel/* sub-routes with session redirect protection and VernaPsi CORS support', async () => {
    const prof = makeProfessional({ id: 'prof-subroutes-1' });
    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) =>
          where.id === prof.id ? prof : null,
        ),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
    });

    const loginRes = await app.inject({ method: 'GET', url: '/login' });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.headers['cache-control']).toBe('no-store');
    expect(loginRes.body).toContain('Acesse seu consultório');
    expect(loginRes.body).toContain('Continuar com Google');
    expect(loginRes.body).toContain('Voltar ao início');
    expect(loginRes.body).toContain('Termos de Uso');
    expect(loginRes.body).toContain('Política de Privacidade');
    expect(loginRes.body).not.toContain('login-security-note');
    expect(loginRes.body).toContain('<section id="login-view" class="login-wrap">');
    expect(loginRes.body).toContain('<meta name="description" content="');
    expect(loginRes.body).toContain('<meta property="og:type" content="website" />');
    expect(loginRes.body).toContain('<meta property="og:site_name" content="VernaPsi" />');
    expect(loginRes.body).toContain('<meta property="og:locale" content="pt_BR" />');
    expect(loginRes.body).toContain('<meta property="og:url" content="https://vernapsi.com.br/login" />');
    expect(loginRes.body).toContain('<meta property="og:title" content="Entrar · VernaPsi" />');
    expect(loginRes.body).toContain('<meta property="og:image" content="https://vernapsi.com.br/og-image.png" />');
    expect(loginRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(loginRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(loginRes.body).toContain('<meta property="og:image:width" content="1200" />');
    expect(loginRes.body).toContain('<meta property="og:image:height" content="630" />');
    expect(loginRes.body).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(loginRes.body.length).toBeLessThan(20_000);
    expect(loginRes.body).toContain('<html lang="pt-BR">');
    expect(loginRes.body).toContain('class="login-brand-icon" src="/vernapsiicon.png?v=2"');
    expect(loginRes.body).toContain('<span class="login-brand-wordmark">VernaPsi</span>');
    expect(loginRes.body).toContain('@keyframes loginCardEnter');
    expect(loginRes.body).toContain('@keyframes loginShake');
    expect(loginRes.body).toContain('font-variant-numeric: tabular-nums');
    expect(loginRes.body).toContain('color-scheme: light only');
    expect(loginRes.body).toContain('@media (hover: hover) and (pointer: fine)');
    expect(loginRes.body).toContain('@media (prefers-reduced-motion: reduce)');
    expect(loginRes.body).toContain('aria-busy');
    expect(loginRes.body).not.toContain('id="panel-view"');
    expect(loginRes.body).not.toContain('panel-base.css');
    expect(loginRes.body).not.toContain('panel-app.js');
    expect(loginRes.body).not.toContain('panel-motion.css');
    expect(loginRes.body).not.toContain('panel-motion.js');
    expect(loginRes.body).not.toContain('localStorage');
    expect(loginRes.body).not.toContain('sessionStorage');
    expect(loginRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const loginMarkupWithoutScripts = loginRes.body.replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      '',
    );
    expect(loginMarkupWithoutScripts).not.toMatch(/\son[a-z]+\s*=/i);
    const loginScriptMatch = loginRes.body.match(
      /<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/,
    );
    expect(loginScriptMatch).not.toBeNull();
    expect(() => new Function(loginScriptMatch![1])).not.toThrow();

    const subroutes = [
      '/painel/nova-consulta',
      '/painel/agenda',
      '/painel/pedidos',
      '/painel/pacientes',
      '/painel/financeiro',
      '/painel/horarios',
      '/painel/configuracoes',
    ];

    const legacyMyDayRedirect = await app.inject({ method: 'GET', url: '/painel/meu-dia' });
    expect(legacyMyDayRedirect.statusCode).toBe(302);
    expect(legacyMyDayRedirect.headers.location).toBe('/painel');

    for (const routePath of subroutes) {
      const unauthRes = await app.inject({ method: 'GET', url: routePath });
      expect(unauthRes.statusCode).toBe(302);
      expect(unauthRes.headers.location).toBe(`/login?next=${encodeURIComponent(routePath)}`);
    }

    const sessionToken = signToken(
      { pid: prof.id, exp: Date.now() + 60_000 },
      TEST_SESSION_SECRET,
    );
    const sessionCookie = `agenda_session=${sessionToken}`;

    const authLoginRedirect = await app.inject({
      method: 'GET',
      url: '/login?next=%2Fpainel%2Ffinanceiro',
      headers: { cookie: sessionCookie },
    });
    expect(authLoginRedirect.statusCode).toBe(302);
    expect(authLoginRedirect.headers.location).toBe('/painel/financeiro');

    const authLegacyRedirect = await app.inject({
      method: 'GET',
      url: '/painel/meu-dia',
      headers: { cookie: sessionCookie },
    });
    expect(authLegacyRedirect.statusCode).toBe(302);
    expect(authLegacyRedirect.headers.location).toBe('/painel');

    for (const routePath of ['/painel', ...subroutes]) {
      const authRes = await app.inject({
        method: 'GET',
        url: routePath,
        headers: { cookie: sessionCookie },
      });
      expect(authRes.statusCode).toBe(200);
      expect(authRes.headers['cache-control']).toBe('no-store');
      expect(authRes.body).toContain('src="/panel-app.js?v=53"');
      if (routePath === '/painel/pacientes') {
        expect(authRes.body).toContain('<div id="app-view" class="shell">');
        expect(authRes.body).toContain('<a class="nav-item active" data-tab="patients" href="/painel/pacientes">');
        expect(authRes.body).toContain('<section id="tab-patients" class="panel-card">');
        expect(authRes.body).toContain('<section id="tab-overview" class="hidden">');
      }
    }

    const corsAllowed = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: {
        cookie: sessionCookie,
        origin: 'https://www.vernapsi.com.br',
      },
    });
    expect(corsAllowed.headers['access-control-allow-origin']).toBe('https://www.vernapsi.com.br');
    expect(corsAllowed.headers['access-control-allow-credentials']).toBe('true');

    const corsPreflight = await app.inject({
      method: 'OPTIONS',
      url: '/api/panel/me',
      headers: { origin: 'https://vernapsi.com.br' },
    });
    expect(corsPreflight.statusCode).toBe(204);
    expect(corsPreflight.headers['access-control-allow-origin']).toBe('https://vernapsi.com.br');

    const corsDisallowed = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.example' },
    });
    expect(corsDisallowed.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('persists weekly rules & BLOCK overrides in PUT /api/panel/availability and reflects immediately on public /agendar endpoints (local & OAuth Google)', async () => {
    const nowSp = DateTime.now().setZone('America/Sao_Paulo').startOf('day');
    const { HolidaysService } = await import('../src/services/holidays.service');
    const testHolidays = new HolidaysService({ disableExternalFetch: true });
    const holidayDatesSet = await testHolidays.getHolidayDateSetForRange(
      nowSp.toISODate()!,
      nowSp.plus({ days: 25 }).toISODate()!,
    );
    const pickNonHolidayAfter = (startOffset: number): DateTime => {
      let candidate = nowSp.plus({ days: startOffset });
      for (let i = 0; i < 14; i += 1) {
        const iso = candidate.toISODate()!;
        if (!holidayDatesSet.has(iso)) {
          return candidate;
        }
        candidate = candidate.plus({ days: 1 });
      }
      return candidate;
    };
    const fullBlockDt = nowSp.plus({ days: 2 });
    const partialBlockDt = pickNonHolidayAfter(3);
    let disabledWeekdayDt = partialBlockDt.plus({ days: 1 });
    while (
      disabledWeekdayDt.weekday === partialBlockDt.weekday ||
      disabledWeekdayDt.toISODate() === fullBlockDt.toISODate() ||
      holidayDatesSet.has(disabledWeekdayDt.toISODate()!)
    ) {
      disabledWeekdayDt = disabledWeekdayDt.plus({ days: 1 });
    }
    const pastDt = nowSp.minus({ days: 1 });

    const fullBlockIso = fullBlockDt.toISODate()!;
    const partialBlockIso = partialBlockDt.toISODate()!;
    const disabledWeekdayIso = disabledWeekdayDt.toISODate()!;
    const pastIso = pastDt.toISODate()!;

    const localProf = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-local',
      googleCalendarConnected: false,
      calendarProvider: 'LOCAL',
    });
    const oauthProf = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dra-oauth',
      googleCalendarConnected: true,
      calendarProvider: 'GOOGLE',
    });

    const professionals = [localProf, oauthProf];
    const rulesStore: Array<{
      id: string;
      professionalId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      isActive: boolean;
    }> = [];
    const overridesStore: Array<{
      id: string;
      professionalId: string;
      date: Date;
      type: 'BLOCK' | 'OPEN';
      startTime: string | null;
      endTime: string | null;
      reason: string | null;
    }> = [];

    for (const p of professionals) {
      for (const dayOfWeek of [1, 2, 3, 4, 5, 6, 7]) {
        rulesStore.push(
          {
            id: `r-${p.id}-${dayOfWeek}-am`,
            professionalId: p.id,
            dayOfWeek,
            startTime: '08:00',
            endTime: '12:00',
            isActive: true,
          },
          {
            id: `r-${p.id}-${dayOfWeek}-pm`,
            professionalId: p.id,
            dayOfWeek,
            startTime: '14:00',
            endTime: '18:00',
            isActive: true,
          },
        );
      }
    }

    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) =>
          professionals.find((p) => p.id === where.id) ?? null,
        ),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { slug?: string; id?: string } }) =>
          professionals.find(
            (p) =>
              (where.slug ? p.slug === where.slug : true) &&
              (where.id ? p.id === where.id : true),
          ) ?? null,
        ),
      },
      availabilityRule: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; dayOfWeek?: number; isActive?: boolean } }) =>
          rulesStore.filter(
            (r) =>
              r.professionalId === where.professionalId &&
              (where.dayOfWeek !== undefined ? r.dayOfWeek === where.dayOfWeek : true) &&
              (where.isActive !== undefined ? r.isActive === where.isActive : true),
          ),
        ),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => {
          for (let i = rulesStore.length - 1; i >= 0; i -= 1) {
            if (rulesStore[i]!.professionalId === where.professionalId) {
              rulesStore.splice(i, 1);
            }
          }
          return { count: 1 };
        }),
        createMany: vi.fn().mockImplementation(async ({ data }: { data: Array<Record<string, unknown>> }) => {
          data.forEach((d, idx) => {
            rulesStore.push({
              id: `r-new-${rulesStore.length + idx}`,
              professionalId: String(d.professionalId),
              dayOfWeek: Number(d.dayOfWeek),
              startTime: String(d.startTime),
              endTime: String(d.endTime),
              isActive: Boolean(d.isActive),
            });
          });
          return { count: data.length };
        }),
      },
      availabilityOverride: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; date?: Date | { gte?: Date; lte?: Date } } }) =>
          overridesStore.filter((o) => {
            if (o.professionalId !== where.professionalId) return false;
            if (!where.date) return true;
            if (where.date instanceof Date) {
              return o.date.getTime() === where.date.getTime();
            }
            if (where.date.gte && o.date.getTime() < where.date.gte.getTime()) {
              return false;
            }
            if (where.date.lte && o.date.getTime() > where.date.lte.getTime()) {
              return false;
            }
            return true;
          }),
        ),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; date?: { gte?: Date } } }) => {
          for (let i = overridesStore.length - 1; i >= 0; i -= 1) {
            const ov = overridesStore[i]!;
            if (
              ov.professionalId === where.professionalId &&
              (!where.date?.gte || ov.date.getTime() >= where.date.gte.getTime())
            ) {
              overridesStore.splice(i, 1);
            }
          }
          return { count: 1 };
        }),
        createMany: vi.fn().mockImplementation(async ({ data }: { data: Array<Record<string, unknown>> }) => {
          data.forEach((d, idx) => {
            overridesStore.push({
              id: `ov-${overridesStore.length + idx}`,
              professionalId: String(d.professionalId),
              date: d.date as Date,
              type: d.type as 'BLOCK' | 'OPEN',
              startTime: (d.startTime as string | null) ?? null,
              endTime: (d.endTime as string | null) ?? null,
              reason: (d.reason as string | null) ?? null,
            });
          });
          return { count: data.length };
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockResolvedValue({ eventId: 'ev-1', meetingUrl: null }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async () => fakeApi,
    });

    for (const prof of professionals) {
      const token = signToken(
        { pid: prof.id, exp: Date.now() + 60_000 },
        TEST_SESSION_SECRET,
      );
      const cookie = `agenda_session=${token}`;

      const updatedRules = [1, 2, 3, 4, 5, 6, 7].flatMap((dayOfWeek) => {
        if (dayOfWeek === disabledWeekdayDt.weekday) {
          return [
            { dayOfWeek, startTime: '08:00', endTime: '12:00', isActive: false },
          ];
        }
        return [
          { dayOfWeek, startTime: '09:00', endTime: '12:00', isActive: true },
          { dayOfWeek, startTime: '14:00', endTime: '18:00', isActive: true },
        ];
      });

      const pastRes = await app.inject({
        method: 'PUT',
        url: '/api/panel/availability',
        headers: { cookie },
        payload: {
          rules: updatedRules,
          overrides: [{ date: pastIso, type: 'BLOCK', reason: 'Passado' }],
        },
      });
      expect(pastRes.statusCode).toBe(400);

      const putRes = await app.inject({
        method: 'PUT',
        url: '/api/panel/availability',
        headers: { cookie },
        payload: {
          rules: updatedRules,
          overrides: [
            { date: fullBlockIso, type: 'BLOCK', reason: 'Feriado' },
            {
              date: partialBlockIso,
              type: 'BLOCK',
              startTime: '14:00',
              endTime: '16:00',
              reason: 'Atendimento externo na clínica parceira',
            },
          ],
        },
      });
      expect(putRes.statusCode).toBe(200);
      expect(putRes.json().overrides.map((o: { reason: string | null }) => o.reason)).toEqual([
        'Feriado',
        'Atendimento externo na clínica parceira',
      ]);

      const getAvailRes = await app.inject({
        method: 'GET',
        url: '/api/panel/availability',
        headers: { cookie },
      });
      expect(getAvailRes.statusCode).toBe(200);
      expect(getAvailRes.json().overrides).toHaveLength(2);

      const pubRes = await app.inject({
        method: 'GET',
        url: `/api/public/professionals/${prof.slug}`,
      });
      expect(pubRes.statusCode).toBe(200);
      const pubDates = pubRes
        .json()
        .availableDays.map((d: { dateIso: string }) => d.dateIso);
      expect(pubDates).not.toContain(fullBlockIso);
      expect(pubDates).not.toContain(disabledWeekdayIso);
      expect(pubDates).toContain(partialBlockIso);

      const fullBlockedSlots = await app.inject({
        method: 'GET',
        url: `/api/public/professionals/${prof.slug}/slots?date=${fullBlockIso}`,
      });
      expect(fullBlockedSlots.statusCode).toBe(200);
      expect(fullBlockedSlots.json().slots).toEqual([]);

      const partialBlockedSlots = await app.inject({
        method: 'GET',
        url: `/api/public/professionals/${prof.slug}/slots?date=${partialBlockIso}`,
      });
      expect(partialBlockedSlots.statusCode).toBe(200);
      expect(
        partialBlockedSlots.json().slots.map((s: { time: string }) => s.time),
      ).toEqual(['09:00', '10:00', '11:00', '16:00', '17:00']);
    }
  });

  it('supports Stage 3 approval workflow (PENDING -> approve w/ Google Meet & reject frees slot), evolved summary, and custom duration manual booking', async () => {
    const nowSp = DateTime.now().setZone('America/Sao_Paulo');
    let targetDay = nowSp.plus({ days: 2 }).startOf('day');
    while (
      computeBrazilNationalHolidaysFallback(targetDay.year).some(
        (h) => h.date === targetDay.toISODate(),
      )
    ) {
      targetDay = targetDay.plus({ days: 1 });
    }
    const targetDateIso = targetDay.toISODate()!;
    const pastStart = nowSp.minus({ hours: 3 }).toJSDate();
    const pastEnd = nowSp.minus({ hours: 2 }).toJSDate();
    const birthdayMonth = nowSp.month;
    const birthdayIso = `1992-${String(birthdayMonth).padStart(2, '0')}-15`;

    const prof = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-aprovacao',
      name: 'Dra. Juliana',
      googleCalendarConnected: true,
      autoCreateGoogleMeet: true,
      requireBookingApproval: true,
      clinicAddress: 'Av. Brasil, 500',
    });

    const rulesStore = [
      {
        id: 'r-1',
        professionalId: prof.id,
        dayOfWeek: targetDay.weekday,
        startTime: '08:00',
        endTime: '12:00',
        isActive: true,
      },
    ];

    const patientsStore: Array<Record<string, unknown>> = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        professionalId: prof.id,
        name: 'Ana Aniversariante',
        phone: '5511988881111',
        email: 'ana@exemplo.com',
        cpf: null,
        birthDate: new Date(`${birthdayIso}T00:00:00.000Z`),
        notes: null,
        preferredModality: 'ONLINE',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const appointmentsStore: Array<Record<string, unknown>> = [
      {
        id: '99999999-9999-4999-8999-999999999999',
        professionalId: prof.id,
        patientId: '11111111-1111-4111-8111-111111111111',
        startsAt: pastStart,
        endsAt: pastEnd,
        status: 'CONFIRMED',
        modality: 'ONLINE',
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        rejectionReason: null,
        lgpdConsentAt: null,
        cancelledAt: null,
      },
    ];

    const insertCalls: Array<Record<string, unknown>> = [];
    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockImplementation(async (params) => {
        insertCalls.push(params as unknown as Record<string, unknown>);
        return {
          eventId: `g-stage3-${insertCalls.length}`,
          meetingUrl: params.createGoogleMeet
            ? 'https://meet.google.com/stage3-meet'
            : null,
        };
      }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string; slug?: string } }) => {
          if (args.where.id && args.where.id !== prof.id) return null;
          if (args.where.slug && args.where.slug !== prof.slug) return null;
          return prof;
        }),
        findUnique: vi.fn().mockImplementation(async (args: { where: { id?: string } }) =>
          args.where.id === prof.id ? prof : null,
        ),
      },
      availabilityRule: {
        findMany: vi.fn().mockImplementation(async () => rulesStore),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      patient: {
        count: vi.fn().mockImplementation(async () => patientsStore.length),
        findMany: vi.fn().mockImplementation(async () => patientsStore),
        findUnique: vi.fn().mockImplementation(async (args: { where: { professionalId_phone?: { phone: string } } }) =>
          patientsStore.find((p) => p.phone === args.where.professionalId_phone?.phone) ?? null,
        ),
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string } }) =>
          patientsStore.find((p) => p.id === args.where.id) ?? null,
        ),
        upsert: vi.fn().mockImplementation(async ({ create, update }: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
          const existing = patientsStore.find((p) => p.phone === create.phone);
          if (existing) {
            Object.assign(existing, update);
            return existing;
          }
          const created = {
            id: `22222222-2222-4222-8222-22222222222${patientsStore.length + 1}`,
            cpf: null,
            birthDate: null,
            notes: null,
            preferredModality: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...create,
          };
          patientsStore.push(created);
          return created;
        }),
      },
      appointment: {
        count: vi.fn().mockImplementation(async (args?: { where?: { status?: string | { not?: string } } }) => {
          const st = args?.where?.status;
          if (st === 'PENDING') {
            return appointmentsStore.filter((a) => a.status === 'PENDING').length;
          }
          if (st === 'CONFIRMED') {
            return appointmentsStore.filter((a) => a.status === 'CONFIRMED').length;
          }
          return appointmentsStore.filter((a) => a.status !== 'CANCELLED').length;
        }),
        findMany: vi.fn().mockImplementation(async (args?: { where?: { status?: string | { in?: string[] }; endsAt?: { lt?: Date; gt?: Date }; startsAt?: { lt?: Date; lte?: Date } }; select?: unknown }) => {
          let items = [...appointmentsStore];
          const st = args?.where?.status;
          if (typeof st === 'string') {
            items = items.filter((a) => a.status === st);
          } else if (st && typeof st === 'object' && 'in' in st && Array.isArray(st.in)) {
            items = items.filter((a) => st.in!.includes(String(a.status)));
          }
          if (args?.where?.endsAt?.lt) {
            const cutoff = args.where.endsAt.lt.getTime();
            items = items.filter((a) => (a.endsAt as Date).getTime() < cutoff);
          }
          if (args?.where?.endsAt?.gt) {
            const gtMs = args.where.endsAt.gt.getTime();
            items = items.filter((a) => (a.endsAt as Date).getTime() > gtMs);
          }
          if (args?.where?.startsAt?.lt) {
            const ltMs = args.where.startsAt.lt.getTime();
            items = items.filter((a) => (a.startsAt as Date).getTime() < ltMs);
          }
          if (args?.where?.startsAt?.lte) {
            const lteMs = args.where.startsAt.lte.getTime();
            items = items.filter((a) => (a.startsAt as Date).getTime() <= lteMs);
          }
          return items.map((a) => ({
            ...a,
            patient: a.patientId ? (patientsStore.find((p) => p.id === a.patientId) ?? null) : null,
          }));
        }),
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string; endsAt?: { gt?: Date }; startsAt?: { lt?: Date } } }) => {
          if (args.where.id) {
            const found = appointmentsStore.find((a) => a.id === args.where.id);
            if (!found) return null;
            return {
              ...found,
              professional: prof,
              patient: found.patientId ? (patientsStore.find((p) => p.id === found.patientId) ?? null) : null,
            };
          }
          if (args.where.endsAt?.gt && args.where.startsAt?.lt) {
            return (
              appointmentsStore.find(
                (a) =>
                  (a.status === 'PENDING' || a.status === 'CONFIRMED') &&
                  (a.endsAt as Date).getTime() > args.where.endsAt!.gt!.getTime() &&
                  (a.startsAt as Date).getTime() < args.where.startsAt!.lt!.getTime(),
              ) ?? null
            );
          }
          return null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: `33333333-3333-4333-8333-33333333333${appointmentsStore.length + 1}`,
            googleEventId: null,
            meetingUrl: null,
            notes: null,
            rejectionReason: null,
            lgpdConsentAt: null,
            cancelledAt: null,
            ...data,
          };
          appointmentsStore.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const item = appointmentsStore.find((a) => a.id === where.id);
          if (item) Object.assign(item, data);
          return item;
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; status?: string }; data: Record<string, unknown> }) => {
          const matches = appointmentsStore.filter(
            (a) => a.id === where.id && (!where.status || a.status === where.status),
          );
          matches.forEach((m) => Object.assign(m, data));
          return { count: matches.length };
        }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async () => fakeApi,
    });

    const token = signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET);
    const cookie = `agenda_session=${token}`;

    // 1. Public booking with approval -> creates PENDING WITHOUT calling Google Calendar insertEvent
    const req1 = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Paciente Pedido 1',
        phone: '11977770001',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(req1.statusCode).toBe(201);
    expect(req1.json().requiresApproval).toBe(true);
    expect(req1.json().appointment.status).toBe('PENDING');
    expect(req1.json().appointment.meetingUrl).toBeNull();
    expect(insertCalls).toHaveLength(0);

    const req2 = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: targetDateIso,
        time: '10:00',
        name: 'Paciente Pedido 2',
        phone: '11977770002',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(req2.statusCode).toBe(201);
    const req1Id = req1.json().appointment.id;
    const req2Id = req2.json().appointment.id;

    // Pending slots are already blocked publicly
    const slotsBeforeAction = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${prof.slug}/slots?date=${targetDateIso}`,
    });
    expect(slotsBeforeAction.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '08:00',
      '11:00',
    ]);

    // 2. Booking requests list + evolved summary
    const listReq = await app.inject({
      method: 'GET',
      url: '/api/panel/booking-requests',
      headers: { cookie },
    });
    expect(listReq.statusCode).toBe(200);
    expect(listReq.json().requests).toHaveLength(2);

    const summaryRes = await app.inject({
      method: 'GET',
      url: '/api/panel/summary',
      headers: { cookie },
    });
    expect(summaryRes.statusCode).toBe(200);
    const sum = summaryRes.json();
    expect(sum.metrics.pendingBookingRequestsCount).toBe(2);
    expect(sum.metrics.birthdaysThisMonthCount).toBe(1);
    expect(sum.birthdaysThisMonth[0]?.name).toBe('Ana Aniversariante');
    expect(sum.metrics.unresolvedCount).toBe(1);

    // 3. Approve request 1 -> status CONFIRMED + Google Calendar insertEvent + Meet + wa.me
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${req1Id}/approve`,
      headers: { cookie },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().appointment.status).toBe('CONFIRMED');
    expect(approveRes.json().appointment.meetingUrl).toBe('https://meet.google.com/stage3-meet');
    expect(approveRes.json().whatsappUrl).toContain('https://wa.me/5511977770001');
    expect(insertCalls).toHaveLength(1);

    // 4. Reject request 2 with reason -> CANCELLED + frees 10:00 immediately
    const rejectRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${req2Id}/reject`,
      headers: { cookie },
      payload: { reason: 'Agenda pessoal neste horário' },
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json().appointment.status).toBe('CANCELLED');
    expect(rejectRes.json().appointment.rejectionReason).toBe('Agenda pessoal neste horário');
    expect(rejectRes.json().whatsappUrl).toContain('https://wa.me/5511977770002');

    const slotsAfterReject = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${prof.slug}/slots?date=${targetDateIso}`,
    });
    expect(slotsAfterReject.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '08:00',
      '10:00',
      '11:00',
    ]);

    // 5. Manual booking with custom endTime (90 min) & notes + slots-preview
    const previewRes = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${targetDateIso}`,
      headers: { cookie },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().busyIntervals).toHaveLength(1);

    const customManual = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie },
      payload: {
        patientId: '11111111-1111-4111-8111-111111111111',
        date: targetDateIso,
        time: '14:00',
        endTime: '15:30',
        modality: 'IN_PERSON',
        notes: 'Primeira avaliação presencial',
      },
    });
    expect(customManual.statusCode).toBe(201);
    expect(customManual.json().appointment.durationMinutes).toBe(90);
    expect(customManual.json().appointment.endTime).toBe('15:30');
    expect(customManual.json().appointment.notes).toBe('Primeira avaliação presencial');
  });

  it('lists Google calendars, validates reminder prefs in PATCH /api/panel/me, applies calendarId/reminders/attendees on OAuthGoogleCalendarProvider, and handles 404 delete fallback', async () => {
    const prof = makeProfessional({
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      slug: 'dra-gcal-prefs',
      name: 'Dra. Beatriz',
      googleCalendarConnected: true,
      googleCalendarId: 'consultorio@group.calendar.google.com',
      googleCalendarReminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 30 },
          { method: 'email', minutes: 1440 },
        ],
      },
      invitePatientToGoogleEvent: true,
    });
    const disconnectedProf = makeProfessional({
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      slug: 'dra-local-only',
      googleCalendarConnected: false,
      googleCalendarId: null,
    });

    const insertCalls: Array<Record<string, unknown>> = [];
    const deleteCalls: Array<{ calendarId: string; eventId: string }> = [];
    let shouldFailListCalendars = false;
    let should404CustomDelete = false;

    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockImplementation(async (params) => {
        insertCalls.push(params as unknown as Record<string, unknown>);
        return { eventId: `ev-${insertCalls.length}`, meetingUrl: null };
      }),
      deleteEvent: vi.fn().mockImplementation(async (params) => {
        deleteCalls.push(params);
        if (should404CustomDelete && params.calendarId !== 'primary') {
          const err = new Error('Not Found') as Error & { status?: number };
          err.status = 404;
          throw err;
        }
      }),
      listCalendars: vi.fn().mockImplementation(async () => {
        if (shouldFailListCalendars) {
          throw new Error('Google API temporary 503');
        }
        return [
          {
            id: 'primary',
            summary: 'beatriz@gmail.com',
            primary: true,
            backgroundColor: '#1a73e8',
            accessRole: 'owner',
          },
          {
            id: 'consultorio@group.calendar.google.com',
            summary: 'Consultório',
            primary: false,
            backgroundColor: '#0b8043',
            accessRole: 'writer',
          },
        ];
      }),
    };

    const apptRecord = {
      id: '44444444-4444-4444-8444-444444444444',
      professionalId: prof.id,
      patientId: '55555555-5555-4555-8555-555555555555',
      startsAt: DateTime.fromISO('2026-12-22T10:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-22T10:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      status: 'PENDING',
      modality: 'ONLINE',
      googleEventId: null as string | null,
      meetingUrl: null,
      notes: 'Sessão de retorno',
      rejectionReason: null,
      lgpdConsentAt: null,
      cancelledAt: null,
    };

    const patientRecord = {
      id: '55555555-5555-4555-8555-555555555555',
      professionalId: prof.id,
      name: 'Carlos Paciente',
      phone: '5511977778888',
      email: 'carlos@exemplo.com',
      cpf: null,
      birthDate: null,
      notes: null,
      preferredModality: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    let currentProf = { ...prof };
    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return currentProf;
          if (where.id === disconnectedProf.id) return disconnectedProf;
          return null;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return currentProf;
          if (where.id === disconnectedProf.id) return disconnectedProf;
          return null;
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const cleaned = Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          );
          currentProf = { ...currentProf, ...cleaned };
          return currentProf;
        }),
      },
      patient: {
        findFirst: vi.fn().mockResolvedValue(patientRecord),
        findUnique: vi.fn().mockResolvedValue(patientRecord),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async (args?: { where?: { id?: string } }) => {
          if (args?.where?.id === apptRecord.id) {
            return {
              ...apptRecord,
              professional: currentProf,
              patient: patientRecord,
            };
          }
          return null;
        }),
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: apptRecord.id,
          googleEventId: null,
          meetingUrl: null,
          ...data,
        })),
        update: vi.fn().mockResolvedValue(apptRecord),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      oauthCalendarApiFactory: async () => fakeApi,
    });

    const connectedCookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const disconnectedCookie = `agenda_session=${signToken({ pid: disconnectedProf.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Disconnected returns connected: false without 500
    const discRes = await app.inject({
      method: 'GET',
      url: '/api/panel/google-calendars',
      headers: { cookie: disconnectedCookie },
    });
    expect(discRes.statusCode).toBe(200);
    expect(discRes.json()).toEqual({
      connected: false,
      selectedCalendarId: 'primary',
      calendars: [],
      selectedCalendarMissing: false,
      missingCalendarId: null,
      syncPaused: false,
    });

    // 2. Connected lists calendars
    const calRes = await app.inject({
      method: 'GET',
      url: '/api/panel/google-calendars',
      headers: { cookie: connectedCookie },
    });
    expect(calRes.statusCode).toBe(200);
    expect(calRes.json().connected).toBe(true);
    expect(calRes.json().selectedCalendarId).toBe('consultorio@group.calendar.google.com');
    expect(calRes.json().calendars).toHaveLength(2);

    // 3. Google failure returns warning gracefully (HTTP 200)
    shouldFailListCalendars = true;
    const warnRes = await app.inject({
      method: 'GET',
      url: '/api/panel/google-calendars',
      headers: { cookie: connectedCookie },
    });
    expect(warnRes.statusCode).toBe(200);
    expect(warnRes.json().calendars).toEqual([]);
    expect(warnRes.json().warning).toBeTruthy();

    // 4. Zod validation rejects > 5 overrides, invalid method, negative minutes; accepts empty overrides
    const tooManyRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: connectedCookie },
      payload: {
        googleCalendarReminders: {
          useDefault: false,
          overrides: [10, 15, 20, 30, 60, 120].map((m) => ({ method: 'popup', minutes: m })),
        },
      },
    });
    expect(tooManyRes.statusCode).toBe(400);

    const badMethodRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: connectedCookie },
      payload: {
        googleCalendarReminders: {
          useDefault: false,
          overrides: [{ method: 'sms', minutes: 10 }],
        },
      },
    });
    expect(badMethodRes.statusCode).toBe(400);

    const disableRemRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: connectedCookie },
      payload: {
        googleCalendarReminders: {
          useDefault: false,
          overrides: [],
        },
      },
    });
    expect(disableRemRes.statusCode).toBe(200);
    expect(disableRemRes.json().googleCalendarReminders).toEqual({
      useDefault: false,
      overrides: [],
    });

    // Save custom reminders & invite preference back
    const savePrefsRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: connectedCookie },
      payload: {
        googleCalendarId: 'consultorio@group.calendar.google.com',
        googleCalendarReminders: {
          useDefault: false,
          overrides: [
            { method: 'popup', minutes: 30 },
            { method: 'email', minutes: 1440 },
          ],
        },
        invitePatientToGoogleEvent: true,
      },
    });
    expect(savePrefsRes.statusCode).toBe(200);

    // 5. Approve pending booking -> sends custom calendarId, custom reminders, attendees + sendUpdates: 'all'
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${apptRecord.id}/approve`,
      headers: { cookie: connectedCookie },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(insertCalls[0]?.calendarId).toBe('consultorio@group.calendar.google.com');
    expect(insertCalls[0]?.reminders).toEqual({
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
        { method: 'email', minutes: 1440 },
      ],
    });
    expect(insertCalls[0]?.attendees).toEqual([
      { email: 'carlos@exemplo.com', displayName: 'Carlos Paciente' },
    ]);
    expect(insertCalls[0]?.sendUpdates).toBe('all');

    // 6. Direct OAuthGoogleCalendarProvider with default reminders + invitePatientToGoogleEvent=false
    const localProvider = new LocalCalendarProvider(prisma);
    const oauthProvider = new OAuthGoogleCalendarProvider(
      prisma,
      localProvider,
      async () => fakeApi,
      { warn: vi.fn(), error: vi.fn() },
    );
    currentProf = {
      ...currentProf,
      googleCalendarReminders: { useDefault: true, overrides: [] },
      invitePatientToGoogleEvent: false,
    };
    await oauthProvider.createEvent({
      professionalId: prof.id,
      patientId: patientRecord.id,
      patientName: patientRecord.name,
      patientEmail: patientRecord.email,
      startsAt: DateTime.fromISO('2026-12-23T10:00:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      endsAt: DateTime.fromISO('2026-12-23T10:50:00', { zone: 'America/Sao_Paulo' }).toJSDate(),
      bypassScheduleRules: true,
    });
    expect(insertCalls[1]?.reminders).toEqual({ useDefault: true });
    expect(insertCalls[1]?.attendees).toBeUndefined();
    expect(insertCalls[1]?.sendUpdates).toBe('none');

    // 7. Cancel event after switching calendarId handles 404 and falls back to 'primary'
    apptRecord.googleEventId = 'old-primary-evt-9';
    should404CustomDelete = true;
    await expect(
      oauthProvider.cancelEvent({
        professionalId: prof.id,
        appointmentId: apptRecord.id,
      }),
    ).resolves.toBeUndefined();
    expect(deleteCalls).toEqual([
      { calendarId: 'consultorio@group.calendar.google.com', eventId: 'old-primary-evt-9', sendUpdates: 'none' },
      { calendarId: 'primary', eventId: 'old-primary-evt-9', sendUpdates: 'none' },
    ]);
  });

  it('filters Google Family / YouTube calendars unless explicitly selected', async () => {
    expect(isGoogleFamilyCalendar('family123456789012345@group.calendar.google.com')).toBe(true);
    expect(isGoogleFamilyCalendar('consultorio@group.calendar.google.com')).toBe(false);
    expect(isGoogleFamilyCalendar('primary')).toBe(false);

    const prof = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      googleCalendarConnected: true,
      googleCalendarId: 'primary',
      googleRefreshTokenEnc: encryptSecret('refresh-fam-test', TEST_ENC_KEY),
    });

    const prisma = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const fakeApi: OAuthGoogleCalendarApi = {
      listBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn(),
      deleteEvent: vi.fn(),
      listCalendars: vi.fn().mockResolvedValue([
        { id: 'primary', summary: 'Principal', primary: true, accessRole: 'owner' },
        { id: 'family0987654321@group.calendar.google.com', summary: 'Família', primary: false, accessRole: 'writer' },
        { id: 'agenda-psi@group.calendar.google.com', summary: 'Consultório', primary: false, accessRole: 'owner' },
      ]),
    };

    const provider = new OAuthGoogleCalendarProvider(
      prisma,
      new LocalCalendarProvider(prisma),
      async () => fakeApi,
      { warn: vi.fn(), error: vi.fn() },
    );

    const cals = await provider.listCalendars(prof);
    expect(cals.map((c) => c.id)).toEqual([
      'primary',
      'agenda-psi@group.calendar.google.com',
    ]);

    const calsWhenSelected = await provider.listCalendars({
      ...prof,
      googleCalendarId: 'family0987654321@group.calendar.google.com',
    });
    expect(calsWhenSelected.map((c) => c.id)).toContain(
      'family0987654321@group.calendar.google.com',
    );
  });

  it('supports expanded Stage 4 Patient CRM creation, filtering, update, validation and tenant isolation', async () => {
    const prof = makeProfessional({ id: '11111111-1111-4111-8111-111111111111' });
    const otherProf = makeProfessional({
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'outro-psi',
      email: 'outro@exemplo.com',
      googleSub: 'google-sub-outro',
    });

    type StoredPatient = Record<string, unknown> & {
      id: string;
      professionalId: string;
      name: string | null;
      phone: string;
      status: string;
      patientGroup: string;
    };

    const patientsDb: StoredPatient[] = [
      {
        id: '99999999-1111-4111-8111-111111111111',
        professionalId: otherProf.id,
        name: 'Paciente Outro Tenant',
        socialName: null,
        status: 'ACTIVE',
        patientGroup: 'ADULT',
        phone: '5511911110000',
        secondaryPhone: null,
        email: null,
        cpf: null,
        rg: null,
        gender: null,
        birthDate: null,
        tags: [],
        billingPlan: 'PER_SESSION',
        sendReminders: true,
        preferredModality: null,
        notes: null,
        zipCode: null,
        street: null,
        addressNumber: null,
        addressComplement: null,
        neighborhood: null,
        city: null,
        state: null,
        guardianName: null,
        guardianRelationship: null,
        guardianPhone: null,
        guardianCpf: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return prof;
          if (where.id === otherProf.id) return otherProf;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return prof;
          if (where.id === otherProf.id) return otherProf;
          return null;
        }),
      },
      patient: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: Record<string, unknown> }) => {
          return patientsDb
            .filter((p) => {
              if (where.professionalId && p.professionalId !== where.professionalId) return false;
              if (where.status && p.status !== where.status) return false;
              if (where.patientGroup && p.patientGroup !== where.patientGroup) return false;
              return true;
            })
            .map((p) => ({
              ...p,
              _count: { appointments: 2 },
              appointments: [
                {
                  id: 'apt-last-1',
                  startsAt: new Date('2026-12-20T14:00:00.000Z'),
                  endsAt: new Date('2026-12-20T14:50:00.000Z'),
                  status: 'COMPLETED',
                  modality: 'ONLINE',
                },
                {
                  id: 'apt-last-2',
                  startsAt: new Date('2026-12-21T14:00:00.000Z'),
                  endsAt: new Date('2026-12-21T14:50:00.000Z'),
                  status: 'CONFIRMED',
                  modality: 'ONLINE',
                },
                {
                  id: 'apt-cancelled-3',
                  startsAt: new Date('2026-12-19T14:00:00.000Z'),
                  endsAt: new Date('2026-12-19T14:50:00.000Z'),
                  status: 'CANCELLED',
                  modality: 'ONLINE',
                },
              ],
            }));
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId_phone?: { professionalId: string; phone: string } } }) => {
          if (where.id) {
            return patientsDb.find((p) => p.id === where.id) ?? null;
          }
          if (where.professionalId_phone) {
            const { professionalId, phone } = where.professionalId_phone;
            return (
              patientsDb.find(
                (p) => p.professionalId === professionalId && p.phone === phone,
              ) ?? null
            );
          }
          return null;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string; phone?: string } }) => {
          const found = patientsDb.find((p) => {
            if (where.id && p.id !== where.id) return false;
            if (where.professionalId && p.professionalId !== where.professionalId) return false;
            if (where.phone && p.phone !== where.phone) return false;
            return true;
          });
          return found ? { ...found, appointments: [] } : null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created: StoredPatient = {
            id: '77777777-7777-4777-8777-777777777777',
            professionalId: String(data.professionalId),
            name: (data.name as string | null) ?? null,
            socialName: (data.socialName as string | null) ?? null,
            status: String(data.status ?? 'ACTIVE'),
            patientGroup: String(data.patientGroup ?? 'ADULT'),
            phone: String(data.phone),
            secondaryPhone: (data.secondaryPhone as string | null) ?? null,
            email: (data.email as string | null) ?? null,
            cpf: (data.cpf as string | null) ?? null,
            rg: (data.rg as string | null) ?? null,
            gender: (data.gender as string | null) ?? null,
            birthDate: (data.birthDate as Date | null) ?? null,
            tags: Array.isArray(data.tags) ? data.tags : [],
            billingPlan: String(data.billingPlan ?? 'PER_SESSION'),
            sendReminders: Boolean(data.sendReminders ?? true),
            preferredModality: (data.preferredModality as string | null) ?? null,
            notes: (data.notes as string | null) ?? null,
            zipCode: (data.zipCode as string | null) ?? null,
            street: (data.street as string | null) ?? null,
            addressNumber: (data.addressNumber as string | null) ?? null,
            addressComplement: (data.addressComplement as string | null) ?? null,
            neighborhood: (data.neighborhood as string | null) ?? null,
            city: (data.city as string | null) ?? null,
            state: (data.state as string | null) ?? null,
            guardianName: (data.guardianName as string | null) ?? null,
            guardianRelationship: (data.guardianRelationship as string | null) ?? null,
            guardianPhone: (data.guardianPhone as string | null) ?? null,
            guardianCpf: (data.guardianCpf as string | null) ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          patientsDb.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = patientsDb.findIndex((p) => p.id === where.id);
          const cleaned = Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          );
          patientsDb[idx] = { ...patientsDb[idx]!, ...cleaned, updatedAt: new Date() };
          return patientsDb[idx]!;
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Invalid ZIP returns 400
    const badZipRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie },
      payload: {
        name: 'Paciente Inválido',
        phone: '11999998888',
        zipCode: '123',
      },
    });
    expect(badZipRes.statusCode).toBe(400);

    // 2. Create expanded CRM patient
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie },
      payload: {
        name: 'Lucas Ferreira',
        socialName: 'Lucas F.',
        status: 'ACTIVE',
        patientGroup: 'ADOLESCENT',
        phone: '(11) 98765-4321',
        secondaryPhone: '(11) 91234-5678',
        email: 'lucas@exemplo.com',
        cpf: '123.456.789-01',
        rg: '12.345.678-9',
        gender: 'Masculino',
        birthDate: '2010-05-10',
        tags: ['Ansiedade', 'Ansiedade', 'TDAH'],
        billingPlan: 'MONTHLY',
        sendReminders: false,
        preferredModality: 'ONLINE',
        notes: 'Encaminhado pela escola',
        zipCode: '01310-100',
        street: 'Av. Paulista',
        addressNumber: '1000',
        addressComplement: 'Apto 42',
        neighborhood: 'Bela Vista',
        city: 'São Paulo',
        state: 'sp',
        guardianName: 'Maria Ferreira',
        guardianRelationship: 'Mãe',
        guardianPhone: '(11) 97777-6666',
        guardianCpf: '987.654.321-00',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const createdBody = createRes.json();
    expect(createdBody.patient.socialName).toBe('Lucas F.');
    expect(createdBody.patient.patientGroup).toBe('ADOLESCENT');
    expect(createdBody.patient.tags).toEqual(['Ansiedade', 'TDAH']);
    expect(createdBody.patient.billingPlan).toBe('MONTHLY');
    expect(createdBody.patient.sendReminders).toBe(false);
    expect(createdBody.patient.zipCode).toBe('01310100');
    expect(createdBody.patient.state).toBe('SP');
    expect(createdBody.patient.guardianCpf).toBe('98765432100');

    // 3. List with filters (status + group + q) isolates tenant
    const listMatchRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients?status=ACTIVE&group=ADOLESCENT&q=Lucas',
      headers: { cookie },
    });
    expect(listMatchRes.statusCode).toBe(200);
    expect(listMatchRes.json().patients).toHaveLength(1);
    expect(listMatchRes.json().patients[0].sessionsCount).toBe(2);

    const listNoMatchRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients?status=INACTIVE',
      headers: { cookie },
    });
    expect(listNoMatchRes.statusCode).toBe(200);
    expect(listNoMatchRes.json().patients).toHaveLength(0);

    // 4. Patch status -> INACTIVE and clear tags
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${createdBody.patient.id}`,
      headers: { cookie },
      payload: {
        status: 'INACTIVE',
        tags: [],
        guardianCpf: '111',
      },
    });
    expect(patchRes.statusCode).toBe(400);

    const patchOkRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${createdBody.patient.id}`,
      headers: { cookie },
      payload: {
        status: 'INACTIVE',
        tags: [],
      },
    });
    expect(patchOkRes.statusCode).toBe(200);
    expect(patchOkRes.json().patient.status).toBe('INACTIVE');
    expect(patchOkRes.json().patient.tags).toEqual([]);

    // 5. Cross-tenant patient detail returns 404
    const crossTenantRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients/99999999-1111-4111-8111-111111111111',
      headers: { cookie },
    });
    expect(crossTenantRes.statusCode).toBe(404);
  });

  it('returns consolidated GET /api/panel/overview isolated strictly by professional_id', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-alice',
      defaultSessionPriceCents: 18000,
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dr-bruno',
      email: 'bruno@exemplo.com',
      googleSub: 'sub-bruno',
    });

    const nowDt = DateTime.now().setZone('America/Sao_Paulo');
    const todayStart = nowDt.startOf('day');
    const todayAppt1 = {
      id: '11111111-0000-4000-8000-000000000001',
      professionalId: profA.id,
      patientId: 'pat-a1',
      startsAt: todayStart.plus({ hours: 9 }).toJSDate(),
      endsAt: todayStart.plus({ hours: 9, minutes: 50 }).toJSDate(),
      status: 'CONFIRMED',
      modality: 'ONLINE',
      googleEventId: null,
      meetingUrl: null,
      notes: null,
      rejectionReason: null,
      priceCents: 20000,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: todayStart.plus({ hours: 9 }).toJSDate(),
      paymentNotes: null,
      lgpdConsentAt: null,
      patient: {
        id: 'pat-a1',
        name: 'Ana Paula',
        phone: '5511999991111',
        email: 'ana@exemplo.com',
        cpf: null,
        customSessionPriceCents: null,
      },
    };
    const todayAppt2Cancelled = {
      ...todayAppt1,
      id: '11111111-0000-4000-8000-000000000002',
      startsAt: todayStart.plus({ hours: 10 }).toJSDate(),
      endsAt: todayStart.plus({ hours: 10, minutes: 50 }).toJSDate(),
      status: 'CANCELLED',
      paymentStatus: 'PENDING',
    };
    const pendingApptA = {
      ...todayAppt1,
      id: '11111111-0000-4000-8000-000000000003',
      startsAt: todayStart.plus({ days: 1, hours: 14 }).toJSDate(),
      endsAt: todayStart.plus({ days: 1, hours: 14, minutes: 50 }).toJSDate(),
      status: 'PENDING',
      paymentStatus: 'PENDING',
      paidAt: null,
      paymentMethod: null,
      priceCents: 18000,
      patient: {
        id: 'pat-a2',
        name: 'Rafael Costa',
        phone: '5511988882222',
        email: null,
        cpf: null,
        customSessionPriceCents: null,
      },
    };
    const profBAppt = {
      ...todayAppt1,
      id: '22222222-0000-4000-8000-000000000001',
      professionalId: profB.id,
      status: 'PENDING',
      priceCents: 99900,
    };

    const allAppts = [todayAppt1, todayAppt2Cancelled, pendingApptA, profBAppt];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      appointment: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; status?: unknown; startsAt?: { gte: Date; lt: Date } } }) => {
          return allAppts.filter((a) => {
            if (a.professionalId !== where.professionalId) return false;
            if (where.status === 'PENDING' && a.status !== 'PENDING') return false;
            if (
              typeof where.status === 'object' &&
              where.status !== null &&
              'not' in where.status &&
              a.status === (where.status as { not: string }).not
            ) {
              return false;
            }
            if (where.startsAt) {
              if (a.startsAt < where.startsAt.gte || a.startsAt >= where.startsAt.lt) {
                return false;
              }
            }
            return true;
          });
        }),
        count: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; status: string } }) => {
          return allAppts.filter(
            (a) => a.professionalId === where.professionalId && a.status === where.status,
          ).length;
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });

    const unauthRes = await app.inject({
      method: 'GET',
      url: '/api/panel/overview',
    });
    expect(unauthRes.statusCode).toBe(401);

    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const res = await app.inject({
      method: 'GET',
      url: '/api/panel/overview',
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.todayCount).toBe(1);
    expect(body.pendingApprovalsCount).toBe(1);
    expect(body.todayAppointments).toHaveLength(1);
    expect(body.todayAppointments[0].patient.name).toBe('Ana Paula');
    expect(body.pendingAppointments).toHaveLength(1);
    expect(body.pendingAppointments[0].patient.name).toBe('Rafael Costa');
    expect(body.monthSummary.receivedCents).toBe(20000);
    // Note: pendingApptA only enters monthSummary when startsAt is in current month
    expect(typeof body.monthSummary.pendingCents).toBe('number');
    expect(typeof body.monthSummary.overdueCents).toBe('number');
  });

  it('normalizes publicSlug, rejects duplicate slugs across professionals with 409, and isolates timeFormat by professional_id', async () => {
    let profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-alice',
      timeFormat: '24h',
    });
    let profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dr-bruno',
      email: 'bruno@exemplo.com',
      googleSub: 'sub-bruno',
      timeFormat: '24h',
    });

    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          const all = [profA, profB];
          if (where.id) return all.find((p) => p.id === where.id) ?? null;
          if (where.slug) return all.find((p) => p.slug === where.slug) ?? null;
          return null;
        }),
        findFirst: vi.fn().mockImplementation(
          async ({
            where,
          }: {
            where: { slug?: string; id?: string | { not?: string } };
          }) => {
            const all = [profA, profB];
            return (
              all.find((p) => {
                if (where.slug && p.slug !== where.slug) return false;
                if (typeof where.id === 'string' && p.id !== where.id) return false;
                if (
                  typeof where.id === 'object' &&
                  where.id !== null &&
                  where.id.not &&
                  p.id === where.id.not
                ) {
                  return false;
                }
                return true;
              }) ?? null
            );
          },
        ),
        update: vi.fn().mockImplementation(
          async ({
            where,
            data,
          }: {
            where: { id: string };
            data: Partial<Professional>;
          }) => {
            const cleaned: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(data)) {
              if (v !== undefined) cleaned[k] = v;
            }
            if (where.id === profA.id) {
              profA = { ...profA, ...(cleaned as Partial<Professional>) };
              return profA;
            }
            if (where.id === profB.id) {
              profB = { ...profB, ...(cleaned as Partial<Professional>) };
              return profB;
            }
            throw new Error('Professional not found');
          },
        ),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Conflict when Prof A tries to take Prof B's slug (even with uppercase/spaces/accents)
    const conflictRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: cookieA },
      payload: { publicSlug: '  Dr Bruno  ' },
    });
    expect(conflictRes.statusCode).toBe(409);
    expect(conflictRes.json().error).toContain('já está em uso');
    expect(profA.slug).toBe('dra-alice');

    // 2. Normalization succeeds when slug is unique, and updates timeFormat strictly for Prof A
    const updateARes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: cookieA },
      payload: {
        publicSlug: '  Dra. Alice Mendes  ',
        timeFormat: '12h',
      },
    });
    expect(updateARes.statusCode).toBe(200);
    expect(updateARes.json().slug).toBe('dra-alice-mendes');
    expect(updateARes.json().publicSlug).toBe('dra-alice-mendes');
    expect(updateARes.json().publicBookingPath).toBe('/agendar/dra-alice-mendes');
    expect(updateARes.json().timeFormat).toBe('12h');

    // 3. Prof B remains untouched (multi-tenant isolation)
    const meBRes = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: cookieB },
    });
    expect(meBRes.statusCode).toBe(200);
    expect(meBRes.json().slug).toBe('dr-bruno');
    expect(meBRes.json().timeFormat).toBe('24h');

    // 4. Prof A can update settings keeping their own slug without self-conflict, and switch back to 24h
    const updateSelfRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie: cookieA },
      payload: {
        slug: 'dra-alice-mendes',
        timeFormat: '24h',
      },
    });
    expect(updateSelfRes.statusCode).toBe(200);
    expect(updateSelfRes.json().timeFormat).toBe('24h');
  });

  it('validates and formats strict 24h and 12h AM/PM time inputs while rejecting letters', () => {
    // 24h mode: accepts 00:00..23:59 and rejects letters, 24:00, or inline AM/PM text
    expect(parseStrictTimeInput('00:00', '24h')).toBe('00:00');
    expect(parseStrictTimeInput('9:30', '24h')).toBe('09:30');
    expect(parseStrictTimeInput('1400', '24h')).toBe('14:00');
    expect(parseStrictTimeInput('23:59', '24h')).toBe('23:59');
    expect(parseStrictTimeInput('24:00', '24h')).toBe('');
    expect(parseStrictTimeInput('14:60', '24h')).toBe('');
    expect(parseStrictTimeInput('2:00 pm', '24h')).toBe('');
    expect(parseStrictTimeInput('abc', '24h')).toBe('');

    // 12h AM/PM mode: accepts 01:00..12:59 paired with explicit AM/PM select
    expect(parseStrictTimeInput('12:00', '12h', 'AM')).toBe('00:00');
    expect(parseStrictTimeInput('08:30', '12h', 'AM')).toBe('08:30');
    expect(parseStrictTimeInput('12:15', '12h', 'PM')).toBe('12:15');
    expect(parseStrictTimeInput('11:00', '12h', 'PM')).toBe('23:00');
    expect(parseStrictTimeInput('1100', '12h', 'PM')).toBe('23:00');
    expect(parseStrictTimeInput('13:00', '12h', 'PM')).toBe('');
    expect(parseStrictTimeInput('00:30', '12h', 'AM')).toBe('');
    expect(parseStrictTimeInput('11:00 AM', '12h', 'AM')).toBe('');
    expect(parseStrictTimeInput('09:00', '12h', null)).toBe('');

    // Formatting and input splitting
    expect(formatTimeForMode('00:05', '12h')).toBe('12:05 AM');
    expect(formatTimeForMode('14:30', '12h')).toBe('02:30 PM');
    expect(formatTimeForMode('14:30', '24h')).toBe('14:30');
    expect(splitTimeForInput('23:00', '12h')).toEqual({ value: '11:00', meridiem: 'PM' });
    expect(splitTimeForInput('00:15', '12h')).toEqual({ value: '12:15', meridiem: 'AM' });
    expect(splitTimeForInput('23:00', '24h')).toEqual({ value: '23:00', meridiem: 'PM' });
  });

  it('exposes Agenda blocks in annual/slots-preview/availability and enforces professional_id on override PATCH/DELETE', async () => {
    const profA = makeProfessional({
      id: 'prof-block-a',
      slug: 'dra-block-a',
      email: 'block-a@vernapsi.test',
    });
    const profB = makeProfessional({
      id: 'prof-block-b',
      slug: 'dr-block-b',
      email: 'block-b@vernapsi.test',
    });
    const ovIdA1 = '11111111-1111-4111-8111-111111111111';
    const ovIdA2 = '22222222-2222-4222-8222-222222222222';
    const overridesStore = [
      {
        id: ovIdA1,
        professionalId: profA.id,
        date: new Date('2026-10-15T00:00:00.000Z'),
        type: 'BLOCK' as const,
        startTime: '12:00',
        endTime: '13:30',
        reason: 'Almoço',
        createdAt: new Date(),
      },
      {
        id: ovIdA2,
        professionalId: profA.id,
        date: new Date('2026-10-20T00:00:00.000Z'),
        type: 'BLOCK' as const,
        startTime: null,
        endTime: null,
        reason: 'Congresso',
        createdAt: new Date(),
      },
    ];

    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          const all = [profA, profB];
          if (where.id) return all.find((p) => p.id === where.id) ?? null;
          if (where.slug) return all.find((p) => p.slug === where.slug) ?? null;
          return null;
        }),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'rule-thu',
            professionalId: profA.id,
            dayOfWeek: 4,
            startTime: '08:00',
            endTime: '18:00',
            isActive: true,
          },
        ]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; date?: Date | { gte?: Date; lte?: Date } } }) =>
          overridesStore.filter((ov) => {
            if (ov.professionalId !== where.professionalId) return false;
            if (!where.date) return true;
            if (where.date instanceof Date) return ov.date.getTime() === where.date.getTime();
            if (where.date.gte && ov.date.getTime() < where.date.gte.getTime()) return false;
            if (where.date.lte && ov.date.getTime() > where.date.lte.getTime()) return false;
            return true;
          }),
        ),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) =>
          overridesStore.find((ov) => ov.id === where.id && ov.professionalId === where.professionalId) ?? null,
        ),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: '33333333-3333-4333-8333-333333333333',
            professionalId: String(data.professionalId),
            date: data.date as Date,
            type: (data.type as 'BLOCK' | 'OPEN') ?? 'BLOCK',
            startTime: (data.startTime as string | null) ?? null,
            endTime: (data.endTime as string | null) ?? null,
            reason: (data.reason as string | null) ?? null,
            createdAt: new Date(),
          };
          overridesStore.push(created as (typeof overridesStore)[number]);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId: string }; data: Record<string, unknown> }) => {
          const idx = overridesStore.findIndex((ov) => ov.id === where.id && ov.professionalId === where.professionalId);
          if (idx < 0) throw new Error('Not found');
          overridesStore[idx] = { ...overridesStore[idx]!, ...(data as Partial<typeof overridesStore[number]>) };
          return overridesStore[idx]!;
        }),
        delete: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) => {
          const idx = overridesStore.findIndex((ov) => ov.id === where.id && ov.professionalId === where.professionalId);
          if (idx < 0) throw new Error('Not found');
          const [removed] = overridesStore.splice(idx, 1);
          return removed;
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      agendaItem: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      holiday: {
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi.fn().mockResolvedValue(null),
      },
      holidayOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv({ APP_BASE_URL: 'https://vernapsi.com.br' }),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Annual summary reports partial & full-day blocks + reasons for Prof A only
    const annualRes = await app.inject({
      method: 'GET',
      url: '/api/panel/calendar/annual?year=2026',
      headers: { cookie: cookieA },
    });
    expect(annualRes.statusCode).toBe(200);
    const annualJson = annualRes.json();
    expect(annualJson.days['2026-10-15']).toMatchObject({
      hasPartialBlock: true,
      hasFullDayBlock: false,
      blockReasons: ['Almoço'],
    });
    expect(annualJson.days['2026-10-20']).toMatchObject({
      hasFullDayBlock: true,
      hasPartialBlock: false,
      blockReasons: ['Congresso'],
    });

    // 2. slots-preview returns blockOverrides for the date
    const slotsRes = await app.inject({
      method: 'GET',
      url: '/api/panel/slots-preview?date=2026-10-15',
      headers: { cookie: cookieA },
    });
    expect(slotsRes.statusCode).toBe(200);
    expect(slotsRes.json().blockOverrides).toEqual([
      expect.objectContaining({
        id: ovIdA1,
        date: '2026-10-15',
        startTime: '12:00',
        endTime: '13:30',
        reason: 'Almoço',
        isFullDay: false,
      }),
    ]);

    // 3. Cross-tenant PATCH / DELETE returns 404
    const crossPatch = await app.inject({
      method: 'PATCH',
      url: `/api/panel/availability/overrides/${ovIdA1}`,
      headers: { cookie: cookieB },
      payload: { reason: 'Invasão' },
    });
    expect(crossPatch.statusCode).toBe(404);

    const crossDelete = await app.inject({
      method: 'DELETE',
      url: `/api/panel/availability/overrides/${ovIdA1}`,
      headers: { cookie: cookieB },
    });
    expect(crossDelete.statusCode).toBe(404);

    // 4. Owner PATCH updates reason/all-day and DELETE removes override
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/availability/overrides/${ovIdA1}`,
      headers: { cookie: cookieA },
      payload: { startTime: null, endTime: null, reason: 'Almoço estendido' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().override.reason).toBe('Almoço estendido');
    expect(patchRes.json().override.startTime).toBeNull();

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/availability/overrides/${ovIdA1}`,
      headers: { cookie: cookieA },
    });
    expect(delRes.statusCode).toBe(200);
    expect(overridesStore.some((o) => o.id === ovIdA1)).toBe(false);

    // 5. POST /api/panel/availability/overrides creates isolated manual block from timeline drag-to-create
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/panel/availability/overrides',
      headers: { cookie: cookieA },
      payload: {
        date: '2026-10-22',
        type: 'BLOCK',
        startTime: '15:00',
        endTime: '16:30',
        reason: 'Supervisão',
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().override).toMatchObject({
      date: '2026-10-22',
      type: 'BLOCK',
      startTime: '15:00',
      endTime: '16:30',
      reason: 'Supervisão',
    });

    // Verify Prof B cannot see Prof A's newly created block in GET /api/panel/availability
    const availBRes = await app.inject({
      method: 'GET',
      url: '/api/panel/availability?from=2026-10-01&to=2026-10-31',
      headers: { cookie: cookieB },
    });
    expect(availBRes.statusCode).toBe(200);
    expect(availBRes.json().overrides).toEqual([]);
  });
});

describe('Revocable DB Sessions, Idle Timeout & Multi-Tenant Isolation', () => {
  it('parses device labels and masks IPv4/IPv6 addresses cleanly', () => {
    expect(
      parseDeviceLabel(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome no Windows');
    expect(
      parseDeviceLabel(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari no iPhone');
    expect(parseDeviceLabel('')).toBe('Navegador desconhecido');

    expect(maskIpAddress('189.45.210.88')).toBe('189.45.x.x');
    expect(maskIpAddress('::ffff:192.168.10.25')).toBe('192.168.x.x');
    expect(maskIpAddress('2804:14d:5c60:1234::1')).toBe('2804:14d:xxxx:xxxx');
    expect(maskIpAddress(undefined)).toBe('IP indisponível');
  });

  it('persists sessions in PostgreSQL, enforces 24h idle / 7d absolute expiry, revokes on logout, and isolates /api/panel/sessions', async () => {
    const profA = makeProfessional({
      id: 'aaaa1111-1111-4111-8111-111111111111',
      slug: 'dra-alice-sess',
      email: 'alice.sess@example.com',
      googleSub: 'sub-alice-sess',
    });
    const profB = makeProfessional({
      id: 'bbbb2222-2222-4222-8222-222222222222',
      slug: 'dr-bruno-sess',
      email: 'bruno.sess@example.com',
      googleSub: 'sub-bruno-sess',
    });

    interface SessionRow {
      id: string;
      professionalId: string;
      tokenHash: string;
      deviceLabel: string;
      ipMasked: string;
      createdAt: Date;
      lastSeenAt: Date;
      expiresAt: Date;
      revokedAt: Date | null;
    }

    const sessionsStore: SessionRow[] = [];
    const pros = [profA, profB];
    let seq = 1;

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async (args: { where: { id?: string; OR?: Array<{ googleSub?: string; email?: string }> } }) => {
          if (args.where.id) {
            return pros.find((p) => p.id === args.where.id && p.isActive) ?? null;
          }
          if (args.where.OR) {
            for (const clause of args.where.OR) {
              const found = pros.find(
                (p) =>
                  (clause.googleSub && p.googleSub === clause.googleSub) ||
                  (clause.email && p.email === clause.email),
              );
              if (found) return found;
            }
          }
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async (args: { where: { id?: string } }) => {
          return pros.find((p) => p.id === args.where.id) ?? null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const target = pros.find((p) => p.id === where.id)!;
          Object.assign(target, data);
          return target;
        }),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(5),
      },
      session: {
        create: vi.fn().mockImplementation(async ({ data }: { data: Omit<SessionRow, 'id' | 'createdAt' | 'revokedAt'> }) => {
          const created: SessionRow = {
            id: `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
            professionalId: data.professionalId,
            tokenHash: data.tokenHash,
            deviceLabel: data.deviceLabel,
            ipMasked: data.ipMasked,
            createdAt: new Date(data.lastSeenAt.getTime()),
            lastSeenAt: new Date(data.lastSeenAt.getTime()),
            expiresAt: new Date(data.expiresAt.getTime()),
            revokedAt: null,
          };
          sessionsStore.push(created);
          return created;
        }),
        findUnique: vi.fn().mockImplementation(async (args: { where: { tokenHash: string } }) => {
          const found = sessionsStore.find((s) => s.tokenHash === args.where.tokenHash);
          if (!found) return null;
          return {
            ...found,
            professional: pros.find((p) => p.id === found.professionalId) ?? null,
          };
        }),
        findMany: vi.fn().mockImplementation(async (args: {
          where: {
            professionalId: string;
            revokedAt: null;
            expiresAt: { gt: Date };
            lastSeenAt: { gte: Date };
          };
        }) => {
          return sessionsStore
            .filter(
              (s) =>
                s.professionalId === args.where.professionalId &&
                s.revokedAt === null &&
                s.expiresAt.getTime() > args.where.expiresAt.gt.getTime() &&
                s.lastSeenAt.getTime() >= args.where.lastSeenAt.gte.getTime(),
            )
            .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
        }),
        updateMany: vi.fn().mockImplementation(async (args: {
          where: {
            id?: string | { not: string };
            professionalId?: string;
            tokenHash?: string;
            revokedAt?: null;
          };
          data: { lastSeenAt?: Date; revokedAt?: Date };
        }) => {
          let count = 0;
          for (const s of sessionsStore) {
            if (args.where.tokenHash && s.tokenHash !== args.where.tokenHash) continue;
            if (args.where.professionalId && s.professionalId !== args.where.professionalId) continue;
            if (args.where.revokedAt === null && s.revokedAt !== null) continue;
            if (typeof args.where.id === 'string' && s.id !== args.where.id) continue;
            if (
              args.where.id &&
              typeof args.where.id === 'object' &&
              args.where.id.not === s.id
            ) {
              continue;
            }
            if (args.data.lastSeenAt) s.lastSeenAt = args.data.lastSeenAt;
            if (args.data.revokedAt) s.revokedAt = args.data.revokedAt;
            count += 1;
          }
          return { count };
        }),
      },
    } as unknown as PrismaClient;

    let activeOAuthProf = profA;
    const fakeGoogleOAuth: GoogleOAuthClient = {
      generateAuthUrl: (st) => `https://accounts.google.com/o/oauth2/v2/auth?state=${st}`,
      exchangeCode: async () => ({
        accessToken: 'ya29.access',
        refreshToken: '1//refresh',
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: activeOAuthProf.googleSub!,
          email: activeOAuthProf.email!,
          emailVerified: true,
          name: activeOAuthProf.name,
          avatarUrl: null,
        },
      }),
    };

    const env = makeEnv();
    const authService = new AuthService(prisma, env, fakeGoogleOAuth);
    const app = await buildApp({
      env,
      prisma,
      googleOAuthClient: fakeGoogleOAuth,
    });

    async function performOAuthLogin(prof: Professional, userAgent: string, ip: string) {
      activeOAuthProf = prof;
      const start = await app.inject({ method: 'GET', url: '/auth/google' });
      const state = new URL(start.headers.location!).searchParams.get('state')!;
      const stateCookie = (start.headers['set-cookie'] as string).split(';')[0]!;
      const cb = await app.inject({
        method: 'GET',
        url: `/auth/google/callback?code=c&state=${encodeURIComponent(state)}`,
        headers: {
          cookie: stateCookie,
          'user-agent': userAgent,
          'x-forwarded-for': ip,
        },
      });
      expect(cb.statusCode).toBe(302);
      const setCookies = cb.headers['set-cookie'] as string[];
      const sessionLine = setCookies.find((c) => c.startsWith('agenda_session='))!;
      expect(sessionLine).toContain('HttpOnly');
      expect(sessionLine).toContain('Secure');
      expect(sessionLine).toContain('SameSite=Lax');
      const pair = sessionLine.split(';')[0]!;
      const rawToken = decodeURIComponent(pair.slice('agenda_session='.length));
      return { pair, rawToken };
    }

    // 1. Login A from 2 devices and Login B from 1 device
    const loginA1 = await performOAuthLogin(
      profA,
      'Mozilla/5.0 (Windows NT 10.0) Chrome/131.0.0.0 Safari/537.36',
      '200.10.20.30',
    );
    const loginA2 = await performOAuthLogin(
      profA,
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1',
      '200.10.99.88',
    );
    const loginB1 = await performOAuthLogin(
      profB,
      'Mozilla/5.0 (Macintosh; Intel Mac OS X) Firefox/133.0',
      '177.22.33.44',
    );

    expect(sessionsStore).toHaveLength(3);
    expect(sessionsStore[0]!.tokenHash).toBe(hashSessionToken(loginA1.rawToken));
    expect(sessionsStore[0]!.tokenHash).not.toBe(loginA1.rawToken);
    expect(sessionsStore[0]!.deviceLabel).toBe('Chrome no Windows');
    expect(sessionsStore[0]!.ipMasked).toBe('200.10.x.x');
    expect(sessionsStore[1]!.deviceLabel).toBe('Safari no iPhone');

    // 2. Throttle lastSeenAt (< 5 min does not write, >= 5 min updates) and idle/absolute expiry
    const t0 = sessionsStore[0]!.lastSeenAt.getTime();
    const withinThrottle = new Date(t0 + SESSION_LAST_SEEN_THROTTLE_MS - 60_000);
    expect(await authService.getAuthenticatedSession(loginA1.rawToken, withinThrottle)).not.toBeNull();
    expect(sessionsStore[0]!.lastSeenAt.getTime()).toBe(t0);

    const pastThrottle = new Date(t0 + SESSION_LAST_SEEN_THROTTLE_MS + 1_000);
    expect(await authService.getAuthenticatedSession(loginA1.rawToken, pastThrottle)).not.toBeNull();
    expect(sessionsStore[0]!.lastSeenAt.getTime()).toBe(pastThrottle.getTime());

    const pastIdle = new Date(
      pastThrottle.getTime() + SESSION_IDLE_TTL_SECONDS * 1000 + 1_000,
    );
    expect(await authService.getAuthenticatedSession(loginA1.rawToken, pastIdle)).toBeNull();

    // Reset lastSeenAt recently, verify 7-day absolute limit still rejects
    sessionsStore[0]!.lastSeenAt = new Date(
      sessionsStore[0]!.createdAt.getTime() + SESSION_TTL_SECONDS * 1000,
    );
    const pastAbsolute = new Date(
      sessionsStore[0]!.createdAt.getTime() + SESSION_TTL_SECONDS * 1000 + 1_000,
    );
    expect(await authService.getAuthenticatedSession(loginA1.rawToken, pastAbsolute)).toBeNull();

    // Restore valid timestamps for live HTTP checks
    const nowFresh = new Date();
    for (const s of sessionsStore) {
      s.lastSeenAt = nowFresh;
      s.expiresAt = new Date(nowFresh.getTime() + SESSION_TTL_SECONDS * 1000);
    }

    // 3. GET /api/panel/sessions returns only Prof A sessions with current marker and no tokenHash
    const listARes = await app.inject({
      method: 'GET',
      url: '/api/panel/sessions',
      headers: { cookie: loginA1.pair },
    });
    expect(listARes.statusCode).toBe(200);
    const listABody = listARes.json();
    expect(listABody.idleTimeoutHours).toBe(24);
    expect(listABody.maxLifetimeDays).toBe(7);
    expect(listABody.sessions).toHaveLength(2);
    expect(listABody.sessions.find((s: { isCurrent: boolean }) => s.isCurrent).id).toBe(
      sessionsStore[0]!.id,
    );
    expect(JSON.stringify(listABody)).not.toContain(sessionsStore[0]!.tokenHash);

    // 4. Prof B cannot revoke Prof A's session (404)
    const crossRevoke = await app.inject({
      method: 'DELETE',
      url: `/api/panel/sessions/${sessionsStore[0]!.id}`,
      headers: { cookie: loginB1.pair },
    });
    expect(crossRevoke.statusCode).toBe(404);
    expect(sessionsStore[0]!.revokedAt).toBeNull();

    // 5. Prof A revokes all other sessions -> loginA2 is revoked (401), loginA1 & loginB1 stay active
    const revokeOthers = await app.inject({
      method: 'DELETE',
      url: '/api/panel/sessions/others',
      headers: { cookie: loginA1.pair },
    });
    expect(revokeOthers.statusCode).toBe(200);
    expect(revokeOthers.json().revokedCount).toBe(1);
    expect(sessionsStore[1]!.revokedAt).not.toBeNull();
    expect(sessionsStore[2]!.revokedAt).toBeNull();

    const a2AfterRevoke = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: loginA2.pair },
    });
    expect(a2AfterRevoke.statusCode).toBe(401);

    // 6. POST /auth/logout revokes session in PostgreSQL so reusing cookieA1 fails with 401
    const logoutRes = await app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie: loginA1.pair },
    });
    expect(logoutRes.statusCode).toBe(200);
    expect(sessionsStore[0]!.revokedAt).not.toBeNull();

    const a1AfterLogout = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: loginA1.pair },
    });
    expect(a1AfterLogout.statusCode).toBe(401);

    // Prof B's session remains unaffected
    const bAfterLogout = await app.inject({
      method: 'GET',
      url: '/api/panel/me',
      headers: { cookie: loginB1.pair },
    });
    expect(bAfterLogout.statusCode).toBe(200);
  });

  it('uploads JPEG/PNG/WebP avatar converted to 320x320 WebP without EXIF, serves cached ETag with nosniff, and preserves customized profile across Google OAuth re-login', async () => {
    const sharpMod = (await import('sharp')).default;
    // Generate a 600x400 PNG and a JPEG with embedded EXIF metadata
    const samplePng = await sharpMod({
      create: { width: 600, height: 400, channels: 3, background: { r: 19, g: 74, b: 49 } },
    })
      .png()
      .toBuffer();

    const sampleJpegWithExif = await sharpMod({
      create: { width: 500, height: 500, channels: 3, background: { r: 220, g: 215, b: 200 } },
    })
      .withMetadata({ exif: { IFD0: { Artist: 'EXIF-SECRET-GPS-MARKER', Software: 'CameraTest' } } })
      .jpeg({ quality: 90 })
      .toBuffer();

    const prof = makeProfessional({
      id: '55555555-5555-4555-8555-555555555555',
      name: 'Conta Google Original',
      displayName: 'Conta Google Original',
      slug: 'dra-helena-custom',
      email: 'pessoal-google@gmail.com',
      googleSub: 'sub-helena-custom',
      avatarUrl: 'https://lh3.googleusercontent.com/original-photo.jpg',
      avatarMode: 'google',
      avatarVersion: 0,
      profileCustomized: false,
    });

    let storedAvatar: {
      professionalId: string;
      imageData: Uint8Array;
      contentType: string;
      etag: string;
      updatedAt: Date;
    } | null = null;

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where?: Record<string, unknown> }) => {
          if (where?.slug && where.slug !== prof.slug) return null;
          return { ...prof, avatar: storedAvatar };
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where?: { id?: string; slug?: string } }) => {
          if (where?.id && where.id !== prof.id) return null;
          if (where?.slug && where.slug !== prof.slug) return null;
          return { ...prof, avatar: storedAvatar };
        }),
        update: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          for (const [k, v] of Object.entries(data)) {
            if (v !== undefined) {
              (prof as unknown as Record<string, unknown>)[k] = v;
            }
          }
          prof.updatedAt = new Date();
          return { ...prof };
        }),
      },
      professionalAvatar: {
        findUnique: vi.fn().mockImplementation(async () => (storedAvatar ? { professionalId: storedAvatar.professionalId } : null)),
        upsert: vi.fn().mockImplementation(async ({ create }: { create: { professionalId: string; imageData: Uint8Array; contentType: string; etag: string } }) => {
          storedAvatar = { ...create, updatedAt: new Date() };
          return storedAvatar;
        }),
        deleteMany: vi.fn().mockImplementation(async () => {
          storedAvatar = null;
          return { count: 1 };
        }),
      },
      availabilityRule: {
        count: vi.fn().mockResolvedValue(5),
        createMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaClient;

    const oauthClient: GoogleOAuthClient = {
      generateAuthUrl: (state) => `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}`,
      exchangeCode: vi.fn().mockResolvedValue({
        accessToken: 'acc-relogin',
        refreshToken: 'ref-relogin',
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: 'sub-helena-custom',
          email: 'pessoal-google@gmail.com',
          emailVerified: true,
          name: 'Nome Diferente Do Google',
          avatarUrl: 'https://lh3.googleusercontent.com/new-google-photo.jpg',
        },
      }),
    };

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      googleOAuthClient: oauthClient,
    });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Customize profile displayName, headline, bio, publicEmail
    const patchRes = await app.inject({
      method: 'PATCH',
      url: '/api/profile',
      headers: { cookie },
      payload: {
        displayName: 'Dra. Helena Martins',
        headline: 'Psicóloga Clínica • TCC',
        bio: 'Atendimento acolhedor para adultos online e presencial.',
        publicEmail: 'contato@helenamartins.com.br',
      },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json()).toMatchObject({
      displayName: 'Dra. Helena Martins',
      headline: 'Psicóloga Clínica • TCC',
      bio: 'Atendimento acolhedor para adultos online e presencial.',
      publicEmail: 'contato@helenamartins.com.br',
      profileCustomized: true,
    });

    // 2. Upload JPEG with EXIF via multipart/form-data + crop params
    const boundary = '----VernaAvatarBoundary12345';
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="cropX"\r\n\r\n0.1\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="cropY"\r\n\r\n0.1\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="cropSize"\r\n\r\n0.8\r\n` +
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="foto.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
      sampleJpegWithExif,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const uploadRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: {
        cookie,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: multipartBody,
    });
    expect(uploadRes.statusCode).toBe(200);
    const uploadedProfile = uploadRes.json();
    expect(uploadedProfile.avatarMode).toBe('custom');
    expect(uploadedProfile.avatarVersion).toBe(1);
    expect(uploadedProfile.avatarUrl).toBe('/avatars/dra-helena-custom?v=1');
    expect(storedAvatar).not.toBeNull();

    // Verify stored WebP dimensions = 320x320 and zero EXIF
    const storedBuf = Buffer.from(storedAvatar!.imageData);
    const meta = await sharpMod(storedBuf).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(320);
    expect(meta.height).toBe(320);
    expect(meta.exif).toBeUndefined();
    expect(storedBuf.toString('latin1')).not.toContain('EXIF-SECRET-GPS-MARKER');

    // Also verify PNG upload via raw binary works cleanly and bumps version
    const pngUploadRes = await app.inject({
      method: 'POST',
      url: '/api/profile/avatar',
      headers: {
        cookie,
        'content-type': 'image/png',
      },
      payload: samplePng,
    });
    expect(pngUploadRes.statusCode).toBe(200);
    expect(pngUploadRes.json().avatarVersion).toBe(2);

    // 3. Public GET /avatars/:slug?v=2 serves WebP with ETag, immutable Cache-Control, nosniff, and 304 support
    const avatarGet = await app.inject({
      method: 'GET',
      url: '/avatars/dra-helena-custom?v=2',
    });
    expect(avatarGet.statusCode).toBe(200);
    expect(avatarGet.headers['content-type']).toBe('image/webp');
    expect(avatarGet.headers['x-content-type-options']).toBe('nosniff');
    expect(avatarGet.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(avatarGet.headers.etag).toMatch(/^"av-[a-f0-9]{20}"$/);

    const avatar304 = await app.inject({
      method: 'GET',
      url: '/avatars/dra-helena-custom?v=2',
      headers: { 'if-none-match': String(avatarGet.headers.etag) },
    });
    expect(avatar304.statusCode).toBe(304);

    // 4. Google OAuth re-login MUST NOT overwrite customized displayName, avatarMode, or custom photo
    const startOAuth = await app.inject({ method: 'GET', url: '/auth/google' });
    const state = new URL(String(startOAuth.headers.location)).searchParams.get('state')!;
    const rawSetCookie = startOAuth.headers['set-cookie'];
    const stateCookie = (Array.isArray(rawSetCookie) ? rawSetCookie[0] : rawSetCookie)!.split(';')[0]!;
    const cbRes = await app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=code-relogin&state=${encodeURIComponent(state)}`,
      headers: { cookie: stateCookie },
    });
    expect(cbRes.statusCode).toBe(302);
    expect(prof.displayName).toBe('Dra. Helena Martins');
    expect(prof.avatarMode).toBe('custom');
    expect(prof.avatarUrl).toBe('https://lh3.googleusercontent.com/original-photo.jpg');

    // 5. Switching to initials causes GET /avatars/:slug to return clean 404
    const initialsRes = await app.inject({
      method: 'PATCH',
      url: '/api/profile',
      headers: { cookie },
      payload: { avatarMode: 'initials' },
    });
    expect(initialsRes.statusCode).toBe(200);
    expect(initialsRes.json().avatarUrl).toBeNull();
    expect(initialsRes.json().initials).toBe('HM');

    const avatar404 = await app.inject({
      method: 'GET',
      url: '/avatars/dra-helena-custom?v=2',
    });
    expect(avatar404.statusCode).toBe(404);

    // 6. DELETE /api/profile/avatar deletes stored blob and falls back to google or initials
    const delRes = await app.inject({
      method: 'DELETE',
      url: '/api/profile/avatar',
      headers: { cookie },
      payload: { fallbackMode: 'google' },
    });
    expect(delRes.statusCode).toBe(200);
    expect(storedAvatar).toBeNull();
    expect(delRes.json().avatarMode).toBe('google');
    expect(delRes.json().avatarUrl).toBe('https://lh3.googleusercontent.com/original-photo.jpg');
  });

  it('renders all 8 /painel routes cleanly with matching active section, pt-BR, CSP nonce, zero inline handlers, and zero emojis', async () => {
    const prof = makeProfessional('prof-routes', 'ana-rotas', { displayName: 'Ana Rotas' });
    const sessionRow = {
      id: 'sess-routes-1',
      tokenHash: '',
      professionalId: prof.id,
      userAgent: 'Vitest',
      ipAddress: '127.0.0.1',
      expiresAt: new Date(Date.now() + 86_400_000),
      lastSeenAt: new Date(),
      createdAt: new Date(),
    };
    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async (args: any) =>
          args.where?.id === prof.id ? prof : null,
        ),
        findFirst: vi.fn().mockResolvedValue(prof),
        update: vi.fn().mockResolvedValue(prof),
      },
      professionalSession: {
        create: vi.fn().mockImplementation(async (args: any) => {
          sessionRow.tokenHash = args.data.tokenHash;
          return sessionRow;
        }),
        findUnique: vi.fn().mockImplementation(async (args: any) => {
          if (args.where?.tokenHash === sessionRow.tokenHash) {
            return { ...sessionRow, professional: prof };
          }
          return null;
        }),
        update: vi.fn().mockResolvedValue(sessionRow),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      professionalAvatar: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const routes: Array<{ path: string; sectionId: string }> = [
      { path: '/painel', sectionId: 'tab-overview' },
      { path: '/painel/nova-consulta', sectionId: 'tab-new-appointment' },
      { path: '/painel/agenda', sectionId: 'tab-agenda' },
      { path: '/painel/pedidos', sectionId: 'tab-requests' },
      { path: '/painel/pacientes', sectionId: 'tab-patients' },
      { path: '/painel/financeiro', sectionId: 'tab-finance' },
      { path: '/painel/horarios', sectionId: 'tab-availability' },
      { path: '/painel/configuracoes', sectionId: 'tab-settings' },
    ];

    for (const r of routes) {
      const res = await app.inject({ method: 'GET', url: r.path, headers: { cookie } });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-language']).toBe('pt-BR');
      expect(res.headers['cache-control']).toBe('no-store');
      expect(String(res.headers['content-security-policy'] || '')).toMatch(/nonce-[^'"\s;]+/);
      expect(res.body).toContain('<html lang="pt-BR">');
      expect(res.body).toContain('href="/panel-base.css?v=53"');
      expect(res.body).toContain('href="/panel-motion.css?v=35"');
      expect(res.body.indexOf('/panel-base.css?v=53')).toBeLessThan(
        res.body.indexOf('/panel-motion.css?v=35'),
      );
      expect(res.body).toContain('src="/vendor/gsap.min.js?v=1"');
      expect(res.body).toContain('src="/vendor/gsap-flip.min.js?v=1"');
      expect(res.body).toContain('src="/panel-motion.js?v=15"');
      expect(res.body).toContain('src="/panel-app.js?v=53"');
      const expectedTab = r.sectionId.replace(/^tab-/, '');
      const routeBoot = res.body.match(
        /<script\s+nonce="[^"]+"\s+type="application\/json"\s+id="vernapsi-boot">([\s\S]*?)<\/script>/,
      );
      expect(routeBoot).not.toBeNull();
      expect(JSON.parse(routeBoot![1]!).initialTab).toBe(expectedTab);
      // Matching sidebar nav link must already have active class in SSR (except dedicated action route new-appointment)
      if (expectedTab !== 'new-appointment') {
        expect(res.body).toMatch(
          new RegExp(`class="nav-item active"[^>]*data-tab="${expectedTab}"`),
        );
      }

      // Active section must NOT have .hidden class
      const activeMatch = res.body.match(new RegExp(`<section id="${r.sectionId}"([^>]*)>`));
      expect(activeMatch).toBeTruthy();
      expect(activeMatch![1]).not.toMatch(/class="[^"]*\bhidden\b/);

      // All other top-level tab sections must start hidden
      for (const other of routes) {
        if (other.sectionId === r.sectionId) continue;
        const otherMatch = res.body.match(new RegExp(`<section id="${other.sectionId}"([^>]*)>`));
        expect(otherMatch).toBeTruthy();
        expect(otherMatch![1]).toMatch(/class="[^"]*\bhidden\b/);
      }

      // Zero inline event handlers & zero decorative emojis
      const markupOnly = res.body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      expect(markupOnly).not.toMatch(/\son[a-z]+\s*=/i);
      expect(res.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });

  it('serves lightweight GET /api/panel/pending-summary isolated by professional_id and exposes UX upgrade guards', async () => {
    const profA = makeProfessional({
      id: '22222222-2222-4222-8222-222222222222',
      slug: 'dra-summary-a',
      email: 'summary-a@exemplo.com',
      googleSub: 'sub-summary-a',
      displayName: 'Dra. Summary A',
    });
    const profB = makeProfessional({
      id: '33333333-3333-4333-8333-333333333333',
      slug: 'dra-summary-b',
      email: 'summary-b@exemplo.com',
      googleSub: 'sub-summary-b',
      displayName: 'Dra. Summary B',
    });

    const latestA = new Date('2026-12-22T14:30:00.000Z');
    const latestB = new Date('2026-12-22T16:45:00.000Z');
    const appointments = [
      { id: 'a1', professionalId: profA.id, status: 'PENDING', createdAt: latestA },
      { id: 'a2', professionalId: profA.id, status: 'CONFIRMED', createdAt: new Date('2026-12-22T15:00:00.000Z') },
      { id: 'b1', professionalId: profB.id, status: 'PENDING', createdAt: latestB },
      { id: 'b2', professionalId: profB.id, status: 'PENDING', createdAt: new Date('2026-12-22T16:00:00.000Z') },
    ];

    const prisma = {
      professional: {
        findUnique: vi.fn().mockImplementation(async (args: any) => {
          if (args.where?.id === profA.id) return profA;
          if (args.where?.id === profB.id) return profB;
          return null;
        }),
        findFirst: vi.fn().mockImplementation(async (args: any) => {
          if (args?.where?.id === profA.id) return profA;
          if (args?.where?.id === profB.id) return profB;
          return profA;
        }),
        update: vi.fn().mockResolvedValue(profA),
      },
      professionalSession: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      professionalAvatar: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      appointment: {
        count: vi.fn().mockImplementation(async (args: any) =>
          appointments.filter(
            (a) => a.professionalId === args.where?.professionalId && a.status === args.where?.status,
          ).length,
        ),
        findFirst: vi.fn().mockImplementation(async (args: any) => {
          const rows = appointments
            .filter(
              (a) => a.professionalId === args.where?.professionalId && a.status === args.where?.status,
            )
            .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
          return rows[0] ? { createdAt: rows[0].createdAt } : null;
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const unauth = await app.inject({ method: 'GET', url: '/api/panel/pending-summary' });
    expect(unauth.statusCode).toBe(401);

    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const resA = await app.inject({
      method: 'GET',
      url: '/api/panel/pending-summary',
      headers: { cookie: cookieA },
    });
    expect(resA.statusCode).toBe(200);
    expect(resA.headers['cache-control']).toBe('no-store');
    expect(resA.json()).toEqual({
      pendingCount: 1,
      latestCreatedAt: latestA.toISOString(),
    });

    const resB = await app.inject({
      method: 'GET',
      url: '/api/panel/pending-summary',
      headers: { cookie: cookieB },
    });
    expect(resB.statusCode).toBe(200);
    expect(resB.json()).toEqual({
      pendingCount: 2,
      latestCreatedAt: latestB.toISOString(),
    });

    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel/agenda',
      headers: { cookie: cookieA },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.body).not.toContain('id="refresh-patients-btn"');
    expect(panelRes.body).toContain('id="agenda-day-opts-label"');
    expect(panelRes.body.indexOf('class="agenda-subbar"')).toBeLessThan(
      panelRes.body.indexOf('class="agenda-day-opts-wrap'),
    );

    const appJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=53' });
    const motionJsRes = await app.inject({ method: 'GET', url: '/panel-motion.js?v=15' });
    expect(appJsRes.body).toContain('attachPatientSearchCombobox');
    expect(appJsRes.body).toContain('normalizeSearchText');
    expect(appJsRes.body).toContain('startPendingRequestsPolling');
    expect(appJsRes.body).toContain('visibilitychange');
    expect(appJsRes.body).toContain('45000');
    expect(appJsRes.body).toContain('runRefreshWithFeedback');
    expect(motionJsRes.body).toContain('lastActiveEl');
    expect(motionJsRes.body).toContain('runRefreshButtonFeedback');
    expect(motionJsRes.body).not.toContain('localStorage');
    expect(motionJsRes.body).not.toContain('sessionStorage');

    // Desktop sidebar alignment, overflow safety in mini mode, and square copy button feedback
    expect(panelRes.body).toContain('class="copy-btn-icon"');
    expect(panelRes.body).toContain('class="sb-copy-label copy-btn-label"');
    expect(panelRes.body).toContain('id="sidebar-collapse-btn"');

    const [baseCssRes, motionCssRes] = await Promise.all([
      app.inject({ method: 'GET', url: '/panel-base.css?v=53' }),
      app.inject({ method: 'GET', url: '/panel-motion.css?v=35' }),
    ]);
    expect(baseCssRes.statusCode).toBe(200);
    expect(motionCssRes.statusCode).toBe(200);

    // Balanced braces in modified CSS assets
    for (const css of [baseCssRes.body, motionCssRes.body]) {
      const opens = (css.match(/\{/g) || []).length;
      const closes = (css.match(/\}/g) || []).length;
      expect(opens).toBe(closes);
    }

    // Overflow, fixed-rail X/Y lock & border-anchored chevron invariants
    expect(baseCssRes.body).toContain('--sidebar-rail: 72px;');
    expect(baseCssRes.body).toContain('--sidebar-pad-x: 12px;');
    expect(baseCssRes.body).toMatch(/\.nav-list\s*\{[^}]*overflow-y:\s*auto[^}]*overflow-x:\s*hidden[^}]*scrollbar-gutter:\s*auto/);
    expect(baseCssRes.body).toMatch(/\.sidebar\s*\{[^}]*overflow:\s*visible/);
    expect(baseCssRes.body).toMatch(/\.sidebar-collapse-btn\s*\{[^}]*position:\s*absolute[^}]*right:\s*-13px[^}]*border-radius:\s*999px/);
    expect(baseCssRes.body).toMatch(/\.nav-item,\s*\.nav-ext-link\s*\{[^}]*width:\s*100%;[^}]*height:\s*40px;[^}]*min-height:\s*40px;[^}]*justify-content:\s*flex-start;/);
    expect(baseCssRes.body).toMatch(/\.shell\.sidebar-mini\s+\.nav-item,\s*html\.vm-sidebar-mini\s+\.shell\s+\.nav-item\s*\{[^}]*width:\s*100%;[^}]*height:\s*40px;[^}]*min-height:\s*40px;[^}]*padding:\s*0;[^}]*margin:\s*0;[^}]*justify-content:\s*flex-start;/);
    expect(baseCssRes.body).toMatch(/\.nav-ext-link::before\s*\{[^}]*height:\s*1px;[^}]*background:\s*var\(--border\);/);
    expect(baseCssRes.body).toMatch(/\.sb-profile-card\s*\{[^}]*width:\s*100%;[^}]*height:\s*auto;[^}]*min-height:\s*52px;[^}]*justify-content:\s*flex-start;[^}]*padding:\s*8px 10px 8px 0;/);
    expect(baseCssRes.body).toMatch(/\.shell\.sidebar-mini\s+\.sb-profile-card,\s*html\.vm-sidebar-mini\s+\.shell\s+\.sb-profile-card\s*\{[^}]*width:\s*100%;[^}]*height:\s*48px;[^}]*min-height:\s*48px;[^}]*padding:\s*4px 0;[^}]*justify-content:\s*flex-start;/);
    expect(baseCssRes.body).toMatch(/\.sb-profile-meta\s*\{[^}]*gap:\s*3px;[^}]*padding-block:\s*2px;/);

    // Populated Meu Dia & Pedidos cards containment (all profiles, zero overflow, zero duplicate Pendente)
    expect(appJsRes.body).toContain('function buildOverviewPendingItem');
    expect(appJsRes.body).toContain('ovw-pending-item');
    expect(appJsRes.body).toContain('ovw-pending-top');
    expect(appJsRes.body).toContain('ovw-pending-actions');
    expect(appJsRes.body).toContain("appt.status === 'PENDING'");
    expect(appJsRes.body).toContain("if (!isRequestMode)");
    expect(appJsRes.body).toContain('birthday-title-row');
    expect(appJsRes.body).toContain('myday-queue-left');
    expect(appJsRes.body).toContain('ovw-reception-patient');
    expect(baseCssRes.body).toMatch(/\.ovw-pending-item\s*\{[^}]*min-width:\s*0;[^}]*max-width:\s*100%;[^}]*overflow:\s*hidden;/);
    expect(baseCssRes.body).toMatch(/\.ovw-pending-name\s*\{[^}]*text-overflow:\s*ellipsis;/);
    expect(baseCssRes.body).toMatch(/\.birthday-name\s*\{[^}]*text-overflow:\s*ellipsis;/);
    expect(baseCssRes.body).toMatch(/\.myday-queue-strip\s*\{[^}]*overflow-y:\s*auto;[^}]*scrollbar-gutter:\s*stable;/);
    expect(baseCssRes.body).toMatch(/#ovw-workspace-card\s+\.ovw-workspace-actions,\s*#ovw-reception-board\s+\.ovw-reception-actions/);
    expect(baseCssRes.body).toMatch(/#requests-list\s+\.item-actions,\s*#requests-list\s+\.appt-row-actions/);
    expect(baseCssRes.body).not.toContain('.ovw-ws-actions');
    expect(baseCssRes.body).not.toContain('.ovw-rec-actions');
    expect(baseCssRes.body).toMatch(/\.sb-context-pill\s*\{[^}]*width:\s*fit-content;[^}]*max-width:\s*100%;/);
    expect(baseCssRes.body).toMatch(/\.sb-link-card\s*\{[^}]*min-height:\s*44px;/);
    expect(baseCssRes.body).toMatch(/\.copy-btn-label[\s\S]*?display:\s*none !important/);
    expect(motionCssRes.body).toMatch(/\.sidebar\s*\{[^}]*overflow:\s*visible/);
    expect(motionCssRes.body).toMatch(/\.nav-list\s*\{[^}]*overflow-y:\s*auto[^}]*overflow-x:\s*hidden[^}]*scrollbar-gutter:\s*auto/);
    expect(motionCssRes.body).not.toMatch(/\.shell\.sidebar-mini\s+\.nav-item\s*\{[^}]*justify-content:\s*center/);

    // Copy button JS updates .copy-btn-label and .copy-btn-icon instead of overwriting btn.textContent
    expect(appJsRes.body).toContain("btn.querySelector('.copy-btn-icon')");
    expect(appJsRes.body).toContain("btn.querySelector('.copy-btn-label')");
    expect(appJsRes.body).toContain('Link de agendamento copiado');

    // Unified 2-tier width system (--panel-wide-max / --panel-reading-max)
    expect(baseCssRes.body).toContain('--panel-pad-x: 28px;');
    expect(baseCssRes.body).toContain('--panel-wide-max: 1640px;');
    expect(baseCssRes.body).toContain('--panel-reading-max: 1200px;');
    expect(baseCssRes.body).toMatch(/\.topbar\s*\{[^}]*max-width:\s*var\(--panel-wide-max\)/);
    expect(baseCssRes.body).toMatch(/#tab-agenda,\s*#tab-patients\s*\{[^}]*max-width:\s*none;/);
    expect(baseCssRes.body).toMatch(/#tab-overview,\s*#tab-new-appointment,\s*#tab-requests,\s*#tab-finance,\s*#tab-availability,\s*#tab-shared-room,\s*#tab-clinic\s*\{[^}]*max-width:\s*1480px;/);
    expect(baseCssRes.body).toMatch(/#tab-patient-form\s*\{[^}]*max-width:\s*var\(--panel-reading-max\)/);
    expect(baseCssRes.body).toMatch(/#tab-settings\s*\{[^}]*max-width:\s*var\(--panel-reading-max\)/);
    expect(baseCssRes.body).not.toContain('max-width: 1440px;');
    expect(baseCssRes.body).not.toContain('max-width: 1320px;');

    // Clinic Agenda header inline horizontal filter row (38px uniform height, stacked <= 900px)
    expect(panelRes.body).toContain('class="section-header agenda-header"');
    expect(panelRes.body).toContain('class="agenda-quick-filters-bar agenda-header-filters"');
    expect(baseCssRes.body).toMatch(/#tab-agenda > \.agenda-header \.agenda-quick-filters-bar[\s\S]*?flex-direction:\s*row/);
    expect(baseCssRes.body).toMatch(/#tab-agenda > \.agenda-header \.agenda-prof-select[\s\S]*?height:\s*38px/);
    expect(baseCssRes.body).toMatch(/#tab-agenda > \.agenda-header \.agenda-qf-patient \.vm-combobox-input[\s\S]*?height:\s*38px/);
    expect(baseCssRes.body).toMatch(/@media \(max-width: 900px\)[\s\S]*?#tab-agenda > \.agenda-header[\s\S]*?flex-direction:\s*column/);

    // Zero layout shift: reserved insight slots, skeleton strip, workspace card min-height, and synchronized tab reveal
    expect(baseCssRes.body).toMatch(/\.ovw-workspace-card\s*\{[^}]*min-height:\s*78px/);
    expect(baseCssRes.body).toContain('.ai-brief-skeleton-strip');
    expect(baseCssRes.body).toContain('.is-tab-loading');
    expect(motionCssRes.body).toContain('.ovw-pulse-skel');
    expect(panelRes.body).toContain('ai-brief-skeleton-strip');
    expect(appJsRes.body).toContain('aiInsightEmptyScopes');
    expect(appJsRes.body).toContain('showTabBootSkeleton');
    expect(appJsRes.body).toContain('function runSynchronizedTabBoot(');
    expect(appJsRes.body).toContain('TAB_SKELETON_MIN_MS = 240');
    expect(appJsRes.body).toContain('card.offsetHeight');
    const wsHandlerSlice = appJsRes.body.slice(appJsRes.body.indexOf("wsPopover.addEventListener('click'"));
    expect(wsHandlerSlice).toContain('runSynchronizedTabBoot(');
    expect(wsHandlerSlice).not.toContain('window.location.reload()');
    expect(baseCssRes.body).toMatch(/\.ai-brief-card\.is-empty\s*\{[^}]*display:\s*none !important/);
    expect(motionCssRes.body).toContain('.vm-tab-skeleton-host .vm-panel-skeleton-row');
    expect(appJsRes.body).toContain('Promise.allSettled');
    expect(appJsRes.body).toContain("clearProps: 'transform,opacity'");

    // Global CLS audit invariants: scrollbar-gutter, proportional skeleton, zero-wipe refreshes & explicit img dimensions
    expect(baseCssRes.body).toMatch(/@media \(min-width: 861px\)[\s\S]*?scrollbar-gutter:\s*stable/);
    expect(baseCssRes.body).toMatch(/\.vm-panel-skeleton\s*\{[^}]*min-height:\s*520px/);
    expect(baseCssRes.body).toMatch(/\.nc-slots-zone\s*\{[^}]*min-height:\s*96px/);
    expect(baseCssRes.body).toContain('.nc-slots-zone .holiday-day-banner:not(.holiday-slim-bar)');
    expect(baseCssRes.body).toContain('.is-refreshing');
    expect(panelRes.body).toContain('id="nc-slots-zone"');
    expect(panelRes.body).toMatch(/id="lh-logo-preview-img"[^>]*width="140"[^>]*height="56"/);
    expect(panelRes.body).toMatch(/id="lh-sig-preview-img"[^>]*width="160"[^>]*height="56"/);
    expect(panelRes.body).toMatch(/id="dv-sign-img"[^>]*width="160"[^>]*height="56"/);
    expect(panelRes.body).toMatch(/id="avatar-crop-img"[^>]*width="280"[^>]*height="280"/);
    expect(appJsRes.body).toContain("'new-appointment': { variant: 'split'");
    expect(appJsRes.body).toContain("'patient-form': { variant: 'reading'");
    expect(appJsRes.body).toContain("settings: { variant: 'reading'");
    expect(appJsRes.body).toContain('function prepareNewAppointmentForm(');
    expect(appJsRes.body).toContain('function hydratePatientProfileDom(');
    expect(appJsRes.body).toContain('preserveExisting');
    expect(appJsRes.body).not.toContain('Carregando consolidado da clínica...');

    // Calendar structural skeletons, 3-subtab Horários e Bloqueios, minimalist dark toast & quiet inline validation
    expect(baseCssRes.body).toMatch(/\.month-grid\s*\{[^}]*min-height:\s*520px/);
    expect(baseCssRes.body).toMatch(/#week-grid\s*\{\s*min-height:\s*560px/);
    expect(baseCssRes.body).toMatch(/#day-appts-list\s*\{\s*min-height:\s*520px/);
    expect(baseCssRes.body).toMatch(/\.nc-mini-grid\s*\{[^}]*min-height:\s*204px/);
    expect(baseCssRes.body).toMatch(/\.nc-quick-slots-list\s*\{[^}]*min-height:\s*76px/);
    expect(panelRes.body).toContain('nc-mini-sk-cell skeleton-shimmer');
    expect(panelRes.body).toContain('id="nc-quick-slots-list"');
    expect(panelRes.body).toContain('id="availability-subtabs"');
    expect(panelRes.body).toContain('id="avail-pane-weekly"');
    expect(panelRes.body).toContain('id="avail-pane-overrides"');
    expect(panelRes.body).toContain('id="avail-pane-holidays"');
    expect(panelRes.body).toContain('id="holidays-show-past"');
    expect(panelRes.body).toMatch(/id="nc-error"[^>]*aria-live="polite"/);
    expect(panelRes.body).toMatch(/id="myday-evo-msg"[^>]*aria-live="polite"/);
    expect(motionCssRes.body).toMatch(/\.vm-toast\s*\{[^}]*background:\s*#18181b/);
    expect(motionCssRes.body).not.toContain('border-left: 3px solid');
    expect(baseCssRes.body).toMatch(/\.alert\.alert-error:not\(#global-alert\)[\s\S]*?background:\s*transparent/);
    expect(appJsRes.body).toContain('switchAvailabilitySubtab');
    expect(appJsRes.body).toContain('holiday-row');
    expect(appJsRes.body).not.toMatch(/el\.copyLinkBtn\.textContent\s*=\s*['"]Copiado/);

    // Agenda quick filters bar (separate patient combobox + pure alphabetical prof select)
    expect(panelRes.body).toContain('id="agenda-quick-filters-bar"');
    expect(panelRes.body).toContain('id="agenda-patient-filter"');
    expect(panelRes.body).not.toMatch(/onclick\s*=/i);
    expect(appJsRes.body).toContain('agenda-prof-filter-select');
    expect(appJsRes.body).toContain("localeCompare(");
    expect(appJsRes.body).toContain("Filtrar por paciente...");
    expect(appJsRes.body).not.toContain('Buscar profissional...');

    // Multi-room overlap layout & room micro-pill in Week/Day timeline
    expect(appJsRes.body).toContain('collectRoomBusyTimedEvents');
    expect(appJsRes.body).toContain('resolveAppointmentRoomBadge');
    expect(appJsRes.body).toContain('timeline-ev-room-pill');
    expect(appJsRes.body).toContain('is-overlapped');
    expect(baseCssRes.body).toContain('.timeline-col .cal-room-busy-block');
    expect(baseCssRes.body).toContain('.timeline-ev-room-pill');

    // #patients-scroll-wrap hugs content without forced empty min-height
    expect(baseCssRes.body).toMatch(/#patients-scroll-wrap\s*\{[^}]*height:\s*auto;[^}]*min-height:\s*0;[^}]*align-self:\s*flex-start;/);

    // Nova Consulta visual side panel (mini calendar + quick slots + patient/day contextual summary)
    expect(panelRes.body).toContain('id="nc-visual-planner"');
    expect(panelRes.body).toContain('id="nc-mini-grid"');
    expect(panelRes.body).toContain('id="nc-quick-slots-box"');
    expect(panelRes.body).toContain('id="nc-context-box"');
    expect(panelRes.body).toContain('id="nc-end-preview"');
    expect(appJsRes.body).toContain('renderNewConsultationMiniCalendar');
    expect(appJsRes.body).toContain('renderNewConsultationSideContext');
    expect(baseCssRes.body).toContain('.nc-when-row.nc-when-row-compact');

    // Desktop spatial rebalance & mobile cleanup invariants
    expect(panelRes.body).toContain('id="nc-mobile-status"');
    expect(panelRes.body).toContain('id="nc-mobile-status-text"');
    expect(panelRes.body).toContain('id="nc-mobile-busy-toggle"');
    expect(panelRes.body).toContain('id="nc-mobile-busy-drawer"');
    expect(panelRes.body).toContain('class="nc-when-row nc-when-row-compact"');
    expect(panelRes.body).toContain('class="nc-details-row"');
    expect(panelRes.body).toContain('class="nc-form-footer"');
    expect(panelRes.body).toContain('class="availability-desktop-grid availability-overrides-grid"');
    expect(panelRes.body).toContain('desktop-only-planner');
    expect(baseCssRes.body).toMatch(/#tab-new-appointment\s+\.new-appt-grid\s*\{[^}]*max-width:\s*none;/);
    expect(baseCssRes.body).toMatch(/#tab-settings\s*\{[^}]*max-width:\s*var\(--panel-reading-max\);/);
    expect(baseCssRes.body).toMatch(/\.availability-desktop-grid\s*\{[^}]*grid-template-columns:/);
    expect(baseCssRes.body).toMatch(/@media\s*\(max-width:\s*900px\)\s*\{[\s\S]*?#nc-visual-planner,\s*\.desktop-only-planner\s*\{\s*display:\s*none !important;/);
    expect(baseCssRes.body).toMatch(/@media\s*\(max-width:\s*900px\)\s*\{[\s\S]*?\.new-appt-mobile-status\s*\{\s*display:\s*flex;/);
    expect(appJsRes.body).toContain('updateNewConsultationMobileStatus');
    expect(appJsRes.body).toContain("matchMedia('(max-width: 900px)')");
    expect(appJsRes.body).not.toContain('sessionStorage');

    // Agenda vertical 3-band hierarchy, Day view full-width column, sticky header safety & GSAP stage transition
    const agendaSectionStart = panelRes.body.indexOf('id="tab-agenda"');
    const agendaSectionEnd = panelRes.body.indexOf('</section>', agendaSectionStart);
    const agendaHtml = panelRes.body.slice(agendaSectionStart, agendaSectionEnd);
    expect(agendaHtml).toMatch(/<div class="section-header agenda-header"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*<div class="agenda-top-bar">/);
    expect(agendaHtml.indexOf('class="agenda-subbar"')).toBeLessThan(agendaHtml.indexOf('id="agenda-layout"'));
    const agendaLayoutHtml = agendaHtml.slice(agendaHtml.indexOf('id="agenda-layout"'));
    expect(agendaLayoutHtml).not.toContain('class="agenda-subbar"');
    expect(agendaLayoutHtml).toContain('id="agenda-side-panel"');
    expect(agendaLayoutHtml).toContain('class="agenda-main-col"');
    expect(baseCssRes.body).toMatch(/#tab-agenda\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;/);
    expect(baseCssRes.body).toMatch(/\.agenda-layout\s*\{[^}]*grid-template-columns:\s*260px minmax\(0,\s*1fr\);[^}]*width:\s*100%;/);
    expect(baseCssRes.body).toMatch(/\.agenda-main-col\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;/);
    expect(baseCssRes.body).toMatch(/\.day-multi-body\s*\{[^}]*grid-template-columns:\s*58px repeat\(var\(--day-cols,\s*1\),\s*minmax\(0,\s*1fr\)\);[^}]*width:\s*100%;/);
    expect(baseCssRes.body).toMatch(/\.cal-sticky-top\.is-day\s*\{[^}]*width:\s*100%;[^}]*box-sizing:\s*border-box;/);
    expect(baseCssRes.body).toMatch(/\.timeline-hour-label\s*\{[^}]*line-height:\s*1\.15;/);
    expect(motionCssRes.body).toMatch(/\.agenda-side-panel\s*\{[^}]*flex:\s*0 0 260px;[^}]*width:\s*260px;/);
    expect(appJsRes.body).toContain('function resetAgendaViewStages(panes)');
    expect(appJsRes.body).toContain('function animateAgendaViewStage(stageEl, allPanes)');
    expect(appJsRes.body).toContain('window.gsap.killTweensOf(pane)');
    expect(appJsRes.body).toContain("clearProps: 'transform,opacity,width,height,maxHeight,x,y,willChange'");
    expect(appJsRes.body).toContain("clearProps: 'transform,opacity'");
    expect(appJsRes.body).toContain('Math.floor(rawTargetMin / 60) * 60');
    expect(appJsRes.body).not.toMatch(/animateAgendaViewStage[\s\S]{0,800}Flip\.from/);
    expect(motionCssRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(baseCssRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    // Unified UI polish (#2, #6, #8, #10) & deterministic segmented sliding pill
    expect(panelRes.body).toContain('id="vm-top-progress"');
    expect(panelRes.body).not.toContain('Gerencie as configurações do seu consultório');
    expect(panelRes.body).not.toContain('Cadastre, filtre e acompanhe a ficha completa de todos os seus pacientes.');
    expect(appJsRes.body).not.toContain('Complete os passos abaixo para aproveitar todos os recursos da clínica.');
    expect(motionJsRes.body).toContain('active.offsetLeft');
    expect(motionJsRes.body).toContain('active.offsetWidth');
    expect(motionJsRes.body).toContain('gsap.killTweensOf(indicator)');
    expect(motionJsRes.body).toContain('has-sliding-pill');
    expect(motionJsRes.body).toContain("sel: '.type-filter-toggle'");
    expect(motionJsRes.body).not.toMatch(/function initSegmentedControl[\s\S]{0,2000}(Flip\.from|scaleX|clipPath)/);
    expect(motionCssRes.body).toMatch(/\.vm-segmented\.has-sliding-pill\s*>\s*button[\s\S]*?background:\s*transparent !important;[\s\S]*?box-shadow:\s*none !important;/);
    expect(baseCssRes.body).toContain('.gcal-status-quiet');
    expect(baseCssRes.body).toContain('.patient-status-quiet');
    expect(baseCssRes.body).toContain('.hub-check-row.is-clickable');
    expect(baseCssRes.body).toContain('.vm-panel-skeleton');
    expect(baseCssRes.body).toContain('.vm-top-progress');
    expect(appJsRes.body).toContain('function renderPatientStatusBadgeNode(status)');
    expect(appJsRes.body).toContain('function bindPatientsTableDelegation()');
    expect(appJsRes.body).toContain('state.financeItemsById');
    expect(appJsRes.body).toContain('function renderPanelSkeleton(');
    expect(appJsRes.body).toContain('beginBackgroundRevalidate');
    expect(appJsRes.body).toContain('endBackgroundRevalidate');
    expect(appJsRes.body).toContain('renderReceptionDayBoard');
    expect(appJsRes.body).toContain('renderPsychologistMemberPortal');
    expect(baseCssRes.body).toMatch(/\.agenda-quick-filters-bar\s*\{[^}]*background:\s*transparent;/);
    expect(baseCssRes.body).toMatch(/\.sb-ws-rail\s*\{[^}]*width:\s*48px;[^}]*flex:\s*0 0 48px;/);

    // Stage 2 — Mobile standardization (<= 900px, <= 768px, <= 480px) across all profiles
    expect(panelRes.body).toContain('id="mobile-screen-context"');
    expect(panelRes.body).toContain('id="ovw-birthdays-subtitle"');
    expect(panelRes.body).toContain('id="agenda-legend-mobile-btn"');
    expect(panelRes.body).toContain('id="agenda-legend-mobile-popover"');
    expect(panelRes.body).toContain('id="fin-mobile-actions-btn"');
    expect(panelRes.body).toContain('id="fin-mobile-actions-menu"');
    expect(panelRes.body).toContain('data-fin-mobile-proxy="fin-closing-btn"');
    expect(baseCssRes.body).toContain('STAGE 2 — MOBILE STANDARDIZATION & POLISH');
    expect(baseCssRes.body).toMatch(/position:\s*fixed !important;\s*top:\s*0;\s*left:\s*0;\s*right:\s*0;/);
    expect(baseCssRes.body).toContain('grid-auto-flow: column;');
    expect(baseCssRes.body).toContain('.mbn-item:focus-visible .mbn-icon-wrap');
    expect(baseCssRes.body).toContain('.ai-brief-ctrl-btn > span');
    expect(baseCssRes.body).toContain('#patients-scroll-wrap .patients-table td');
    expect(baseCssRes.body).toContain('#fin-scroll-wrap .finance-table td');
    expect(baseCssRes.body).toContain('.holiday-row .holiday-remove-btn');
    expect(baseCssRes.body).toContain('grid-template-columns: repeat(3, minmax(0, 1fr)) !important;');
    expect(baseCssRes.body).toContain('border-radius: 18px 18px 0 0 !important;');
    expect(baseCssRes.body).toContain('font-size: 16px;');
    expect(appJsRes.body).toContain('function syncMobileWorkspaceContextSubtitle()');
    expect(appJsRes.body).toContain('wireMobileUtilityPopovers');

    // 6-point polish package assertions
    // 1. Zero 404 /api/panel/availability-overrides and every /api/panel/... endpoint called in panel-app.js matches a real route in panel.routes.ts
    expect(appJsRes.body).not.toContain('/api/panel/availability-overrides');
    expect(appJsRes.body).toContain("apiFetch('/api/panel/availability?from='");
    const routesSource = readFileSync(
      path.resolve(process.cwd(), 'src/modules/panel/panel.routes.ts'),
      'utf8',
    );
    const registeredPanelRoutes = Array.from(
      routesSource.matchAll(/['"](\/api\/panel\/[^'"]+)['"]/g),
      (m) => m[1]!,
    );
    const routeRegexes = registeredPanelRoutes.map(
      (r) => new RegExp('^' + r.replace(/:[^/]+/g, '[^/]+') + '$'),
    );
    const calledPanelPaths = Array.from(
      new Set(
        Array.from(
          appJsRes.body.matchAll(
            /(?:apiFetch|fetchDedupedGet|fetch)\(\s*['"](\/api\/panel\/[^'"?]+)(?:\?[^'"]*)?['"]/g,
          ),
          (m) => m[1]!,
        ),
      ),
    );
    expect(calledPanelPaths.length).toBeGreaterThan(10);
    for (const calledPath of calledPanelPaths) {
      const matched = calledPath.endsWith('/')
        ? registeredPanelRoutes.some((r) => r.startsWith(calledPath))
        : routeRegexes.some((rx) => rx.test(calledPath));
      expect(matched, `Expected ${calledPath} in panel-app.js to exist in panel.routes.ts`).toBe(true);
    }

    // 2. Financeiro mobile 2-row header (.fin-month-nav 3-col grid)
    expect(baseCssRes.body).toContain('grid-template-columns: 38px minmax(0, 1fr) 38px;');
    expect(panelRes.body).toContain('Exportar / Fechamento');

    // 3. Configurações mobile grouped picker + compact avatar card + locked segmented track/button heights
    expect(panelRes.body).toContain('id="cfg-mobile-picker-wrap"');
    expect(panelRes.body).toContain('id="cfg-mobile-picker-btn"');
    expect(panelRes.body).toContain('id="cfg-mobile-picker-sheet"');
    expect(appJsRes.body).toContain('function syncSettingsMobilePickerLabel(pane)');
    expect(appJsRes.body).toContain('function renderSettingsMobilePickerList()');
    expect(baseCssRes.body).toContain('height: 42px !important;');
    expect(baseCssRes.body).toContain('height: 34px !important;');

    // 4. Compact holiday banner in Nova consulta + unified copy
    expect(appJsRes.body).toContain(
      'Bloqueado no link público. Libere para atendimento ou informe um horário manual.',
    );
    expect(appJsRes.body).not.toContain('Libere ao lado ou informe um horário manual');
    expect(baseCssRes.body).toContain('.holiday-day-banner .holiday-banner-main');

    // 5. Desktop patients table edge-to-edge without right scrollbar-gutter cut
    expect(baseCssRes.body).toMatch(/#patients-scroll-wrap,\s*#fin-scroll-wrap,\s*\.table-scroll-wrap\s*\{[^}]*scrollbar-gutter:\s*auto;/);
    expect(baseCssRes.body).toContain('min-width: 100%;');

    // 6. Mobile drawer (#sidebar <= 860px) unified scroll, invisible scrollbar, no bottom-sheet grabber
    expect(baseCssRes.body).toContain('#sidebar::-webkit-scrollbar');
    expect(baseCssRes.body).toContain('scrollbar-width: none;');
    expect(motionCssRes.body).toMatch(/\.vm-drawer-grabber\s*\{\s*display:\s*none !important;\s*\}/);

    // QuadHD / 4K desktop layout expansion & full-bleed topbar
    expect(baseCssRes.body).toContain('QUADHD / 4K WORKSPACE REFINEMENT');
    expect(baseCssRes.body).toMatch(/@media\s*\(min-width:\s*861px\)\s*\{[\s\S]*?\.topbar\s*\{[^}]*max-width:\s*none;/);
    expect(baseCssRes.body).toContain('max-width: 2360px;');
    expect(baseCssRes.body).toContain('--panel-reading-max: 1320px;');
    expect(baseCssRes.body).toContain('grid-template-columns: minmax(0, 1.55fr) minmax(380px, 0.85fr);');
    expect(baseCssRes.body).toContain('grid-template-columns: repeat(3, minmax(0, 1fr));');

    // Left-rail alignment, Nova consulta header + 3-col QuadHD/4K, Settings live preview split & Patient Form 236px unified nav
    expect(panelRes.body).toContain('<h1 class="section-title">Nova consulta</h1>');
    expect(panelRes.body).toContain('Agende uma sessão avulsa ou série recorrente consultando a disponibilidade do dia.');
    expect(panelRes.body).toContain('<h1 class="section-title">Configurações</h1>');
    expect(panelRes.body).toContain('class="form-block cfg-has-preview"');
    expect(panelRes.body).toContain('class="form-block cfg-is-wide-pane hidden"');
    expect(panelRes.body).toContain('class="pf-nav-group"');
    expect(panelRes.body).toContain('id="pf-nav-group-care"');
    expect(panelRes.body).toContain('class="pf-content-col"');
    expect(appJsRes.body).toContain("pfNavGroupCare: document.getElementById('pf-nav-group-care')");
    expect(baseCssRes.body).toContain('max-width: 1480px;');
    expect(baseCssRes.body).toContain('margin-inline: auto;');
    expect(baseCssRes.body).toContain('grid-template-columns: 330px minmax(340px, 1fr);');
    expect(baseCssRes.body).toContain('grid-template-columns: minmax(0, 920px) minmax(340px, 440px);');
    expect(baseCssRes.body).toContain('grid-template-columns: minmax(560px, 1.05fr) minmax(680px, 1.35fr);');
    expect(baseCssRes.body).toContain('grid-template-columns: 236px minmax(0, 1280px);');
    expect(baseCssRes.body).toContain('grid-template-columns: 236px minmax(0, 1fr);');
    expect(baseCssRes.body).toContain('#tab-new-appointment > .section-header,');
  });
});
