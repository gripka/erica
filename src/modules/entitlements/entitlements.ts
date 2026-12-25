import { z } from 'zod';

export const PLAN_TIERS = ['solo', 'shared_room', 'clinic'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const SUBSCRIPTION_STATUSES = [
  'trialing',
  'active',
  'past_due',
  'paused',
  'canceled',
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const BILLING_SOURCES = ['manual', 'gateway'] as const;
export type BillingSource = (typeof BILLING_SOURCES)[number];

export const SUBSCRIPTION_ACTOR_SOURCES = ['admin', 'gateway', 'system'] as const;
export type SubscriptionActorSource = (typeof SUBSCRIPTION_ACTOR_SOURCES)[number];

export const PLAN_TIER_LABELS: Record<PlanTier, string> = {
  solo: 'Autônomo',
  shared_room: 'Sala compartilhada',
  clinic: 'Clínica',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  trialing: 'Teste',
  active: 'Ativa',
  past_due: 'Pendência de pagamento',
  paused: 'Pausada',
  canceled: 'Cancelada',
};

export const NUMERIC_LIMIT_KEYS = [
  'maxMembers',
  'maxRooms',
  'maxReceptionists',
] as const;
export type NumericLimitKey = (typeof NUMERIC_LIMIT_KEYS)[number];

export const BOOLEAN_CAPABILITY_KEYS = [
  'canShareRooms',
  'canUseRoomView',
  'canUseReception',
  'canUseClinicPublicPage',
  'canUseClinicLetterhead',
  'canUseClinicFinance',
  'canUseAuditLog',
] as const;
export type BooleanCapabilityKey = (typeof BOOLEAN_CAPABILITY_KEYS)[number];

export interface Entitlements {
  maxMembers: number;
  maxRooms: number;
  maxReceptionists: number;
  canShareRooms: boolean;
  canUseRoomView: boolean;
  canUseReception: boolean;
  canUseClinicPublicPage: boolean;
  canUseClinicLetterhead: boolean;
  canUseClinicFinance: boolean;
  canUseAuditLog: boolean;
}

export type EntitlementOverrides = Partial<Entitlements>;

export const PLAN_PRESETS: Record<PlanTier, Entitlements> = {
  solo: {
    maxMembers: 1,
    maxRooms: 0,
    maxReceptionists: 0,
    canShareRooms: false,
    canUseRoomView: false,
    canUseReception: false,
    canUseClinicPublicPage: false,
    canUseClinicLetterhead: false,
    canUseClinicFinance: false,
    canUseAuditLog: false,
  },
  shared_room: {
    maxMembers: 2,
    maxRooms: 1,
    maxReceptionists: 0,
    canShareRooms: true,
    canUseRoomView: false,
    canUseReception: false,
    canUseClinicPublicPage: false,
    canUseClinicLetterhead: false,
    canUseClinicFinance: false,
    canUseAuditLog: false,
  },
  clinic: {
    maxMembers: 10,
    maxRooms: 5,
    maxReceptionists: 3,
    canShareRooms: true,
    canUseRoomView: true,
    canUseReception: true,
    canUseClinicPublicPage: true,
    canUseClinicLetterhead: true,
    canUseClinicFinance: true,
    canUseAuditLog: true,
  },
};

export const entitlementOverridesSchema = z
  .object({
    maxMembers: z.number().int().min(1).max(500).optional(),
    maxRooms: z.number().int().min(0).max(200).optional(),
    maxReceptionists: z.number().int().min(0).max(100).optional(),
    canShareRooms: z.boolean().optional(),
    canUseRoomView: z.boolean().optional(),
    canUseReception: z.boolean().optional(),
    canUseClinicPublicPage: z.boolean().optional(),
    canUseClinicLetterhead: z.boolean().optional(),
    canUseClinicFinance: z.boolean().optional(),
    canUseAuditLog: z.boolean().optional(),
  })
  .strict();

export type EntitlementErrorCode =
  | 'ENTITLEMENT_REQUIRED'
  | 'PLAN_LIMIT_REACHED'
  | 'SUBSCRIPTION_RESTRICTED';

export class EntitlementError extends Error {
  readonly statusCode = 403;
  readonly code: EntitlementErrorCode;

  constructor(code: EntitlementErrorCode, message: string) {
    super(message);
    this.name = 'EntitlementError';
    this.code = code;
  }
}

export function normalizePlanTier(rawTier: unknown): PlanTier {
  if (typeof rawTier === 'string' && (PLAN_TIERS as readonly string[]).includes(rawTier)) {
    return rawTier as PlanTier;
  }
  return 'solo';
}

export function normalizeSubscriptionStatus(rawStatus: unknown): SubscriptionStatus {
  if (
    typeof rawStatus === 'string' &&
    (SUBSCRIPTION_STATUSES as readonly string[]).includes(rawStatus)
  ) {
    return rawStatus as SubscriptionStatus;
  }
  return 'active';
}

export function normalizeBillingSource(rawSource: unknown): BillingSource {
  if (
    typeof rawSource === 'string' &&
    (BILLING_SOURCES as readonly string[]).includes(rawSource)
  ) {
    return rawSource as BillingSource;
  }
  return 'manual';
}

/**
 * Sanitizes untrusted JSONB overrides fail-closed: unknown keys or invalid values
 * are safely discarded instead of crashing or granting unintended privileges.
 */
export function sanitizeEntitlementOverrides(rawOverrides: unknown): EntitlementOverrides {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    return {};
  }
  const src = rawOverrides as Record<string, unknown>;
  const cleaned: EntitlementOverrides = {};

  for (const key of NUMERIC_LIMIT_KEYS) {
    const val = src[key];
    if (typeof val === 'number' && Number.isInteger(val) && Number.isFinite(val)) {
      const min = key === 'maxMembers' ? 1 : 0;
      const max = key === 'maxMembers' ? 500 : key === 'maxRooms' ? 200 : 100;
      if (val >= min && val <= max) {
        cleaned[key] = val;
      }
    }
  }

  for (const key of BOOLEAN_CAPABILITY_KEYS) {
    const val = src[key];
    if (typeof val === 'boolean') {
      cleaned[key] = val;
    }
  }

  return cleaned;
}

/**
 * Pure, fail-closed resolver: unknown/missing tier always falls back to 'solo',
 * and invalid override entries are safely discarded.
 */
export function resolveEntitlements(
  rawTier: unknown,
  rawOverrides?: unknown,
): Entitlements {
  const tier = normalizePlanTier(rawTier);
  const preset = PLAN_PRESETS[tier];
  const safeOverrides = sanitizeEntitlementOverrides(rawOverrides);
  return {
    ...preset,
    ...safeOverrides,
  };
}

export interface SubscriptionAccessInput {
  status?: string | null;
  trialStartedAt?: Date | string | null;
  createdAt?: Date | string | null;
  currentPeriodEnd?: Date | string | null;
  graceUntil?: Date | string | null;
  manualLockUntil?: Date | string | null;
}

export type TrialTone = 'emerald' | 'amber' | 'danger';

export interface SubscriptionAccessState {
  status: SubscriptionStatus;
  isOperationalActive: boolean;
  isTrialing: boolean;
  isTrialExpired: boolean;
  isReadOnlyGraceExpired: boolean;
  showPastDueBanner: boolean;
  isManualLocked: boolean;
  trialEndsAt: string | null;
  trialDaysRemaining: number | null;
  trialTotalDays: number | null;
  trialProgressPct: number;
  trialTone: TrialTone;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  manualLockUntil: string | null;
}

const MS_PER_DAY = 86_400_000;
const DEFAULT_TRIAL_DAYS = 14;

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function evaluateSubscriptionAccess(
  sub: SubscriptionAccessInput | null | undefined,
  now: Date = new Date(),
): SubscriptionAccessState {
  // Backward-compatible default when no subscription row exists (e.g. minimal unit mocks)
  if (!sub) {
    return {
      status: 'active',
      isOperationalActive: true,
      isTrialing: false,
      isTrialExpired: false,
      isReadOnlyGraceExpired: false,
      showPastDueBanner: false,
      isManualLocked: false,
      trialEndsAt: null,
      trialDaysRemaining: null,
      trialTotalDays: null,
      trialProgressPct: 0,
      trialTone: 'emerald',
      currentPeriodEnd: null,
      graceUntil: null,
      manualLockUntil: null,
    };
  }

  const status = normalizeSubscriptionStatus(sub.status);
  const trialStartedAtDate = toValidDate(sub.trialStartedAt);
  const createdAtDate = toValidDate(sub.createdAt);
  const currentPeriodEndDate = toValidDate(sub.currentPeriodEnd);
  const graceUntilDate = toValidDate(sub.graceUntil);
  const manualLockUntilDate = toValidDate(sub.manualLockUntil);
  const isManualLocked = Boolean(
    manualLockUntilDate && now.getTime() < manualLockUntilDate.getTime(),
  );

  let isOperationalActive = true;
  let isTrialing = false;
  let isTrialExpired = false;
  let isReadOnlyGraceExpired = false;
  let showPastDueBanner = false;
  let trialEndsAt: string | null = null;
  let trialDaysRemaining: number | null = null;
  let trialTotalDays: number | null = null;
  let trialProgressPct = 0;
  let trialTone: TrialTone = 'emerald';

  if (status === 'trialing') {
    if (currentPeriodEndDate) {
      trialEndsAt = currentPeriodEndDate.toISOString();
      const remainingMs = currentPeriodEndDate.getTime() - now.getTime();
      if (remainingMs < 0) {
        isOperationalActive = false;
        isTrialing = false;
        isTrialExpired = true;
        isReadOnlyGraceExpired = true;
        trialDaysRemaining = 0;
        const startDate =
          trialStartedAtDate ??
          createdAtDate ??
          new Date(currentPeriodEndDate.getTime() - DEFAULT_TRIAL_DAYS * MS_PER_DAY);
        trialTotalDays = Math.max(
          1,
          Math.round(
            Math.max(MS_PER_DAY, currentPeriodEndDate.getTime() - startDate.getTime()) /
              MS_PER_DAY,
          ),
        );
        trialProgressPct = 0;
        trialTone = 'danger';
      } else {
        isOperationalActive = true;
        isTrialing = true;
        isTrialExpired = false;
        isReadOnlyGraceExpired = false;
        const startDate =
          trialStartedAtDate ??
          createdAtDate ??
          new Date(currentPeriodEndDate.getTime() - DEFAULT_TRIAL_DAYS * MS_PER_DAY);
        const totalMs = Math.max(
          MS_PER_DAY,
          currentPeriodEndDate.getTime() - startDate.getTime(),
        );
        trialDaysRemaining = Math.max(0, Math.ceil(remainingMs / MS_PER_DAY));
        trialTotalDays = Math.max(1, Math.round(totalMs / MS_PER_DAY));
        trialProgressPct = Math.max(
          0,
          Math.min(100, Math.round((remainingMs / totalMs) * 100)),
        );
        trialTone =
          trialDaysRemaining > 5
            ? 'emerald'
            : trialDaysRemaining >= 3
              ? 'amber'
              : 'danger';
      }
    } else {
      isOperationalActive = true;
      isTrialing = true;
      isTrialExpired = false;
      isReadOnlyGraceExpired = false;
      trialProgressPct = 100;
      trialTone = 'emerald';
    }
  } else if (status === 'active') {
    isOperationalActive = true;
    isReadOnlyGraceExpired = false;
    showPastDueBanner = false;
  } else if (status === 'past_due') {
    showPastDueBanner = true;
    const withinGrace =
      graceUntilDate === null || now.getTime() <= graceUntilDate.getTime();
    isOperationalActive = withinGrace;
    isReadOnlyGraceExpired = !withinGrace;
  } else {
    // paused or canceled -> safe CFP/LGPD read-only mode
    isOperationalActive = false;
    isReadOnlyGraceExpired = true;
    showPastDueBanner = false;
  }

  return {
    status,
    isOperationalActive,
    isTrialing,
    isTrialExpired,
    isReadOnlyGraceExpired,
    showPastDueBanner,
    isManualLocked,
    trialEndsAt,
    trialDaysRemaining,
    trialTotalDays,
    trialProgressPct,
    trialTone,
    currentPeriodEnd: currentPeriodEndDate ? currentPeriodEndDate.toISOString() : null,
    graceUntil: graceUntilDate ? graceUntilDate.toISOString() : null,
    manualLockUntil: manualLockUntilDate ? manualLockUntilDate.toISOString() : null,
  };
}

export function assertSubscriptionOperational(access: SubscriptionAccessState): void {
  if (!access.isOperationalActive) {
    throw new EntitlementError(
      'SUBSCRIPTION_RESTRICTED',
      'Sua assinatura está em modo leitura segura. A consulta e exportação de prontuários e documentos permanecem liberadas, mas novas gravações operacionais estão suspensas.',
    );
  }
}

export function assertCapability(
  ent: Entitlements,
  cap: BooleanCapabilityKey,
  customMessage?: string,
): void {
  if (!ent[cap]) {
    throw new EntitlementError(
      'ENTITLEMENT_REQUIRED',
      customMessage ?? 'Este recurso não está disponível na licença atual da sua conta.',
    );
  }
}

export function assertLimit(
  ent: Entitlements,
  limitKey: NumericLimitKey,
  currentCount: number,
  customMessage?: string,
): void {
  const maxAllowed = ent[limitKey];
  if (currentCount >= maxAllowed) {
    throw new EntitlementError(
      'PLAN_LIMIT_REACHED',
      customMessage ??
        `Limite do plano atingido (${currentCount}/${maxAllowed}) para ${limitKey}.`,
    );
  }
}

export interface SubscriptionSnapshotLike {
  id?: string;
  professionalId?: string | null;
  clinicId?: string | null;
  planTier?: string | null;
  status?: string | null;
  billingSource?: string | null;
  trialStartedAt?: Date | string | null;
  currentPeriodEnd?: Date | string | null;
  graceUntil?: Date | string | null;
  manualLockUntil?: Date | string | null;
  entitlementOverrides?: unknown;
  externalProvider?: string | null;
  externalCustomerId?: string | null;
  externalSubscriptionId?: string | null;
  adminNote?: string | null;
}

export function serializeSubscriptionSnapshot(sub: SubscriptionSnapshotLike): Record<string, unknown> {
  const trialStartedAt = toValidDate(sub.trialStartedAt);
  const periodEnd = toValidDate(sub.currentPeriodEnd);
  const graceUntil = toValidDate(sub.graceUntil);
  const manualLockUntil = toValidDate(sub.manualLockUntil);
  return {
    id: sub.id ?? null,
    professionalId: sub.professionalId ?? null,
    clinicId: sub.clinicId ?? null,
    planTier: normalizePlanTier(sub.planTier),
    status: normalizeSubscriptionStatus(sub.status),
    billingSource: normalizeBillingSource(sub.billingSource),
    trialStartedAt: trialStartedAt ? trialStartedAt.toISOString() : null,
    currentPeriodEnd: periodEnd ? periodEnd.toISOString() : null,
    graceUntil: graceUntil ? graceUntil.toISOString() : null,
    manualLockUntil: manualLockUntil ? manualLockUntil.toISOString() : null,
    entitlementOverrides: sanitizeEntitlementOverrides(sub.entitlementOverrides),
    externalProvider: sub.externalProvider ?? null,
    externalCustomerId: sub.externalCustomerId ?? null,
    externalSubscriptionId: sub.externalSubscriptionId ?? null,
    adminNote: sub.adminNote ?? null,
  };
}

export interface GatewaySubscriptionPatch {
  planTier?: PlanTier;
  status?: SubscriptionStatus;
  currentPeriodEnd?: Date | null;
  graceUntil?: Date | null;
  externalProvider?: string | null;
  externalCustomerId?: string | null;
  externalSubscriptionId?: string | null;
}

export interface SubscriptionTxLike {
  subscription: {
    findUnique: (args: { where: { id: string } }) => Promise<SubscriptionSnapshotLike | null>;
    update: (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => Promise<SubscriptionSnapshotLike>;
  };
  subscriptionAuditLog: {
    create: (args: {
      data: {
        subscriptionId: string;
        actorSource: SubscriptionActorSource;
        actorUserId?: string | null;
        reason: string;
        beforeJson: Record<string, unknown>;
        afterJson: Record<string, unknown>;
      };
    }) => Promise<unknown>;
  };
}

/**
 * Webhook-ready helper: if an administrator has locked the subscription via manual_lock_until,
 * gateway updates do NOT overwrite plan/status and instead record an audit warning.
 */
export async function applyGatewaySubscriptionUpdate(
  tx: SubscriptionTxLike,
  subscriptionId: string,
  patch: GatewaySubscriptionPatch,
  options?: { reason?: string; now?: Date },
): Promise<{
  applied: boolean;
  blockedByManualLock: boolean;
  subscription: SubscriptionSnapshotLike | null;
}> {
  const now = options?.now ?? new Date();
  const existing = await tx.subscription.findUnique({ where: { id: subscriptionId } });
  if (!existing) {
    return { applied: false, blockedByManualLock: false, subscription: null };
  }

  const before = serializeSubscriptionSnapshot(existing);
  const lockDate = toValidDate(existing.manualLockUntil);
  if (lockDate && now.getTime() < lockDate.getTime()) {
    await tx.subscriptionAuditLog.create({
      data: {
        subscriptionId,
        actorSource: 'gateway',
        actorUserId: null,
        reason:
          options?.reason ||
          `Atualização do gateway ignorada: assinatura travada manualmente até ${lockDate.toISOString()}.`,
        beforeJson: before,
        afterJson: {
          ...before,
          gatewayUpdateBlocked: true,
          attemptedPatch: {
            ...(patch.planTier !== undefined ? { planTier: patch.planTier } : {}),
            ...(patch.status !== undefined ? { status: patch.status } : {}),
            ...(patch.currentPeriodEnd !== undefined
              ? {
                  currentPeriodEnd: patch.currentPeriodEnd
                    ? patch.currentPeriodEnd.toISOString()
                    : null,
                }
              : {}),
            ...(patch.graceUntil !== undefined
              ? { graceUntil: patch.graceUntil ? patch.graceUntil.toISOString() : null }
              : {}),
          },
        },
      },
    });
    return {
      applied: false,
      blockedByManualLock: true,
      subscription: existing,
    };
  }

  const nextData: Record<string, unknown> = {
    billingSource: 'gateway',
  };
  if (patch.planTier !== undefined) nextData.planTier = normalizePlanTier(patch.planTier);
  if (patch.status !== undefined) nextData.status = normalizeSubscriptionStatus(patch.status);
  if (patch.currentPeriodEnd !== undefined) nextData.currentPeriodEnd = patch.currentPeriodEnd;
  if (patch.graceUntil !== undefined) nextData.graceUntil = patch.graceUntil;
  if (patch.externalProvider !== undefined) nextData.externalProvider = patch.externalProvider;
  if (patch.externalCustomerId !== undefined) {
    nextData.externalCustomerId = patch.externalCustomerId;
  }
  if (patch.externalSubscriptionId !== undefined) {
    nextData.externalSubscriptionId = patch.externalSubscriptionId;
  }

  const updated = await tx.subscription.update({
    where: { id: subscriptionId },
    data: nextData,
  });
  const after = serializeSubscriptionSnapshot(updated);

  await tx.subscriptionAuditLog.create({
    data: {
      subscriptionId,
      actorSource: 'gateway',
      actorUserId: null,
      reason: options?.reason || 'Atualização automática recebida do gateway.',
      beforeJson: before,
      afterJson: after,
    },
  });

  return {
    applied: true,
    blockedByManualLock: false,
    subscription: updated,
  };
}
