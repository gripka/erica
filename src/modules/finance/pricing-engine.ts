import { DateTime } from 'luxon';
import {
  normalizeDateOnlyIso,
  resolveEffectiveSessionFeeDetail,
  type PatientFeeInput,
} from './brazil-finance';

export type InflationIndexCode = 'IPCA_12M' | 'INPC_12M' | 'CUSTOM';
export type PriceAdjustmentScope = 'GLOBAL' | 'PATIENT';
export type PriceAdjustmentBasis =
  | 'INFLATION'
  | 'COST_FLOOR'
  | 'LOCAL_BENCHMARK'
  | 'SOCIAL_AGREEMENT'
  | 'MANUAL';
export type PriceAdjustmentStatus = 'SCHEDULED' | 'NOTIFIED' | 'APPLIED' | 'CANCELLED';
export type PatientAdjustmentClassification = 'ELIGIBLE' | 'RECENT' | 'SCHEDULED' | 'SOCIAL';

export interface RegionalSalaryPreset {
  code: string;
  label: string;
  avgSalaryCents: number;
  source: string;
}

export interface InflationIndexPreset {
  code: InflationIndexCode;
  label: string;
  rateBps: number;
  source: string;
}

export const NATIONAL_ONLINE_SALARY_CENTS = 380000; // R$ 3.800,00 (referência ponderada nacional/remota)

export const REGIONAL_SALARY_PRESETS: RegionalSalaryPreset[] = [
  {
    code: 'MIN_WAGE',
    label: 'Salário Mínimo Nacional',
    avgSalaryCents: 151800,
    source: 'Decreto Federal / MTE (ref. 2025)',
  },
  {
    code: 'BR_AVG',
    label: 'Média Nacional (PNAD Contínua)',
    avgSalaryCents: 322500,
    source: 'IBGE PNAD Contínua (ref. 2025)',
  },
  {
    code: 'SP_CAP',
    label: 'Capitais Sudeste / Sul',
    avgSalaryCents: 465000,
    source: 'IBGE PNAD Contínua / Regiões Metropolitanas SE-S (ref. 2025)',
  },
  {
    code: 'SP_INT',
    label: 'Interior Sudeste / Sul',
    avgSalaryCents: 335000,
    source: 'IBGE PNAD Contínua / Interior SE-S (ref. 2025)',
  },
  {
    code: 'NE_NO_CAP',
    label: 'Capitais Nordeste / Norte / Centro-Oeste',
    avgSalaryCents: 355000,
    source: 'IBGE PNAD Contínua / Capitais NE-N-CO (ref. 2025)',
  },
  {
    code: 'NE_NO_INT',
    label: 'Interior Nordeste / Norte / Centro-Oeste',
    avgSalaryCents: 245000,
    source: 'IBGE PNAD Contínua / Interior NE-N-CO (ref. 2025)',
  },
  {
    code: 'CUSTOM',
    label: 'Personalizado (informar média local)',
    avgSalaryCents: 320000,
    source: 'Valor informado pelo profissional',
  },
];

export const INFLATION_INDEX_PRESETS: InflationIndexPreset[] = [
  {
    code: 'IPCA_12M',
    label: 'IPCA acumulado 12 meses',
    rateBps: 480,
    source: 'IBGE (referência editável)',
  },
  {
    code: 'INPC_12M',
    label: 'INPC acumulado 12 meses',
    rateBps: 470,
    source: 'IBGE (referência editável)',
  },
  {
    code: 'CUSTOM',
    label: 'Índice personalizado',
    rateBps: 480,
    source: 'Definido pelo profissional',
  },
];

export interface FixedCostsBreakdown {
  roomRentCents?: number;
  crpAnnuityCents?: number;
  supervisionCents?: number;
  personalTherapyCents?: number;
  systemsCents?: number;
  otherCents?: number;
}

export interface PricingProfileInput {
  fixedCostsCents: number;
  fixedCostsBreakdown?: FixedCostsBreakdown | null;
  desiredNetIncomeCents: number;
  taxRateBps: number;
  weeklyClinicalHours: number;
  sessionDurationMinutes: number;
  nonClinicalMinutesPerSession: number;
  workingMonthsPerYear: number;
  targetPaidMonthsPerYear: number;
  customLossRateBps: number | null;
  regionCode: string | null;
  regionLabel: string | null;
  localAvgSalaryCents: number;
  audienceIncomeMultiplierBps: number;
  therapyIncomeShareBps: number;
  socialIncomeShareBps: number;
  socialSlotsCount: number;
  manualOnlineWeightBps: number | null;
  inflationIndex: InflationIndexCode;
  customInflationBps: number;
  roundingStepCents: number;
  defaultNoticeDays: number;
}

export interface PricingTelemetryInput {
  occupancy60dPct: number;
  realLossRate90dBps: number;
  realOnlineRatio90dBps: number;
  waitingListCount: number;
  currentAvgTicketCents: number | null;
  currentDefaultPriceCents: number | null;
  sampleSessions90d: number;
}

export interface PricingDiagnostic {
  code:
    | 'FLOOR_ABOVE_LOCAL_CEILING'
    | 'LOW_OCCUPANCY'
    | 'HIGH_DEMAND'
    | 'SOCIAL_SLOTS_EXCEED_MARGIN'
    | 'BELOW_COST_FLOOR'
    | 'BALANCED';
  severity: 'info' | 'warn' | 'positive';
  title: string;
  description: string;
}

export interface SessionDecomposition {
  referencePriceCents: number;
  fixedCostPerSessionCents: number;
  taxPerSessionCents: number;
  provisionPerSessionCents: number;
  netTakeHomePerSessionCents: number;
  totalMinutesPerSession: number;
  realNetHourlyRateCents: number;
}

export interface PricingEvaluationResult {
  pillarA: {
    provisionFactor: number;
    effectiveLossRateBps: number;
    lossRateSource: 'custom' | 'telemetry';
    taxRateBps: number;
    grossSessionsPerMonth: number;
    effectiveSessionsPerMonth: number;
    monthlyProvisionedNetCents: number;
    monthlyRevenueNeededCents: number;
    costFloorCents: number;
  };
  pillarB: {
    localAvgSalaryCents: number;
    localMonthlyBudgetCents: number;
    localSessionRefCents: number;
    effectiveOnlineWeightBps: number;
    onlineWeightSource: 'manual' | 'telemetry';
    onlineSessionRefCents: number;
    blendedSessionRefCents: number;
    socialTierCents: number;
    particularLocalTierCents: number;
    specialistTierCents: number;
    maxSustainableSocialSlots: number;
  };
  pillarC: {
    occupancy60dPct: number;
    waitingListCount: number;
    currentAvgTicketCents: number | null;
    demandFactorBps: number;
    demandLabel: string;
  };
  pillarD: {
    inflationIndex: InflationIndexCode;
    activeInflationBps: number;
    roundingStepCents: number;
    rawRecommendedCents: number;
    recommendedPriceCents: number;
    primaryDriver: 'COST_FLOOR' | 'LOCAL_BENCHMARK' | 'DEMAND';
    decomposition: SessionDecomposition;
    diagnostics: PricingDiagnostic[];
  };
}

export interface PortfolioPatientPricingInput {
  patientId: string;
  patientName: string;
  billingPlan: string;
  currentPriceCents: number;
  hasActivePackage: boolean;
  activePackageName?: string | null;
  lastAdjustmentDateIso: string | null;
  isEstimatedFromHistory: boolean;
  scheduledAdjustment?: {
    logId: string;
    newPriceCents: number;
    effectiveFrom: string;
    status: PriceAdjustmentStatus;
    notifiedAt: string | null;
  } | null;
  sessionsPerMonthEstimate?: number;
}

export interface PortfolioPatientEvaluation {
  patientId: string;
  patientName: string;
  billingPlan: string;
  currentPriceCents: number;
  hasActivePackage: boolean;
  activePackageName: string | null;
  monthsSinceLastAdjustment: number;
  lastAdjustmentDateIso: string | null;
  isEstimatedFromHistory: boolean;
  classification: PatientAdjustmentClassification;
  suggestedNewPriceCents: number;
  suggestedDeltaBps: number;
  defaultSelected: boolean;
  scheduledAdjustment: PortfolioPatientPricingInput['scheduledAdjustment'];
  sessionsPerMonthEstimate: number;
}

export interface TolerableChurnResult {
  selectedCount: number;
  currentMonthlyTotalCents: number;
  projectedMonthlyTotalCents: number;
  monthlyGainCents: number;
  tolerableChurnPercent: number;
  tolerableLostPatients: number;
}

export interface ScheduledAdjustmentEntry {
  newPriceCents: number;
  effectiveFrom: string;
  status: string;
}

export const DEFAULT_PRICING_PROFILE: PricingProfileInput = {
  fixedCostsCents: 180000,
  fixedCostsBreakdown: null,
  desiredNetIncomeCents: 600000,
  taxRateBps: 1500,
  weeklyClinicalHours: 25,
  sessionDurationMinutes: 50,
  nonClinicalMinutesPerSession: 15,
  workingMonthsPerYear: 11,
  targetPaidMonthsPerYear: 13,
  customLossRateBps: null,
  regionCode: 'BR_AVG',
  regionLabel: 'Média Nacional (PNAD Contínua)',
  localAvgSalaryCents: 322500,
  audienceIncomeMultiplierBps: 15000,
  therapyIncomeShareBps: 1000,
  socialIncomeShareBps: 500,
  socialSlotsCount: 2,
  manualOnlineWeightBps: null,
  inflationIndex: 'IPCA_12M',
  customInflationBps: 480,
  roundingStepCents: 500,
  defaultNoticeDays: 30,
};

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function roundPriceToStep(cents: number, stepCents: number): number {
  const safeCents = Math.max(0, Math.round(Number.isFinite(cents) ? cents : 0));
  const allowedStep = stepCents === 100 || stepCents === 500 || stepCents === 1000 ? stepCents : 500;
  if (safeCents === 0) return 0;
  return Math.max(allowedStep, Math.round(safeCents / allowedStep) * allowedStep);
}

export function computeDeltaBps(previousCents: number | null | undefined, newCents: number): number | null {
  if (!previousCents || previousCents <= 0) return null;
  return Math.round(((newCents - previousCents) / previousCents) * 10000);
}

export function resolveActiveInflationBps(
  inflationIndex: InflationIndexCode,
  customInflationBps: number,
): number {
  if (inflationIndex === 'CUSTOM') {
    return Math.round(clamp(customInflationBps, 0, 5000));
  }
  const preset = INFLATION_INDEX_PRESETS.find((p) => p.code === inflationIndex);
  return preset ? preset.rateBps : 480;
}

export function evaluatePricingModel(
  profile: PricingProfileInput,
  telemetry: PricingTelemetryInput,
): PricingEvaluationResult {
  // Pillar A: Sustainability Floor
  const fixedCostsCents = Math.max(0, Math.round(profile.fixedCostsCents || 0));
  const desiredNetIncomeCents = Math.max(0, Math.round(profile.desiredNetIncomeCents || 0));
  const taxRateBps = Math.round(clamp(profile.taxRateBps ?? 1500, 0, 5000));
  const taxRate = taxRateBps / 10000;
  const weeklyClinicalHours = clamp(profile.weeklyClinicalHours || 25, 1, 70);
  const sessionDurationMinutes = clamp(profile.sessionDurationMinutes || 50, 15, 180);
  const nonClinicalMinutesPerSession = clamp(profile.nonClinicalMinutesPerSession ?? 15, 0, 120);
  const workingMonthsPerYear = clamp(profile.workingMonthsPerYear || 11, 1, 12);
  const targetPaidMonthsPerYear = clamp(
    profile.targetPaidMonthsPerYear || 13,
    workingMonthsPerYear,
    16,
  );
  const provisionFactor = Number((targetPaidMonthsPerYear / workingMonthsPerYear).toFixed(4));

  const useCustomLoss =
    profile.customLossRateBps !== null && profile.customLossRateBps !== undefined;
  const effectiveLossRateBps = Math.round(
    clamp(useCustomLoss ? profile.customLossRateBps! : telemetry.realLossRate90dBps, 0, 6000),
  );
  const lossRate = effectiveLossRateBps / 10000;

  // Clinical capacity in sessions/month (4.33 weeks/month)
  const sessionsPerWeek = (weeklyClinicalHours * 60) / sessionDurationMinutes;
  const grossSessionsPerMonth = Number((sessionsPerWeek * 4.33).toFixed(1));
  const effectiveSessionsPerMonth = Number(
    Math.max(1, grossSessionsPerMonth * (1 - lossRate)).toFixed(1),
  );

  const monthlyProvisionedNetCents = Math.round(desiredNetIncomeCents * provisionFactor);
  const monthlyRevenueNeededCents = Math.round(
    (fixedCostsCents + monthlyProvisionedNetCents) / Math.max(0.1, 1 - taxRate),
  );
  const costFloorCents =
    monthlyRevenueNeededCents > 0
      ? Math.round(monthlyRevenueNeededCents / effectiveSessionsPerMonth)
      : 0;

  // Pillar B: Regional Purchasing Power & Online Attenuation
  const localAvgSalaryCents = Math.max(50000, Math.round(profile.localAvgSalaryCents || 320000));
  const audienceMultiplierBps = Math.round(
    clamp(profile.audienceIncomeMultiplierBps || 15000, 5000, 60000),
  );
  const therapyIncomeShareBps = Math.round(
    clamp(profile.therapyIncomeShareBps || 1000, 200, 3000),
  );
  const socialIncomeShareBps = Math.round(
    clamp(profile.socialIncomeShareBps || 500, 100, 1500),
  );
  const roundingStepCents =
    profile.roundingStepCents === 100 ||
    profile.roundingStepCents === 500 ||
    profile.roundingStepCents === 1000
      ? profile.roundingStepCents
      : 500;

  const localMonthlyBudgetCents = Math.round(
    localAvgSalaryCents * (audienceMultiplierBps / 10000) * (therapyIncomeShareBps / 10000),
  );
  const localSessionRefCents = Math.round(localMonthlyBudgetCents / 4);

  const useManualOnline =
    profile.manualOnlineWeightBps !== null && profile.manualOnlineWeightBps !== undefined;
  const effectiveOnlineWeightBps = Math.round(
    clamp(useManualOnline ? profile.manualOnlineWeightBps! : telemetry.realOnlineRatio90dBps, 0, 10000),
  );
  const onlineWeightRatio = effectiveOnlineWeightBps / 10000;

  const onlineRefSalaryCents = Math.max(localAvgSalaryCents, NATIONAL_ONLINE_SALARY_CENTS);
  const onlineMonthlyBudgetCents = Math.round(
    onlineRefSalaryCents * (audienceMultiplierBps / 10000) * (therapyIncomeShareBps / 10000),
  );
  const onlineSessionRefCents = Math.round(onlineMonthlyBudgetCents / 4);

  const blendedSessionRefCents = Math.round(
    localSessionRefCents * (1 - onlineWeightRatio) + onlineSessionRefCents * onlineWeightRatio,
  );

  const rawSocialCents = Math.round((localAvgSalaryCents * (socialIncomeShareBps / 10000)) / 4);
  const socialTierCents = Math.max(3000, roundPriceToStep(rawSocialCents, roundingStepCents));
  const particularLocalTierCents = roundPriceToStep(blendedSessionRefCents, roundingStepCents);
  const specialistTierCents = roundPriceToStep(
    Math.round(blendedSessionRefCents * 1.35),
    roundingStepCents,
  );

  // Pillar C: Supply & Demand Thermometer
  const occupancy60dPct = Number(clamp(telemetry.occupancy60dPct || 0, 0, 150).toFixed(1));
  const waitingListCount = Math.max(0, Math.round(telemetry.waitingListCount || 0));

  let demandFactorBps = 10000;
  let demandLabel = 'Demanda equilibrada';
  if (occupancy60dPct >= 90 || (occupancy60dPct >= 85 && waitingListCount >= 3)) {
    demandFactorBps = 11200;
    demandLabel = 'Alta demanda (+12%)';
  } else if (occupancy60dPct >= 85 || waitingListCount >= 2) {
    demandFactorBps = 10800;
    demandLabel = 'Demanda aquecida (+8%)';
  } else if (waitingListCount >= 1) {
    demandFactorBps = 10500;
    demandLabel = 'Fila de espera ativa (+5%)';
  } else if (occupancy60dPct < 55) {
    demandFactorBps = 10000;
    demandLabel = 'Agenda com folga (0%)';
  }

  // Pillar D: Consolidated Recommendation & Breakdown
  const activeInflationBps = resolveActiveInflationBps(
    profile.inflationIndex,
    profile.customInflationBps,
  );

  const baseAnchorCents =
    costFloorCents > 0 ? Math.max(costFloorCents, blendedSessionRefCents) : blendedSessionRefCents;
  const rawRecommendedCents = Math.round(baseAnchorCents * (demandFactorBps / 10000));
  const recommendedPriceCents = roundPriceToStep(rawRecommendedCents, roundingStepCents);

  let primaryDriver: 'COST_FLOOR' | 'LOCAL_BENCHMARK' | 'DEMAND' = 'LOCAL_BENCHMARK';
  if (demandFactorBps > 10000 && recommendedPriceCents > roundPriceToStep(baseAnchorCents, roundingStepCents)) {
    primaryDriver = 'DEMAND';
  } else if (costFloorCents > blendedSessionRefCents) {
    primaryDriver = 'COST_FLOOR';
  }

  // Sustainable social slots calculation at recommended price
  const particularForMargin = Math.max(recommendedPriceCents, particularLocalTierCents);
  const socialPriceForMargin = Math.min(socialTierCents, particularForMargin);
  let maxSustainableSocialSlots = 0;
  if (monthlyRevenueNeededCents <= 0) {
    maxSustainableSocialSlots = Math.floor(effectiveSessionsPerMonth / 8);
  } else if (particularForMargin > socialPriceForMargin) {
    const grossAtParticular = effectiveSessionsPerMonth * particularForMargin;
    if (grossAtParticular > monthlyRevenueNeededCents) {
      const surplusCents = grossAtParticular - monthlyRevenueNeededCents;
      const subsidyPerSession = particularForMargin - socialPriceForMargin;
      const maxSocialSessionsPerMonth = Math.floor(surplusCents / subsidyPerSession);
      maxSustainableSocialSlots = Math.min(
        Math.floor(effectiveSessionsPerMonth / 4),
        Math.floor(maxSocialSessionsPerMonth / 4),
      );
    }
  }

  // Exact per-session decomposition at recommendedPriceCents
  const fixedCostPerSessionCents = Math.round(fixedCostsCents / effectiveSessionsPerMonth);
  const taxPerSessionCents = Math.round(recommendedPriceCents * taxRate);
  const afterTaxAndFixedCents = recommendedPriceCents - fixedCostPerSessionCents - taxPerSessionCents;
  const provisionShareRatio = provisionFactor > 1 ? (provisionFactor - 1) / provisionFactor : 0;
  const provisionPerSessionCents = Math.max(
    0,
    Math.round(Math.max(0, afterTaxAndFixedCents) * provisionShareRatio),
  );
  const netTakeHomePerSessionCents = afterTaxAndFixedCents - provisionPerSessionCents;
  const totalMinutesPerSession = Math.max(15, sessionDurationMinutes + nonClinicalMinutesPerSession);
  const realNetHourlyRateCents = Math.round(
    (netTakeHomePerSessionCents * 60) / totalMinutesPerSession,
  );

  // Objective diagnostics (plain Portuguese, no long em-dashes, no AI clichés)
  const diagnostics: PricingDiagnostic[] = [];
  if (costFloorCents > 0 && costFloorCents > Math.round(localSessionRefCents * 1.15)) {
    diagnostics.push({
      code: 'FLOOR_ABOVE_LOCAL_CEILING',
      severity: 'warn',
      title: 'Piso de sustentabilidade acima do teto presencial local',
      description:
        'Sua estrutura de custos e meta líquida exigem valor superior à referência presencial da praça. Considere pacotes mensais ou ampliar atendimentos online para equilibrar a margem.',
    });
  }
  if (
    telemetry.currentAvgTicketCents !== null &&
    costFloorCents > 0 &&
    telemetry.currentAvgTicketCents < costFloorCents
  ) {
    diagnostics.push({
      code: 'BELOW_COST_FLOOR',
      severity: 'warn',
      title: 'Ticket médio praticado abaixo do piso de custos',
      description:
        'A média atual das sessões não cobre integralmente custos fixos, impostos, férias e meta líquida. Revise o valor padrão para novos pacientes e programe reajustes graduais.',
    });
  }
  if (occupancy60dPct < 55) {
    diagnostics.push({
      code: 'LOW_OCCUPANCY',
      severity: 'info',
      title: 'Agenda com espaço para crescimento',
      description:
        'Com ocupação abaixo de 55% nos últimos 60 dias, o simulador não aplicou prêmio de demanda. Priorize preenchimento de horários e mantenha reajustes alinhados à inflação.',
    });
  }
  if (occupancy60dPct >= 85 || waitingListCount > 0) {
    diagnostics.push({
      code: 'HIGH_DEMAND',
      severity: 'positive',
      title: 'Demanda consistente sustenta atualização de tabela',
      description:
        'A combinação de alta ocupação ou pacientes em fila de espera indica espaço saudável para atualizar o valor de novos atendimentos e reduzir a carga semanal sem perda de receita.',
    });
  }
  if (
    profile.socialSlotsCount > 0 &&
    monthlyRevenueNeededCents > 0 &&
    profile.socialSlotsCount > maxSustainableSocialSlots
  ) {
    diagnostics.push({
      code: 'SOCIAL_SLOTS_EXCEED_MARGIN',
      severity: 'warn',
      title: 'Vagas sociais acima da margem sustentável',
      description: `Com o valor atual, sua grade comporta até ${maxSustainableSocialSlots} vaga(s) social(is) preservando a meta líquida. Acima disso, parte da reserva de férias/13º fica comprometida.`,
    });
  }
  if (diagnostics.length === 0) {
    diagnostics.push({
      code: 'BALANCED',
      severity: 'positive',
      title: 'Equilíbrio entre custos, praça local e demanda',
      description:
        'O valor recomendado cobre seus custos fixos, impostos e reserva anual mantendo aderência ao poder de compra do público atendido.',
    });
  }

  return {
    pillarA: {
      provisionFactor,
      effectiveLossRateBps,
      lossRateSource: useCustomLoss ? 'custom' : 'telemetry',
      taxRateBps,
      grossSessionsPerMonth,
      effectiveSessionsPerMonth,
      monthlyProvisionedNetCents,
      monthlyRevenueNeededCents,
      costFloorCents,
    },
    pillarB: {
      localAvgSalaryCents,
      localMonthlyBudgetCents,
      localSessionRefCents,
      effectiveOnlineWeightBps,
      onlineWeightSource: useManualOnline ? 'manual' : 'telemetry',
      onlineSessionRefCents,
      blendedSessionRefCents,
      socialTierCents,
      particularLocalTierCents,
      specialistTierCents,
      maxSustainableSocialSlots,
    },
    pillarC: {
      occupancy60dPct,
      waitingListCount,
      currentAvgTicketCents: telemetry.currentAvgTicketCents,
      demandFactorBps,
      demandLabel,
    },
    pillarD: {
      inflationIndex: profile.inflationIndex,
      activeInflationBps,
      roundingStepCents,
      rawRecommendedCents,
      recommendedPriceCents,
      primaryDriver,
      decomposition: {
        referencePriceCents: recommendedPriceCents,
        fixedCostPerSessionCents,
        taxPerSessionCents,
        provisionPerSessionCents,
        netTakeHomePerSessionCents,
        totalMinutesPerSession,
        realNetHourlyRateCents,
      },
      diagnostics,
    },
  };
}

export function computeMonthsBetweenIso(fromIso: string | null, toIso: string): number {
  if (!fromIso) return 0;
  const start = DateTime.fromISO(fromIso.slice(0, 10));
  const end = DateTime.fromISO(toIso.slice(0, 10));
  if (!start.isValid || !end.isValid || end < start) return 0;
  const diffMonths = end.diff(start, 'months').months;
  return Math.max(0, Math.floor(diffMonths));
}

export function evaluatePortfolioAdjustments(
  patients: PortfolioPatientPricingInput[],
  evaluation: PricingEvaluationResult,
  todayIso: string,
): PortfolioPatientEvaluation[] {
  const inflationRate = evaluation.pillarD.activeInflationBps / 10000;
  const roundingStep = evaluation.pillarD.roundingStepCents;
  const socialCeiling = Math.round(evaluation.pillarB.socialTierCents * 1.05);

  return patients.map((p) => {
    const monthsSince = computeMonthsBetweenIso(p.lastAdjustmentDateIso, todayIso);
    const hasScheduled = Boolean(
      p.scheduledAdjustment &&
        (p.scheduledAdjustment.status === 'SCHEDULED' ||
          p.scheduledAdjustment.status === 'NOTIFIED') &&
        p.scheduledAdjustment.effectiveFrom > todayIso,
    );

    let classification: PatientAdjustmentClassification;
    if (hasScheduled) {
      classification = 'SCHEDULED';
    } else if (
      p.billingPlan === 'SOCIAL' ||
      (p.currentPriceCents > 0 && p.currentPriceCents <= socialCeiling)
    ) {
      classification = 'SOCIAL';
    } else if (monthsSince >= 12) {
      classification = 'ELIGIBLE';
    } else {
      classification = 'RECENT';
    }

    let suggestedNewPriceCents = p.currentPriceCents;
    if (hasScheduled && p.scheduledAdjustment) {
      suggestedNewPriceCents = p.scheduledAdjustment.newPriceCents;
    } else if (p.currentPriceCents > 0) {
      const yearsFrozen = classification === 'ELIGIBLE' ? Math.min(3, Math.max(1, monthsSince / 12)) : 1;
      const factor = Math.pow(1 + inflationRate, yearsFrozen);
      const rawNext = Math.round(p.currentPriceCents * factor);
      suggestedNewPriceCents = Math.max(
        p.currentPriceCents,
        roundPriceToStep(rawNext, roundingStep),
      );
      if (suggestedNewPriceCents === p.currentPriceCents && inflationRate > 0) {
        suggestedNewPriceCents = p.currentPriceCents + roundingStep;
      }
    } else {
      suggestedNewPriceCents = evaluation.pillarD.recommendedPriceCents;
    }

    return {
      patientId: p.patientId,
      patientName: p.patientName,
      billingPlan: p.billingPlan,
      currentPriceCents: p.currentPriceCents,
      hasActivePackage: p.hasActivePackage,
      activePackageName: p.activePackageName ?? null,
      monthsSinceLastAdjustment: monthsSince,
      lastAdjustmentDateIso: p.lastAdjustmentDateIso,
      isEstimatedFromHistory: p.isEstimatedFromHistory,
      classification,
      suggestedNewPriceCents,
      suggestedDeltaBps: computeDeltaBps(p.currentPriceCents, suggestedNewPriceCents) ?? 0,
      defaultSelected: classification === 'ELIGIBLE',
      scheduledAdjustment: p.scheduledAdjustment ?? null,
      sessionsPerMonthEstimate: p.sessionsPerMonthEstimate ?? 4,
    };
  });
}

export function computeTolerableChurn(
  items: Array<{
    currentPriceCents: number;
    newPriceCents: number;
    sessionsPerMonth?: number;
  }>,
): TolerableChurnResult {
  const valid = items.filter((i) => i.newPriceCents > 0);
  if (valid.length === 0) {
    return {
      selectedCount: 0,
      currentMonthlyTotalCents: 0,
      projectedMonthlyTotalCents: 0,
      monthlyGainCents: 0,
      tolerableChurnPercent: 0,
      tolerableLostPatients: 0,
    };
  }
  let currentMonthlyTotalCents = 0;
  let projectedMonthlyTotalCents = 0;
  for (const item of valid) {
    const freq = Math.max(1, item.sessionsPerMonth ?? 4);
    currentMonthlyTotalCents += Math.max(0, item.currentPriceCents) * freq;
    projectedMonthlyTotalCents += Math.max(0, item.newPriceCents) * freq;
  }
  const monthlyGainCents = projectedMonthlyTotalCents - currentMonthlyTotalCents;
  if (monthlyGainCents <= 0 || projectedMonthlyTotalCents <= 0) {
    return {
      selectedCount: valid.length,
      currentMonthlyTotalCents,
      projectedMonthlyTotalCents,
      monthlyGainCents,
      tolerableChurnPercent: 0,
      tolerableLostPatients: 0,
    };
  }
  const tolerableChurnPercent = Number(
    ((1 - currentMonthlyTotalCents / projectedMonthlyTotalCents) * 100).toFixed(1),
  );
  const avgNewPatientMonthlyRevenue = projectedMonthlyTotalCents / valid.length;
  const tolerableLostPatients = Math.floor(
    monthlyGainCents / Math.max(1, avgNewPatientMonthlyRevenue),
  );
  return {
    selectedCount: valid.length,
    currentMonthlyTotalCents,
    projectedMonthlyTotalCents,
    monthlyGainCents,
    tolerableChurnPercent,
    tolerableLostPatients,
  };
}

/**
 * Resolves the effective session price for a patient on a given target date,
 * honoring scheduled/notified adjustments in price_adjustment_logs whose
 * effectiveFrom <= targetDateIso before falling back to patient fee and global default.
 */
export function resolveEffectiveSessionPriceCents(
  patient: PatientFeeInput | null | undefined,
  targetDateIso: string | Date | null | undefined,
  scheduledAdjustments?: ScheduledAdjustmentEntry[] | null,
  globalDefaultFeeCents?: number | null,
): number | null {
  const normDate = normalizeDateOnlyIso(targetDateIso);
  if (normDate && Array.isArray(scheduledAdjustments) && scheduledAdjustments.length > 0) {
    const matching = scheduledAdjustments
      .filter(
        (adj) =>
          (adj.status === 'SCHEDULED' || adj.status === 'NOTIFIED') &&
          typeof adj.effectiveFrom === 'string' &&
          adj.effectiveFrom.slice(0, 10) <= normDate &&
          typeof adj.newPriceCents === 'number' &&
          adj.newPriceCents >= 0,
      )
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    if (matching.length > 0) {
      return matching[0]!.newPriceCents;
    }
  }
  return resolveEffectiveSessionFeeDetail(patient, globalDefaultFeeCents, targetDateIso).amountCents;
}
