import { AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import {
  isFeeAdjustmentDue,
  isValidBrazilianCpf,
  parseValidatedCidCode,
  resolveEffectiveSessionFeeCents,
  resolvePayerAndBeneficiary,
} from '../src/modules/finance/brazil-finance';
import { renderPanelPage } from '../src/modules/panel/panel.page';

const TEST_SESSION_SECRET = 'test-session-secret-finance-br-32chars!!';
const VALID_CPF_1 = '52998224725';
const VALID_CPF_2 = '11144477735';

function makeEnv(): AppEnv {
  return {
    NODE_ENV: 'test',
    PORT: 3000,
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/test',
    APP_BASE_URL: 'http://localhost:3000',
    TZ: 'America/Sao_Paulo',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: false,
    REMINDER_CRON_EXPRESSION: '0 * * * *',
    REMINDER_HOURS_BEFORE: 24,
    ENABLE_DEV_ROUTES: false,
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    ADMIN_API_KEY: 'test-admin-key',
    PRIVACY_CONTACT_EMAIL: 'contato@vernapsi.com.br',
  } as AppEnv;
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: overrides.id ?? randomUUID(),
    name: overrides.name ?? 'Dra. Helena Costa',
    displayName: overrides.displayName ?? 'Dra. Helena Costa',
    headline: null,
    bio: null,
    slug: overrides.slug ?? `helena-${Math.random().toString(36).slice(2, 7)}`,
    email: overrides.email ?? `helena-${Math.random().toString(36).slice(2, 7)}@exemplo.com`,
    publicEmail: null,
    googleSub: overrides.googleSub ?? `sub-${Math.random().toString(36).slice(2, 7)}`,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    crp: overrides.crp ?? '08/54321',
    whatsappInstance: null,
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL',
    googleCalendarId: null,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: true,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua Exemplo, 100 - Curitiba/PR',
    defaultSessionPriceCents: overrides.defaultSessionPriceCents ?? 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: overrides.chargeNoShowByDefault ?? false,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: new Date(),
    approvedBy: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Professional;
}

describe('Financeiro sob medida para o consultorio brasileiro (Stage 23)', () => {
  it('resolves effective session fee precedence deterministically and detects 12-month adjustment due', () => {
    expect(resolveEffectiveSessionFeeCents({}, 20000, '2026-12-20')).toBe(20000);
    expect(resolveEffectiveSessionFeeCents({}, null, '2026-12-20')).toBeNull();

    const withIndividual = {
      sessionFeeCents: 18000,
      feeUpdatedAt: new Date('2025-12-01T12:00:00Z'),
    };
    expect(resolveEffectiveSessionFeeCents(withIndividual, 20000, '2026-12-20')).toBe(18000);
    expect(isFeeAdjustmentDue(withIndividual, new Date('2026-12-20T12:00:00Z'))).toBe(true);
    expect(isFeeAdjustmentDue(withIndividual, new Date('2026-06-01T12:00:00Z'))).toBe(false);

    const withScheduled = {
      sessionFeeCents: 18000,
      feeUpdatedAt: new Date('2025-01-01T12:00:00Z'),
      scheduledFeeCents: 22000,
      scheduledFeeEffectiveDate: new Date('2027-01-10T00:00:00Z'),
    };
    // Before effective date -> current individual fee
    expect(resolveEffectiveSessionFeeCents(withScheduled, 20000, '2027-01-09')).toBe(18000);
    // On or after effective date -> scheduled fee
    expect(resolveEffectiveSessionFeeCents(withScheduled, 20000, '2027-01-10')).toBe(22000);
    expect(resolveEffectiveSessionFeeCents(withScheduled, 20000, '2027-02-01')).toBe(22000);
    // Scheduled adjustment suppresses "adjustment due" warning
    expect(isFeeAdjustmentDue(withScheduled, new Date('2026-12-20T12:00:00Z'))).toBe(false);
  });

  it('validates Brazilian CPF check digits and CID-10/11 codes accurately', () => {
    expect(isValidBrazilianCpf(VALID_CPF_1)).toBe(true);
    expect(isValidBrazilianCpf('529.982.247-25')).toBe(true);
    expect(isValidBrazilianCpf(VALID_CPF_2)).toBe(true);
    expect(isValidBrazilianCpf('11111111111')).toBe(false);
    expect(isValidBrazilianCpf('12345678900')).toBe(false);
    expect(isValidBrazilianCpf('52998224724')).toBe(false);
    expect(isValidBrazilianCpf('')).toBe(false);

    expect(parseValidatedCidCode('f41.1')).toBe('F41.1');
    expect(parseValidatedCidCode('6B00.0')).toBe('6B00.0');
    expect(parseValidatedCidCode('')).toBeNull();
    expect(() => parseValidatedCidCode('INVALIDO!!!')).toThrow();

    const payerInfo = resolvePayerAndBeneficiary({
      name: 'Lucas Mendes',
      cpf: VALID_CPF_2,
      hasFinancialGuardian: true,
      financialGuardianName: 'Mariana Mendes',
      financialGuardianCpf: VALID_CPF_1,
      financialGuardianRelationship: 'Mãe',
    });
    expect(payerInfo.hasFinancialGuardian).toBe(true);
    expect(payerInfo.payerName).toBe('Mariana Mendes');
    expect(payerInfo.payerCpf).toBe(VALID_CPF_1);
    expect(payerInfo.beneficiaryName).toBe('Lucas Mendes');
    expect(payerInfo.beneficiaryCpf).toBe(VALID_CPF_2);
  });

  it('enforces guardian CPF validation, billed vs excused absences, Receita Saude payer/beneficiary, and tenant-isolated consolidated receipts', async () => {
    const profA = makeProfessional({ id: '00000000-0000-4000-8000-000000000901', defaultSessionPriceCents: 20000 });
    const profB = makeProfessional({ id: '00000000-0000-4000-8000-000000000902', defaultSessionPriceCents: 25000 });
    const profs = new Map<string, Professional>([[profA.id, profA], [profB.id, profB]]);
    const patients: any[] = [];
    const appointments: any[] = [];

    const prisma = {
      professional: {
        findUnique: vi.fn(async ({ where }: any) => profs.get(where.id) ?? null),
        findFirst: vi.fn(async ({ where }: any) => profs.get(where.id) ?? null),
      },
      clinicMember: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      patient: {
        findUnique: vi.fn(async ({ where }: any) => {
          if (where.professionalId_phone) {
            return patients.find(
              (p) =>
                p.professionalId === where.professionalId_phone.professionalId &&
                p.phone === where.professionalId_phone.phone,
            ) ?? null;
          }
          return patients.find((p) => p.id === where.id) ?? null;
        }),
        findFirst: vi.fn(async ({ where }: any) =>
          patients.find(
            (p) =>
              p.id === where.id &&
              (!where.professionalId || p.professionalId === where.professionalId),
          ) ?? null,
        ),
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: randomUUID(),
            ...data,
            createdAt: new Date('2026-12-01T12:00:00Z'),
            updatedAt: new Date('2026-12-01T12:00:00Z'),
            appointments: [],
          };
          patients.push(row);
          return row;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const row = patients.find((p) => p.id === where.id && p.professionalId === where.professionalId);
          for (const [k, v] of Object.entries(data)) {
            if (v !== undefined) row[k] = v;
          }
          row.updatedAt = new Date();
          return row;
        }),
      },
      patientPackage: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findFirst: vi.fn(async ({ where }: any) => {
          const appt = appointments.find(
            (a) =>
              a.id === where.id &&
              (!where.professionalId || a.professionalId === where.professionalId),
          );
          if (!appt) return null;
          return {
            ...appt,
            professional: profs.get(appt.professionalId),
            patient: patients.find((p) => p.id === appt.patientId),
          };
        }),
        findMany: vi.fn(async ({ where }: any) => {
          return appointments
            .filter((a) => {
              if (where.professionalId && a.professionalId !== where.professionalId) return false;
              if (where.patientId && a.patientId !== where.patientId) return false;
              if (where.status?.not && a.status === where.status.not) return false;
              if (where.paymentStatus === 'PAID' && a.paymentStatus !== 'PAID') return false;
              if (where.paymentStatus?.not && a.paymentStatus === where.paymentStatus.not) return false;
              if (where.startsAt?.gte && a.startsAt < where.startsAt.gte) return false;
              if (where.startsAt?.lt && a.startsAt >= where.startsAt.lt) return false;
              return true;
            })
            .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
            .map((a) => ({
              ...a,
              patient: patients.find((p) => p.id === a.patientId),
            }));
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const matched = appointments.filter(
            (a) =>
              a.id === where.id &&
              (!where.professionalId || a.professionalId === where.professionalId),
          );
          for (const a of matched) {
            for (const [k, v] of Object.entries(data)) {
              if (v !== undefined) a[k] = v;
            }
          }
          return { count: matched.length };
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Reject invalid guardian CPF
    const badGuardian = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: cookieA },
      payload: {
        name: 'Lucas Mendes',
        phone: '11988887777',
        hasFinancialGuardian: true,
        financialGuardianName: 'Mariana Mendes',
        financialGuardianCpf: '123.456.789-00',
      },
    });
    expect(badGuardian.statusCode).toBe(400);

    // 2. Create valid patient with encrypted guardian & individual fee
    const createdRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: cookieA },
      payload: {
        name: 'Lucas Mendes',
        phone: '11988887777',
        cpf: VALID_CPF_2,
        hasFinancialGuardian: true,
        financialGuardianName: 'Mariana Mendes',
        financialGuardianCpf: VALID_CPF_1,
        financialGuardianRelationship: 'Mãe',
        sessionFeeCents: 18000,
      },
    });
    expect(createdRes.statusCode).toBe(201);
    const patId = createdRes.json().patient.id as string;
    expect(createdRes.json().patient.financialGuardianName).toBe('Mariana Mendes');
    expect(createdRes.json().patient.financialGuardianCpf).toBe(VALID_CPF_1);
    expect(patients[0].financialGuardianCpf).not.toBe(VALID_CPF_1); // encrypted at rest

    // Seed 3 appointments in 2026-12: 1 PAID, 1 NO_SHOW (to be billed), 1 NO_SHOW (to be excused)
    const aPaid = {
      id: randomUUID(),
      professionalId: profA.id,
      patientId: patId,
      startsAt: new Date('2026-12-03T13:00:00Z'),
      endsAt: new Date('2026-12-03T13:50:00Z'),
      status: AppointmentStatus.COMPLETED,
      modality: 'ONLINE',
      priceCents: 18000,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: new Date('2026-12-03T14:00:00Z'),
      absenceBillingMode: null,
      lgpdConsentAt: null,
    };
    const aBilled = {
      id: randomUUID(),
      professionalId: profA.id,
      patientId: patId,
      startsAt: new Date('2026-12-10T13:00:00Z'),
      endsAt: new Date('2026-12-10T13:50:00Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: 'IN_PERSON',
      priceCents: null,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      absenceBillingMode: null,
      lgpdConsentAt: null,
    };
    const aExcused = {
      id: randomUUID(),
      professionalId: profA.id,
      patientId: patId,
      startsAt: new Date('2026-12-17T13:00:00Z'),
      endsAt: new Date('2026-12-17T13:50:00Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: 'IN_PERSON',
      priceCents: 18000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      absenceBillingMode: null,
      lgpdConsentAt: null,
    };
    appointments.push(aPaid, aBilled, aExcused);

    // Mark billed absence
    const billedRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${aBilled.id}/status`,
      headers: { cookie: cookieA },
      payload: { status: 'NO_SHOW', absenceBillingMode: 'billed' },
    });
    expect(billedRes.statusCode).toBe(200);
    expect(billedRes.json().absenceBillingMode).toBe('billed');
    expect(billedRes.json().noShowCharged).toBe(true);
    expect(aBilled.paymentStatus).toBe('PENDING');
    expect(aBilled.priceCents).toBe(18000);

    // Mark excused absence
    const excusedRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${aExcused.id}/status`,
      headers: { cookie: cookieA },
      payload: { status: 'NO_SHOW', absenceBillingMode: 'excused' },
    });
    expect(excusedRes.statusCode).toBe(200);
    expect(excusedRes.json().absenceBillingMode).toBe('excused');
    expect(excusedRes.json().noShowCharged).toBe(false);
    expect(aExcused.paymentStatus).toBe('EXEMPT');

    // Finance KPIs: received=18000, pending=18000 (billed NO_SHOW only; excused excluded)
    const finRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance?month=2026-12',
      headers: { cookie: cookieA },
    });
    expect(finRes.statusCode).toBe(200);
    expect(finRes.json().summary.receivedCents).toBe(18000);
    expect(finRes.json().summary.pendingCents).toBe(18000);

    // Receita Saude CSV & PDF carry Pagador vs Beneficiario
    const csvRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance/receita-saude?month=2026-12&format=csv',
      headers: { cookie: cookieA },
    });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.body).toContain('Beneficiario (Paciente)');
    expect(csvRes.body).toContain('Pagador (Responsavel financeiro)');
    expect(csvRes.body).toContain('Mariana Mendes');
    expect(csvRes.body).toContain('529.982.247-25');
    expect(csvRes.body).toContain('111.444.777-35');

    const pdfRes = await app.inject({
      method: 'GET',
      url: '/api/panel/finance/receita-saude?month=2026-12&format=pdf',
      headers: { cookie: cookieA },
    });
    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.rawPayload.subarray(0, 8).toString('latin1')).toContain('%PDF-1.4');

    // Consolidated monthly receipt (unauthenticated -> 401)
    expect(
      (await app.inject({ method: 'GET', url: `/api/finance/consolidated-receipt?patientId=${patId}&month=2026-12` })).statusCode,
    ).toBe(401);

    // Tenant B cannot access Tenant A's patient receipt
    const crossTenantRes = await app.inject({
      method: 'GET',
      url: `/api/finance/consolidated-receipt?patientId=${patId}&month=2026-12`,
      headers: { cookie: cookieB },
    });
    expect(crossTenantRes.statusCode).toBe(404);

    // onlyPaid=1 returns only paid session
    const crPaid = await app.inject({
      method: 'GET',
      url: `/api/finance/consolidated-receipt?patientId=${patId}&month=2026-12&onlyPaid=1&includeCid=1&cidCode=f41.1`,
      headers: { cookie: cookieA },
    });
    expect(crPaid.statusCode).toBe(200);
    expect(crPaid.json().sessionsCount).toBe(1);
    expect(crPaid.json().totalCents).toBe(18000);
    expect(crPaid.json().cidCode).toBe('F41.1');
    expect(crPaid.json().payer.name).toBe('Mariana Mendes');
    expect(crPaid.json().beneficiary.name).toBe('Lucas Mendes');
    // CID never persisted
    expect(patients[0].cidCode).toBeUndefined();

    // onlyPaid=0 includes billed NO_SHOW, excludes excused NO_SHOW
    const crAll = await app.inject({
      method: 'GET',
      url: `/api/finance/consolidated-receipt?patientId=${patId}&month=2026-12&onlyPaid=0`,
      headers: { cookie: cookieA },
    });
    expect(crAll.statusCode).toBe(200);
    expect(crAll.json().sessionsCount).toBe(2);
    expect(crAll.json().totalCents).toBe(36000);
  });

  it('keeps panel HTML/CSS/JS integrity with Stage 23 UI, zero emojis, zero inline handlers, and balanced CSS', () => {
    const html = renderPanelPage({ initialView: 'app', initialTab: 'finance' });
    expect(html).toContain('id="fin-consolidated-receipt-btn"');
    expect(html).toContain('id="pf-consolidated-receipt-btn"');
    expect(html).toContain('id="pf-has-fin-guardian"');
    expect(html).toContain('id="pf-fee-due-banner"');
    expect(html).toContain('id="pf-schedule-fee-toggle"');
    expect(html).toContain('id="absence-mode-modal"');
    expect(html).toContain('id="consolidated-receipt-modal"');
    expect(html).toContain('privacy-blur');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const markupOnly = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    expect(markupOnly).not.toMatch(/\son[a-z]+\s*=/i);

    const css = readFileSync(resolve(process.cwd(), 'public/panel-base.css'), 'utf8');
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);
    const js = readFileSync(resolve(process.cwd(), 'public/panel-app.js'), 'utf8');
    expect(() => new Function(js)).not.toThrow();

    // Every getElementById referenced in Stage 23 exists in rendered panel HTML
    const stage23Ids = [
      'pf-has-fin-guardian',
      'pf-fin-guardian-fields',
      'pf-fin-guardian-name',
      'pf-fin-guardian-cpf',
      'pf-fin-guardian-rel',
      'pf-fee-meta-hint',
      'pf-fee-due-banner',
      'pf-fee-due-action',
      'pf-schedule-fee-toggle',
      'pf-schedule-fee-fields',
      'pf-scheduled-fee',
      'pf-scheduled-fee-date',
      'pf-consolidated-receipt-btn',
      'fin-consolidated-receipt-btn',
      'rc-patient-label',
      'rc-patient-cpf-label',
      'rc-payer-row',
      'rc-payer-name',
      'rc-payer-cpf-row',
      'rc-payer-cpf',
      'absence-mode-modal',
      'abs-close',
      'abs-error',
      'abs-summary',
      'abs-billed-btn',
      'abs-excused-btn',
      'abs-cancel-btn',
      'consolidated-receipt-modal',
      'cr-close',
      'cr-cancel-btn',
      'cr-error',
      'cr-patient',
      'cr-month-select',
      'cr-year-select',
      'cr-only-paid',
      'cr-include-cid',
      'cr-cid-wrap',
      'cr-cid-code',
      'cr-generate-btn',
      'cr-preview-wrap',
      'cr-sheet-host',
      'cr-print-btn',
    ];
    for (const id of stage23Ids) {
      expect(html).toContain(`id="${id}"`);
    }
  });
});
