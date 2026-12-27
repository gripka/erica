import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { PanelService } from '../src/modules/panel/panel.service';
import { shouldStartReminderScheduler } from '../src/modules/reminders/reminder.scheduler';
import { ReminderService } from '../src/modules/reminders/reminder.service';
import { hashAppointmentActionToken } from '../src/modules/self-service/appointment-action-token';
import {
  CONSULTA_CSS,
  CONSULTA_JS,
} from '../src/modules/self-service/self-service.assets';
import {
  SelfServiceService,
} from '../src/modules/self-service/self-service.service';
import { buildAppointmentReminderEmailContent } from '../src/providers/email/appointment-confirmation-email';

const PROF_ID = '11111111-1111-4111-8111-111111111111';
const PAT_ID = '22222222-2222-4222-8222-222222222222';
const APPT_ID = '33333333-3333-4333-8333-333333333333';
const RAW_TOKEN = 'test-self-service-token-0123456789abcdef';

function makeProf(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    name: 'Dra. Helena Duarte',
    displayName: 'Dra. Helena Duarte',
    slug: 'dra-helena-w3a',
    email: 'login-privado@example.com',
    publicEmail: 'contato@helena.example.com',
    crp: '06/123456',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    bookingWindowDays: 30,
    clinicAddress: 'Av. Paulista, 1000',
    offersOnline: true,
    offersInPerson: true,
    googleCalendarConnected: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    ...overrides,
  } as any;
}

describe('Onda 3A — Lembretes por E-mail, Autoatendimento /consulta/:token e Presença', () => {
  it('shouldStartReminderScheduler desacopla do WhatsApp quando EMAIL_PROVIDER=resend', () => {
    expect(
      shouldStartReminderScheduler({
        REMINDER_ENABLED: true,
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'resend',
        WHATSAPP_PROVIDER: 'disabled',
      }),
    ).toBe(true);

    expect(
      shouldStartReminderScheduler({
        REMINDER_ENABLED: true,
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'disabled',
        WHATSAPP_PROVIDER: 'disabled',
      }),
    ).toBe(false);

    expect(
      shouldStartReminderScheduler({
        REMINDER_ENABLED: false,
        NODE_ENV: 'production',
        EMAIL_PROVIDER: 'resend',
        WHATSAPP_PROVIDER: 'disabled',
      }),
    ).toBe(false);

    expect(
      shouldStartReminderScheduler({
        REMINDER_ENABLED: true,
        NODE_ENV: 'test',
        EMAIL_PROVIDER: 'resend',
        WHATSAPP_PROVIDER: 'disabled',
      }),
    ).toBe(false);
  });

  it('ReminderService respeita sendReminders: true, usa janelas 24H/2H sem duplicar e não grava token puro na outbox', async () => {
    const now = new Date('2026-12-31T12:00:00.000Z');
    const in10h = new Date(now.getTime() + 10 * 3600_000);
    const in1h = new Date(now.getTime() + 1 * 3600_000);
    const prof = makeProf();

    const appt24 = {
      id: 'aaaa1111-1111-4111-8111-111111111111',
      professionalId: PROF_ID,
      patientId: PAT_ID,
      startsAt: in10h,
      endsAt: new Date(in10h.getTime() + 50 * 60_000),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      professional: prof,
      patient: { id: PAT_ID, name: 'Ana Silva', email: 'ana@example.com', phone: '5511999990000', sendReminders: true },
    };
    const appt2 = {
      ...appt24,
      id: 'aaaa2222-2222-4222-8222-222222222222',
      startsAt: in1h,
      endsAt: new Date(in1h.getTime() + 50 * 60_000),
    };

    const createdLogs = new Set<string>();
    const enqueuedJobs: Array<Record<string, unknown>> = [];
    const savedTokenHashes: string[] = [];
    const sentEmails: Array<{ to: string; subject: string; html?: string; text: string }> = [];
    const logUpdates: Array<Record<string, unknown>> = [];

    const prismaMock: any = {
      appointment: {
        findMany: vi.fn().mockImplementation(async ({ where }: any) => {
          expect(where.patient?.sendReminders).toBe(true);
          if (where.startsAt.lte.getTime() - now.getTime() <= 2 * 3600_000) {
            return [appt2];
          }
          return [appt24];
        }),
        findFirst: vi.fn().mockResolvedValue(appt24),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointmentReminderLog: {
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          const key = `${data.appointmentId}:${data.channel}:${data.windowKey}`;
          if (createdLogs.has(key)) {
            const err: any = new Error('Unique constraint');
            err.code = 'P2002';
            throw err;
          }
          createdLogs.add(key);
          return { id: `log-${createdLogs.size}` };
        }),
        updateMany: vi.fn().mockImplementation(async ({ data }: any) => {
          logUpdates.push(data);
          return { count: 1 };
        }),
      },
      appointmentActionToken: {
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          savedTokenHashes.push(data.tokenHash);
          return { id: 'tok-1' };
        }),
      },
    };

    const outboxMock: any = {
      isAvailable: () => true,
      enqueueAndAttemptOnce: vi.fn().mockImplementation(async (input: any) => {
        enqueuedJobs.push(input);
        return { queued: true, succeeded: true, jobId: `job-${enqueuedJobs.length}` };
      }),
    };

    const emailProviderMock: any = {
      name: 'resend',
      sendEmail: vi.fn().mockImplementation(async (mail: any) => {
        sentEmails.push(mail);
        return { sent: true, messageId: 'resend-1' };
      }),
    };

    const service = new ReminderService(
      prismaMock,
      { sendText: vi.fn() } as any,
      {
        outbox: outboxMock,
        emailProvider: emailProviderMock,
        appBaseUrl: 'https://vernapsi.com.br',
        enableEmail: true,
        enableWhatsapp: false,
      },
    );

    const run1 = await service.runOnce({ now });
    expect(run1.emailQueued).toBe(2);
    expect(enqueuedJobs).toHaveLength(2);
    // Outbox payload MUST NEVER contain rawToken or patient email
    for (const job of enqueuedJobs) {
      const payload = job.payload as Record<string, unknown>;
      expect(Object.keys(payload).sort()).toEqual(['appointmentId', 'reminderLogId', 'windowKey']);
    }

    // Re-running skips already-claimed windows
    const run2 = await service.runOnce({ now });
    expect(run2.emailQueued).toBe(0);
    expect(run2.skipped).toBe(2);

    // Worker issues hashed token in DB and sends discreet email with /consulta/<rawToken>
    await service.processReminderEmailOutboxJob({
      id: 'job-1',
      kind: 'EMAIL_SEND',
      action: 'APPOINTMENT_REMINDER_EMAIL',
      professionalId: PROF_ID,
      appointmentId: appt24.id,
      dedupeKey: 'k1',
      payload: { appointmentId: appt24.id, reminderLogId: 'log-1', windowKey: '24H' },
      status: 'PROCESSING',
      attempts: 1,
      maxAttempts: 4,
      nextRunAt: now,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    });
    expect(savedTokenHashes).toHaveLength(1);
    expect(savedTokenHashes[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]!.subject).toBe('Lembrete de atendimento — Dra. Helena Duarte');
    expect(sentEmails[0]!.text).toContain('/consulta/');
    expect(logUpdates.some((u) => u.status === 'SENT')).toBe(true);

    // Lock-screen privacy: neutral template with zero clinical terms
    const tpl = buildAppointmentReminderEmailContent({
      professionalId: PROF_ID,
      appointmentId: appt24.id,
      professionalName: 'Dra. Helena Duarte',
      patientName: 'Ana Silva',
      patientEmail: 'ana@example.com',
      startsAt: in10h,
      endsAt: appt24.endsAt,
      modality: AppointmentModality.ONLINE,
      windowKey: '24H',
      manageUrl: 'https://vernapsi.com.br/consulta/abc',
    });
    expect(tpl.subject.toLowerCase()).not.toContain('psicologia');
    expect(tpl.subject.toLowerCase()).not.toContain('terapia');
    expect(tpl.html).toContain('Confirmar presença ou gerenciar horário');
  });

  it('/consulta/:token entrega headers defensivos, CSP estrita, zero <style>/style= e minimização LGPD', async () => {
    const now = new Date('2026-12-31T12:00:00.000Z');
    const startsAt = new Date(now.getTime() + 48 * 3600_000);
    const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
    const prof = makeProf();
    const tokenHash = hashAppointmentActionToken(RAW_TOKEN);

    const apptRecord = {
      id: APPT_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      startsAt,
      endsAt,
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      meetingUrl: 'https://meet.google.com/xyz',
      presenceConfirmedAt: null,
      priceCents: 25000,
      notes: 'NOTA CLINICA SIGILOSA',
      professional: prof,
      patient: {
        id: PAT_ID,
        name: 'Beatriz Oliveira',
        cpf: '12345678901',
        phone: '5511999998888',
        email: 'beatriz@example.com',
      },
    };

    const prismaMock: any = {
      appointmentActionToken: {
        findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
          if (where.tokenHash !== tokenHash) return null;
          return {
            id: 'tok-1',
            appointmentId: APPT_ID,
            tokenHash,
            expiresAt: endsAt,
            revokedAt: null,
            appointment: apptRecord,
          };
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointment: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      professional: { findUnique: vi.fn().mockResolvedValue(prof) },
    };

    const app = await buildApp({
      env: loadEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
        APP_BASE_URL: 'https://vernapsi.com.br',
        SESSION_SECRET: 'wave3a-test-session-secret-0123456789abcdef',
        TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        CLINICAL_DATA_ENCRYPTION_KEY: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
        WHATSAPP_PROVIDER: 'disabled',
        EMAIL_PROVIDER: 'disabled',
        REMINDER_ENABLED: 'false',
        ADMIN_API_KEY: 'wave3a-test-admin-api-key-secret',
      }),
      prisma: prismaMock,
    });
    try {
      const pageRes = await app.inject({ method: 'GET', url: `/consulta/${RAW_TOKEN}` });
      expect(pageRes.statusCode).toBe(200);
      expect(pageRes.headers['x-robots-tag']).toContain('noindex');
      expect(pageRes.headers['cache-control']).toContain('no-store');
      expect(pageRes.headers['referrer-policy']).toBe('no-referrer');
      expect(pageRes.headers['content-security-policy']).toContain("script-src 'self'");
      expect(pageRes.headers['content-security-policy']).toContain("style-src 'self'");
      expect(pageRes.body).not.toContain('<style>');
      expect(pageRes.body).not.toContain('style=');
      expect(CONSULTA_JS).not.toContain('.style.');
      expect(CONSULTA_CSS).not.toContain('url(http');

      // LGPD minimization: only first name, never CPF, phone, email, price, or notes
      expect(pageRes.body).toContain('Beatriz');
      expect(pageRes.body).not.toContain('Oliveira');
      expect(pageRes.body).not.toContain('12345678901');
      expect(pageRes.body).not.toContain('999998888');
      expect(pageRes.body).not.toContain('beatriz@example.com');
      expect(pageRes.body).not.toContain('250');
      expect(pageRes.body).not.toContain('NOTA CLINICA SIGILOSA');

      // Invalid token -> 404
      const notFoundRes = await app.inject({ method: 'GET', url: '/consulta/invalid-token-0123456789abcdef' });
      expect(notFoundRes.statusCode).toBe(404);

      // Idempotent confirm presence via API
      const c1 = await app.inject({
        method: 'POST',
        url: `/api/public/appointments/action/${RAW_TOKEN}/confirm`,
        headers: { origin: 'https://vernapsi.com.br' },
      });
      expect(c1.statusCode).toBe(200);
      expect(c1.json().presenceConfirmedAt).toBeTruthy();

      const c2 = await app.inject({
        method: 'POST',
        url: `/api/public/appointments/action/${RAW_TOKEN}/confirm`,
        headers: { origin: 'https://vernapsi.com.br' },
      });
      expect(c2.statusCode).toBe(200);
      expect(c2.json().presenceConfirmedAt).toBeTruthy();
    } finally {
      await app.close();
    }
  });

  it('SelfServiceService bloqueia cancelamento/remarcação fora da antecedência mínima e cancela/remarca corretamente dentro do prazo', async () => {
    const now = new Date('2026-12-31T12:00:00.000Z');
    const tokenHash = hashAppointmentActionToken(RAW_TOKEN);
    const prof = makeProf({ minAdvanceHours: 2 }); // effective min notice is 24h

    // 10h ahead -> blocked with 409
    const soonAppt = {
      id: APPT_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      startsAt: new Date(now.getTime() + 10 * 3600_000),
      endsAt: new Date(now.getTime() + 11 * 3600_000),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      professional: prof,
      patient: { id: PAT_ID, name: 'João Souza', email: 'joao@example.com' },
    };

    const prismaSoon: any = {
      appointmentActionToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'tok-soon',
          appointmentId: APPT_ID,
          tokenHash,
          expiresAt: soonAppt.endsAt,
          revokedAt: null,
          appointment: soonAppt,
        }),
      },
    };
    const svcSoon = new SelfServiceService(prismaSoon, {} as any);
    await expect(svcSoon.cancelAppointment(RAW_TOKEN, now)).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      svcSoon.rescheduleAppointment(RAW_TOKEN, { date: '2027-01-05', time: '14:00' }, now),
    ).rejects.toMatchObject({ statusCode: 409 });

    // 72h ahead -> valid cancel notifies professional with generic waitlist count
    const farAppt = {
      ...soonAppt,
      startsAt: new Date(now.getTime() + 72 * 3600_000),
      endsAt: new Date(now.getTime() + 73 * 3600_000),
    };
    const cancelEmailMock = vi.fn().mockResolvedValue({ sent: true });
    const prismaFar: any = {
      appointmentActionToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'tok-far',
          appointmentId: APPT_ID,
          tokenHash,
          expiresAt: farAppt.endsAt,
          revokedAt: null,
          appointment: farAppt,
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointment: {
        findFirst: vi.fn().mockResolvedValue({ id: APPT_ID, status: AppointmentStatus.CONFIRMED }),
        update: vi.fn().mockResolvedValue({ ...farAppt, status: AppointmentStatus.CANCELLED }),
      },
      patient: { count: vi.fn().mockResolvedValue(2) },
      $queryRaw: vi.fn().mockResolvedValue([]),
      $transaction: async (cb: any) => cb(prismaFar),
    };
    const svcFar = new SelfServiceService(
      prismaFar,
      {} as any,
      { sendPatientSelfCancelledAlertToProfessional: cancelEmailMock } as any,
    );
    const cancelled = await svcFar.cancelAppointment(RAW_TOKEN, now);
    expect(cancelled.status).toBe(AppointmentStatus.CANCELLED);
    expect(cancelEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({ waitingListMatchCount: 2 }),
    );

    // Valid reschedule clears presenceConfirmedAt and old reminder logs
    const deletedLogs = vi.fn().mockResolvedValue({ count: 1 });
    const prismaResched: any = {
      appointmentActionToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'tok-far',
          appointmentId: APPT_ID,
          tokenHash,
          expiresAt: farAppt.endsAt,
          revokedAt: null,
          appointment: { ...farAppt, presenceConfirmedAt: now },
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      appointment: {
        findFirst: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockImplementation(async ({ data }: any) => ({ ...farAppt, ...data })),
      },
      appointmentReminderLog: { deleteMany: deletedLogs },
      $queryRaw: vi.fn().mockResolvedValue([]),
      $transaction: async (cb: any) => cb(prismaResched),
    };
    const svcResched = new SelfServiceService(prismaResched, {} as any);
    const nextDateIso = DateTime.fromJSDate(now, { zone: 'America/Sao_Paulo' }).plus({ days: 6 }).toISODate()!;
    const moved = await svcResched.rescheduleAppointment(
      RAW_TOKEN,
      { date: nextDateIso, time: '15:00' },
      now,
    );
    expect(moved.presenceConfirmedAt).toBeNull();
    expect(deletedLogs).toHaveBeenCalledWith({ where: { appointmentId: APPT_ID } });
  });

  it('PanelService expõe presenceConfirmedAt em serializeAppointment e reminderLogs em getAppointmentDetail', async () => {
    const confirmedAt = new Date('2026-12-31T15:12:00.000Z');
    const sentAt = new Date('2026-12-31T14:00:00.000Z');
    const prof = makeProf();
    const appt = {
      id: APPT_ID,
      professionalId: PROF_ID,
      patientId: PAT_ID,
      startsAt: new Date('2027-01-01T14:00:00.000Z'),
      endsAt: new Date('2027-01-01T14:50:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      googleEventId: null,
      meetingUrl: null,
      presenceConfirmedAt: confirmedAt,
      lgpdConsentAt: null,
      patient: { id: PAT_ID, name: 'Maria', phone: '5511999990000', email: 'm@example.com', sendReminders: true },
    };
    const prismaMock: any = {
      professional: { findUnique: vi.fn().mockResolvedValue(prof) },
      appointment: {
        findFirst: vi.fn().mockResolvedValue(appt),
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointmentReminderLog: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'log-1',
            channel: 'EMAIL',
            windowKey: '24H',
            status: 'SENT',
            sentAt,
            errorCode: null,
            createdAt: sentAt,
          },
        ]),
      },
      clinicalEvolution: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const panelService = new PanelService(prismaMock, {} as any);
    const detail = await panelService.getAppointmentDetail(PROF_ID, APPT_ID);
    expect(detail.appointment.presenceConfirmedAt).toBe(confirmedAt.toISOString());
    expect(detail.patientSendReminders).toBe(true);
    expect(detail.reminderLogs).toHaveLength(1);
    expect(detail.reminderLogs[0]).toMatchObject({
      channel: 'EMAIL',
      windowKey: '24H',
      status: 'SENT',
      sentAt: sentAt.toISOString(),
    });
  });
});
