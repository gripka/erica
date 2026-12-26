import { randomBytes, randomUUID } from 'node:crypto';
import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  decryptClinicalText,
  encryptClinicalText,
  resolveClinicalEncryptionKeys,
} from '../src/lib/crypto';
import {
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from '../src/modules/auth/auth.service';
import { PanelService } from '../src/modules/panel/panel.service';

const SESSION_SECRET = 'wave2a-test-session-secret-0123456789abcdef';
const CLINICAL_KEY_HEX =
  'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
const CLINICAL_KEY = CLINICAL_KEY_HEX;

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://u:p@localhost:5432/test',
    APP_BASE_URL: 'https://vernapsi.com.br',
    SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY:
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY: CLINICAL_KEY_HEX,
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: 'false',
    ADMIN_API_KEY: 'wave2a-admin-api-key-0123456789abcdef',
  });
}

describe('Onda 2A — Briefing pré-sessão (FUNC-14), Firewall Clínico e rota /painel/pacientes/:id (FUNC-09)', () => {
  it('cifra nextSessionFocus e enriquece preSessionSummary com saldo total, faltas 90d, pacote e rascunho pendente', async () => {
    const profId = randomUUID();
    const patId = randomUUID();
    const apptNowId = randomUUID();
    const apptDraftId = randomUUID();
    const now = new Date('2026-12-26T15:00:00.000Z');
    const recentNoShow = new Date('2026-11-20T15:00:00.000Z');
    const oldNoShow = new Date('2026-06-01T15:00:00.000Z');

    const storedEvolutions: any[] = [];

    const prof = {
      id: profId,
      name: 'Dra. Clara',
      slug: 'dra-clara',
      email: 'clara@example.com',
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      defaultSessionPriceCents: 20000,
      isActive: true,
      accountStatus: 'active',
      role: 'professional',
    } as any;

    const patient = {
      id: patId,
      professionalId: profId,
      name: 'João Briefing',
      phone: '5511999998888',
      preferredModality: AppointmentModality.ONLINE,
      patientGroup: 'ADULT',
      notes: encryptClinicalText('Paciente prefere começar checando a semana.', CLINICAL_KEY, profId),
      anamnesisNotes: encryptClinicalText('Faz uso de medicação psiquiátrica contínua.', CLINICAL_KEY, profId),
      clinicalHistory: null,
      guardianName: encryptClinicalText('Maria', CLINICAL_KEY, profId),
      guardianRelationship: encryptClinicalText('Mãe', CLINICAL_KEY, profId),
      guardianPhone: encryptClinicalText('11988887777', CLINICAL_KEY, profId),
    } as any;

    const currentAppt = {
      id: apptNowId,
      professionalId: profId,
      patientId: patId,
      patient,
      startsAt: new Date('2026-12-26T16:00:00.000Z'),
      endsAt: new Date('2026-12-26T16:50:00.000Z'),
      modality: AppointmentModality.ONLINE,
      status: AppointmentStatus.CONFIRMED,
      paymentStatus: 'PENDING',
      priceCents: 20000,
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      absenceBillingMode: null,
      quickDraftCiphertext: null,
      sessionTranscript: null,
    } as any;

    const prisma = {
      professional: {
        findUnique: vi.fn(async () => prof),
      },
      patient: {
        findFirst: vi.fn(async () => ({ id: patId })),
      },
      appointment: {
        findFirst: vi.fn(async () => currentAppt),
        findMany: vi.fn(async () => [
          currentAppt,
          {
            id: apptDraftId,
            patientId: patId,
            startsAt: new Date('2026-12-19T16:00:00.000Z'),
            status: AppointmentStatus.COMPLETED,
            paymentStatus: 'PENDING',
            priceCents: 20000,
            absenceBillingMode: null,
            quickDraftCiphertext: 'enc:v1:draft',
          },
          {
            id: randomUUID(),
            patientId: patId,
            startsAt: recentNoShow,
            status: AppointmentStatus.NO_SHOW,
            paymentStatus: 'PENDING',
            priceCents: 20000,
            absenceBillingMode: 'excused', // excluded from open balance
            quickDraftCiphertext: null,
          },
          {
            id: randomUUID(),
            patientId: patId,
            startsAt: oldNoShow,
            status: AppointmentStatus.NO_SHOW,
            paymentStatus: 'PAID',
            priceCents: 20000,
            absenceBillingMode: 'billed',
            quickDraftCiphertext: null,
          },
        ]),
      },
      patientPackage: {
        findMany: vi.fn(async () => [
          {
            id: randomUUID(),
            patientId: patId,
            name: 'Pacote Mensal 4x',
            totalSessions: 4,
            usedSessions: 1,
            replacementCredits: 1,
            validUntil: null,
            totalPriceCents: 72000,
            paymentStatus: 'PENDING',
            status: 'ACTIVE',
          },
        ]),
      },
      clinicalEvolution: {
        create: vi.fn(async ({ data }: any) => {
          const row = {
            id: randomUUID(),
            ...data,
            createdAt: now,
            updatedAt: now,
          };
          storedEvolutions.unshift(row);
          return row;
        }),
        findMany: vi.fn(async () => storedEvolutions),
      },
    } as any;

const CLINICAL_CRYPTO = {
  primaryKey: CLINICAL_KEY_HEX,
  fallbackKeys: [] as string[],
};

    const service = new PanelService(
      prisma,
      { listSlots: async () => [], listAvailableDays: async () => [] } as any,
      undefined,
      CLINICAL_CRYPTO,
      undefined,
      'https://vernapsi.com.br',
    );

    const secretFocus = 'Retomar manejo da crise de quinta-feira';
    await service.createPatientEvolution(profId, patId, {
      sessionDate: '2026-12-19',
      appointmentId: apptDraftId,
      title: 'Sessão anterior',
      content: '<p>Relato clínico sigiloso.</p>',
      nextSessionFocus: secretFocus,
    });

    // Stored ciphertext must NEVER contain plaintext
    expect(storedEvolutions[0].nextSessionFocusCiphertext).toBeTruthy();
    expect(storedEvolutions[0].nextSessionFocusCiphertext).not.toContain(secretFocus);
    expect(
      decryptClinicalText(
        storedEvolutions[0].nextSessionFocusCiphertext,
        CLINICAL_KEY,
        { aad: profId },
      ),
    ).toBe(secretFocus);

    const detail = await service.getAppointmentDetail(profId, apptNowId, {
      includeClinical: true,
      includeFinance: true,
      now,
    });

    const summary = detail.preSessionSummary as any;
    expect(summary.continuity.nextSessionFocus).toBe(secretFocus);
    expect(summary.continuity.nextSessionFocusDate).toBe('2026-12-19');
    expect(summary.continuity.hasPendingQuickDraft).toBe(true);
    expect(summary.continuity.pendingQuickDraftAppointmentId).toBe(apptDraftId);
    expect(summary.context.notes).toContain('prefere começar');
    expect(summary.context.anamnesisHighlights.length).toBeGreaterThan(0);
    expect(summary.context.emergencyContact).toContain('Maria');
    expect(summary.bond.completedSessionsCount).toBe(1);
    expect(summary.bond.recentNoShowsCount).toBe(1);
    expect(summary.bond.lastNoShowDate).toBe('2026-11-20');
    expect(summary.bond.activePackage.usedSessions).toBe(1);
    expect(summary.bond.activePackage.totalSessions).toBe(4);
    // 20000 (current) + 20000 (completed pending) + 72000 (pending pkg) = 112000 (excused no-show excluded)
    expect(summary.financial.totalOpenCents).toBe(112000);
    expect(summary.financial.openItemsCount).toBe(3);

    // Clinical firewall: receptionist mode omits all clinical content
    const safeDetail = await service.getAppointmentDetail(profId, apptNowId, {
      includeClinical: false,
      includeFinance: false,
      now,
    });
    const safeSummary = safeDetail.preSessionSummary as any;
    expect(safeDetail.sessionTranscript).toBeNull();
    expect(safeSummary.continuity).toBeNull();
    expect(safeSummary.lastEvolution).toBeNull();
    expect(safeSummary.context.notes).toBeUndefined();
    expect(safeSummary.context.anamnesisHighlights).toBeUndefined();
    expect(safeSummary.context.emergencyContact).toBeUndefined();
    expect(safeSummary.financial).toBeNull();
    expect(safeSummary.bond.completedSessionsCount).toBe(1);
  });

  it('rota GET /painel/pacientes/:uuid serve shell autenticado e UUID inválido retorna 404', async () => {
    const profId = randomUUID();
    const patientUuid = randomUUID();
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);

    const prof = {
      id: profId,
      name: 'Dra. Rota',
      slug: 'dra-rota',
      email: 'rota@example.com',
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      defaultSessionPriceCents: 20000,
      isActive: true,
      isBookingOpen: true,
      offersOnline: true,
      offersInPerson: true,
      accountStatus: 'active',
      role: 'professional',
      googleCalendarConnected: false,
      googleNeedsReconnect: false,
    } as any;

    const prisma = {
      session: {
        findUnique: vi.fn(async ({ where }: any) => {
          if (where.tokenHash !== tokenHash) return null;
          return {
            id: randomUUID(),
            professionalId: profId,
            tokenHash,
            lastSeenAt: new Date(),
            expiresAt: new Date(Date.now() + 86_400_000),
            revokedAt: null,
            professional: prof,
          };
        }),
        update: vi.fn(async () => ({})),
        updateMany: vi.fn(async () => ({ count: 1 })),
        create: vi.fn(async () => ({})),
      },
      professional: {
        findUnique: vi.fn(async () => prof),
      },
      appointment: {
        count: vi.fn(async () => 0),
        findMany: vi.fn(async () => []),
      },
      clinicMember: {
        findFirst: vi.fn(async () => null),
        findMany: vi.fn(async () => []),
      },
      subscription: {
        findFirst: vi.fn(async () => ({
          id: randomUUID(),
          professionalId: profId,
          planTier: 'solo',
          status: 'active',
          billingSource: 'manual',
        })),
      },
    } as any;

    const app = await buildApp({ env: makeEnv(), prisma });
    try {
      const cookie = `${SESSION_COOKIE_NAME}=${rawToken}`;
      const okRes = await app.inject({
        method: 'GET',
        url: `/painel/pacientes/${patientUuid}?aba=prontuario`,
        headers: { cookie },
      });
      expect(okRes.statusCode).toBe(200);
      expect(okRes.headers['cache-control']).toBe('no-store');
      expect(okRes.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(okRes.body).toContain('id="tab-patient-form"');
      expect(okRes.body).toContain('src="/panel-app.js?v=44"');

      const badRes = await app.inject({
        method: 'GET',
        url: '/painel/pacientes/nao-eh-uuid',
        headers: { cookie },
      });
      expect(badRes.statusCode).toBe(404);
    } finally {
      await app.close();
    }
  });
});
