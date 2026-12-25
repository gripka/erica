import { PrismaClient } from '@prisma/client';
import {
  BillingSource,
  EntitlementOverrides,
  Entitlements,
  PlanTier,
  SubscriptionAccessState,
  SubscriptionStatus,
  assertSubscriptionOperational,
  evaluateSubscriptionAccess,
  normalizeBillingSource,
  normalizePlanTier,
  normalizeSubscriptionStatus,
  resolveEntitlements,
  sanitizeEntitlementOverrides,
} from './entitlements';

export interface ProfessionalLicenseSnapshot {
  subscriptionId: string | null;
  planTier: PlanTier;
  status: SubscriptionStatus;
  billingSource: BillingSource;
  entitlements: Entitlements;
  overrides: EntitlementOverrides;
  access: SubscriptionAccessState;
  licenseSource?: 'professional' | 'clinic';
  clinicId?: string | null;
  clinicRole?: 'owner' | 'admin' | 'psychologist' | 'receptionist' | null;
}

interface SubscriptionRowLike {
  id: string;
  professionalId: string | null;
  clinicId?: string | null;
  planTier: string;
  status: string;
  billingSource: string;
  trialStartedAt?: Date | null;
  currentPeriodEnd: Date | null;
  graceUntil: Date | null;
  manualLockUntil: Date | null;
  entitlementOverrides: unknown;
  createdAt?: Date | null;
}

type SubscriptionDelegate = {
  findUnique?: (args: {
    where: { professionalId?: string; clinicId?: string };
  }) => Promise<SubscriptionRowLike | null>;
  upsert?: (args: {
    where: { professionalId: string };
    update: Record<string, never>;
    create: {
      professionalId: string;
      planTier: string;
      status: string;
      billingSource: string;
      entitlementOverrides: Record<string, never>;
    };
  }) => Promise<unknown>;
  create?: (args: {
    data: {
      professionalId: string;
      planTier: string;
      status: string;
      billingSource: string;
      entitlementOverrides: Record<string, never>;
    };
  }) => Promise<unknown>;
};

type ClinicMemberDelegate = {
  findFirst?: (args: {
    where: {
      professionalId: string;
      status: string;
      clinic: { isActive: boolean };
    };
    include: {
      clinic: {
        include: {
          subscription: boolean;
        };
      };
    };
  }) => Promise<{
    id: string;
    clinicId: string;
    role: string;
    status: string;
    clinic: {
      id: string;
      ownerProfessionalId: string;
      billingMode: string;
      isActive: boolean;
      subscription: SubscriptionRowLike | null;
    };
  } | null>;
};

type ClinicDelegate = {
  findUnique?: (args: {
    where: { id: string };
    include: { subscription: boolean };
  }) => Promise<{
    id: string;
    ownerProfessionalId: string;
    billingMode: string;
    isActive: boolean;
    subscription: SubscriptionRowLike | null;
  } | null>;
};

function getSubscriptionDelegate(prisma: PrismaClient): SubscriptionDelegate | null {
  const delegate = (prisma as unknown as { subscription?: SubscriptionDelegate })?.subscription;
  return delegate ?? null;
}

function getClinicMemberDelegate(prisma: PrismaClient): ClinicMemberDelegate | null {
  const delegate = (prisma as unknown as { clinicMember?: ClinicMemberDelegate })?.clinicMember;
  return delegate ?? null;
}

function getClinicDelegate(prisma: PrismaClient): ClinicDelegate | null {
  const delegate = (prisma as unknown as { clinic?: ClinicDelegate })?.clinic;
  return delegate ?? null;
}

function buildSnapshotFromSubscription(
  sub: SubscriptionRowLike | null,
  now: Date,
  meta?: {
    licenseSource?: 'professional' | 'clinic';
    clinicId?: string | null;
    clinicRole?: 'owner' | 'admin' | 'psychologist' | 'receptionist' | null;
  },
): ProfessionalLicenseSnapshot {
  if (!sub) {
    const fallbackPlan: PlanTier = 'solo';
    return {
      subscriptionId: null,
      planTier: fallbackPlan,
      status: 'active',
      billingSource: 'manual',
      entitlements: resolveEntitlements(fallbackPlan, {}),
      overrides: {},
      access: evaluateSubscriptionAccess(null, now),
      licenseSource: meta?.licenseSource ?? 'professional',
      clinicId: meta?.clinicId ?? null,
      clinicRole: meta?.clinicRole ?? null,
    };
  }

  const planTier = normalizePlanTier(sub.planTier);
  const status = normalizeSubscriptionStatus(sub.status);
  const billingSource = normalizeBillingSource(sub.billingSource);
  const overrides = sanitizeEntitlementOverrides(sub.entitlementOverrides);
  const entitlements = resolveEntitlements(planTier, overrides);
  const access = evaluateSubscriptionAccess(sub, now);

  return {
    subscriptionId: sub.id,
    planTier,
    status,
    billingSource,
    entitlements,
    overrides,
    access,
    licenseSource: meta?.licenseSource ?? 'professional',
    clinicId: meta?.clinicId ?? null,
    clinicRole: meta?.clinicRole ?? null,
  };
}

export async function ensureProfessionalSubscription(
  prisma: PrismaClient,
  professionalId: string,
): Promise<void> {
  const delegate = getSubscriptionDelegate(prisma);
  if (!delegate || !professionalId) return;

  try {
    if (typeof delegate.upsert === 'function') {
      await delegate.upsert({
        where: { professionalId },
        update: {},
        create: {
          professionalId,
          planTier: 'solo',
          status: 'active',
          billingSource: 'manual',
          entitlementOverrides: {},
        },
      });
      return;
    }

    if (typeof delegate.findUnique === 'function' && typeof delegate.create === 'function') {
      const existing = await delegate.findUnique({ where: { professionalId } });
      if (!existing) {
        await delegate.create({
          data: {
            professionalId,
            planTier: 'solo',
            status: 'active',
            billingSource: 'manual',
            entitlementOverrides: {},
          },
        });
      }
    }
  } catch {
    // Graceful no-op on partial unit-test mocks or concurrent create race
  }
}

export class EntitlementsService {
  constructor(private readonly prisma: PrismaClient) {}

  async ensureProfessionalSubscription(professionalId: string): Promise<void> {
    await ensureProfessionalSubscription(this.prisma, professionalId);
  }

  /**
   * Always reads live from PostgreSQL (no long-lived cache) so /admin and clinic changes take effect immediately.
   * When the professional is an active member of a clinic with billing_mode = 'workspace_covers_members'
   * and a clinic subscription exists, the workspace subscription prevails for capabilities and limits.
   */
  async getProfessionalLicenseSnapshot(
    professionalId: string,
    now: Date = new Date(),
  ): Promise<ProfessionalLicenseSnapshot> {
    const subDelegate = getSubscriptionDelegate(this.prisma);
    const memberDelegate = getClinicMemberDelegate(this.prisma);

    const [individualSub, activeMembership] = await Promise.all([
      subDelegate && typeof subDelegate.findUnique === 'function'
        ? subDelegate.findUnique({ where: { professionalId } }).catch(() => null)
        : Promise.resolve(null),
      memberDelegate && typeof memberDelegate.findFirst === 'function'
        ? memberDelegate
            .findFirst({
              where: {
                professionalId,
                status: 'active',
                clinic: { isActive: true },
              },
              include: {
                clinic: {
                  include: {
                    subscription: true,
                  },
                },
              },
            })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    if (activeMembership && activeMembership.clinic) {
      const rawRole = activeMembership.role;
      const clinicRole: 'owner' | 'admin' | 'psychologist' | 'receptionist' =
        rawRole === 'owner' || rawRole === 'admin' || rawRole === 'receptionist'
          ? rawRole
          : 'psychologist';
      if (
        activeMembership.clinic.billingMode === 'workspace_covers_members' &&
        activeMembership.clinic.subscription
      ) {
        return buildSnapshotFromSubscription(activeMembership.clinic.subscription, now, {
          licenseSource: 'clinic',
          clinicId: activeMembership.clinic.id,
          clinicRole,
        });
      }

      return buildSnapshotFromSubscription(individualSub, now, {
        licenseSource: 'professional',
        clinicId: activeMembership.clinic.id,
        clinicRole,
      });
    }

    return buildSnapshotFromSubscription(individualSub, now, {
      licenseSource: 'professional',
      clinicId: null,
      clinicRole: null,
    });
  }

  async resolveProfessionalEntitlements(
    professionalId: string,
    now: Date = new Date(),
  ): Promise<Entitlements> {
    const snapshot = await this.getProfessionalLicenseSnapshot(professionalId, now);
    return snapshot.entitlements;
  }

  async getClinicLicenseSnapshot(
    clinicId: string,
    now: Date = new Date(),
    client: PrismaClient = this.prisma,
  ): Promise<ProfessionalLicenseSnapshot> {
    const clinicDelegate = getClinicDelegate(client);
    const subDelegate = getSubscriptionDelegate(client);

    const clinic =
      clinicDelegate && typeof clinicDelegate.findUnique === 'function'
        ? await clinicDelegate
            .findUnique({
              where: { id: clinicId },
              include: { subscription: true },
            })
            .catch(() => null)
        : null;

    if (clinic?.subscription) {
      return buildSnapshotFromSubscription(clinic.subscription, now, {
        licenseSource: 'clinic',
        clinicId: clinic.id,
        clinicRole: 'owner',
      });
    }

    if (clinic?.ownerProfessionalId && subDelegate && typeof subDelegate.findUnique === 'function') {
      const ownerSub = await subDelegate
        .findUnique({ where: { professionalId: clinic.ownerProfessionalId } })
        .catch(() => null);
      return buildSnapshotFromSubscription(ownerSub, now, {
        licenseSource: 'professional',
        clinicId: clinic.id,
        clinicRole: 'owner',
      });
    }

    return buildSnapshotFromSubscription(null, now, {
      licenseSource: 'clinic',
      clinicId,
      clinicRole: null,
    });
  }

  async assertOperationalAccessForProfessional(
    professionalId: string,
    now: Date = new Date(),
  ): Promise<ProfessionalLicenseSnapshot> {
    const snapshot = await this.getProfessionalLicenseSnapshot(professionalId, now);
    assertSubscriptionOperational(snapshot.access);
    return snapshot;
  }
}

export async function resolveProfessionalEntitlements(
  prisma: PrismaClient,
  professionalId: string,
  now: Date = new Date(),
): Promise<Entitlements> {
  const service = new EntitlementsService(prisma);
  return service.resolveProfessionalEntitlements(professionalId, now);
}
