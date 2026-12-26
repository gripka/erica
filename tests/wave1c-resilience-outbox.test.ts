import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import {
  computeOutboxBackoffMs,
  IntegrationOutboxService,
  isPermanentOutboxError,
  OUTBOX_BACKOFF_MS,
  OutboxJobRow,
  PermanentOutboxError,
  sanitizeOutboxError,
} from '../src/lib/integration-outbox';
import {
  AppointmentConfirmationEmailService,
  buildSeriesConfirmationEmailContent,
} from '../src/providers/email/appointment-confirmation-email';
import type { EmailProvider } from '../src/providers/email/email.provider';
import {
  isGoogleRevokedTokenError,
  OAuthGoogleCalendarApi,
  OAuthGoogleCalendarProvider,
} from '../src/providers/calendar/oauth-google-calendar.provider';
import type { LocalCalendarProvider } from '../src/providers/calendar/local-calendar.provider';
import { AuthService } from '../src/modules/auth/auth.service';
import { signToken } from '../src/lib/crypto';
import { loadEnv } from '../src/config/env';

function createInMemoryOutboxPrisma() {
  const jobs: OutboxJobRow[] = [];
  let seq = 1;

  const prisma = {
    integrationOutbox: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (data.dedupeKey) {
          const dup = jobs.find((j) => j.dedupeKey === data.dedupeKey);
          if (dup) {
            const err = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
            throw err;
          }
        }
        const now = new Date();
        const row: OutboxJobRow = {
          id: `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
          kind: String(data.kind),
          action: String(data.action),
          professionalId: (data.professionalId as string | null) ?? null,
          appointmentId: (data.appointmentId as string | null) ?? null,
          dedupeKey: (data.dedupeKey as string | null) ?? null,
          payload: (data.payload as Record<string, unknown>) ?? {},
          status: String(data.status ?? 'PENDING'),
          attempts: Number(data.attempts ?? 0),
          maxAttempts: Number(data.maxAttempts ?? 4),
          nextRunAt: (data.nextRunAt as Date) ?? now,
          lastError: (data.lastError as string | null) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        jobs.push(row);
        return { ...row };
      }),
      findFirst: vi.fn(async ({ where }: { where: { dedupeKey?: string } }) => {
        const hit = jobs.find((j) => j.dedupeKey === where.dedupeKey);
        return hit ? { ...hit } : null;
      }),
      findMany: vi.fn(async ({ where, take }: { where?: any; take?: number }) => {
        let filtered = [...jobs];
        if (where?.status) filtered = filtered.filter((j) => j.status === where.status);
        if (where?.nextRunAt?.lte) {
          const maxTime = (where.nextRunAt.lte as Date).getTime();
          filtered = filtered.filter((j) => j.nextRunAt.getTime() <= maxTime);
        }
        if (where?.id?.in) {
          filtered = filtered.filter((j) => where.id.in.includes(j.id));
        }
        filtered.sort((a, b) => a.nextRunAt.getTime() - b.nextRunAt.getTime());
        return filtered.slice(0, take ?? filtered.length).map((j) => ({ ...j }));
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const target = jobs.find((j) => j.id === where.id);
        if (!target) throw new Error('Outbox row not found');
        Object.assign(target, data, { updatedAt: new Date() });
        return { ...target };
      }),
    },
  } as unknown as PrismaClient;

  return { prisma, jobs };
}

function makeProfessional(overrides?: Record<string, unknown>) {
  return {
    id: 'prof-wave1c',
    name: 'Dra. Marina Silva',
    slug: 'marina-silva',
    email: 'marina@example.com',
    publicEmail: 'contato@example.com',
    crp: '06/123456',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 30,
    isBookingOpen: true,
    isActive: true,
    googleCalendarConnected: true,
    googleCalendarId: 'primary',
    googleNeedsReconnect: false,
    googleLastSyncError: null,
    clinicAddress: 'Rua Exemplo, 100',
    ...overrides,
  } as any;
}

describe('Onda 1C — Resiliência Google Calendar, E-mail consolidado e Outbox PostgreSQL', () => {
  it('sanitiza erros com tokens e remove campos clínicos/segredos do payload do outbox', async () => {
    const redacted = sanitizeOutboxError(
      new Error('Failed Authorization: Bearer secret123 token ya29.abc_DEF refresh 1//0gXYZ'),
    );
    expect(redacted).not.toContain('secret123');
    expect(redacted).not.toContain('ya29.abc_DEF');
    expect(redacted).not.toContain('1//0gXYZ');
    expect(redacted).toContain('[REDACTED]');

    expect(OUTBOX_BACKOFF_MS).toEqual([30_000, 120_000, 600_000]);
    expect(computeOutboxBackoffMs(1)).toBe(30_000);
    expect(computeOutboxBackoffMs(2)).toBe(120_000);
    expect(computeOutboxBackoffMs(3)).toBe(600_000);
    expect(computeOutboxBackoffMs(9)).toBe(600_000);

    expect(isPermanentOutboxError(new Error('invalid_grant'))).toBe(true);
    expect(isPermanentOutboxError(new Error('Resend HTTP 422'))).toBe(true);
    expect(isPermanentOutboxError(new Error('Resend HTTP 429'))).toBe(false);
    expect(isPermanentOutboxError(new Error('Resend HTTP 503'))).toBe(false);
    expect(isPermanentOutboxError(new Error('Resend HTTP 408'))).toBe(false);
    expect(isPermanentOutboxError(new PermanentOutboxError('bad'))).toBe(true);

    const { prisma, jobs } = createInMemoryOutboxPrisma();
    const outbox = new IntegrationOutboxService(prisma);
    await outbox.enqueue({
      kind: 'EMAIL_SEND',
      action: 'test_sanitize',
      payload: {
        to: 'paciente@example.com',
        subject: 'Teste',
        text: 'Corpo',
        content: 'SEGREDO CLINICO',
        anamnesisNotes: 'SIGILO',
        accessToken: 'ya29.leak',
        refreshToken: '1//leak',
        quickDraft: 'rascunho',
      },
    });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.payload).toEqual({
      to: 'paciente@example.com',
      subject: 'Teste',
      text: 'Corpo',
    });
  });

  it('Google Calendar: timeout/5xx em insert/patch/delete deixa PENDING e outbox retenta até SYNCED', async () => {
    const { prisma: outboxPrisma, jobs } = createInMemoryOutboxPrisma();
    const outbox = new IntegrationOutboxService(outboxPrisma);
    const prof = makeProfessional();
    const apptState = {
      id: 'appt-1',
      professionalId: prof.id,
      patientId: 'pat-1',
      startsAt: new Date('2027-01-10T14:00:00.000Z'),
      endsAt: new Date('2027-01-10T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
      status: AppointmentStatus.CONFIRMED,
      googleEventId: null as string | null,
      meetingUrl: null as string | null,
      googleSyncStatus: 'NOT_APPLICABLE' as string,
      googleSyncError: null as string | null,
      notes: null,
      patient: { name: 'Ana Teste', email: 'ana@example.com' },
    };

    const mockPrisma = {
      professional: {
        findUnique: vi.fn(async () => prof),
        update: vi.fn(async ({ data }: any) => Object.assign(prof, data)),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(prof, data);
          return { count: 1 };
        }),
      },
      patient: {
        findFirst: vi.fn(async () => ({ email: 'ana@example.com' })),
      },
      appointment: {
        findFirst: vi.fn(async () => ({ ...apptState, professional: prof })),
        update: vi.fn(async ({ data }: any) => Object.assign(apptState, data)),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(apptState, data);
          return { count: 1 };
        }),
      },
    } as unknown as PrismaClient;

    const localProvider = {
      createEvent: vi.fn(async () => ({
        appointmentId: apptState.id,
        googleEventId: null,
        meetingUrl: null,
        status: AppointmentStatus.CONFIRMED,
      })),
      updateEvent: vi.fn(async () => undefined),
      cancelEvent: vi.fn(async () => undefined),
    } as unknown as LocalCalendarProvider;

    let failInsert = true;
    let failPatch = true;
    let failDelete = true;

    const mockApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn(async () => []),
      insertEvent: vi.fn(async () => {
        if (failInsert) throw Object.assign(new Error('Google timeout'), { status: 503 });
        return { eventId: 'evt-999', meetingUrl: 'https://meet.google.com/abc-defg-hij' };
      }),
      patchEvent: vi.fn(async () => {
        if (failPatch) throw Object.assign(new Error('Google 502'), { status: 502 });
      }),
      deleteEvent: vi.fn(async () => {
        if (failDelete) throw Object.assign(new Error('Google 504'), { status: 504 });
      }),
    };

    const provider = new OAuthGoogleCalendarProvider(
      mockPrisma,
      localProvider,
      async () => mockApi,
      undefined,
      undefined,
      { outbox, writeTimeoutMs: 250 },
    );

    outbox.registerHandler('GOOGLE_SYNC', (job) => provider.processOutboxSyncJob(job));

    // 1) insertEvent fails transiently -> appointment marked PENDING + outbox job queued
    const created = await provider.createEvent({
      professional: prof,
      patientId: 'pat-1',
      patientName: 'Ana Teste',
      patientPhone: '5511999999999',
      startsAt: apptState.startsAt,
      endsAt: apptState.endsAt,
      modality: AppointmentModality.ONLINE,
    });
    expect(created.googleSyncStatus).toBe('PENDING');
    expect(apptState.googleSyncStatus).toBe('PENDING');
    expect(jobs.some((j) => j.kind === 'GOOGLE_SYNC' && j.action === 'google_create')).toBe(true);

    // Retry succeeds -> SYNCED with eventId + meetingUrl
    failInsert = false;
    const batch1 = await outbox.processPendingOutboxBatch(10, new Date(Date.now() + 60_000));
    expect(batch1.succeeded).toBe(1);
    expect(apptState.googleSyncStatus).toBe('SYNCED');
    expect(apptState.googleEventId).toBe('evt-999');
    expect(apptState.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');

    // 2) patchEvent fails transiently -> PENDING + retry -> SYNCED
    const upd = await provider.updateEvent({
      professional: prof,
      appointmentId: apptState.id,
      googleEventId: 'evt-999',
      patientName: 'Ana Teste',
      startsAt: new Date('2027-01-11T14:00:00.000Z'),
      endsAt: new Date('2027-01-11T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(upd.googleSyncStatus).toBe('PENDING');
    expect(jobs.some((j) => j.action === 'google_update' && j.status === 'PENDING')).toBe(true);
    failPatch = false;
    const batch2 = await outbox.processPendingOutboxBatch(10, new Date(Date.now() + 60_000));
    expect(batch2.succeeded).toBe(1);
    expect(apptState.googleSyncStatus).toBe('SYNCED');

    // 3) deleteEvent fails transiently -> queued + retry succeeds
    await provider.cancelEvent({
      professional: prof,
      appointmentId: apptState.id,
      googleEventId: 'evt-999',
    });
    expect(jobs.some((j) => j.action === 'google_delete' && j.status === 'PENDING')).toBe(true);
    failDelete = false;
    const batch3 = await outbox.processPendingOutboxBatch(10, new Date(Date.now() + 60_000));
    expect(batch3.succeeded).toBe(1);
  });

  it('Google Calendar: invalid_grant marca googleNeedsReconnect, interrompe loops e limpa ao reconectar', async () => {
    const { prisma: outboxPrisma, jobs } = createInMemoryOutboxPrisma();
    const outbox = new IntegrationOutboxService(outboxPrisma);
    const prof = makeProfessional();
    const apptState = {
      id: 'appt-revoked',
      googleSyncStatus: 'NOT_APPLICABLE' as string,
      googleSyncError: null as string | null,
    };

    const mockPrisma = {
      professional: {
        findUnique: vi.fn(async () => prof),
        update: vi.fn(async ({ data }: any) => Object.assign(prof, data)),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(prof, data);
          return { count: 1 };
        }),
      },
      patient: { findFirst: vi.fn(async () => ({ email: 'ana@example.com' })) },
      appointment: {
        update: vi.fn(async ({ data }: any) => Object.assign(apptState, data)),
        updateMany: vi.fn(async ({ data }: any) => {
          Object.assign(apptState, data);
          return { count: 1 };
        }),
      },
    } as unknown as PrismaClient;

    const localProvider = {
      createEvent: vi.fn(async () => ({
        appointmentId: apptState.id,
        googleEventId: null,
        meetingUrl: null,
        status: AppointmentStatus.CONFIRMED,
      })),
    } as unknown as LocalCalendarProvider;

    const insertSpy = vi.fn(async () => {
      throw new Error('invalid_grant: Token has been expired or revoked.');
    });

    const mockApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn(async () => []),
      insertEvent: insertSpy,
      deleteEvent: vi.fn(async () => undefined),
    };

    expect(isGoogleRevokedTokenError(new Error('invalid_grant'))).toBe(true);

    const provider = new OAuthGoogleCalendarProvider(
      mockPrisma,
      localProvider,
      async () => mockApi,
      undefined,
      undefined,
      { outbox, writeTimeoutMs: 250 },
    );

    const first = await provider.createEvent({
      professional: prof,
      patientId: 'pat-1',
      patientName: 'Ana Teste',
      patientPhone: '5511999999999',
      startsAt: new Date('2027-01-10T14:00:00.000Z'),
      endsAt: new Date('2027-01-10T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(first.googleSyncStatus).toBe('FAILED');
    expect(first.googleSyncError).toBe('invalid_grant');
    expect(prof.googleNeedsReconnect).toBe(true);
    expect(prof.googleLastSyncError).toBe('invalid_grant');
    expect(jobs).toHaveLength(0); // never loops in outbox for invalid_grant

    // Subsequent call short-circuits without hitting Google API
    const callsBefore = insertSpy.mock.calls.length;
    const second = await provider.createEvent({
      professional: prof,
      patientId: 'pat-1',
      patientName: 'Ana Teste',
      patientPhone: '5511999999999',
      startsAt: new Date('2027-01-17T14:00:00.000Z'),
      endsAt: new Date('2027-01-17T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(second.googleSyncStatus).toBe('FAILED');
    expect(second.googleSyncError).toBe('invalid_grant');
    expect(insertSpy.mock.calls.length).toBe(callsBefore);

    // Reconnect via AuthService clears googleNeedsReconnect & googleLastSyncError
    const env = loadEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://u:p@localhost:5432/test',
      APP_BASE_URL: 'https://vernapsi.com.br',
      SESSION_SECRET: 'test-session-secret-0123456789abcdef0123456789',
      TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      CLINICAL_DATA_ENCRYPTION_KEY:
        'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
      GOOGLE_OAUTH_CLIENT_ID: 'client-id',
      GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
      GOOGLE_OAUTH_REDIRECT_URI: 'https://vernapsi.com.br/auth/google/callback',
      ADMIN_API_KEY: 'test-admin-api-key-0123456789abcdef',
    });

    const authPrisma = {
      professional: {
        findUnique: vi.fn(async () => prof),
        findFirst: vi.fn(async () => prof),
        update: vi.fn(async ({ data }: any) => {
          Object.assign(prof, data);
          return prof;
        }),
      },
      session: {
        create: vi.fn(async ({ data }: any) => ({ id: 'sess-1', ...data })),
      },
      availabilityRule: {
        count: vi.fn(async () => 1),
      },
      oauthState: {
        findUnique: vi.fn(async () => null),
      },
    } as unknown as PrismaClient;

    const stateCookieValue = signToken(
      {
        state: 'oauth-state-1',
        codeVerifier: 'verifier-0123456789abcdef',
        returnTo: '/painel',
      },
      env.SESSION_SECRET!,
    );

    const authService = new AuthService(authPrisma, env, {
      buildAuthorizationUrl: () => 'https://accounts.google.com/o/oauth2/auth',
      exchangeCode: async () => ({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        expiresAt: new Date(Date.now() + 3600_000),
        user: {
          sub: 'sub-1',
          email: prof.email,
          emailVerified: true,
          name: prof.name,
        },
      }),
    } as any);

    await authService.handleGoogleCallback({
      code: 'auth-code',
      state: 'oauth-state-1',
      stateCookieValue,
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(prof.googleNeedsReconnect).toBe(false);
    expect(prof.googleLastSyncError).toBeNull();
  });

  it('série de 12 sessões envia exatamente 1 e-mail consolidado e Resend transitório/permanente respeitam outbox', async () => {
    const { prisma: outboxPrisma, jobs } = createInMemoryOutboxPrisma();
    const outbox = new IntegrationOutboxService(outboxPrisma);

    const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
    let emailMode: 'ok' | 'transient' | 'permanent' = 'ok';

    const emailProvider: EmailProvider = {
      name: 'resend',
      sendEmail: vi.fn(async (input) => {
        if (emailMode === 'transient') {
          throw new Error('Resend HTTP 503');
        }
        if (emailMode === 'permanent') {
          throw new Error('Resend HTTP 422');
        }
        sentEmails.push({ to: input.to, subject: input.subject, text: input.text });
        return { sent: true, messageId: `msg-${sentEmails.length}` };
      }),
    };

    outbox.registerHandler('EMAIL_SEND', async (job) => {
      const p = job.payload as any;
      await emailProvider.sendEmail(p);
    });

    const svc = new AppointmentConfirmationEmailService(
      emailProvider,
      undefined,
      'https://vernapsi.com.br',
      outbox,
    );

    const dates = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(2027, 0, 4 + i * 7));
      return d.toISOString().slice(0, 10);
    });

    const preview = buildSeriesConfirmationEmailContent({
      professionalId: 'prof-1',
      seriesGroupId: 'series-12',
      professionalName: 'Dra. Marina Silva',
      patientName: 'Lucas',
      patientEmail: 'lucas@example.com',
      frequency: 'WEEKLY',
      startTime: '14:00',
      endTime: '14:50',
      sessionDates: dates,
      modality: AppointmentModality.ONLINE,
    });
    expect(preview.subject).toContain('12');
    expect(preview.text).toContain('04/01/2027');

    // 1) 12-session series triggers exactly 1 consolidated email
    const r1 = await svc.sendSeriesConfirmation({
      professionalId: 'prof-1',
      seriesGroupId: 'series-12',
      professionalName: 'Dra. Marina Silva',
      patientName: 'Lucas',
      patientEmail: 'lucas@example.com',
      frequency: 'WEEKLY',
      startTime: '14:00',
      endTime: '14:50',
      sessionDates: dates,
      modality: AppointmentModality.ONLINE,
    });
    expect(r1.sent).toBe(true);
    expect(sentEmails).toHaveLength(1);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]!.status).toBe('DONE');

    // 2) Resend transient 503 queues PENDING and worker retries to DONE
    emailMode = 'transient';
    const r2 = await svc.sendInitialConfirmation({
      professionalId: 'prof-1',
      appointmentId: 'appt-transient',
      professionalName: 'Dra. Marina Silva',
      patientName: 'Lucas',
      patientEmail: 'lucas@example.com',
      startsAt: new Date('2027-02-01T14:00:00.000Z'),
      endsAt: new Date('2027-02-01T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(r2.sent).toBe(false);
    expect(r2.skippedReason).toBe('queued_for_retry');
    const queuedJob = jobs.find((j) => j.appointmentId === 'appt-transient')!;
    expect(queuedJob.status).toBe('PENDING');

    emailMode = 'ok';
    const retryRes = await outbox.processPendingOutboxBatch(10, new Date(Date.now() + 60_000));
    expect(retryRes.succeeded).toBe(1);
    expect(queuedJob.status).toBe('DONE');
    expect(sentEmails).toHaveLength(2);

    // 3) Resend permanent 422 marks FAILED immediately without retrying
    emailMode = 'permanent';
    const r3 = await svc.sendInitialConfirmation({
      professionalId: 'prof-1',
      appointmentId: 'appt-perm-fail',
      professionalName: 'Dra. Marina Silva',
      patientName: 'Lucas',
      patientEmail: 'lucas@example.com',
      startsAt: new Date('2027-02-08T14:00:00.000Z'),
      endsAt: new Date('2027-02-08T14:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(r3.sent).toBe(false);
    const failedJob = jobs.find((j) => j.appointmentId === 'appt-perm-fail')!;
    expect(failedJob.status).toBe('FAILED');
  });
});
