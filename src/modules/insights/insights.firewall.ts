import { createHash } from 'node:crypto';

export type InsightScope = 'today' | 'finance' | 'occupancy';

export const INSIGHT_SCOPES: readonly InsightScope[] = [
  'today',
  'finance',
  'occupancy',
] as const;

const SAFE_PERIOD_KEY_RE =
  /^(?:\d{4}-\d{2}-\d{2}|\d{4}-\d{2}|next7d-\d{4}-\d{2}-\d{2})$/;
const SAFE_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SAFE_TIME_RANGE_RE = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

const ALLOWED_SHIFTS = new Set(['manha', 'tarde', 'noite']);
const ALLOWED_COMPARISON_MODES = new Set(['mtd', 'full_month']);
const ALLOWED_WEEKDAYS = new Set([
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
  'domingo',
]);

type FieldRule =
  | 'number'
  | 'nullable_number'
  | 'boolean'
  | 'period_key'
  | 'time_hhmm'
  | 'nullable_time_hhmm'
  | 'nullable_time_range'
  | 'shift'
  | 'nullable_shift'
  | 'comparison_mode'
  | 'nullable_weekday';

const SCOPE_FIELD_ALLOWLIST: Record<InsightScope, Record<string, FieldRule>> = {
  today: {
    periodKey: 'period_key',
    currentHour: 'number',
    currentTime: 'time_hhmm',
    timeOfDay: 'shift',
    totalToday: 'number',
    completedOrPastCount: 'number',
    remainingCount: 'number',
    onlineCount: 'number',
    inPersonCount: 'number',
    remainingUnconfirmedCount: 'number',
    pendingTodayCount: 'number',
    firstConsultationCount: 'number',
    maxConsecutiveSessions: 'number',
    maxConsecutiveStart: 'nullable_time_hhmm',
    maxConsecutiveEnd: 'nullable_time_hhmm',
    maxConsecutiveIsUpcoming: 'boolean',
    nextFreeWindow: 'nullable_time_range',
    nextFreeStartTime: 'nullable_time_hhmm',
    freeSlotsRemainingToday: 'number',
    pendingBookingRequestsCount: 'number',
    pendingEvolutionsLast7DaysCount: 'number',
    proximas_sessoes_7d: 'number',
    proximo_atendimento_dia_semana: 'nullable_weekday',
    proximo_atendimento_hora: 'nullable_time_hhmm',
    evolucoes_pendentes_7d: 'number',
    sessoes_sem_valor_mes: 'number',
  },
  finance: {
    periodKey: 'period_key',
    isCurrentMonth: 'boolean',
    comparisonMode: 'comparison_mode',
    comparisonDayOfMonth: 'nullable_number',
    receivedCents: 'number',
    pendingCents: 'number',
    overdueCents: 'number',
    overdueCount: 'number',
    paidCount: 'number',
    pendingCount: 'number',
    totalBillableCount: 'number',
    sessoes_mes_total: 'number',
    sessoes_sem_valor_mes: 'number',
    sessoes_sem_valor_pagas: 'number',
    sessoes_sem_valor_atrasadas: 'number',
    sessoes_sem_valor_pendentes: 'number',
    averageTicketCents: 'number',
    projectedTotalCents: 'number',
    currentComparisonReceivedCents: 'number',
    previousComparisonReceivedCents: 'number',
    receivedDeltaPct: 'nullable_number',
    currentComparisonBilledCents: 'number',
    previousComparisonBilledCents: 'number',
    billedDeltaPct: 'nullable_number',
  },
  occupancy: {
    periodKey: 'period_key',
    isBookingOpen: 'boolean',
    configuredDaysCount: 'number',
    configuredHours: 'number',
    bookedHours: 'number',
    horas_livres_7d: 'number',
    occupancyPct: 'number',
    freeSlotsNext7d: 'number',
    totalSlotsCapacityNext7d: 'number',
    busiestWeekday: 'nullable_weekday',
    busiestWeekdayPct: 'nullable_number',
    quietestWeekday: 'nullable_weekday',
    quietestWeekdayPct: 'nullable_number',
    last30dTotalAppointments: 'number',
    last30dAbsenceCount: 'number',
    sessoes_30d_total: 'number',
    ausencias_30d_qtd: 'number',
    overallAbsencePct: 'number',
    morningAbsencePct: 'nullable_number',
    afternoonAbsencePct: 'nullable_number',
    eveningAbsencePct: 'nullable_number',
    manha_ausencias_qtd: 'number',
    manha_total_30d: 'number',
    tarde_ausencias_qtd: 'number',
    tarde_total_30d: 'number',
    noite_ausencias_qtd: 'number',
    noite_total_30d: 'number',
    worstAbsenceShift: 'nullable_shift',
  },
};

function validateAllowedField(
  rule: FieldRule,
  value: unknown,
): number | boolean | string | null | undefined {
  switch (rule) {
    case 'number':
      if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.round(value * 100) / 100;
      }
      return undefined;
    case 'nullable_number':
      if (value === null) return null;
      if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.round(value * 100) / 100;
      }
      return undefined;
    case 'boolean':
      return typeof value === 'boolean' ? value : undefined;
    case 'period_key':
      return typeof value === 'string' && SAFE_PERIOD_KEY_RE.test(value)
        ? value
        : undefined;
    case 'time_hhmm':
      return typeof value === 'string' && SAFE_TIME_RE.test(value)
        ? value
        : undefined;
    case 'nullable_time_hhmm':
      if (value === null) return null;
      return typeof value === 'string' && SAFE_TIME_RE.test(value)
        ? value
        : undefined;
    case 'nullable_time_range':
      if (value === null) return null;
      return typeof value === 'string' && SAFE_TIME_RANGE_RE.test(value)
        ? value
        : undefined;
    case 'shift':
      return typeof value === 'string' && ALLOWED_SHIFTS.has(value)
        ? value
        : undefined;
    case 'nullable_shift':
      if (value === null) return null;
      return typeof value === 'string' && ALLOWED_SHIFTS.has(value)
        ? value
        : undefined;
    case 'comparison_mode':
      return typeof value === 'string' && ALLOWED_COMPARISON_MODES.has(value)
        ? value
        : undefined;
    case 'nullable_weekday':
      if (value === null) return null;
      return typeof value === 'string' && ALLOWED_WEEKDAYS.has(value)
        ? value
        : undefined;
  }
}

/**
 * LGPD/CFP strict allowlist firewall:
 * Strips EVERY field not explicitly allowlisted as a numeric metric, boolean,
 * constrained time/period token, shift, or Portuguese weekday name.
 * Free-form text, patient names, CPF, phone, email, and clinical notes can
 * NEVER pass through to any external AI provider.
 */
export function sanitizeMetricsForAi(
  scope: InsightScope,
  rawMetrics: Record<string, unknown>,
): Record<string, number | boolean | string | null> {
  const rules = SCOPE_FIELD_ALLOWLIST[scope];
  const sanitized: Record<string, number | boolean | string | null> = {};
  const sortedKeys = Object.keys(rules).sort();

  for (const key of sortedKeys) {
    const rule = rules[key];
    if (!rule) continue;
    const rawValue = rawMetrics[key];
    const validated = validateAllowedField(rule, rawValue);
    if (validated !== undefined) {
      sanitized[key] = validated;
    }
  }

  return sanitized;
}

export function computeCanonicalMetricsHash(
  scope: InsightScope,
  sanitizedMetrics: Record<string, number | boolean | string | null>,
): string {
  const ordered: Record<string, number | boolean | string | null> = {};
  for (const key of Object.keys(sanitizedMetrics).sort()) {
    ordered[key] = sanitizedMetrics[key] ?? null;
  }
  const canonical = JSON.stringify({ scope, metrics: ordered });
  return createHash('sha256').update(canonical).digest('hex');
}
