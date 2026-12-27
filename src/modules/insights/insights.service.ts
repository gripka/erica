import {
  AppointmentStatus,
  AvailabilityOverrideType,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { AppEnv } from '../../config/env';
import {
  dateOnlyIsoToUtcDate,
  timeToMinutes,
  toDateOnlyIso,
} from '../../lib/date';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { HolidaysService } from '../../services/holidays.service';
import { calculateSlotsForDate } from '../scheduling/slot-calculator';
import {
  InsightScope,
  computeCanonicalMetricsHash,
  sanitizeMetricsForAi,
} from './insights.firewall';
import { resolveEffectiveSessionFeeCents } from '../finance/brazil-finance';

export type { InsightScope } from './insights.firewall';

export function formatListPtBr(items: string[]): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0]!;
  if (clean.length === 2) return `${clean[0]} e ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')} e ${clean[clean.length - 1]}`;
}

export interface InsightActionChip {
  id: string;
  label: string;
  action:
    | 'focus-unconfirmed'
    | 'open-tab'
    | 'open-settings-pane'
    | 'open-pending-evolutions'
    | 'open-new-appointment'
    | 'finance-filter'
    | 'focus-weekday'
    | 'scroll-section';
  target?: string;
  count?: number;
  dateIso?: string;
  time?: string;
}

export interface InsightOccupancySummary {
  occupancyPct: number;
  configuredHours: number;
  bookedHours: number;
  freeSlotsNext7d: number;
  busiestWeekday: string | null;
  busiestWeekdayPct: number | null;
  quietestWeekday: string | null;
  quietestWeekdayPct: number | null;
  overallAbsencePct: number;
  worstAbsenceShift: 'manha' | 'tarde' | 'noite' | null;
}

export interface OperationalInsightResult {
  scope: InsightScope;
  periodKey: string;
  headline: string;
  highlights: string[];
  actions: InsightActionChip[];
  source: 'ai' | 'local';
  provider: string | null;
  generatedAt: string;
  generatedTimeLabel: string;
  cacheHit: boolean;
  occupancySummary?: InsightOccupancySummary;
}

export interface InsightsServiceOptions {
  env: Pick<
    AppEnv,
    'AI_INSIGHTS_PROVIDER' | 'AI_INSIGHTS_API_KEY' | 'AI_INSIGHTS_MODEL' | 'TZ'
  >;
  holidaysService?: HolidaysService;
  fetchImpl?: typeof fetch;
  aiTimeoutMs?: number;
  cooldownMs?: number;
  manualRefreshLimitPerHour?: number;
}

const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash-lite';
const DEFAULT_AI_TIMEOUT_MS = 3500;
const DEFAULT_COOLDOWN_MS = 30 * 60_000;
const DEFAULT_MANUAL_REFRESH_LIMIT = 12;

const WEEKDAY_NAMES_PT: Record<number, string> = {
  1: 'segunda-feira',
  2: 'terça-feira',
  3: 'quarta-feira',
  4: 'quinta-feira',
  5: 'sexta-feira',
  6: 'sábado',
  7: 'domingo',
};

const SHIFT_LABELS_PT: Record<'manha' | 'tarde' | 'noite', string> = {
  manha: 'manhã',
  tarde: 'tarde',
  noite: 'noite',
};

const BANNED_CLICHE_PATTERNS = [
  /ótimo trabalho/i,
  /otimo trabalho/i,
  /excelente trabalho/i,
  /continue assim/i,
  /parabéns/i,
  /parabens/i,
  /você está arrasando/i,
  /voce esta arrasando/i,
  /mandou bem/i,
  /muito bem!/i,
  /incrível!/i,
  /fantástico!/i,
  /apresenta valores nulos/i,
  /valores nulos/i,
  /total de sessões hoje:\s*0/i,
  /solicitações de reserva/i,
];

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

function formatBrlFromCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  const value = safe / 100;
  const absFormatted = Math.abs(value).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < 0 ? `-R$ ${absFormatted}` : `R$ ${absFormatted}`;
}

function formatHoursPt(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  if (Number.isInteger(rounded)) {
    return `${rounded}h`;
  }
  return `${String(rounded).replace('.', ',')}h`;
}

function capitalize(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface MinuteInterval {
  start: number;
  end: number;
}

function coalesceIntervals(intervals: MinuteInterval[]): MinuteInterval[] {
  const valid = intervals
    .filter((i) => i.end > i.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  if (valid.length === 0) return [];
  const merged: MinuteInterval[] = [{ ...valid[0]! }];
  for (let i = 1; i < valid.length; i += 1) {
    const curr = valid[i]!;
    const last = merged[merged.length - 1]!;
    if (curr.start <= last.end) {
      last.end = Math.max(last.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function subtractInterval(
  intervals: MinuteInterval[],
  block: MinuteInterval,
): MinuteInterval[] {
  const out: MinuteInterval[] = [];
  for (const item of intervals) {
    if (block.end <= item.start || block.start >= item.end) {
      out.push(item);
      continue;
    }
    if (block.start > item.start) {
      out.push({ start: item.start, end: block.start });
    }
    if (block.end < item.end) {
      out.push({ start: block.end, end: item.end });
    }
  }
  return out;
}

function parseHighlightsArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, 3);
}

function parseActionsArray(raw: unknown): InsightActionChip[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is InsightActionChip =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as InsightActionChip).id === 'string' &&
      typeof (item as InsightActionChip).label === 'string' &&
      typeof (item as InsightActionChip).action === 'string',
  );
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function hasBannedStyle(text: string): boolean {
  if (EMOJI_RE.test(text)) return true;
  return BANNED_CLICHE_PATTERNS.some((pattern) => pattern.test(text));
}

function validateAiGeneratedCopy(
  parsed: unknown,
): { headline: string; highlights: string[] } | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as { headline?: unknown; highlights?: unknown };
  if (typeof obj.headline !== 'string') return null;
  const headline = obj.headline.replace(/\s+/g, ' ').trim();
  if (headline.length < 12 || headline.length > 175 || hasBannedStyle(headline)) {
    return null;
  }

  if (!Array.isArray(obj.highlights)) return null;
  const cleanHighlights: string[] = [];
  for (const item of obj.highlights) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 6 || cleaned.length > 105 || hasBannedStyle(cleaned)) {
      return null;
    }
    cleanHighlights.push(cleaned);
    if (cleanHighlights.length >= 3) break;
  }

  if (cleanHighlights.length < 1) return null;
  return { headline, highlights: cleanHighlights };
}

export class InsightsRateLimitError extends Error {
  readonly statusCode = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super(
      'Limite de atualizações manuais atingido nesta hora. A leitura continua atualizada automaticamente.',
    );
    this.name = 'InsightsRateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class InsightsValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = 'InsightsValidationError';
  }
}

export class InsightsService {
  private readonly prisma: PrismaClient;
  private readonly env: InsightsServiceOptions['env'];
  private readonly holidaysService: HolidaysService;
  private readonly fetchImpl: typeof fetch;
  private readonly aiTimeoutMs: number;
  private readonly cooldownMs: number;
  private readonly manualRefreshLimiter: MemoryRateLimiter;

  constructor(prisma: PrismaClient, options: InsightsServiceOptions) {
    this.prisma = prisma;
    this.env = options.env;
    this.holidaysService =
      options.holidaysService ?? new HolidaysService({ disableExternalFetch: true });
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.aiTimeoutMs = options.aiTimeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.manualRefreshLimiter = new MemoryRateLimiter({
      windowMs: 60 * 60_000,
      maxRequests: options.manualRefreshLimitPerHour ?? DEFAULT_MANUAL_REFRESH_LIMIT,
    });
  }

  private getEffectiveAiConfig(): {
    provider: 'groq' | 'gemini' | 'off';
    apiKey: string | null;
    model: string | null;
  } {
    const provider = this.env.AI_INSIGHTS_PROVIDER ?? 'off';
    const apiKey = this.env.AI_INSIGHTS_API_KEY?.trim() || null;
    if (provider === 'off' || !apiKey) {
      return { provider: 'off', apiKey: null, model: null };
    }
    const model =
      this.env.AI_INSIGHTS_MODEL?.trim() ||
      (provider === 'groq' ? DEFAULT_GROQ_MODEL : DEFAULT_GEMINI_MODEL);
    return { provider, apiKey, model };
  }

  async getInsight(
    professionalId: string,
    scope: InsightScope,
    options?: {
      month?: string;
      forceRefresh?: boolean;
      allowExternalAi?: boolean;
      now?: Date;
    },
  ): Promise<OperationalInsightResult> {
    const now = options?.now ?? new Date();
    const forceRefresh = options?.forceRefresh === true;
    const allowExternalAi = options?.allowExternalAi !== false;

    const professional = await this.prisma.professional.findUnique({
      where: { id: professionalId },
      select: {
        id: true,
        timezone: true,
        sessionDurationMinutes: true,
        bufferMinutes: true,
        minAdvanceHours: true,
        isBookingOpen: true,
        bookingOpenUntil: true,
        bookingWindowDays: true,
        defaultSessionPriceCents: true,
      },
    });
    if (!professional) {
      throw new InsightsValidationError('Profissional não encontrado.');
    }

    const zone = professional.timezone || this.env.TZ || DEFAULT_TIMEZONE;
    const computed =
      scope === 'today'
        ? await this.computeTodayBundle(professional, zone, now)
        : scope === 'finance'
          ? await this.computeFinanceBundle(professional, zone, options?.month, now)
          : await this.computeOccupancyBundle(professional, zone, now);

    const sanitizedMetrics = sanitizeMetricsForAi(scope, computed.rawMetrics);
    const metricsHash = computeCanonicalMetricsHash(scope, sanitizedMetrics);

    const cached = await this.findCachedRow(
      professionalId,
      scope,
      computed.periodKey,
    );

    const aiConfig = this.getEffectiveAiConfig();

    const shouldUpgradeSsrLocalToAi =
      allowExternalAi &&
      aiConfig.provider !== 'off' &&
      Boolean(aiConfig.apiKey) &&
      cached?.source === 'local' &&
      cached.lastAiAt === null;

    // 1. Exact metrics_hash cache hit -> zero external API calls AND zero manual quota consumed
    const unchangedAiCacheHit = Boolean(
      cached &&
        cached.metricsHash === metricsHash &&
        !shouldUpgradeSsrLocalToAi &&
        (!forceRefresh ||
          cached.source === 'ai' ||
          aiConfig.provider === 'off' ||
          !aiConfig.apiKey),
    );
    if (unchangedAiCacheHit && cached) {
      const generatedAtIso = cached.generatedAt.toISOString();
      return {
        scope,
        periodKey: computed.periodKey,
        headline: cached.headline,
        highlights: parseHighlightsArray(cached.highlightsJson),
        actions:
          computed.actions.length > 0
            ? computed.actions
            : parseActionsArray(cached.actionsJson),
        source: cached.source === 'ai' ? 'ai' : 'local',
        provider: cached.provider ?? null,
        generatedAt: generatedAtIso,
        generatedTimeLabel: DateTime.fromJSDate(cached.generatedAt, { zone }).toFormat(
          'HH:mm',
        ),
        cacheHit: true,
        ...(computed.occupancySummary
          ? { occupancySummary: computed.occupancySummary }
          : {}),
      };
    }

    // 2. Decide whether external AI may run (respecting 30-min cooldown unless forceRefresh)
    const cooldownActive = Boolean(
      !forceRefresh &&
        cached?.lastAiAt &&
        now.getTime() - cached.lastAiAt.getTime() < this.cooldownMs,
    );

    const canCallAi =
      allowExternalAi &&
      aiConfig.provider !== 'off' &&
      Boolean(aiConfig.apiKey) &&
      !cooldownActive;

    // Consume manual refresh rate limit ONLY when a real external AI call is about to run
    if (forceRefresh && canCallAi) {
      const rateCheck = this.manualRefreshLimiter.consume(
        `insights-refresh:${professionalId}`,
        now.getTime(),
      );
      if (!rateCheck.allowed) {
        throw new InsightsRateLimitError(rateCheck.retryAfterSeconds);
      }
    }

    let headline = computed.localCopy.headline;
    let highlights = computed.localCopy.highlights;
    let source: 'ai' | 'local' = 'local';
    let provider: string | null = null;
    let nextLastAiAt: Date | null = cached?.lastAiAt ?? null;

    if (canCallAi && aiConfig.provider !== 'off' && aiConfig.apiKey && aiConfig.model) {
      const aiOutcome = await this.requestExternalAiCopy({
        provider: aiConfig.provider,
        apiKey: aiConfig.apiKey,
        model: aiConfig.model,
        scope,
        sanitizedMetrics,
      });
      if (aiOutcome.copy) {
        headline = aiOutcome.copy.headline;
        highlights = aiOutcome.copy.highlights;
        source = 'ai';
        provider = aiConfig.provider;
        nextLastAiAt = now;
      } else if (aiOutcome.rateLimited) {
        // Back off for cooldown window if provider returned 429
        nextLastAiAt = now;
      }
    }

    await this.upsertCachedRow({
      professionalId,
      scope,
      periodKey: computed.periodKey,
      metricsHash,
      headline,
      highlights,
      actions: computed.actions,
      source,
      provider,
      generatedAt: now,
      lastAiAt: nextLastAiAt,
    });

    return {
      scope,
      periodKey: computed.periodKey,
      headline,
      highlights,
      actions: computed.actions,
      source,
      provider,
      generatedAt: now.toISOString(),
      generatedTimeLabel: DateTime.fromJSDate(now, { zone }).toFormat('HH:mm'),
      cacheHit: false,
      ...(computed.occupancySummary
        ? { occupancySummary: computed.occupancySummary }
        : {}),
    };
  }

  private async findCachedRow(
    professionalId: string,
    scope: InsightScope,
    periodKey: string,
  ) {
    const delegate = (
      this.prisma as unknown as {
        operationalInsightCache?: PrismaClient['operationalInsightCache'];
      }
    ).operationalInsightCache;
    if (!delegate || typeof delegate.findUnique !== 'function') {
      return null;
    }
    return delegate.findUnique({
      where: {
        professionalId_scope_periodKey: {
          professionalId,
          scope,
          periodKey,
        },
      },
    });
  }

  private async upsertCachedRow(params: {
    professionalId: string;
    scope: InsightScope;
    periodKey: string;
    metricsHash: string;
    headline: string;
    highlights: string[];
    actions: InsightActionChip[];
    source: 'ai' | 'local';
    provider: string | null;
    generatedAt: Date;
    lastAiAt: Date | null;
  }): Promise<void> {
    const delegate = (
      this.prisma as unknown as {
        operationalInsightCache?: PrismaClient['operationalInsightCache'];
      }
    ).operationalInsightCache;
    if (!delegate || typeof delegate.upsert !== 'function') {
      return;
    }
    await delegate.upsert({
      where: {
        professionalId_scope_periodKey: {
          professionalId: params.professionalId,
          scope: params.scope,
          periodKey: params.periodKey,
        },
      },
      create: {
        professionalId: params.professionalId,
        scope: params.scope,
        periodKey: params.periodKey,
        metricsHash: params.metricsHash,
        headline: params.headline,
        highlightsJson: params.highlights as unknown as Prisma.InputJsonValue,
        actionsJson: params.actions as unknown as Prisma.InputJsonValue,
        source: params.source,
        provider: params.provider,
        generatedAt: params.generatedAt,
        lastAiAt: params.lastAiAt,
      },
      update: {
        metricsHash: params.metricsHash,
        headline: params.headline,
        highlightsJson: params.highlights as unknown as Prisma.InputJsonValue,
        actionsJson: params.actions as unknown as Prisma.InputJsonValue,
        source: params.source,
        provider: params.provider,
        generatedAt: params.generatedAt,
        lastAiAt: params.lastAiAt,
      },
    });
  }

  /* ==================== 1. TODAY METRICS ==================== */
  private async computeTodayBundle(
    professional: {
      id: string;
      timezone: string;
      sessionDurationMinutes: number;
      bufferMinutes: number;
      minAdvanceHours: number;
      isBookingOpen: boolean;
      bookingOpenUntil: Date | null;
      bookingWindowDays: number;
      defaultSessionPriceCents: number | null;
    },
    zone: string,
    now: Date,
  ): Promise<{
    periodKey: string;
    rawMetrics: Record<string, unknown>;
    actions: InsightActionChip[];
    localCopy: { headline: string; highlights: string[] };
    occupancySummary?: undefined;
  }> {
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayIso = nowDt.toISODate()!;
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();
    const next7dEnd = nowDt.plus({ days: 7 }).endOf('day').toJSDate();
    const monthStart = nowDt.startOf('month').toJSDate();
    const monthEnd = nowDt.plus({ months: 1 }).startOf('month').toJSDate();
    const sevenDaysAgoDt = nowDt.minus({ days: 7 }).startOf('day');
    const sevenDaysAgoStart = sevenDaysAgoDt.toJSDate();
    const hour = nowDt.hour;
    const timeOfDay: 'manha' | 'tarde' | 'noite' =
      hour < 12 ? 'manha' : hour < 18 ? 'tarde' : 'noite';

    const [
      todayAppointments,
      pendingBookingRequestsCount,
      completedLast7d,
      rules,
      todayOverrides,
      todayBlockingItems,
      holidayDates,
      next7dUpcomingRaw,
      currentMonthApptsRaw,
    ] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { gte: todayStart, lt: todayEnd },
        },
        select: {
          id: true,
          patientId: true,
          startsAt: true,
          endsAt: true,
          status: true,
          modality: true,
          presenceConfirmedAt: true,
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.appointment.count({
        where: {
          professionalId: professional.id,
          status: AppointmentStatus.PENDING,
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: AppointmentStatus.COMPLETED,
          startsAt: { gte: sevenDaysAgoStart, lt: todayEnd },
        },
        select: {
          id: true,
          patientId: true,
          startsAt: true,
        },
      }),
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
        select: { dayOfWeek: true, startTime: true, endTime: true, isActive: true },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: dateOnlyIsoToUtcDate(todayIso),
        },
        select: { date: true, type: true, startTime: true, endTime: true },
      }),
      this.prisma.agendaItem.findMany({
        where: {
          professionalId: professional.id,
          blocksAvailability: true,
          startAt: { lt: todayEnd },
          endAt: { gt: todayStart },
        },
        select: { startAt: true, endAt: true },
      }),
      this.holidaysService.getHolidayDateSetForRange(
        todayIso,
        todayIso,
        professional.id,
      ),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
          startsAt: { gt: now, lt: next7dEnd },
        },
        select: {
          startsAt: true,
          status: true,
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { gte: monthStart, lt: monthEnd },
        },
        select: {
          startsAt: true,
          status: true,
          priceCents: true,
          paymentStatus: true,
          paymentMethod: true,
          patientPackageId: true,
          absenceBillingMode: true,
          patient: {
            select: {
              customSessionPriceCents: true,
              sessionFeeCents: true,
              scheduledFeeCents: true,
              scheduledFeeEffectiveDate: true,
            },
          },
        },
      }),
    ]);

    const activeToday = todayAppointments.filter(
      (a) =>
        a.status === AppointmentStatus.CONFIRMED ||
        a.status === AppointmentStatus.COMPLETED,
    );
    const pendingTodayCount = todayAppointments.filter(
      (a) => a.status === AppointmentStatus.PENDING && a.endsAt.getTime() > now.getTime(),
    ).length;

    const totalToday = activeToday.length;
    const onlineCount = activeToday.filter((a) => a.modality === 'ONLINE').length;
    const inPersonCount = activeToday.filter((a) => a.modality === 'IN_PERSON').length;
    const completedOrPastCount = activeToday.filter(
      (a) => a.status === AppointmentStatus.COMPLETED || a.endsAt.getTime() <= now.getTime(),
    ).length;
    const remainingActive = activeToday.filter(
      (a) => a.status !== AppointmentStatus.COMPLETED && a.endsAt.getTime() > now.getTime(),
    );
    const remainingCount = remainingActive.length;
    const remainingUnconfirmedCount = remainingActive.filter(
      (a) => a.presenceConfirmedAt === null,
    ).length;

    // First consultations today (unique patients with zero prior non-cancelled appointments)
    const todayPatientIds = Array.from(
      new Set(
        activeToday
          .map((a) => a.patientId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    let firstConsultationCount = 0;
    if (todayPatientIds.length > 0) {
      const priorRows = await this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          patientId: { in: todayPatientIds },
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { lt: todayStart },
        },
        select: { patientId: true },
        distinct: ['patientId'],
      });
      const returningSet = new Set(priorRows.map((r) => r.patientId));
      firstConsultationCount = todayPatientIds.filter((pid) => !returningSet.has(pid)).length;
    }

    // Pending evolutions in last 7 days (completed appointments without clinical evolution)
    let pendingEvolutionsLast7DaysCount = 0;
    if (completedLast7d.length > 0) {
      const completedIds = completedLast7d.map((a) => a.id);
      const completedPatientIds = Array.from(
        new Set(
          completedLast7d
            .map((a) => a.patientId)
            .filter((id): id is string => Boolean(id)),
        ),
      );
      const evos = await this.prisma.clinicalEvolution.findMany({
        where: {
          professionalId: professional.id,
          OR: [
            { appointmentId: { in: completedIds } },
            ...(completedPatientIds.length > 0
              ? [
                  {
                    patientId: { in: completedPatientIds },
                    sessionDate: {
                      gte: dateOnlyIsoToUtcDate(sevenDaysAgoDt.toISODate()!),
                      lte: dateOnlyIsoToUtcDate(todayIso),
                    },
                  },
                ]
              : []),
          ],
        },
        select: { appointmentId: true, patientId: true, sessionDate: true },
      });

      const evoByApptId = new Set<string>();
      const evoByPatientDate = new Set<string>();
      for (const evo of evos) {
        if (evo.appointmentId) evoByApptId.add(evo.appointmentId);
        evoByPatientDate.add(`${evo.patientId}|${toDateOnlyIso(evo.sessionDate)}`);
      }

      for (const appt of completedLast7d) {
        const apptDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate()!;
        if (
          !evoByApptId.has(appt.id) &&
          !evoByPatientDate.has(`${appt.patientId}|${apptDateIso}`)
        ) {
          pendingEvolutionsLast7DaysCount += 1;
        }
      }
    }

    // Longest consecutive session streak (gap <= 15 minutes counts as continuous block)
    let maxConsecutiveSessions = 0;
    let maxConsecutiveStart: string | null = null;
    let maxConsecutiveEnd: string | null = null;
    let maxConsecutiveIsUpcoming = false;

    if (activeToday.length > 0) {
      let streakStartIdx = 0;
      let bestStartIdx = 0;
      let bestLen = 1;

      for (let i = 1; i < activeToday.length; i += 1) {
        const prev = activeToday[i - 1]!;
        const curr = activeToday[i]!;
        const gapMinutes = (curr.startsAt.getTime() - prev.endsAt.getTime()) / 60_000;
        if (gapMinutes <= 15) {
          const curLen = i - streakStartIdx + 1;
          if (curLen > bestLen) {
            bestLen = curLen;
            bestStartIdx = streakStartIdx;
          }
        } else {
          streakStartIdx = i;
        }
      }

      maxConsecutiveSessions = bestLen;
      const firstInStreak = activeToday[bestStartIdx]!;
      const lastInStreak = activeToday[bestStartIdx + bestLen - 1]!;
      maxConsecutiveStart = DateTime.fromJSDate(firstInStreak.startsAt, { zone }).toFormat(
        'HH:mm',
      );
      maxConsecutiveEnd = DateTime.fromJSDate(lastInStreak.endsAt, { zone }).toFormat(
        'HH:mm',
      );
      maxConsecutiveIsUpcoming = lastInStreak.endsAt.getTime() > now.getTime();
    }

    // Next free slot/window today (for professional's own schedule awareness)
    const todaySlots = calculateSlotsForDate({
      professional: {
        timezone: zone,
        sessionDurationMinutes: professional.sessionDurationMinutes,
        bufferMinutes: professional.bufferMinutes,
        minAdvanceHours: 0,
        isBookingOpen: true,
        bookingOpenUntil: null,
        bookingWindowDays: 365,
      },
      rules,
      overrides: todayOverrides,
      appointments: todayAppointments.map((a) => ({
        startsAt: a.startsAt,
        endsAt: a.endsAt,
      })),
      externalBusyIntervals: todayBlockingItems.map((b) => ({
        startsAt: b.startAt,
        endsAt: b.endAt,
      })),
      holidayDates,
      dateIso: todayIso,
      now,
    });

    const freeSlotsRemainingToday = todaySlots.length;
    let nextFreeStartTime: string | null = null;
    let nextFreeWindow: string | null = null;
    if (todaySlots.length > 0) {
      const firstSlot = todaySlots[0]!;
      nextFreeStartTime = firstSlot.label;
      const endLabel = DateTime.fromJSDate(firstSlot.endsAt, { zone }).toFormat('HH:mm');
      nextFreeWindow = `${firstSlot.label}-${endLabel}`;
    }

    const next7dUpcoming = (next7dUpcomingRaw ?? []).filter(
      (a) =>
        (a.status === AppointmentStatus.CONFIRMED ||
          a.status === AppointmentStatus.PENDING) &&
        a.startsAt.getTime() > now.getTime(),
    );
    const proximas_sessoes_7d = next7dUpcoming.length;
    let proximo_atendimento_dia_semana: string | null = null;
    let proximo_atendimento_hora: string | null = null;
    if (next7dUpcoming.length > 0) {
      const nextDt = DateTime.fromJSDate(next7dUpcoming[0]!.startsAt, { zone });
      proximo_atendimento_dia_semana = WEEKDAY_NAMES_PT[nextDt.weekday] ?? null;
      proximo_atendimento_hora = nextDt.toFormat('HH:mm');
    }

    const sessoes_sem_valor_mes = (currentMonthApptsRaw ?? []).filter((a) => {
      if (
        a.patientPackageId ||
        a.paymentMethod === 'PACKAGE' ||
        (a.paymentStatus || 'PENDING') === 'EXEMPT' ||
        (a.status === AppointmentStatus.NO_SHOW &&
          a.absenceBillingMode === 'excused' &&
          (a.paymentStatus || 'PENDING') !== 'PAID')
      ) {
        return false;
      }
      const apptDateIso = a.startsAt
        ? DateTime.fromJSDate(a.startsAt, { zone }).toISODate()
        : null;
      const effectivePrice =
        a.priceCents ??
        resolveEffectiveSessionFeeCents(
          a.patient ?? null,
          professional.defaultSessionPriceCents,
          apptDateIso,
        ) ??
        0;
      return effectivePrice <= 0;
    }).length;

    const rawMetrics = {
      periodKey: todayIso,
      currentHour: hour,
      currentTime: nowDt.toFormat('HH:mm'),
      timeOfDay,
      totalToday,
      completedOrPastCount,
      remainingCount,
      onlineCount,
      inPersonCount,
      remainingUnconfirmedCount,
      pendingTodayCount,
      firstConsultationCount,
      maxConsecutiveSessions,
      maxConsecutiveStart,
      maxConsecutiveEnd,
      maxConsecutiveIsUpcoming,
      nextFreeWindow,
      nextFreeStartTime,
      freeSlotsRemainingToday,
      pendingBookingRequestsCount,
      pendingEvolutionsLast7DaysCount,
      proximas_sessoes_7d,
      proximo_atendimento_dia_semana,
      proximo_atendimento_hora,
      evolucoes_pendentes_7d: pendingEvolutionsLast7DaysCount,
      sessoes_sem_valor_mes,
    };

    const actions: InsightActionChip[] = [];
    if (remainingUnconfirmedCount > 0) {
      actions.push({
        id: 'focus-unconfirmed',
        label:
          remainingUnconfirmedCount === 1
            ? '1 sem confirmação'
            : `${remainingUnconfirmedCount} sem confirmação`,
        action: 'focus-unconfirmed',
        count: remainingUnconfirmedCount,
      });
    }
    if (pendingBookingRequestsCount > 0) {
      actions.push({
        id: 'open-requests',
        label:
          pendingBookingRequestsCount === 1
            ? '1 pedido aguardando'
            : `${pendingBookingRequestsCount} pedidos aguardando`,
        action: 'open-tab',
        target: 'requests',
        count: pendingBookingRequestsCount,
      });
    }
    if (pendingEvolutionsLast7DaysCount > 0) {
      actions.push({
        id: 'open-pending-evolutions',
        label:
          pendingEvolutionsLast7DaysCount === 1
            ? '1 evolução pendente'
            : `${pendingEvolutionsLast7DaysCount} evoluções pendentes`,
        action: 'open-pending-evolutions',
        target: 'patients',
        count: pendingEvolutionsLast7DaysCount,
      });
    }
    if (sessoes_sem_valor_mes > 0 && actions.length < 4) {
      actions.push({
        id: 'open-finance-unpriced',
        label:
          sessoes_sem_valor_mes === 1
            ? '1 sessão sem valor'
            : `${sessoes_sem_valor_mes} sessões sem valor`,
        action: 'finance-filter',
        target: 'UNPRICED',
        count: sessoes_sem_valor_mes,
      });
    }

    const localCopy = this.buildLocalTodayCopy(rawMetrics);
    return {
      periodKey: todayIso,
      rawMetrics,
      actions,
      localCopy,
    };
  }

  private buildLocalTodayCopy(m: {
    timeOfDay: 'manha' | 'tarde' | 'noite';
    totalToday: number;
    completedOrPastCount: number;
    remainingCount: number;
    onlineCount: number;
    inPersonCount: number;
    remainingUnconfirmedCount: number;
    firstConsultationCount: number;
    maxConsecutiveSessions: number;
    maxConsecutiveStart: string | null;
    maxConsecutiveEnd: string | null;
    maxConsecutiveIsUpcoming: boolean;
    nextFreeWindow: string | null;
    freeSlotsRemainingToday: number;
    pendingBookingRequestsCount: number;
    pendingEvolutionsLast7DaysCount: number;
    proximas_sessoes_7d: number;
    proximo_atendimento_dia_semana: string | null;
    proximo_atendimento_hora: string | null;
    evolucoes_pendentes_7d: number;
    sessoes_sem_valor_mes: number;
  }): { headline: string; highlights: string[] } {
    let headline: string;
    if (m.totalToday === 0) {
      if (
        m.proximas_sessoes_7d > 0 &&
        m.proximo_atendimento_dia_semana &&
        m.proximo_atendimento_hora
      ) {
        const weekWord =
          m.proximas_sessoes_7d === 1
            ? '1 prevista nos próximos 7 dias'
            : `${m.proximas_sessoes_7d} previstas nos próximos 7 dias`;
        headline = `Hoje está livre para organização clínica — sua próxima sessão é ${m.proximo_atendimento_dia_semana} às ${m.proximo_atendimento_hora} (${weekWord}).`;
      } else if (m.pendingBookingRequestsCount > 0) {
        headline = `Dia sem sessões marcadas, com ${m.pendingBookingRequestsCount} ${m.pendingBookingRequestsCount === 1 ? 'pedido aguardando aprovação' : 'pedidos aguardando aprovação'}.`;
      } else if (m.pendingEvolutionsLast7DaysCount > 0) {
        headline = `Dia livre para colocar ${m.pendingEvolutionsLast7DaysCount} ${m.pendingEvolutionsLast7DaysCount === 1 ? 'evolução pendente' : 'evoluções pendentes'} em dia.`;
      } else {
        headline = 'Dia livre na agenda, com prontuário e operação sem pendências imediatas.';
      }
    } else if (m.remainingCount === 0) {
      const doneWord = m.totalToday === 1 ? 'sessão concluída' : 'sessões concluídas';
      if (m.pendingEvolutionsLast7DaysCount > 0) {
        headline = `${m.totalToday} ${doneWord} hoje; restam ${m.pendingEvolutionsLast7DaysCount} ${m.pendingEvolutionsLast7DaysCount === 1 ? 'evolução pendente' : 'evoluções pendentes'} nos últimos 7 dias.`;
      } else {
        headline = `Atendimentos de hoje encerrados (${m.totalToday} ${m.totalToday === 1 ? 'sessão' : 'sessões'}) e prontuário em dia.`;
      }
    } else {
      const remLabel =
        m.remainingCount === 1
          ? 'falta 1 sessão'
          : `restam ${m.remainingCount} sessões`;
      const parts: string[] = [
        `${m.totalToday} ${m.totalToday === 1 ? 'sessão hoje' : 'sessões hoje'} (${remLabel} ainda)`,
      ];
      if (m.remainingUnconfirmedCount > 0) {
        parts.push(`${m.remainingUnconfirmedCount} sem confirmação de presença`);
      } else if (
        m.maxConsecutiveSessions >= 3 &&
        m.maxConsecutiveStart &&
        m.maxConsecutiveEnd &&
        m.maxConsecutiveIsUpcoming
      ) {
        parts.push(
          `bloco contínuo de ${m.maxConsecutiveSessions} sessões (${m.maxConsecutiveStart}–${m.maxConsecutiveEnd})`,
        );
      } else if (m.nextFreeWindow) {
        parts.push(`próxima janela livre às ${m.nextFreeWindow.slice(0, 5)}`);
      }
      headline = `${parts.join(', ')}.`;
    }

    const highlights: string[] = [];
    if (m.totalToday > 0) {
      const modParts: string[] = [];
      if (m.onlineCount > 0) modParts.push(`${m.onlineCount} online`);
      if (m.inPersonCount > 0) modParts.push(`${m.inPersonCount} presencial`);
      const firstSuffix =
        m.firstConsultationCount > 0
          ? `, incluindo ${m.firstConsultationCount} ${m.firstConsultationCount === 1 ? 'primeira consulta' : 'primeiras consultas'}`
          : '';
      highlights.push(`Formato de hoje: ${modParts.join(' e ')}${firstSuffix}.`);
    }

    if (m.maxConsecutiveSessions >= 3 && m.maxConsecutiveStart && m.maxConsecutiveEnd) {
      highlights.push(
        `Ritmo intenso: ${m.maxConsecutiveSessions} sessões seguidas entre ${m.maxConsecutiveStart} e ${m.maxConsecutiveEnd}.`,
      );
    } else if (m.totalToday === 0 && m.freeSlotsRemainingToday > 0 && m.nextFreeWindow) {
      highlights.push(
        `${m.freeSlotsRemainingToday} ${m.freeSlotsRemainingToday === 1 ? 'horário aberto' : 'horários abertos'} hoje a partir das ${m.nextFreeWindow.slice(0, 5)} para encaixes.`,
      );
    }

    if (m.pendingEvolutionsLast7DaysCount > 0) {
      highlights.push(
        `${m.pendingEvolutionsLast7DaysCount} ${m.pendingEvolutionsLast7DaysCount === 1 ? 'sessão concluída nos últimos 7 dias está' : 'sessões concluídas nos últimos 7 dias estão'} sem evolução registrada.`,
      );
    }

    if (m.sessoes_sem_valor_mes > 0) {
      highlights.push(
        `${m.sessoes_sem_valor_mes} ${m.sessoes_sem_valor_mes === 1 ? 'consulta do mês ainda está' : 'consultas do mês ainda estão'} sem valor informado no financeiro.`,
      );
    }

    if (m.pendingBookingRequestsCount > 0) {
      highlights.push(
        `${m.pendingBookingRequestsCount} ${m.pendingBookingRequestsCount === 1 ? 'pedido de agendamento aguarda' : 'pedidos de agendamento aguardam'} aprovação na caixa de entrada.`,
      );
    }

    if (highlights.length === 0) {
      if (m.proximas_sessoes_7d > 0) {
        highlights.push(
          `Semana organizada com ${m.proximas_sessoes_7d} ${m.proximas_sessoes_7d === 1 ? 'atendimento confirmado' : 'atendimentos previstos'} nos próximos 7 dias.`,
        );
      } else {
        highlights.push('Prontuário em dia e nenhum pedido aguardando retorno.');
      }
    }

    return { headline, highlights: highlights.slice(0, 3) };
  }

  /* ==================== 2. FINANCE METRICS ==================== */
  private async computeFinanceBundle(
    professional: {
      id: string;
      timezone: string;
      defaultSessionPriceCents: number | null;
    },
    zone: string,
    monthParam: string | undefined,
    now: Date,
  ): Promise<{
    periodKey: string;
    rawMetrics: Record<string, unknown>;
    actions: InsightActionChip[];
    localCopy: { headline: string; highlights: string[] };
    occupancySummary?: undefined;
  }> {
    const nowDt = DateTime.fromJSDate(now, { zone });
    const monthIso = monthParam || nowDt.toFormat('yyyy-MM');
    if (!/^\d{4}-\d{2}$/.test(monthIso)) {
      throw new InsightsValidationError('Mês inválido. Use o formato YYYY-MM.');
    }
    const monthDt = DateTime.fromFormat(monthIso, 'yyyy-MM', { zone }).startOf('month');
    if (!monthDt.isValid) {
      throw new InsightsValidationError('Mês inválido. Use o formato YYYY-MM.');
    }

    const prevMonthDt = monthDt.minus({ months: 1 });
    const prevMonthStart = prevMonthDt.toJSDate();
    const monthStart = monthDt.toJSDate();
    const monthEnd = monthDt.plus({ months: 1 }).toJSDate();
    const isCurrentMonth = monthIso === nowDt.toFormat('yyyy-MM');

    const rows = await this.prisma.appointment.findMany({
      where: {
        professionalId: professional.id,
        status: { not: AppointmentStatus.CANCELLED },
        startsAt: { gte: prevMonthStart, lt: monthEnd },
      },
      select: {
        startsAt: true,
        endsAt: true,
        status: true,
        priceCents: true,
        paymentStatus: true,
        paymentMethod: true,
        patientPackageId: true,
        absenceBillingMode: true,
        patient: {
          select: {
            customSessionPriceCents: true,
            sessionFeeCents: true,
            scheduledFeeCents: true,
            scheduledFeeEffectiveDate: true,
          },
        },
      },
    });

    const monthStartMs = monthStart.getTime();
    const comparisonDayOfMonth = isCurrentMonth ? nowDt.day : null;
    const currCutoffMs = isCurrentMonth
      ? monthDt.plus({ days: nowDt.day }).toMillis()
      : monthEnd.getTime();
    const prevCutoffMs = isCurrentMonth
      ? prevMonthDt
          .plus({ days: Math.min(nowDt.day, prevMonthDt.daysInMonth ?? 28) })
          .toMillis()
      : monthStartMs;

    let receivedCents = 0;
    let pendingCents = 0;
    let overdueCents = 0;
    let overdueCount = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let totalBillableCount = 0;
    let totalBillableCents = 0;
    let sessoes_mes_total = 0;
    let sessoes_sem_valor_mes = 0;
    let sessoes_sem_valor_pagas = 0;
    let sessoes_sem_valor_atrasadas = 0;
    let sessoes_sem_valor_pendentes = 0;

    let currentComparisonReceivedCents = 0;
    let previousComparisonReceivedCents = 0;
    let currentComparisonBilledCents = 0;
    let previousComparisonBilledCents = 0;

    for (const appt of rows) {
      if (appt.patientPackageId || appt.paymentMethod === 'PACKAGE') {
        if (appt.startsAt.getTime() >= monthStartMs) {
          sessoes_mes_total += 1;
        }
        continue;
      }
      const apptDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate();
      const effectivePrice =
        appt.priceCents ??
        resolveEffectiveSessionFeeCents(
          appt.patient ?? null,
          professional.defaultSessionPriceCents,
          apptDateIso,
        ) ??
        0;
      const isExcusedAbsence =
        appt.status === AppointmentStatus.NO_SHOW &&
        appt.absenceBillingMode === 'excused' &&
        appt.paymentStatus !== 'PAID';
      const payStatus = isExcusedAbsence
        ? 'EXEMPT'
        : appt.paymentStatus || 'PENDING';
      const startMs = appt.startsAt.getTime();

      if (startMs >= monthStartMs) {
        sessoes_mes_total += 1;
        const isOverdue =
          payStatus === 'PENDING' &&
          (appt.status === AppointmentStatus.COMPLETED ||
            appt.endsAt.getTime() < now.getTime());

        if (payStatus !== 'EXEMPT') {
          if (effectivePrice > 0) {
            totalBillableCount += 1;
            totalBillableCents += effectivePrice;
          } else {
            sessoes_sem_valor_mes += 1;
            if (payStatus === 'PAID') {
              sessoes_sem_valor_pagas += 1;
            } else if (isOverdue) {
              sessoes_sem_valor_atrasadas += 1;
            } else {
              sessoes_sem_valor_pendentes += 1;
            }
          }
        }
        if (payStatus === 'PAID') {
          receivedCents += effectivePrice;
          paidCount += 1;
        } else if (payStatus === 'PENDING') {
          pendingCents += effectivePrice;
          pendingCount += 1;
          if (isOverdue && effectivePrice > 0) {
            overdueCents += effectivePrice;
            overdueCount += 1;
          }
        }

        if (startMs < currCutoffMs) {
          if (payStatus === 'PAID') {
            currentComparisonReceivedCents += effectivePrice;
            currentComparisonBilledCents += effectivePrice;
          } else if (payStatus === 'PENDING') {
            currentComparisonBilledCents += effectivePrice;
          }
        }
      } else if (startMs < prevCutoffMs) {
        if (payStatus === 'PAID') {
          previousComparisonReceivedCents += effectivePrice;
          previousComparisonBilledCents += effectivePrice;
        } else if (payStatus === 'PENDING') {
          previousComparisonBilledCents += effectivePrice;
        }
      }
    }

    const averageTicketCents =
      totalBillableCount > 0 ? Math.round(totalBillableCents / totalBillableCount) : 0;
    const projectedTotalCents = receivedCents + pendingCents;

    const receivedDeltaPct =
      previousComparisonReceivedCents > 0
        ? Math.round(
            ((currentComparisonReceivedCents - previousComparisonReceivedCents) /
              previousComparisonReceivedCents) *
              100,
          )
        : null;
    const billedDeltaPct =
      previousComparisonBilledCents > 0
        ? Math.round(
            ((currentComparisonBilledCents - previousComparisonBilledCents) /
              previousComparisonBilledCents) *
              100,
          )
        : null;

    const rawMetrics = {
      periodKey: monthIso,
      isCurrentMonth,
      comparisonMode: isCurrentMonth ? 'mtd' : 'full_month',
      comparisonDayOfMonth,
      receivedCents,
      pendingCents,
      overdueCents,
      overdueCount,
      paidCount,
      pendingCount,
      totalBillableCount,
      sessoes_mes_total,
      sessoes_sem_valor_mes,
      sessoes_sem_valor_pagas,
      sessoes_sem_valor_atrasadas,
      sessoes_sem_valor_pendentes,
      averageTicketCents,
      projectedTotalCents,
      currentComparisonReceivedCents,
      previousComparisonReceivedCents,
      receivedDeltaPct,
      currentComparisonBilledCents,
      previousComparisonBilledCents,
      billedDeltaPct,
    };

    const actions: InsightActionChip[] = [];
    if (sessoes_sem_valor_mes > 0) {
      actions.push({
        id: 'finance-missing-price',
        label: 'Filtrar sem valor',
        action: 'finance-filter',
        target: 'UNPRICED',
        count: sessoes_sem_valor_mes,
      });
      actions.push({
        id: 'finance-set-default-price',
        label: 'Definir valor padrão',
        action: 'open-settings-pane',
        target: 'finance',
      });
    }
    if (overdueCount > 0) {
      actions.push({
        id: 'finance-overdue',
        label: 'Ver em atraso',
        action: 'finance-filter',
        target: 'OVERDUE',
        count: overdueCount,
      });
    } else if (pendingCents > 0 && sessoes_sem_valor_mes === 0) {
      actions.push({
        id: 'finance-pending',
        label: 'Ver a receber',
        action: 'finance-filter',
        target: 'PENDING',
        count: pendingCount,
      });
    }

    const localCopy = this.buildLocalFinanceCopy(rawMetrics);
    return {
      periodKey: monthIso,
      rawMetrics,
      actions,
      localCopy,
    };
  }

  private buildLocalFinanceCopy(m: {
    isCurrentMonth: boolean;
    comparisonDayOfMonth: number | null;
    receivedCents: number;
    pendingCents: number;
    overdueCents: number;
    overdueCount: number;
    paidCount: number;
    totalBillableCount: number;
    sessoes_mes_total: number;
    sessoes_sem_valor_mes: number;
    sessoes_sem_valor_pagas: number;
    sessoes_sem_valor_atrasadas: number;
    sessoes_sem_valor_pendentes: number;
    averageTicketCents: number;
    projectedTotalCents: number;
    receivedDeltaPct: number | null;
    billedDeltaPct: number | null;
  }): { headline: string; highlights: string[] } {
    if (m.projectedTotalCents === 0 && m.sessoes_sem_valor_mes > 0) {
      const parts: string[] = [];
      if (m.sessoes_sem_valor_pagas > 0) {
        parts.push(
          `${m.sessoes_sem_valor_pagas} já ${m.sessoes_sem_valor_pagas === 1 ? 'paga' : 'pagas'}`,
        );
      }
      if (m.sessoes_sem_valor_atrasadas > 0) {
        parts.push(`${m.sessoes_sem_valor_atrasadas} em atraso`);
      }
      if (m.sessoes_sem_valor_pendentes > 0) {
        parts.push(
          `${m.sessoes_sem_valor_pendentes} ${m.sessoes_sem_valor_pendentes === 1 ? 'futura' : 'futuras'}`,
        );
      }
      const detail = parts.length > 0 ? ` (${formatListPtBr(parts)})` : '';
      return {
        headline: `O caixa do mês aparece zerado porque ${m.sessoes_sem_valor_mes} ${m.sessoes_sem_valor_mes === 1 ? 'sessão ainda está sem valor informado' : 'sessões ainda estão sem valor informado'}${detail}.`,
        highlights: [
          'Defina o valor padrão da sessão em Configurações para preencher automaticamente as próximas consultas.',
          'Atualize os valores nas linhas abaixo para liberar o cálculo de ticket médio, projeção e recebimentos.',
        ],
      };
    }

    if (m.projectedTotalCents === 0 && m.totalBillableCount === 0) {
      return {
        headline: 'Ainda não há sessões faturáveis registradas neste mês.',
        highlights: [
          'Configure seu valor padrão de sessão para que cada novo agendamento entre automaticamente na projeção.',
        ],
      };
    }

    const projStr = formatBrlFromCents(m.projectedTotalCents);
    let headline: string;
    if (m.sessoes_sem_valor_mes > 0) {
      headline = `Projeção parcial de ${projStr}, mas ${m.sessoes_sem_valor_mes} ${m.sessoes_sem_valor_mes === 1 ? 'sessão está sem valor definido' : 'sessões estão sem valor definido'} neste mês.`;
    } else if (m.overdueCount > 0) {
      headline = `Fechamento projetado em ${projStr}, com atenção para ${m.overdueCount} ${m.overdueCount === 1 ? 'sessão já realizada sem baixa' : 'sessões já realizadas sem baixa'}.`;
    } else if (m.pendingCents > 0) {
      headline = `Nenhuma sessão em atraso neste mês; fechamento projetado em ${projStr} com valores futuros em aberto.`;
    } else {
      headline = `Caixa integralmente quitado neste período nas ${m.paidCount} ${m.paidCount === 1 ? 'sessão faturada' : 'sessões faturadas'}.`;
    }

    const highlights: string[] = [];
    if (m.receivedDeltaPct !== null) {
      const sign = m.receivedDeltaPct > 0 ? '+' : '';
      const scopeTxt =
        m.isCurrentMonth && m.comparisonDayOfMonth
          ? `até o dia ${m.comparisonDayOfMonth} frente ao mesmo período do mês anterior`
          : 'frente ao mês anterior completo';
      highlights.push(`Ritmo de recebimento: ${sign}${m.receivedDeltaPct}% ${scopeTxt}.`);
    } else if (m.billedDeltaPct !== null) {
      const sign = m.billedDeltaPct > 0 ? '+' : '';
      const scopeTxt =
        m.isCurrentMonth && m.comparisonDayOfMonth
          ? `nos primeiros ${m.comparisonDayOfMonth} dias frente ao mês anterior`
          : 'na comparação com o mês anterior';
      highlights.push(`Volume faturado: ${sign}${m.billedDeltaPct}% ${scopeTxt}.`);
    }

    if (m.averageTicketCents > 0) {
      highlights.push(
        `Ticket médio de ${formatBrlFromCents(m.averageTicketCents)} considerando ${m.totalBillableCount} ${m.totalBillableCount === 1 ? 'sessão com valor' : 'sessões com valor'}.`,
      );
    }

    if (m.sessoes_sem_valor_mes > 0) {
      highlights.push(
        `Há ${m.sessoes_sem_valor_mes} ${m.sessoes_sem_valor_mes === 1 ? 'sessão sem preço' : 'sessões sem preço'} subestimando a projeção real do mês.`,
      );
    } else if (m.overdueCount > 0) {
      highlights.push(
        `Priorize cobrança via Pix nas ${m.overdueCount} ${m.overdueCount === 1 ? 'sessão vencida' : 'sessões vencidas'} para reduzir inadimplência.`,
      );
    } else if (highlights.length === 0) {
      highlights.push('Sem comparativo no mês anterior para este mesmo intervalo.');
    }

    return { headline, highlights: highlights.slice(0, 3) };
  }

  /* ==================== 3. OCCUPANCY METRICS ==================== */
  private async computeOccupancyBundle(
    professional: {
      id: string;
      timezone: string;
      sessionDurationMinutes: number;
      bufferMinutes: number;
      minAdvanceHours: number;
      isBookingOpen: boolean;
      bookingOpenUntil: Date | null;
      bookingWindowDays: number;
    },
    zone: string,
    now: Date,
  ): Promise<{
    periodKey: string;
    rawMetrics: Record<string, unknown>;
    actions: InsightActionChip[];
    localCopy: { headline: string; highlights: string[] };
    occupancySummary: InsightOccupancySummary;
  }> {
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayDt = nowDt.startOf('day');
    const todayIso = todayDt.toISODate()!;
    const periodKey = `next7d-${todayIso}`;
    const next7Start = todayDt.toJSDate();
    const next7EndDt = todayDt.plus({ days: 7 });
    const next7End = next7EndDt.toJSDate();
    const last30Start = nowDt.minus({ days: 30 }).toJSDate();

    const holidayDates = await this.holidaysService.getHolidayDateSetForRange(
      todayIso,
      next7EndDt.minus({ days: 1 }).toISODate()!,
      professional.id,
    );

    const [rules, overrides, next7Appts, next7Blocks, last30Appts] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
        select: { dayOfWeek: true, startTime: true, endTime: true, isActive: true },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: {
            gte: dateOnlyIsoToUtcDate(todayIso),
            lt: dateOnlyIsoToUtcDate(next7EndDt.toISODate()!),
          },
        },
        select: { date: true, type: true, startTime: true, endTime: true },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { gte: next7Start, lt: next7End },
        },
        select: { startsAt: true, endsAt: true, status: true },
      }),
      this.prisma.agendaItem.findMany({
        where: {
          professionalId: professional.id,
          blocksAvailability: true,
          startAt: { lt: next7End },
          endAt: { gt: next7Start },
        },
        select: { startAt: true, endAt: true },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          startsAt: { gte: last30Start, lte: now },
        },
        select: { startsAt: true, status: true },
      }),
    ]);

    const stepMinutes = Math.max(
      15,
      professional.sessionDurationMinutes + Math.max(0, professional.bufferMinutes || 0),
    );

    let totalConfiguredMinutes = 0;
    let totalBookedMinutes = 0;
    let freeSlotsNext7d = 0;
    let totalSlotsCapacityNext7d = 0;
    let configuredDaysCount = 0;

    const dayStats: Array<{
      weekdayNum: number;
      weekday: string;
      configuredMinutes: number;
      bookedMinutes: number;
      pct: number;
    }> = [];

    for (let offset = 0; offset < 7; offset += 1) {
      const dayDt = todayDt.plus({ days: offset });
      const dateIso = dayDt.toISODate()!;
      const dayStartMs = dayDt.toMillis();
      const dayEndMs = dayDt.plus({ days: 1 }).toMillis();
      const weekday = dayDt.weekday;

      let openIntervals: MinuteInterval[] = rules
        .filter((r) => r.isActive && r.dayOfWeek === weekday)
        .map((r) => ({
          start: timeToMinutes(r.startTime),
          end: timeToMinutes(r.endTime),
        }));

      const dayOverrides = overrides.filter((o) => toDateOnlyIso(o.date) === dateIso);
      const isHoliday = holidayDates.has(dateIso);
      if (isHoliday) {
        const hasAnyOpen = dayOverrides.some((o) => o.type === AvailabilityOverrideType.OPEN);
        if (!hasAnyOpen) {
          openIntervals = [];
        } else {
          const hasFullOpen = dayOverrides.some(
            (o) =>
              o.type === AvailabilityOverrideType.OPEN &&
              o.startTime === null &&
              o.endTime === null,
          );
          if (!hasFullOpen) {
            openIntervals = [];
          }
        }
      }

      for (const o of dayOverrides) {
        if (o.type === AvailabilityOverrideType.OPEN && o.startTime && o.endTime) {
          openIntervals.push({
            start: timeToMinutes(o.startTime),
            end: timeToMinutes(o.endTime),
          });
        }
      }
      openIntervals = coalesceIntervals(openIntervals);

      for (const o of dayOverrides) {
        if (o.type === AvailabilityOverrideType.BLOCK) {
          if (o.startTime === null && o.endTime === null) {
            openIntervals = [];
          } else if (o.startTime && o.endTime) {
            openIntervals = subtractInterval(openIntervals, {
              start: timeToMinutes(o.startTime),
              end: timeToMinutes(o.endTime),
            });
          }
        }
      }
      openIntervals = coalesceIntervals(openIntervals);

      const configuredMinutes = openIntervals.reduce(
        (acc, it) => acc + Math.max(0, it.end - it.start),
        0,
      );

      let dayCapacitySlots = 0;
      for (const it of openIntervals) {
        for (
          let cur = it.start;
          cur + professional.sessionDurationMinutes <= it.end;
          cur += stepMinutes
        ) {
          dayCapacitySlots += 1;
        }
      }
      totalSlotsCapacityNext7d += dayCapacitySlots;

      const dayAppts = next7Appts.filter(
        (a) => a.startsAt.getTime() < dayEndMs && a.endsAt.getTime() > dayStartMs,
      );
      const dayBlocks = next7Blocks.filter(
        (b) => b.startAt.getTime() < dayEndMs && b.endAt.getTime() > dayStartMs,
      );

      const dayBookedMinutesRaw = dayAppts.reduce((acc, a) => {
        const s = Math.max(dayStartMs, a.startsAt.getTime());
        const e = Math.min(dayEndMs, a.endsAt.getTime());
        return acc + Math.max(0, Math.round((e - s) / 60_000));
      }, 0);

      const daySlots = calculateSlotsForDate({
        professional: {
          timezone: zone,
          sessionDurationMinutes: professional.sessionDurationMinutes,
          bufferMinutes: professional.bufferMinutes,
          minAdvanceHours: 0,
          isBookingOpen: true,
          bookingOpenUntil: null,
          bookingWindowDays: 365,
        },
        rules,
        overrides: dayOverrides,
        appointments: dayAppts.map((a) => ({
          startsAt: a.startsAt,
          endsAt: a.endsAt,
        })),
        externalBusyIntervals: dayBlocks.map((b) => ({
          startsAt: b.startAt,
          endsAt: b.endAt,
        })),
        holidayDates,
        dateIso,
        now,
      });

      freeSlotsNext7d += daySlots.length;
      totalConfiguredMinutes += configuredMinutes;
      totalBookedMinutes += dayBookedMinutesRaw;

      if (configuredMinutes > 0) {
        configuredDaysCount += 1;
        const pct = Math.min(
          100,
          Math.round((dayBookedMinutesRaw / configuredMinutes) * 100),
        );
        dayStats.push({
          weekdayNum: weekday,
          weekday: WEEKDAY_NAMES_PT[weekday] ?? 'segunda-feira',
          configuredMinutes,
          bookedMinutes: dayBookedMinutesRaw,
          pct,
        });
      }
    }

    const configuredHours = Math.round((totalConfiguredMinutes / 60) * 10) / 10;
    const bookedHours = Math.round((totalBookedMinutes / 60) * 10) / 10;
    const occupancyPct =
      totalConfiguredMinutes > 0
        ? Math.min(100, Math.round((totalBookedMinutes / totalConfiguredMinutes) * 100))
        : 0;

    let busiestWeekday: string | null = null;
    let busiestWeekdayPct: number | null = null;
    let quietestWeekday: string | null = null;
    let quietestWeekdayNum: number | null = null;
    let quietestWeekdayPct: number | null = null;

    if (dayStats.length > 0) {
      const sortedDesc = [...dayStats].sort(
        (a, b) => b.pct - a.pct || b.bookedMinutes - a.bookedMinutes,
      );
      busiestWeekday = sortedDesc[0]!.weekday;
      busiestWeekdayPct = sortedDesc[0]!.pct;

      const sortedAsc = [...dayStats].sort(
        (a, b) => a.pct - b.pct || b.configuredMinutes - a.configuredMinutes,
      );
      const quietCandidate =
        sortedAsc.find((d) => d.weekday !== busiestWeekday) ?? sortedAsc[0]!;
      quietestWeekday = quietCandidate.weekday;
      quietestWeekdayNum = quietCandidate.weekdayNum;
      quietestWeekdayPct = quietCandidate.pct;
    }

    // Last 30 days no-show / cancellation rate by shift
    const shiftTotals = {
      manha: { total: 0, absent: 0 },
      tarde: { total: 0, absent: 0 },
      noite: { total: 0, absent: 0 },
    };
    let last30dAbsenceCount = 0;
    for (const appt of last30Appts) {
      const h = DateTime.fromJSDate(appt.startsAt, { zone }).hour;
      const shift: 'manha' | 'tarde' | 'noite' =
        h < 12 ? 'manha' : h < 18 ? 'tarde' : 'noite';
      shiftTotals[shift].total += 1;
      if (
        appt.status === AppointmentStatus.NO_SHOW ||
        appt.status === AppointmentStatus.CANCELLED
      ) {
        shiftTotals[shift].absent += 1;
        last30dAbsenceCount += 1;
      }
    }

    const last30dTotalAppointments = last30Appts.length;
    const overallAbsencePct =
      last30dTotalAppointments > 0
        ? Math.round((last30dAbsenceCount / last30dTotalAppointments) * 100)
        : 0;

    const pctOrNull = (s: { total: number; absent: number }): number | null =>
      s.total > 0 ? Math.round((s.absent / s.total) * 100) : null;

    const morningAbsencePct = pctOrNull(shiftTotals.manha);
    const afternoonAbsencePct = pctOrNull(shiftTotals.tarde);
    const eveningAbsencePct = pctOrNull(shiftTotals.noite);

    let worstAbsenceShift: 'manha' | 'tarde' | 'noite' | null = null;
    let worstAbsenceRate = 0;
    (['manha', 'tarde', 'noite'] as const).forEach((shift) => {
      const pct = pctOrNull(shiftTotals[shift]);
      if (pct !== null && pct > worstAbsenceRate) {
        worstAbsenceRate = pct;
        worstAbsenceShift = shift;
      }
    });

    const horas_livres_7d = Math.max(
      0,
      Math.round((configuredHours - bookedHours) * 10) / 10,
    );

    const rawMetrics = {
      periodKey,
      isBookingOpen: professional.isBookingOpen,
      configuredDaysCount,
      configuredHours,
      bookedHours,
      horas_livres_7d,
      occupancyPct,
      freeSlotsNext7d,
      totalSlotsCapacityNext7d,
      busiestWeekday,
      busiestWeekdayPct,
      quietestWeekday,
      quietestWeekdayPct,
      last30dTotalAppointments,
      last30dAbsenceCount,
      sessoes_30d_total: last30dTotalAppointments,
      ausencias_30d_qtd: last30dAbsenceCount,
      overallAbsencePct,
      morningAbsencePct,
      afternoonAbsencePct,
      eveningAbsencePct,
      manha_ausencias_qtd: shiftTotals.manha.absent,
      manha_total_30d: shiftTotals.manha.total,
      tarde_ausencias_qtd: shiftTotals.tarde.absent,
      tarde_total_30d: shiftTotals.tarde.total,
      noite_ausencias_qtd: shiftTotals.noite.absent,
      noite_total_30d: shiftTotals.noite.total,
      worstAbsenceShift,
    };

    const occupancySummary: InsightOccupancySummary = {
      occupancyPct,
      configuredHours,
      bookedHours,
      freeSlotsNext7d,
      busiestWeekday,
      busiestWeekdayPct,
      quietestWeekday,
      quietestWeekdayPct,
      overallAbsencePct,
      worstAbsenceShift,
    };

    const actions: InsightActionChip[] = [];
    if (configuredDaysCount === 0 || configuredHours === 0) {
      actions.push({
        id: 'occ-activate-schedule',
        label: 'Ativar grade semanal',
        action: 'focus-weekday',
        target: '1',
      });
    } else {
      if (quietestWeekday && quietestWeekdayNum && horas_livres_7d > 0) {
        actions.push({
          id: 'occ-focus-quietest',
          label: `Revisar ${quietestWeekday}`,
          action: 'focus-weekday',
          target: String(quietestWeekdayNum),
        });
      }
      if (freeSlotsNext7d === 0 || occupancyPct >= 80) {
        actions.push({
          id: 'occ-scroll-overrides',
          label: 'Abrir horário pontual',
          action: 'scroll-section',
          target: 'overrides-list',
        });
      } else {
        actions.push({
          id: 'occ-scroll-holidays',
          label: 'Revisar feriados',
          action: 'scroll-section',
          target: 'holidays-section',
        });
      }
    }

    const localCopy = this.buildLocalOccupancyCopy(rawMetrics);
    return {
      periodKey,
      rawMetrics,
      actions,
      localCopy,
      occupancySummary,
    };
  }

  private buildLocalOccupancyCopy(m: {
    configuredDaysCount: number;
    configuredHours: number;
    bookedHours: number;
    horas_livres_7d: number;
    occupancyPct: number;
    freeSlotsNext7d: number;
    last30dTotalAppointments: number;
    last30dAbsenceCount: number;
    sessoes_30d_total: number;
    ausencias_30d_qtd: number;
    overallAbsencePct: number;
    manha_ausencias_qtd: number;
    manha_total_30d: number;
    tarde_ausencias_qtd: number;
    tarde_total_30d: number;
    noite_ausencias_qtd: number;
    noite_total_30d: number;
    worstAbsenceShift: 'manha' | 'tarde' | 'noite' | null;
  }): { headline: string; highlights: string[] } {
    if (m.configuredDaysCount === 0 || m.configuredHours === 0) {
      return {
        headline: 'Nenhum horário semanal ativo configurado para os próximos 7 dias.',
        highlights: [
          'Ative ao menos um dia na grade abaixo para abrir sua agenda para novos agendamentos.',
        ],
      };
    }

    const headline =
      m.occupancyPct < 35
        ? `Grade com ampla folga nos próximos 7 dias: ${formatHoursPt(m.horas_livres_7d)} livres de ${formatHoursPt(m.configuredHours)} configuradas.`
        : m.occupancyPct >= 80
          ? `Semana próxima da capacidade máxima, com ${m.freeSlotsNext7d} ${m.freeSlotsNext7d === 1 ? 'horário livre' : 'horários livres'} para encaixes.`
          : `Agenda equilibrada nos próximos 7 dias, com ${formatHoursPt(m.horas_livres_7d)} ainda abertas para novos atendimentos.`;

    const highlights: string[] = [];
    if (m.horas_livres_7d > 0) {
      highlights.push(
        `Capacidade aberta: ${formatHoursPt(m.configuredHours)} abertas com ${formatHoursPt(m.bookedHours)} agendadas (${m.freeSlotsNext7d} ${m.freeSlotsNext7d === 1 ? 'horário livre' : 'horários livres'}).`,
      );
    } else {
      highlights.push('Todos os horários da semana estão preenchidos — considere aberturas pontuais se precisar de encaixes.');
    }

    if (m.sessoes_30d_total > 0) {
      if (m.ausencias_30d_qtd > 0 && m.worstAbsenceShift) {
        const shiftSample =
          m.worstAbsenceShift === 'manha'
            ? `${m.manha_ausencias_qtd} de ${m.manha_total_30d}`
            : m.worstAbsenceShift === 'tarde'
              ? `${m.tarde_ausencias_qtd} de ${m.tarde_total_30d}`
              : `${m.noite_ausencias_qtd} de ${m.noite_total_30d}`;
        const absenceVerb = m.ausencias_30d_qtd === 1 ? 'teve' : 'tiveram';
        highlights.push(
          `Nos últimos 30 dias, ${m.ausencias_30d_qtd} de ${m.sessoes_30d_total} sessões (${m.overallAbsencePct}%) ${absenceVerb} falta ou cancelamento; maior peso à ${SHIFT_LABELS_PT[m.worstAbsenceShift]} (${shiftSample}).`,
        );
      } else {
        highlights.push(
          `Nenhuma falta ou cancelamento registrado nas ${m.sessoes_30d_total} ${m.sessoes_30d_total === 1 ? 'sessão' : 'sessões'} dos últimos 30 dias.`,
        );
      }
    } else {
      highlights.push('Ainda sem histórico dos últimos 30 dias para analisar faltas por turno.');
    }

    return { headline, highlights: highlights.slice(0, 2) };
  }

  /* ==================== EXTERNAL AI ADAPTER ==================== */
  private buildSystemPrompt(scope: InsightScope): string {
    const scopeContext =
      scope === 'today'
        ? [
            'Escopo: Resumo do dia para um consultório de psicologia.',
            'Regras específicas: se totalToday === 0, NUNCA diga apenas "nenhuma sessão hoje" — abra dando contexto útil da semana (proximas_sessoes_7d, proximo_atendimento_dia_semana, proximo_atendimento_hora) e destaque ações concretas (evolucoes_pendentes_7d, sessoes_sem_valor_mes, pendingBookingRequestsCount).',
            'Se houver sessões hoje, foque no que ainda falta (remainingCount, NÃO são vagas livres), em sessões sem confirmação (remainingUnconfirmedCount), blocos seguidos (maxConsecutiveSessions) e próximas janelas livres.',
          ].join(' ')
        : scope === 'finance'
          ? [
              'Escopo: Análise do caixa mensal de um consultório de psicologia.',
              'Todos os campos terminados em Cents estão em centavos de Real (divida por 100 e formate como "R$ 1.234,56"). comparisonMode="mtd" indica comparação justa do dia 1 até comparisonDayOfMonth contra os mesmos dias do mês anterior.',
              'Regras específicas: se sessoes_sem_valor_mes > 0 e projectedTotalCents === 0, explique claramente que o caixa aparece zerado porque essas sessões estão sem valor informado (citando pagas/atrasadas/pendentes). NUNCA repita apenas os 3 números dos cards (recebido, a receber, em atraso) em bullets.',
            ].join(' ')
          : [
              'Escopo: Ocupação da grade dos próximos 7 dias e faltas/cancelamentos dos últimos 30 dias por turno.',
              'Regras específicas: ao citar taxas de falta/cancelamento, SEMPRE traga a amostra absoluta (ex.: "3 de 4 sessões") junto do percentual e respeite concordância verbal estrita com o numerador (ex.: "1 de 2 sessões teve falta", "2 de 4 sessões tiveram falta"). Destaque blocos grandes de horas ociosas (configuredHours vs bookedHours / horas_livres_7d). Se já houver ampla folga (horas_livres_7d >= 8 ou occupancyPct < 60), é PROIBIDO sugerir "abrir novos horários" — sugira divulgar horários já disponíveis ou revisar turnos ociosos. NUNCA repita o dia mais cheio ou o dia mais ocioso nos highlights, pois isso já aparece na barra de ocupação acima.',
            ].join(' ');

    return [
      'Você é um assistente operacional experiente de consultório de psicologia, escrevendo em português do Brasil natural, claro e humano.',
      scopeContext,
      'Regras obrigatórias:',
      '1. Responda EXCLUSIVAMENTE em JSON válido com exatamente as chaves: {"headline": string, "highlights": string[]}.',
      '2. "headline": 1 frase de diagnóstico que cruza contexto e traz utilidade real, máximo 175 caracteres.',
      '3. "highlights": 1 a 3 recomendações ou leituras práticas curtas (máximo 105 caracteres cada). Se tudo estiver em dia, use apenas 1 ou 2 pontos úteis sem preencher com zeros.',
      '4. Use APENAS os números fornecidos no JSON de entrada. Nunca invente valores, nomes ou horários.',
      '5. Foque em decisão imediata (o que está travando dinheiro, tempo ou prontuário agora). Proibido: linguagem burocrática/robótica ("valores nulos", "total de sessões hoje: 0", "solicitações de reserva"), repetir números crus dos KPIs, clichês motivacionais ("Ótimo trabalho!", "Continue assim!", "Parabéns!"), frases genéricas, emojis ou conselhos clínicos/médicos.',
    ].join('\n');
  }

  private async requestExternalAiCopy(params: {
    provider: 'groq' | 'gemini';
    apiKey: string;
    model: string;
    scope: InsightScope;
    sanitizedMetrics: Record<string, number | boolean | string | null>;
  }): Promise<{
    copy: { headline: string; highlights: string[] } | null;
    rateLimited: boolean;
  }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.aiTimeoutMs);
    const systemPrompt = this.buildSystemPrompt(params.scope);
    const userPayload = JSON.stringify({
      scope: params.scope,
      metrics: params.sanitizedMetrics,
    });

    try {
      let response: Response;
      if (params.provider === 'groq') {
        const isReasoningModel = /gpt-oss|deepseek|qwen/i.test(params.model);
        const body: Record<string, unknown> = {
          model: params.model,
          temperature: 0.2,
          max_completion_tokens: isReasoningModel ? 700 : 320,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPayload },
          ],
        };
        if (isReasoningModel && /gpt-oss/i.test(params.model)) {
          body.reasoning_effort = 'low';
        }

        response = await this.fetchImpl(
          'https://api.groq.com/openai/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${params.apiKey}`,
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          },
        );
      } else {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          params.model,
        )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
        response = await this.fetchImpl(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: userPayload }],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 320,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        });
      }

      if (response.status === 429) {
        return { copy: null, rateLimited: true };
      }
      if (!response.ok) {
        return { copy: null, rateLimited: false };
      }

      const data = (await response.json()) as Record<string, unknown>;
      let rawText = '';
      if (params.provider === 'groq') {
        const choices = data.choices as
          | Array<{ message?: { content?: unknown } }>
          | undefined;
        rawText =
          typeof choices?.[0]?.message?.content === 'string'
            ? choices[0].message.content
            : '';
      } else {
        const candidates = data.candidates as
          | Array<{ content?: { parts?: Array<{ text?: unknown }> } }>
          | undefined;
        rawText =
          typeof candidates?.[0]?.content?.parts?.[0]?.text === 'string'
            ? candidates[0].content.parts[0].text
            : '';
      }

      if (!rawText) {
        return { copy: null, rateLimited: false };
      }

      const parsed = JSON.parse(stripJsonCodeFences(rawText)) as unknown;
      const validated = validateAiGeneratedCopy(parsed);
      return { copy: validated, rateLimited: false };
    } catch {
      return { copy: null, rateLimited: false };
    } finally {
      clearTimeout(timer);
    }
  }
}
