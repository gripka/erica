import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import {
  computeTolerableChurn,
  DEFAULT_PRICING_PROFILE,
  evaluatePortfolioAdjustments,
  evaluatePricingModel,
  resolveEffectiveSessionPriceCents,
  roundPriceToStep,
  type PricingProfileInput,
} from '../src/modules/finance/pricing-engine';
import { renderPanelPage } from '../src/modules/panel/panel.page';
import { PanelService } from '../src/modules/panel/panel.service';

const PROF_ID = '55555555-5555-4555-8555-555555555555';
const RECEPT_ID = '66666666-6666-4666-8666-666666666666';
const PAT_ELIGIBLE_ID = '77777777-7777-4777-8777-777777777771';
const PAT_RECENT_ID = '77777777-7777-4777-8777-777777777772';
const LOG_ID = '88888888-8888-4888-8888-888888888881';

const TEST_SECRET = 'test-session-secret-0123456789abcdef0123456789abcdef';

function createTestEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-api-key-0123456789abcdef',
    APP_BASE_URL: 'https://vernapsi.com.br',
    SESSION_SECRET: TEST_SECRET,
    TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
    CLINICAL_DATA_ENCRYPTION_KEY: 'b'.repeat(64),
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: 'false',
  });
}

describe('Finance Pricing Engine (Caixa de Vidro), RBAC & Adjustments', () => {
  it('Pillar A: computes sustainability floor with vacation/13th provision, tax, loss rate and real net hourly rate', () => {
    const profile: PricingProfileInput = {
      ...DEFAULT_PRICING_PROFILE,
      fixedCostsCents: 200000, // R$ 2.000
      desiredNetIncomeCents: 600000, // R$ 6.000
      taxRateBps: 1500, // 15%
      weeklyClinicalHours: 20, // 20h -> 24 sessions/wk (50min) -> 103.9/mo
      sessionDurationMinutes: 50,
      nonClinicalMinutesPerSession: 15, // 65min total
      workingMonthsPerYear: 11,
      targetPaidMonthsPerYear: 13, // factor = 13/11 = 1.1818
      customLossRateBps: 1000, // 10%
      localAvgSalaryCents: 320000,
      roundingStepCents: 500,
    };

    const res = evaluatePricingModel(profile, {
      occupancy60dPct: 70,
      realLossRate90dBps: 500,
      realOnlineRatio90dBps: 5000,
      waitingListCount: 0,
      currentAvgTicketCents: 12000,
      currentDefaultPriceCents: 12000,
      sampleSessions90d: 40,
    });

    expect(res.pillarA.provisionFactor).toBeCloseTo(13 / 11, 3);
    expect(res.pillarA.lossRateSource).toBe('custom');
    expect(res.pillarA.effectiveLossRateBps).toBe(1000);
    expect(res.pillarA.monthlyProvisionedNetCents).toBeGreaterThan(600000);
    expect(res.pillarA.costFloorCents).toBeGreaterThan(0);

    // Exact per-session decomposition sums back to recommendedPriceCents
    const d = res.pillarD.decomposition;
    expect(
      d.fixedCostPerSessionCents +
        d.taxPerSessionCents +
        d.provisionPerSessionCents +
        d.netTakeHomePerSessionCents,
    ).toBe(d.referencePriceCents);
    expect(d.totalMinutesPerSession).toBe(65);
    expect(d.realNetHourlyRateCents).toBe(
      Math.round((d.netTakeHomePerSessionCents * 60) / 65),
    );
  });

  it('Pillar B: anchors local purchasing power, attenuates by online ratio and calculates sustainable social slots', () => {
    const baseProfile: PricingProfileInput = {
      ...DEFAULT_PRICING_PROFILE,
      fixedCostsCents: 120000,
      desiredNetIncomeCents: 400000,
      localAvgSalaryCents: 240000, // R$ 2.400 interior
      audienceIncomeMultiplierBps: 15000, // 1.5x
      therapyIncomeShareBps: 1000, // 10%
      socialIncomeShareBps: 500, // 5%
      socialSlotsCount: 2,
      roundingStepCents: 500,
    };

    const allInPerson = evaluatePricingModel(
      { ...baseProfile, manualOnlineWeightBps: 0 },
      {
        occupancy60dPct: 70,
        realLossRate90dBps: 1000,
        realOnlineRatio90dBps: 0,
        waitingListCount: 0,
        currentAvgTicketCents: 12000,
        currentDefaultPriceCents: 12000,
        sampleSessions90d: 20,
      },
    );

    const allOnline = evaluatePricingModel(
      { ...baseProfile, manualOnlineWeightBps: 10000 },
      {
        occupancy60dPct: 70,
        realLossRate90dBps: 1000,
        realOnlineRatio90dBps: 10000,
        waitingListCount: 0,
        currentAvgTicketCents: 12000,
        currentDefaultPriceCents: 12000,
        sampleSessions90d: 20,
      },
    );

    // Local monthly budget = 2400 * 1.5 * 0.10 = R$ 360 -> R$ 90/session
    expect(allInPerson.pillarB.localSessionRefCents).toBe(9000);
    // Online weighting raises blended reference toward national remote reference
    expect(allOnline.pillarB.blendedSessionRefCents).toBeGreaterThan(
      allInPerson.pillarB.blendedSessionRefCents,
    );
    expect(allOnline.pillarB.socialTierCents).toBeLessThan(
      allOnline.pillarB.particularLocalTierCents,
    );
    expect(allOnline.pillarB.particularLocalTierCents).toBeLessThan(
      allOnline.pillarB.specialistTierCents,
    );
    expect(allOnline.pillarB.maxSustainableSocialSlots).toBeGreaterThanOrEqual(0);
  });

  it('Pillar C & D: applies demand premium only on high occupancy/waitlist, rounds to R$ 5/R$ 10, classifies RECENT vs ELIGIBLE and computes exact tolerable churn', () => {
    const highDemand = evaluatePricingModel(
      { ...DEFAULT_PRICING_PROFILE, roundingStepCents: 1000 },
      {
        occupancy60dPct: 92,
        realLossRate90dBps: 500,
        realOnlineRatio90dBps: 5000,
        waitingListCount: 4,
        currentAvgTicketCents: 15000,
        currentDefaultPriceCents: 15000,
        sampleSessions90d: 60,
      },
    );
    const lowDemand = evaluatePricingModel(
      { ...DEFAULT_PRICING_PROFILE, roundingStepCents: 500 },
      {
        occupancy60dPct: 40,
        realLossRate90dBps: 500,
        realOnlineRatio90dBps: 5000,
        waitingListCount: 0,
        currentAvgTicketCents: 15000,
        currentDefaultPriceCents: 15000,
        sampleSessions90d: 20,
      },
    );

    expect(highDemand.pillarC.demandFactorBps).toBe(11200);
    expect(highDemand.pillarD.recommendedPriceCents % 1000).toBe(0);
    expect(lowDemand.pillarC.demandFactorBps).toBe(10000);
    expect(lowDemand.pillarD.recommendedPriceCents % 500).toBe(0);
    expect(lowDemand.pillarD.diagnostics.some((d) => d.code === 'LOW_OCCUPANCY')).toBe(true);
    expect(highDemand.pillarD.recommendedPriceCents).toBeGreaterThan(
      lowDemand.pillarD.recommendedPriceCents,
    );

    expect(roundPriceToStep(16300, 500)).toBe(16500);
    expect(roundPriceToStep(16300, 1000)).toBe(16000);

    // Portfolio classification: >= 12m ELIGIBLE (defaultSelected=true) vs < 12m RECENT (defaultSelected=false)
    const portfolio = evaluatePortfolioAdjustments(
      [
        {
          patientId: PAT_ELIGIBLE_ID,
          patientName: 'Paciente Antigo',
          billingPlan: 'PER_SESSION',
          currentPriceCents: 15000,
          hasActivePackage: false,
          lastAdjustmentDateIso: '2025-09-01',
          isEstimatedFromHistory: true,
        },
        {
          patientId: PAT_RECENT_ID,
          patientName: 'Paciente Recente',
          billingPlan: 'PER_SESSION',
          currentPriceCents: 18000,
          hasActivePackage: false,
          lastAdjustmentDateIso: '2026-09-15',
          isEstimatedFromHistory: false,
        },
      ],
      lowDemand,
      '2026-12-30',
    );
    expect(portfolio[0]?.classification).toBe('ELIGIBLE');
    expect(portfolio[0]?.defaultSelected).toBe(true);
    expect(portfolio[1]?.classification).toBe('RECENT');
    expect(portfolio[1]?.defaultSelected).toBe(false);

    // Tolerable churn exact math: 10 patients from R$ 150 -> R$ 200 (4 sessions/mo)
    // current = 6000, projected = 8000 -> churn = (1 - 6000/8000)*100 = 25.0%, lost = floor(2000/800) = 2
    const churn = computeTolerableChurn(
      Array.from({ length: 10 }, () => ({
        currentPriceCents: 15000,
        newPriceCents: 20000,
        sessionsPerMonth: 4,
      })),
    );
    expect(churn.currentMonthlyTotalCents).toBe(600000);
    expect(churn.projectedMonthlyTotalCents).toBe(800000);
    expect(churn.monthlyGainCents).toBe(200000);
    expect(churn.tolerableChurnPercent).toBe(25);
    expect(churn.tolerableLostPatients).toBe(2);

    // Effective price resolver honors future SCHEDULED/NOTIFIED logs on or after effectiveFrom
    const sched = [{ newPriceCents: 21000, effectiveFrom: '2027-02-01', status: 'SCHEDULED' }];
    expect(
      resolveEffectiveSessionPriceCents(
        { customSessionPriceCents: 18000 },
        '2027-01-25',
        sched,
        15000,
      ),
    ).toBe(18000);
    expect(
      resolveEffectiveSessionPriceCents(
        { customSessionPriceCents: 18000 },
        '2027-02-01',
        sched,
        15000,
      ),
    ).toBe(21000);
  });

  it('enforces 403 RBAC for receptionist without finance permission on all /api/panel/finance/pricing* routes and keeps active patients untouched on apply-global', async () => {
    const env = createTestEnv();
    const profRecord: any = {
      id: PROF_ID,
      name: 'Dra. Helena',
      displayName: 'Dra. Helena',
      slug: 'dra-helena',
      email: 'helena@vernapsi.test',
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      defaultSessionPriceCents: 16000,
      offersOnline: true,
      offersInPerson: true,
      role: 'professional',
      accountStatus: 'active',
      isActive: true,
    };
    const receptRecord: any = {
      id: RECEPT_ID,
      name: 'Recepcao Sem Fin',
      displayName: 'Recepcao',
      slug: 'recepcao',
      email: 'recepcao@vernapsi.test',
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      role: 'professional',
      accountStatus: 'active',
      isActive: true,
    };
    const activePatient: any = {
      id: PAT_ELIGIBLE_ID,
      professionalId: PROF_ID,
      name: 'Paciente Ativo',
      status: 'ACTIVE',
      customSessionPriceCents: 15000,
      sessionFeeCents: 15000,
      billingPlan: 'PER_SESSION',
      packages: [],
      appointments: [],
      createdAt: new Date('2025-01-10T12:00:00Z'),
    };
    const createdLogs: any[] = [];

    const prisma: any = {
      professional: {
        findUnique: vi.fn(async ({ where }: any) => {
          if (where.id === PROF_ID) return profRecord;
          if (where.id === RECEPT_ID) return receptRecord;
          return null;
        }),
        findFirst: vi.fn(async ({ where }: any) => {
          if (where.id === PROF_ID) return profRecord;
          if (where.id === RECEPT_ID) return receptRecord;
          return null;
        }),
        update: vi.fn(async ({ where, data }: any) => {
          if (where.id === PROF_ID) Object.assign(profRecord, data);
          return profRecord;
        }),
      },
      clinicMember: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where?.professionalId === RECEPT_ID) {
            return [
              {
                id: 'cm-1',
                clinicId: 'clinic-1',
                professionalId: RECEPT_ID,
                role: 'receptionist',
                status: 'active',
                canManageAllAgendas: true,
                canManageFinance: false,
                clinic: {
                  id: 'clinic-1',
                  name: 'Clinica',
                  slug: 'clinica',
                  ownerProfessionalId: PROF_ID,
                  isActive: true,
                  publicBookingEnabled: false,
                  logoVersion: 0,
                },
              },
            ];
          }
          return [];
        }),
        findFirst: vi.fn(async ({ where }: any) => {
          if (where?.professionalId === RECEPT_ID) {
            return {
              id: 'cm-1',
              clinicId: 'clinic-1',
              professionalId: RECEPT_ID,
              role: 'receptionist',
              status: 'active',
              canManageAllAgendas: true,
              canManageFinance: false,
              clinic: {
                id: 'clinic-1',
                name: 'Clinica',
                slug: 'clinica',
                ownerProfessionalId: PROF_ID,
                isActive: true,
                publicBookingEnabled: false,
                logoVersion: 0,
              },
            };
          }
          return null;
        }),
      },
      clinicAuditLog: { create: vi.fn(async () => ({})) },
      subscription: { findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null) },
      professionalPricingProfile: {
        findUnique: vi.fn(async () => null),
        upsert: vi.fn(async ({ create }: any) => create),
      },
      priceAdjustmentLog: {
        findMany: vi.fn(async () => createdLogs),
        findFirst: vi.fn(async () => null),
        create: vi.fn(async ({ data }: any) => {
          const row = { id: LOG_ID, createdAt: new Date(), updatedAt: new Date(), ...data };
          createdLogs.push(row);
          return row;
        }),
      },
      availabilityRule: { findMany: vi.fn(async () => []) },
      appointment: { findMany: vi.fn(async () => []) },
      patient: {
        count: vi.fn(async () => 0),
        findMany: vi.fn(async () => [activePatient]),
        update: vi.fn(async () => activePatient),
      },
      $transaction: vi.fn(async (fn: any) => fn(prisma)),
    };

    const clinicService: any = {
      resolveOperationalContext: vi.fn(async (loggedId: string) => {
        if (loggedId === RECEPT_ID) {
          return {
            loggedProfessionalId: RECEPT_ID,
            actingProfessionalId: PROF_ID,
            isActingOnBehalf: true,
            clinicId: 'clinic-1',
            clinicRole: 'receptionist',
            canManageFinance: false,
          };
        }
        return {
          loggedProfessionalId: loggedId,
          actingProfessionalId: loggedId,
          isActingOnBehalf: false,
          clinicId: null,
          clinicRole: null,
          canManageFinance: true,
        };
      }),
    };

    const panelService = new PanelService(prisma, {} as any);
    const app = await buildApp({
      env,
      prisma,
      panelService,
      clinicService,
    });

    const receptCookie = `agenda_session=${signToken(
      { pid: RECEPT_ID, exp: Date.now() + 60_000 },
      TEST_SECRET,
    )}; vernapsi_ws_mode=clinic`;
    const profCookie = `agenda_session=${signToken(
      { pid: PROF_ID, exp: Date.now() + 60_000 },
      TEST_SECRET,
    )}`;

    // Receptionist without finance access gets 403 on all 6 endpoints
    const receptChecks = [
      { method: 'GET' as const, url: '/api/panel/finance/pricing-overview' },
      { method: 'PUT' as const, url: '/api/panel/finance/pricing-profile', payload: { fixedCostsCents: 100000 } },
      { method: 'POST' as const, url: '/api/panel/finance/pricing/apply-global', payload: { newPriceCents: 20000, basis: 'MANUAL' } },
      {
        method: 'POST' as const,
        url: '/api/panel/finance/pricing/adjustments',
        payload: {
          effectiveFrom: '2027-02-01',
          basis: 'INFLATION',
          updateFutureUnpaidAppointments: true,
          items: [{ patientId: PAT_ELIGIBLE_ID, newPriceCents: 18000 }],
        },
      },
      { method: 'PATCH' as const, url: `/api/panel/finance/pricing/adjustments/${LOG_ID}`, payload: { action: 'mark_notified' } },
      { method: 'GET' as const, url: '/api/panel/finance/pricing/adjustments' },
    ];

    for (const check of receptChecks) {
      const res = await app.inject({
        method: check.method,
        url: check.url,
        headers: { cookie: receptCookie, origin: 'https://vernapsi.com.br' },
        payload: check.payload,
      });
      expect(res.statusCode, `Expected 403 for receptionist on ${check.method} ${check.url}`).toBe(403);
    }

    // Owner applying global standard price updates ONLY professional.defaultSessionPriceCents, NEVER active patient customSessionPriceCents
    const globalRes = await app.inject({
      method: 'POST',
      url: '/api/panel/finance/pricing/apply-global',
      headers: { cookie: profCookie, origin: 'https://vernapsi.com.br' },
      payload: { newPriceCents: 21000, basis: 'LOCAL_BENCHMARK', basisNote: 'Tabela 2027' },
    });
    expect(globalRes.statusCode).toBe(200);
    expect(profRecord.defaultSessionPriceCents).toBe(21000);
    expect(activePatient.customSessionPriceCents).toBe(15000);
    expect(prisma.patient.update).not.toHaveBeenCalled();

    await app.close();
  });

  it('enforces UI, strict CSP (zero .style. in pricing block), privacy-blur and v51/v72 cache-bust contracts', () => {
    const html = renderPanelPage({
      site: { baseUrl: 'https://vernapsi.com.br', displayDomain: 'vernapsi.com.br' },
      initialTab: 'finance',
      initialView: 'app',
      ssrShell: {
        greeting: 'Bom dia, Dra. Helena!',
        todayDateLabel: 'quarta-feira, 30 de dezembro de 2026',
        todayDateIso: '2026-12-30',
        timezone: 'America/Sao_Paulo',
        currentMonthIso: '2026-12',
        currentMonthLabel: 'Dezembro de 2026',
        pendingRequestsCount: 0,
        publicBookingUrl: 'https://vernapsi.com.br/agendar/dra-helena',
        publicSlug: 'dra-helena',
        displayName: 'Dra. Helena',
        topSub: 'CRP 06/123456',
        avatarUrl: null,
        initials: 'DH',
        googleCalendarConnected: true,
      },
    });
    const appJs = readFileSync(resolve(process.cwd(), 'public/panel-app.js'), 'utf8');
    const swJs = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');

    expect(html).toContain('href="/panel-base.css?v=52"');
    expect(html).toContain('src="/panel-app.js?v=52"');
    expect(swJs).toContain("vernapsi-static-v73");
    expect(html).toContain('id="fin-subtab-cashflow"');
    expect(html).toContain('id="fin-subtab-pricing"');
    expect(html).toContain('id="fin-subtab-history"');
    expect(html).toContain('id="prc-recommended-value"');
    expect(html).toContain('id="prc-ruler-host"');
    expect(html).toContain('id="prc-decomp-svg-host"');
    expect(html).toContain('id="pf-price-history-box"');

    // Strict CSP: zero .style. in the new pricing section of panel-app.js
    const pricingJsSlice = appJs.slice(
      appJs.indexOf('Precificação, Simulador Regional e Governança de Reajustes (v51)'),
    );
    expect(pricingJsSlice.length).toBeGreaterThan(500);
    expect(pricingJsSlice).not.toContain('.style.');
    expect(pricingJsSlice).not.toMatch(/style\s*=/i);
  });
});
