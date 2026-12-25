import { PrismaClient } from '@prisma/client';
import { PlanTier, normalizePlanTier } from './entitlements';

export const POPULAR_PLAN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const POPULAR_PLAN_MIN_ACTIVE = 5;

export interface PlanTierCounts {
  solo: number;
  shared_room: number;
  clinic: number;
}

/**
 * Picks the strictly leading plan tier once the active base reaches `minActive`.
 * Returns `'solo'` on cold start (< minActive) or when the top tiers are tied.
 */
export function pickMostPopularPlanTier(
  counts: PlanTierCounts,
  minActive = POPULAR_PLAN_MIN_ACTIVE,
): PlanTier {
  const entries: Array<{ tier: PlanTier; count: number }> = [
    { tier: 'solo', count: Math.max(0, Math.trunc(counts.solo || 0)) },
    { tier: 'shared_room', count: Math.max(0, Math.trunc(counts.shared_room || 0)) },
    { tier: 'clinic', count: Math.max(0, Math.trunc(counts.clinic || 0)) },
  ];
  const total = entries.reduce((sum, item) => sum + item.count, 0);
  if (total < minActive) {
    return 'solo';
  }
  entries.sort((a, b) => b.count - a.count);
  const top = entries[0]!;
  const second = entries[1]!;
  if (top.count <= 0 || top.count === second.count) {
    return 'solo';
  }
  return top.tier;
}

export interface PopularPlanResolverOptions {
  ttlMs?: number;
  now?: () => number;
  minActive?: number;
}

export class PopularPlanResolver {
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly minActive: number;
  private cache: { tier: PlanTier; expiresAt: number } | null = null;
  private inFlight: Promise<PlanTier> | null = null;

  constructor(
    private readonly prisma: PrismaClient,
    options: PopularPlanResolverOptions = {},
  ) {
    this.ttlMs =
      typeof options.ttlMs === 'number' && options.ttlMs > 0
        ? options.ttlMs
        : POPULAR_PLAN_CACHE_TTL_MS;
    this.now = options.now ?? (() => Date.now());
    this.minActive =
      typeof options.minActive === 'number' && options.minActive >= 0
        ? options.minActive
        : POPULAR_PLAN_MIN_ACTIVE;
  }

  async resolveMostPopularPlanTier(): Promise<PlanTier> {
    const currentMs = this.now();
    if (this.cache && this.cache.expiresAt > currentMs) {
      return this.cache.tier;
    }

    if (this.inFlight) {
      return this.inFlight;
    }

    this.inFlight = this.refreshFromDatabase(currentMs).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async refreshFromDatabase(requestedAtMs: number): Promise<PlanTier> {
    const fallbackTier: PlanTier = this.cache?.tier ?? 'solo';
    const subDelegate = (
      this.prisma as unknown as {
        subscription?: {
          findMany?: (args: {
            where: Record<string, unknown>;
            select: { planTier: true };
          }) => Promise<Array<{ planTier: string }>>;
        };
      }
    )?.subscription;

    if (typeof subDelegate?.findMany !== 'function') {
      this.cache = {
        tier: fallbackTier,
        expiresAt: requestedAtMs + this.ttlMs,
      };
      return fallbackTier;
    }

    try {
      const rows = await subDelegate.findMany({
        where: {
          status: { in: ['active', 'trialing'] },
          OR: [
            { professional: { isActive: true } },
            { clinic: { isActive: true } },
          ],
        },
        select: { planTier: true },
      });

      const counts: PlanTierCounts = {
        solo: 0,
        shared_room: 0,
        clinic: 0,
      };
      for (const row of rows) {
        const tier = normalizePlanTier(row.planTier);
        counts[tier] += 1;
      }

      const resolved = pickMostPopularPlanTier(counts, this.minActive);
      this.cache = {
        tier: resolved,
        expiresAt: this.now() + this.ttlMs,
      };
      return resolved;
    } catch {
      return fallbackTier;
    }
  }
}

export async function resolveMostPopularPlanTier(
  prisma: PrismaClient,
  options?: PopularPlanResolverOptions,
): Promise<PlanTier> {
  return new PopularPlanResolver(prisma, options).resolveMostPopularPlanTier();
}
