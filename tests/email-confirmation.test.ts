import { AppointmentModality, PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv, loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { OAuthGoogleCalendarApi } from '../src/providers/calendar/oauth-google-calendar.provider';
import {
  AppointmentConfirmationEmailService,
  buildInitialConfirmationEmailContent,
} from '../src/providers/email/appointment-confirmation-email';
import { DisabledEmailProvider } from '../src/providers/email/disabled-email.provider';
import { createEmailProvider } from '../src/providers/email/email.factory';
import { EmailProvider, SendEmailInput } from '../src/providers/email/email.provider';
import { ResendEmailProvider } from '../src/providers/email/resend-email.provider';
import { SmtpEmailProvider } from '../src/providers/email/smtp-email.provider';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');

function makeEnv(overrides: Partial<Record<string, string>> = {}): AppEnv {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://agenda.ngtserver.com.br',
    GOOGLE_OAUTH_CLIENT_ID: 'client-id',
    GOOGLE_OAUTH_CLIENT_SECRET: 'client-secret',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_ENC_KEY,
    ...overrides,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Dra. Beatriz Oliveira',
    slug: 'dra-beatriz',
    email: 'beatriz@exemplo.com',
    googleSub: 'google-sub-beatriz',
    avatarUrl: null,
    crp: '06/12345',
    whatsappInstance: null,
    phone: '5511988887777',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 1000 - Conj. 42',
    isBookingOpen: true,
    requireBookingApproval: false,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleCalendarConnected: false,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    autoCreateGoogleMeet: false,
    defaultSessionPriceCents: null,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Initial Confirmation Email Provider & Service', () => {
  it('loads optional email env safely and falls back to DisabledEmailProvider without SMTP credentials', async () => {
    const defaultEnv = makeEnv({ SMTP_PORT: '' });
    expect(defaultEnv.EMAIL_PROVIDER).toBe('disabled');
    expect(defaultEnv.SMTP_PORT).toBe(587);
    expect(defaultEnv.SMTP_SECURE).toBe(false);

    const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const disabledProvider = createEmailProvider(defaultEnv, logger);
    expect(disabledProvider).toBeInstanceOf(DisabledEmailProvider);
    const res1 = await disabledProvider.sendEmail({
      to: 'paciente@exemplo.com',
      subject: 'Teste',
      text: 'Oi',
    });
    expect(res1.sent).toBe(false);
    expect(logger.warn).toHaveBeenCalledTimes(1);

    const incompleteSmtpEnv = makeEnv({
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
    });
    const fallbackProvider = createEmailProvider(incompleteSmtpEnv, logger);
    expect(fallbackProvider).toBeInstanceOf(DisabledEmailProvider);
    expect(logger.warn).toHaveBeenCalledTimes(2);
  });

  it('SmtpEmailProvider delegates mail payload cleanly to transporter', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: '<msg-1@test>' });
    const smtpProvider = new SmtpEmailProvider(
      {
        host: 'smtp.exemplo.com',
        port: 587,
        secure: false,
        user: 'noreply@exemplo.com',
        pass: 'secret',
        from: 'Agenda Psico <noreply@exemplo.com>',
      },
      { sendMail: sendMailMock },
    );

    const result = await smtpProvider.sendEmail({
      to: 'paciente@exemplo.com',
      replyTo: 'psi@exemplo.com',
      subject: 'Assunto',
      text: 'Corpo',
      html: '<p>Corpo</p>',
    });

    expect(result).toEqual({ sent: true, messageId: '<msg-1@test>' });
    expect(sendMailMock).toHaveBeenCalledWith({
      from: 'Agenda Psico <noreply@exemplo.com>',
      to: 'paciente@exemplo.com',
      replyTo: 'psi@exemplo.com',
      subject: 'Assunto',
      text: 'Corpo',
      html: '<p>Corpo</p>',
    });
  });

  it('ResendEmailProvider validates env/factory, sends HTTP payload with reply_to, and handles Resend API errors safely', async () => {
    const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

    const missingKeyEnv = makeEnv({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: '',
      EMAIL_FROM: '"Agenda Psico <confirmacao@ngtserver.com.br>"',
    });
    expect(missingKeyEnv.EMAIL_FROM).toBe('Agenda Psico <confirmacao@ngtserver.com.br>');
    expect(createEmailProvider(missingKeyEnv, logger)).toBeInstanceOf(
      DisabledEmailProvider,
    );

    const validResendEnv = makeEnv({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key_123',
      EMAIL_FROM: '"Agenda Psico <confirmacao@ngtserver.com.br>"',
    });
    expect(createEmailProvider(validResendEnv, logger)).toBeInstanceOf(
      ResendEmailProvider,
    );

    const fetchCalls: Array<{ url: string; init?: RequestInit }> = [];
    const okFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      fetchCalls.push({ url: String(url), init });
      return new Response(JSON.stringify({ id: 're_email_999' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch;

    const resendOk = new ResendEmailProvider(
      {
        apiKey: 're_test_key_123',
        from: 'Agenda Psico <confirmacao@ngtserver.com.br>',
      },
      okFetch,
    );

    const okResult = await resendOk.sendEmail({
      to: 'paciente@exemplo.com',
      replyTo: 'beatriz@exemplo.com',
      subject: 'Confirmação',
      text: 'Texto limpo',
      html: '<p>Texto limpo</p>',
    });
    expect(okResult).toEqual({ sent: true, messageId: 're_email_999' });
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0]?.url).toBe('https://api.resend.com/emails');
    expect(fetchCalls[0]?.init?.method).toBe('POST');
    expect(fetchCalls[0]?.init?.headers).toEqual({
      Authorization: 'Bearer re_test_key_123',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(fetchCalls[0]?.init?.body))).toEqual({
      from: 'Agenda Psico <confirmacao@ngtserver.com.br>',
      to: ['paciente@exemplo.com'],
      reply_to: 'beatriz@exemplo.com',
      subject: 'Confirmação',
      html: '<p>Texto limpo</p>',
      text: 'Texto limpo',
    });

    const errFetch = (async () =>
      new Response(JSON.stringify({ message: 'Domain not verified' }), {
        status: 422,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    const resendFail = new ResendEmailProvider(
      {
        apiKey: 're_test_key_123',
        from: 'Agenda Psico <confirmacao@ngtserver.com.br>',
      },
      errFetch,
    );

    const svc = new AppointmentConfirmationEmailService(resendFail, logger);
    const failResult = await svc.sendInitialConfirmation({
      professionalId: 'prof-1',
      appointmentId: 'apt-resend-fail',
      professionalName: 'Dra. Beatriz Oliveira',
      professionalEmail: 'beatriz@exemplo.com',
      patientName: 'Marina Souza',
      patientEmail: 'marina@exemplo.com',
      startsAt: new Date('2026-12-22T13:00:00.000Z'),
      endsAt: new Date('2026-12-22T13:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
    });
    expect(failResult).toEqual({ sent: false, skippedReason: 'send_error' });
    expect(logger.error).toHaveBeenCalled();
  });

  it('builds pt-BR confirmation content for Online (with Meet) and Presencial (with address), skips patient without email, and absorbs SMTP errors', async () => {
    const startsAt = DateTime.fromISO('2026-12-22T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const endsAt = DateTime.fromISO('2026-12-22T10:50:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const onlineContent = buildInitialConfirmationEmailContent({
      professionalId: 'prof-1',
      appointmentId: 'apt-1',
      professionalName: 'Dra. Beatriz Oliveira',
      professionalCrp: '06/12345',
      professionalEmail: 'beatriz@exemplo.com',
      clinicAddress: 'Av. Paulista, 1000',
      patientName: 'Marina Souza',
      patientEmail: 'marina@exemplo.com',
      startsAt,
      endsAt,
      timezone: 'America/Sao_Paulo',
      modality: AppointmentModality.ONLINE,
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
    });

    expect(onlineContent.subject).toContain('Dra. Beatriz Oliveira');
    expect(onlineContent.text).toContain('Marina Souza');
    expect(onlineContent.text).toContain('CRP 06/12345');
    expect(onlineContent.text).toContain('10:00 às 10:50');
    expect(onlineContent.text).toContain('Horário de Brasília');
    expect(onlineContent.text).toContain('Online');
    expect(onlineContent.text).toContain('https://meet.google.com/abc-defg-hij');
    expect(onlineContent.text).toContain('confirmação inicial');
    expect(onlineContent.text).toContain('WhatsApp');

    const inPersonContent = buildInitialConfirmationEmailContent({
      professionalId: 'prof-1',
      appointmentId: 'apt-2',
      professionalName: 'Dra. Beatriz Oliveira',
      professionalCrp: null,
      patientName: 'João Silva',
      patientEmail: 'joao@exemplo.com',
      startsAt,
      endsAt,
      timezone: 'America/Sao_Paulo',
      modality: AppointmentModality.IN_PERSON,
      clinicAddress: 'Rua Augusta, 500 - Sala 12',
      meetingUrl: null,
    });
    expect(inPersonContent.text).toContain('Presencial');
    expect(inPersonContent.text).toContain('Rua Augusta, 500 - Sala 12');

    // Patient without email does not invoke provider
    const sendSpy = vi.fn();
    const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const svc = new AppointmentConfirmationEmailService(
      { name: 'mock', sendEmail: sendSpy },
      logger,
    );
    const noEmailRes = await svc.sendInitialConfirmation({
      professionalId: 'prof-1',
      appointmentId: 'apt-3',
      professionalName: 'Dra. Beatriz',
      patientName: 'Sem Email',
      patientEmail: null,
      startsAt,
      endsAt,
      modality: AppointmentModality.ONLINE,
    });
    expect(noEmailRes).toEqual({
      sent: false,
      skippedReason: 'patient_without_email',
    });
    expect(sendSpy).not.toHaveBeenCalled();

    // Failing SMTP provider logs error cleanly without throwing
    const failingSvc = new AppointmentConfirmationEmailService(
      {
        name: 'smtp',
        sendEmail: vi.fn().mockRejectedValue(new Error('ECONNREFUSED smtp.host')),
      },
      logger,
    );
    const failRes = await failingSvc.sendInitialConfirmation({
      professionalId: 'prof-1',
      appointmentId: 'apt-4',
      professionalName: 'Dra. Beatriz',
      patientName: 'Marina Souza',
      patientEmail: 'marina@exemplo.com',
      startsAt,
      endsAt,
      modality: AppointmentModality.ONLINE,
    });
    expect(failRes).toEqual({ sent: false, skippedReason: 'send_error' });
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it('sends initial confirmation email on immediate booking and on PENDING approval without blocking when SMTP fails or is disabled', async () => {
    const targetDt = DateTime.now()
      .setZone('America/Sao_Paulo')
      .startOf('day')
      .plus({ days: 2 });
    const targetDateIso = targetDt.toISODate()!;
    const startsAt = DateTime.fromISO(`${targetDateIso}T09:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const endsAt = DateTime.fromISO(`${targetDateIso}T09:50:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const profImmediate = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'dra-imediata',
      requireBookingApproval: false,
    });
    const profApproval = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'dra-aprovacao',
      requireBookingApproval: true,
      calendarProvider: 'GOOGLE',
      googleCalendarConnected: true,
      autoCreateGoogleMeet: true,
    });

    const appointmentsStore: Array<Record<string, unknown>> = [];
    const patientsStore: Array<Record<string, unknown>> = [];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.slug === profImmediate.slug || where.id === profImmediate.id) return profImmediate;
          if (where.slug === profApproval.slug || where.id === profApproval.id) return profApproval;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.slug === profImmediate.slug || where.id === profImmediate.id) return profImmediate;
          if (where.slug === profApproval.slug || where.id === profApproval.id) return profApproval;
          return null;
        }),
      },
      availabilityRule: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => [
          {
            id: 'rule-1',
            professionalId: where.professionalId,
            dayOfWeek: targetDt.weekday,
            startTime: '08:00',
            endTime: '12:00',
            isActive: true,
          },
        ]),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      patient: {
        upsert: vi.fn().mockImplementation(async ({ create, update }: { create: Record<string, unknown>; update: Record<string, unknown> }) => {
          const patient = {
            id: `55555555-5555-4555-8555-55555555555${patientsStore.length + 1}`,
            ...create,
            ...update,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          patientsStore.push(patient);
          return patient;
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          const found = appointmentsStore.find(
            (a) =>
              (!where.id || a.id === where.id) &&
              (!where.professionalId || a.professionalId === where.professionalId),
          );
          if (!found) return null;
          const prof = found.professionalId === profApproval.id ? profApproval : profImmediate;
          const patient = patientsStore.find((p) => p.id === found.patientId) ?? {
            id: found.patientId,
            name: 'Clara',
            phone: '5511977778888',
            email: null,
          };
          return { ...found, professional: prof, patient };
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const appt = {
            id: `44444444-4444-4444-8444-44444444444${appointmentsStore.length + 1}`,
            googleEventId: null,
            meetingUrl: null,
            rejectionReason: null,
            cancelledAt: null,
            notes: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            startsAt,
            endsAt,
            ...data,
          };
          appointmentsStore.push(appt);
          return appt;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = appointmentsStore.findIndex((a) => a.id === where.id);
          appointmentsStore[idx] = { ...appointmentsStore[idx]!, ...data };
          return appointmentsStore[idx];
        }),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = appointmentsStore.findIndex((a) => a.id === where.id);
          if (idx < 0) return { count: 0 };
          appointmentsStore[idx] = { ...appointmentsStore[idx]!, ...data };
          return { count: 1 };
        }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const sentEmails: SendEmailInput[] = [];
    let shouldFailSmtp = false;
    const mockEmailProvider: EmailProvider = {
      name: 'smtp',
      sendEmail: vi.fn().mockImplementation(async (input: SendEmailInput) => {
        if (shouldFailSmtp) {
          throw new Error('SMTP connection timeout');
        }
        sentEmails.push(input);
        return { sent: true, messageId: `mock-${sentEmails.length}` };
      }),
    };

    const fakeApi: OAuthGoogleCalendarApi = {
      queryFreeBusy: vi.fn().mockResolvedValue([]),
      insertEvent: vi.fn().mockResolvedValue({
        eventId: 'g-meet-ev-1',
        meetingUrl: 'https://meet.google.com/ok-meet-link',
      }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const app = await buildApp({
      env: makeEnv({ EMAIL_PROVIDER: 'smtp' }),
      prisma,
      emailProvider: mockEmailProvider,
      oauthCalendarApiFactory: async () => fakeApi,
    });

    // 1. Immediate booking WITH email -> sends initial confirmation email
    const immediateRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/dra-imediata/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Marina Costa',
        phone: '11999991111',
        email: 'marina@exemplo.com',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(immediateRes.statusCode).toBe(201);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe('marina@exemplo.com');
    expect(sentEmails[0]?.replyTo).toBe('beatriz@exemplo.com');
    expect(sentEmails[0]?.text).toContain('confirmação inicial');

    // 2. Immediate booking WITHOUT email -> confirms 201 and sends nothing
    const noEmailRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/dra-imediata/appointments',
      payload: {
        date: targetDateIso,
        time: '10:00',
        name: 'Sem Email',
        phone: '11999992222',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(noEmailRes.statusCode).toBe(201);
    expect(sentEmails).toHaveLength(1);

    // 3. Approval-required booking starts PENDING -> does NOT send confirmation email yet
    const pendingRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/dra-aprovacao/appointments',
      payload: {
        date: targetDateIso,
        time: '09:00',
        name: 'Clara Mendes',
        phone: '11988883333',
        email: 'clara@exemplo.com',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(pendingRes.statusCode).toBe(201);
    expect(pendingRes.json().appointment.status).toBe('PENDING');
    expect(sentEmails).toHaveLength(1);

    // 4. Panel approves PENDING -> syncs Meet & sends confirmation email with Meet link
    const approvalCookie = `agenda_session=${signToken({ pid: profApproval.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${pendingRes.json().appointment.id}/approve`,
      headers: { cookie: approvalCookie },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(sentEmails).toHaveLength(2);
    expect(sentEmails[1]?.to).toBe('clara@exemplo.com');
    expect(sentEmails[1]?.replyTo).toBe('beatriz@exemplo.com');
    expect(sentEmails[1]?.text).toContain('https://meet.google.com/ok-meet-link');

    // 5. Even if SMTP throws on immediate booking, appointment is STILL confirmed (201)
    shouldFailSmtp = true;
    const smtpFailRes = await app.inject({
      method: 'POST',
      url: '/api/public/professionals/dra-imediata/appointments',
      payload: {
        date: targetDateIso,
        time: '11:00',
        name: 'Pedro Falha SMTP',
        phone: '11999994444',
        email: 'pedro@exemplo.com',
        modality: 'IN_PERSON',
        lgpdConsent: true,
      },
    });
    expect(smtpFailRes.statusCode).toBe(201);
    expect(smtpFailRes.json().appointment.status).toBe('CONFIRMED');
  });
});
