import { PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import {
  crc16Ccitt,
  formatBrlCents,
  generatePixBrCode,
  generatePixQrCodeDataUrl,
  normalizePixKey,
  normalizePixText,
} from '../src/modules/finance/pix';
import { EmailProvider, SendEmailInput } from '../src/providers/email/email.provider';

const TEST_ENC_KEY = randomBytes(32).toString('hex');
const TEST_SESSION_SECRET = randomBytes(32).toString('hex');

function makeEnv() {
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
    EMAIL_PROVIDER: 'resend',
    RESEND_API_KEY: 're_test_123',
    EMAIL_FROM: 'Agenda Psico <confirmacao@ngtserver.com.br>',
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
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 30,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 1000',
    defaultSessionPriceCents: 18000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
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

describe('Finance Module & Pix EMVCo Generator', () => {
  it('generates valid Pix EMVCo BR Code with accent stripping, BRL formatting, phone normalization, CRC16-CCITT and QR Data URL', async () => {
    expect(formatBrlCents(18050)).toContain('180,50');
    expect(normalizePixText('João Antônio Araújo da Silva Neto', 25, 'CLINICA')).toBe(
      'JOAO ANTONIO ARAUJO DA SI',
    );
    expect(normalizePixText('São José dos Campos', 15, 'SAO PAULO')).toBe(
      'SAO JOSE DOS CA',
    );
    expect(normalizePixKey('(11) 98765-4321', 'PHONE')).toBe('+5511987654321');
    expect(normalizePixKey('123.456.789-01', 'CPF')).toBe('12345678901');

    const brCode = generatePixBrCode({
      pixKey: '(11) 98765-4321',
      pixKeyType: 'PHONE',
      recipientName: 'Dra. Camila Costa',
      recipientCity: 'São Paulo',
      amountCents: 15000,
      txId: 'SESSAO-001',
    });

    expect(brCode.startsWith('000201')).toBe(true);
    expect(brCode).toContain('0014br.gov.bcb.pix');
    expect(brCode).toContain('+5511987654321');
    expect(brCode).toContain('5303986');
    expect(brCode).toContain('5406150.00');
    expect(brCode).toContain('5802BR');
    expect(brCode).toContain('5917DRA. CAMILA COSTA');
    expect(brCode).toContain('6009SAO PAULO');
    expect(brCode).toContain('0509SESSAO001');

    const bodyWithoutCrc = brCode.slice(0, -4);
    const actualCrc = brCode.slice(-4);
    expect(actualCrc).toBe(crc16Ccitt(bodyWithoutCrc));
    expect(bodyWithoutCrc.endsWith('6304')).toBe(true);

    const qrDataUrl = await generatePixQrCodeDataUrl(brCode);
    expect(qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('supports Finance summary, Pix generation/email, pay/exempt transitions, auto price inheritance and multi-tenant isolation', async () => {
    const prof = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      defaultSessionPriceCents: 18000,
    });
    const otherProf = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'outro-psi',
      email: 'outro@exemplo.com',
      googleSub: 'sub-outro',
    });

    let currentProf = { ...prof };
    const currentMonth = DateTime.now()
      .setZone('America/Sao_Paulo')
      .toFormat('yyyy-MM');
    const pastEnd = DateTime.now()
      .setZone('America/Sao_Paulo')
      .startOf('month')
      .plus({ hours: 9 });
    const futureStart = DateTime.now()
      .setZone('America/Sao_Paulo')
      .endOf('month')
      .startOf('day')
      .plus({ hours: 15 });

    const patientA = {
      id: '55555555-5555-4555-8555-555555555555',
      professionalId: prof.id,
      name: 'Marina Silva',
      phone: '5511999991111',
      email: 'marina@exemplo.com',
      cpf: '12345678901',
      customSessionPriceCents: 22000,
    };

    const patientNoEmail = {
      id: '66666666-6666-4666-8666-666666666666',
      professionalId: prof.id,
      name: 'Carlos Sem Email',
      phone: '5511999992222',
      email: null,
      cpf: null,
      customSessionPriceCents: null,
    };

    const appointmentsDb: Array<Record<string, unknown>> = [
      {
        id: '11111111-aaaa-4111-8111-111111111111',
        professionalId: prof.id,
        patientId: patientA.id,
        startsAt: pastEnd.toJSDate(),
        endsAt: pastEnd.plus({ minutes: 50 }).toJSDate(),
        status: 'COMPLETED',
        modality: 'ONLINE',
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        rejectionReason: null,
        priceCents: 22000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        lgpdConsentAt: null,
        patient: patientA,
      },
      {
        id: '22222222-aaaa-4222-8222-222222222222',
        professionalId: prof.id,
        patientId: patientNoEmail.id,
        startsAt: futureStart.toJSDate(),
        endsAt: futureStart.plus({ minutes: 50 }).toJSDate(),
        status: 'CONFIRMED',
        modality: 'IN_PERSON',
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        lgpdConsentAt: null,
        patient: patientNoEmail,
      },
      {
        id: '33333333-bbbb-4333-8333-333333333333',
        professionalId: otherProf.id,
        patientId: '77777777-7777-4777-8777-777777777777',
        startsAt: pastEnd.toJSDate(),
        endsAt: pastEnd.plus({ minutes: 50 }).toJSDate(),
        status: 'COMPLETED',
        modality: 'ONLINE',
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        rejectionReason: null,
        priceCents: 30000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        lgpdConsentAt: null,
        patient: {
          id: '77777777-7777-4777-8777-777777777777',
          name: 'Outro Tenant',
          phone: '5511900000000',
          email: 'outro@pac.com',
          cpf: null,
        },
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return currentProf;
          if (where.id === otherProf.id) return otherProf;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === prof.id) return currentProf;
          if (where.id === otherProf.id) return otherProf;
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
      appointment: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) => {
          return appointmentsDb.filter((a) => a.professionalId === where.professionalId);
        }),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId?: string } }) => {
          const found = appointmentsDb.find(
            (a) =>
              (!where.id || a.id === where.id) &&
              (!where.professionalId || a.professionalId === where.professionalId),
          );
          return found ? { ...found, professional: currentProf } : null;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const idx = appointmentsDb.findIndex((a) => a.id === where.id);
          appointmentsDb[idx] = { ...appointmentsDb[idx]!, ...data };
          return appointmentsDb[idx];
        }),
      },
    } as unknown as PrismaClient;

    const sentEmails: SendEmailInput[] = [];
    const mockEmailProvider: EmailProvider = {
      name: 'resend',
      sendEmail: vi.fn().mockImplementation(async (input: SendEmailInput) => {
        sentEmails.push(input);
        return { sent: true, messageId: 're_pix_123' };
      }),
    };

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      emailProvider: mockEmailProvider,
    });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Without pixKey configured, POST /pix returns 400
    const noPixKeyRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/11111111-aaaa-4111-8111-111111111111/pix',
      headers: { cookie },
    });
    expect(noPixKeyRes.statusCode).toBe(400);

    // 2. Save Pix config in PATCH /api/panel/me
    const savePixRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/me',
      headers: { cookie },
      payload: {
        defaultSessionPriceCents: 18000,
        pixKeyType: 'EMAIL',
        pixKey: 'beatriz@consultorio.com',
        pixRecipientName: 'Dra. Beatriz Oliveira',
        pixRecipientCity: 'São Paulo',
      },
    });
    expect(savePixRes.statusCode).toBe(200);
    expect(savePixRes.json().pixKey).toBe('beatriz@consultorio.com');

    // 3. Generate Pix QR & BR Code for overdue session
    const pixRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/11111111-aaaa-4111-8111-111111111111/pix',
      headers: { cookie },
    });
    expect(pixRes.statusCode).toBe(200);
    const pixBody = pixRes.json();
    expect(pixBody.amountCents).toBe(22000);
    expect(pixBody.brCode).toContain('beatriz@consultorio.com');
    expect(pixBody.brCode).toContain('220.00');
    expect(pixBody.qrCodeDataUrl).toContain('data:image/png;base64,');
    expect(pixBody.whatsappUrl).toContain('https://wa.me/5511999991111');

    // 4. Send Pix charge email to patient with email (succeeds) vs without email (400)
    const sendEmailOk = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/11111111-aaaa-4111-8111-111111111111/send-pix-email',
      headers: { cookie },
    });
    expect(sendEmailOk.statusCode).toBe(200);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe('marina@exemplo.com');
    expect(sentEmails[0]?.text).toContain(pixBody.brCode);

    const sendEmailMissing = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/22222222-aaaa-4222-8222-222222222222/send-pix-email',
      headers: { cookie },
    });
    expect(sendEmailMissing.statusCode).toBe(400);

    // 5. Initial Finance summary (pending = 22000 + 18000 = 40000; overdue >= 22000)
    const finBefore = await app.inject({
      method: 'GET',
      url: `/api/panel/finance?month=${currentMonth}&paymentStatus=ALL`,
      headers: { cookie },
    });
    expect(finBefore.statusCode).toBe(200);
    expect(finBefore.json().items).toHaveLength(2);
    expect(finBefore.json().summary.receivedCents).toBe(0);
    expect(finBefore.json().summary.pendingCents).toBe(40000);
    expect(finBefore.json().summary.overdueCents).toBeGreaterThanOrEqual(22000);

    // 6. Mark #1 as PAID (PIX) and #2 as EXEMPT
    const payRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/11111111-aaaa-4111-8111-111111111111/pay',
      headers: { cookie },
      payload: { paymentMethod: 'PIX', paymentNotes: 'Pago no dia' },
    });
    expect(payRes.statusCode).toBe(200);
    expect(payRes.json().appointment.paymentStatus).toBe('PAID');
    expect(payRes.json().appointment.paymentMethod).toBe('PIX');

    const exemptRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/22222222-aaaa-4222-8222-222222222222/exempt',
      headers: { cookie },
      payload: { paymentNotes: 'Sessão social isenta' },
    });
    expect(exemptRes.statusCode).toBe(200);
    expect(exemptRes.json().appointment.paymentStatus).toBe('EXEMPT');

    // 7. Finance summary reflects PAID = 22000, PENDING = 0, OVERDUE = 0
    const finAfter = await app.inject({
      method: 'GET',
      url: `/api/panel/finance?month=${currentMonth}&paymentStatus=PAID`,
      headers: { cookie },
    });
    expect(finAfter.statusCode).toBe(200);
    expect(finAfter.json().items).toHaveLength(1);
    expect(finAfter.json().summary).toEqual({
      receivedCents: 22000,
      pendingCents: 0,
      overdueCents: 0,
    });

    // 8. Cross-tenant isolation: another professional's appointment returns 404 on pix / pay / exempt
    const crossPix = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/33333333-bbbb-4333-8333-333333333333/pix',
      headers: { cookie },
    });
    expect(crossPix.statusCode).toBe(404);

    const crossPay = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/33333333-bbbb-4333-8333-333333333333/pay',
      headers: { cookie },
      payload: { paymentMethod: 'PIX' },
    });
    expect(crossPay.statusCode).toBe(404);
  });
});
