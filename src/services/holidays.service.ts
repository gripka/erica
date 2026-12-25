import { AvailabilityOverrideType, type PrismaClient } from '@prisma/client';
import { dateOnlyIsoToUtcDate, toDateOnlyIso } from '../lib/date';
import { normalizeHolidayKeyText } from './br-holidays-catalog.service';

export type HolidayScope = 'national' | 'state' | 'municipal' | 'custom';

export interface NationalHoliday {
  date: string;
  name: string;
}

export interface EffectiveHoliday {
  id: string;
  date: string;
  name: string;
  scope: HolidayScope;
  uf: string | null;
  cityName: string | null;
  isRecurringAnnual: boolean;
  isBlocked: boolean;
  isOpen: boolean;
  customStartTime: string | null;
  customEndTime: string | null;
  canDelete: boolean;
  recordId: string | null;
  /** True when the holiday blocks by its own rule (before AvailabilityOverride.OPEN) */
  blocksByRule: boolean;
}

export interface ActiveHolidayLocation {
  scope: 'state' | 'municipal';
  uf: string;
  cityName: string | null;
  count: number;
}

export interface EffectiveHolidaysRangeResult {
  holidays: EffectiveHoliday[];
  hiddenNational: Array<{ id: string; sourceKey: string; date: string; name: string }>;
  activeLocation: { uf: string; cityName: string | null } | null;
  activeLocations: ActiveHolidayLocation[];
  source: 'api' | 'fallback';
}

export interface HolidaysYearResult {
  year: number;
  source: 'api' | 'fallback';
  holidays: NationalHoliday[];
}

export interface RollingHolidayYears {
  currentYear: number;
  nextYear: number;
  years: [number, number];
}

export interface HolidaysRollingResult extends RollingHolidayYears {
  byYear: Record<number, HolidaysYearResult>;
}

export function getRollingHolidayYears(
  now: Date = new Date(),
  timezone = 'America/Sao_Paulo',
): RollingHolidayYears {
  let currentYear = now.getUTCFullYear();
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
    }).format(now);
    const parsed = Number.parseInt(formatted.slice(0, 4), 10);
    if (Number.isInteger(parsed) && parsed >= 2000 && parsed <= 2100) {
      currentYear = parsed;
    }
  } catch {
    // Fallback para UTC caso o fuso informado não seja suportado
  }

  const nextYear = currentYear + 1;
  return {
    currentYear,
    nextYear,
    years: [currentYear, nextYear],
  };
}

export interface HolidaysServiceOptions {
  apiBaseUrl?: string;
  timeoutMs?: number;
  cacheTtlMs?: number;
  fallbackTtlMs?: number;
  disableExternalFetch?: boolean;
  fetchFn?: typeof fetch;
  prisma?: PrismaClient;
}

const DEFAULT_API_BASE_URL = 'https://brasilapi.com.br/api/feriados/v1';
const DEFAULT_TIMEOUT_MS = 3500;
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_FALLBACK_TTL_MS = 15 * 60 * 1000;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function formatUtcDateIso(ms: number): string {
  const dt = new Date(ms);
  const y = String(dt.getUTCFullYear());
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addUtcDays(baseUtcMs: number, days: number): string {
  return formatUtcDateIso(baseUtcMs + days * 86_400_000);
}

function computeGregorianEasterUtcMs(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

function normalizeAndSortHolidays(
  items: NationalHoliday[],
  yearPrefix: string,
): NationalHoliday[] {
  const byDate = new Map<string, string>();
  for (const item of items) {
    const date = typeof item.date === 'string' ? item.date.trim() : '';
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!ISO_DATE_REGEX.test(date) || !date.startsWith(yearPrefix) || !name) {
      continue;
    }
    if (!byDate.has(date)) {
      byDate.set(date, name);
    }
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, name]) => ({ date, name }));
}

export function computeBrazilNationalHolidaysFallback(year: number): NationalHoliday[] {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return [];
  }

  const y = String(year);
  const easterMs = computeGregorianEasterUtcMs(year);

  const list: NationalHoliday[] = [
    { date: `${y}-01-01`, name: 'Confraternização Universal' },
    { date: addUtcDays(easterMs, -47), name: 'Carnaval' },
    { date: addUtcDays(easterMs, -2), name: 'Sexta-feira Santa' },
    { date: formatUtcDateIso(easterMs), name: 'Páscoa' },
    { date: `${y}-04-21`, name: 'Tiradentes' },
    { date: `${y}-05-01`, name: 'Dia do Trabalho' },
    { date: addUtcDays(easterMs, 60), name: 'Corpus Christi' },
    { date: `${y}-09-07`, name: 'Independência do Brasil' },
    { date: `${y}-10-12`, name: 'Nossa Senhora Aparecida' },
    { date: `${y}-11-02`, name: 'Finados' },
    { date: `${y}-11-15`, name: 'Proclamação da República' },
    { date: `${y}-12-25`, name: 'Natal' },
  ];

  if (year >= 2024) {
    list.push({
      date: `${y}-11-20`,
      name: 'Dia Nacional de Zumbi e da Consciência Negra',
    });
  }

  return normalizeAndSortHolidays(list, `${y}-`);
}

export class HolidaysService {
  private readonly apiBaseUrl: string;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly fallbackTtlMs: number;
  private readonly disableExternalFetch: boolean;
  private readonly hasCustomFetchFn: boolean;
  private readonly fetchFn?: typeof fetch;
  private readonly prisma?: PrismaClient;

  private readonly cache = new Map<
    number,
    { expiresAt: number; result: HolidaysYearResult }
  >();
  private readonly inFlight = new Map<number, Promise<HolidaysYearResult>>();

  constructor(options: HolidaysServiceOptions = {}) {
    this.apiBaseUrl = (options.apiBaseUrl ?? DEFAULT_API_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.fallbackTtlMs = options.fallbackTtlMs ?? DEFAULT_FALLBACK_TTL_MS;
    this.disableExternalFetch = Boolean(options.disableExternalFetch);
    this.hasCustomFetchFn = Boolean(options.fetchFn);
    this.fetchFn = options.fetchFn ?? (typeof fetch === 'function' ? fetch : undefined);
    this.prisma = options.prisma;
  }

  async getHolidaysForYear(year: number): Promise<HolidaysYearResult> {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return { year, source: 'fallback', holidays: [] };
    }

    const nowMs = Date.now();
    const cached = this.cache.get(year);
    if (cached && cached.expiresAt > nowMs) {
      return cached.result;
    }

    const pending = this.inFlight.get(year);
    if (pending) {
      return pending;
    }

    const task = this.fetchAndCacheYear(year).finally(() => {
      this.inFlight.delete(year);
    });
    this.inFlight.set(year, task);
    return task;
  }

  async getHolidaysForCurrentAndNextYear(
    now: Date = new Date(),
    timezone = 'America/Sao_Paulo',
  ): Promise<HolidaysRollingResult> {
    const rolling = getRollingHolidayYears(now, timezone);
    const [resCurrent, resNext] = await Promise.all([
      this.getHolidaysForYear(rolling.currentYear),
      this.getHolidaysForYear(rolling.nextYear),
    ]);

    return {
      ...rolling,
      byYear: {
        [rolling.currentYear]: resCurrent,
        [rolling.nextYear]: resNext,
      },
    };
  }

  private async fetchAndCacheYear(year: number): Promise<HolidaysYearResult> {
    const canFetchExternal =
      Boolean(this.fetchFn) && (!this.disableExternalFetch || this.hasCustomFetchFn);

    if (canFetchExternal && this.fetchFn) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const res = await this.fetchFn(`${this.apiBaseUrl}/${year}`, {
          method: 'GET',
          headers: { accept: 'application/json' },
          signal: controller.signal,
        });

        if (res.ok) {
          const data: unknown = await res.json();
          if (Array.isArray(data)) {
            const parsed: NationalHoliday[] = [];
            for (const row of data) {
              if (row && typeof row === 'object') {
                const dateVal = (row as { date?: unknown }).date;
                const nameVal = (row as { name?: unknown }).name;
                if (typeof dateVal === 'string' && typeof nameVal === 'string') {
                  parsed.push({ date: dateVal, name: nameVal });
                }
              }
            }
            const normalized = normalizeAndSortHolidays(parsed, `${year}-`);
            if (normalized.length > 0) {
              const result: HolidaysYearResult = {
                year,
                source: 'api',
                holidays: normalized,
              };
              this.cache.set(year, {
                expiresAt: Date.now() + this.cacheTtlMs,
                result,
              });
              return result;
            }
          }
        }
      } catch {
        // Silent fallback on external failure or timeout
      } finally {
        clearTimeout(timer);
      }
    }

    const fallbackResult: HolidaysYearResult = {
      year,
      source: 'fallback',
      holidays: computeBrazilNationalHolidaysFallback(year),
    };
    this.cache.set(year, {
      expiresAt: Date.now() + this.fallbackTtlMs,
      result: fallbackResult,
    });
    return fallbackResult;
  }

  private isValidCalendarDateForYear(year: number, monthDay: string): boolean {
    const m = /^(\d{2})-(\d{2})$/.exec(monthDay);
    if (!m) return false;
    const month = Number(m[1]);
    const day = Number(m[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const dt = new Date(Date.UTC(year, month - 1, day));
    return (
      dt.getUTCFullYear() === year &&
      dt.getUTCMonth() === month - 1 &&
      dt.getUTCDate() === day
    );
  }

  async getEffectiveHolidaysForRange(
    professionalId: string,
    startIso: string,
    endIso: string,
    prismaOverride?: PrismaClient,
  ): Promise<EffectiveHolidaysRangeResult> {
    if (!ISO_DATE_REGEX.test(startIso) || !ISO_DATE_REGEX.test(endIso) || endIso < startIso) {
      return {
        holidays: [],
        hiddenNational: [],
        activeLocation: null,
        activeLocations: [],
        source: 'fallback',
      };
    }

    const prismaClient = prismaOverride ?? this.prisma;
    const startYear = Number(startIso.slice(0, 4));
    const endYear = Number(endIso.slice(0, 4));
    const years: number[] = [];
    for (let y = startYear; y <= endYear; y += 1) {
      years.push(y);
    }

    const holidayDelegate = (
      prismaClient as unknown as {
        professionalHoliday?: {
          findMany?: (args: { where: { professionalId: string } }) => Promise<
            Array<{
              id: string;
              name: string;
              scope: string;
              uf: string | null;
              cityName: string | null;
              date: string | null;
              monthDay: string | null;
              isRecurringAnnual: boolean;
              isBlocked: boolean;
              isHidden: boolean;
              sourceKey: string;
            }>
          >;
        };
      }
    )?.professionalHoliday;

    const overrideDelegate = (
      prismaClient as unknown as {
        availabilityOverride?: {
          findMany?: (args: {
            where: {
              professionalId: string;
              type: AvailabilityOverrideType;
              date: { gte: Date; lte: Date };
            };
            select: {
              date: true;
              type: true;
              startTime: true;
              endTime: true;
            };
          }) => Promise<
            Array<{
              date: Date;
              type: AvailabilityOverrideType;
              startTime: string | null;
              endTime: string | null;
            }>
          >;
        };
      }
    )?.availabilityOverride;

    const [nationalResults, storedRows, openOverrides] = await Promise.all([
      Promise.all(years.map((year) => this.getHolidaysForYear(year))),
      typeof holidayDelegate?.findMany === 'function'
        ? holidayDelegate.findMany({ where: { professionalId } })
        : Promise.resolve([]),
      typeof overrideDelegate?.findMany === 'function'
        ? overrideDelegate.findMany({
            where: {
              professionalId,
              type: AvailabilityOverrideType.OPEN,
              date: {
                gte: dateOnlyIsoToUtcDate(startIso),
                lte: dateOnlyIsoToUtcDate(endIso),
              },
            },
            select: {
              date: true,
              type: true,
              startTime: true,
              endTime: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const source: 'api' | 'fallback' = nationalResults.some((r) => r.source === 'api')
      ? 'api'
      : 'fallback';

    const openOverrideByDate = new Map<string, { startTime: string | null; endTime: string | null }>();
    for (const ov of openOverrides) {
      if (ov.type === AvailabilityOverrideType.OPEN) {
        openOverrideByDate.set(toDateOnlyIso(ov.date), {
          startTime: ov.startTime ?? null,
          endTime: ov.endTime ?? null,
        });
      }
    }

    const hiddenNationalRows = new Map<string, { id: string; sourceKey: string; date: string; name: string }>();
    const locationCounts = new Map<string, ActiveHolidayLocation>();
    let activeMunicipalLoc: { uf: string; cityName: string } | null = null;
    let activeStateLoc: { uf: string; cityName: null } | null = null;

    for (const rec of storedRows) {
      if (rec.scope === 'national' && rec.isHidden) {
        const recDate = rec.date ?? '';
        if (recDate) {
          hiddenNationalRows.set(recDate, {
            id: rec.id,
            sourceKey: rec.sourceKey,
            date: recDate,
            name: rec.name,
          });
        }
      } else if (!rec.isHidden && rec.scope === 'municipal' && rec.uf && rec.cityName) {
        const ufUpper = rec.uf.toUpperCase();
        const locKey = `municipal:${ufUpper}:${normalizeHolidayKeyText(rec.cityName)}`;
        const existingLoc = locationCounts.get(locKey);
        if (existingLoc) {
          existingLoc.count += 1;
        } else {
          locationCounts.set(locKey, {
            scope: 'municipal',
            uf: ufUpper,
            cityName: rec.cityName,
            count: 1,
          });
        }
        activeMunicipalLoc = { uf: ufUpper, cityName: rec.cityName };
      } else if (!rec.isHidden && rec.scope === 'state' && rec.uf) {
        const ufUpper = rec.uf.toUpperCase();
        const locKey = `state:${ufUpper}`;
        const existingLoc = locationCounts.get(locKey);
        if (existingLoc) {
          existingLoc.count += 1;
        } else {
          locationCounts.set(locKey, {
            scope: 'state',
            uf: ufUpper,
            cityName: null,
            count: 1,
          });
        }
        activeStateLoc = { uf: ufUpper, cityName: null };
      }
    }

    const activeLocations = Array.from(locationCounts.values()).sort((a, b) => {
      if (a.scope !== b.scope) return a.scope === 'state' ? -1 : 1;
      const ufCmp = a.uf.localeCompare(b.uf, 'pt-BR');
      if (a.scope === 'state') return ufCmp;
      const cityCmp = (a.cityName ?? '').localeCompare(b.cityName ?? '', 'pt-BR');
      return cityCmp !== 0 ? cityCmp : ufCmp;
    });

    const activeLocation = activeMunicipalLoc ?? activeStateLoc ?? null;
    const scopeOrder: Record<HolidayScope, number> = {
      national: 0,
      state: 1,
      municipal: 2,
      custom: 3,
    };

    const effective: EffectiveHoliday[] = [];
    const nationalActiveDates = new Set<string>();
    const stateActiveDateAndName = new Set<string>();
    const seenScopedKeys = new Set<string>();

    // 1. National holidays (excluding hidden ones)
    for (const yearRes of nationalResults) {
      for (const h of yearRes.holidays) {
        if (h.date < startIso || h.date > endIso) continue;
        if (hiddenNationalRows.has(h.date)) continue;
        const openOv = openOverrideByDate.get(h.date);
        const isOpen = Boolean(openOv);
        nationalActiveDates.add(h.date);
        seenScopedKeys.add(`national|${h.date}`);
        effective.push({
          id: `national:${h.date}`,
          date: h.date,
          name: h.name,
          scope: 'national',
          uf: null,
          cityName: null,
          isRecurringAnnual: false,
          isBlocked: !isOpen,
          isOpen,
          customStartTime: isOpen ? (openOv?.startTime ?? null) : null,
          customEndTime: isOpen ? (openOv?.endTime ?? null) : null,
          canDelete: true,
          recordId: null,
          blocksByRule: true,
        });
      }
    }

    // Track active state holidays first so municipal duplicates of a state holiday on the same UF/date/name are skipped
    const nonNationalOrdered = storedRows
      .filter((r) => !r.isHidden && r.scope !== 'national')
      .sort((a, b) => {
        const sa = scopeOrder[(a.scope as HolidayScope) || 'custom'] ?? 9;
        const sb = scopeOrder[(b.scope as HolidayScope) || 'custom'] ?? 9;
        return sa - sb;
      });

    // 2. Imported state/municipal & custom manual holidays
    for (const rec of nonNationalOrdered) {
      const scope = rec.scope as HolidayScope;
      if (scope !== 'state' && scope !== 'municipal' && scope !== 'custom') continue;

      const candidateDates: string[] = [];
      if (rec.isRecurringAnnual && rec.monthDay) {
        for (const y of years) {
          if (!this.isValidCalendarDateForYear(y, rec.monthDay)) continue;
          const iso = `${y}-${rec.monthDay}`;
          if (iso >= startIso && iso <= endIso) {
            candidateDates.push(iso);
          }
        }
      } else if (rec.date && rec.date >= startIso && rec.date <= endIso) {
        candidateDates.push(rec.date);
      }

      const normName = normalizeHolidayKeyText(rec.name);
      const ufUpper = (rec.uf ?? '').trim().toUpperCase();
      const normCity = normalizeHolidayKeyText(rec.cityName ?? '');

      for (const dateIso of candidateDates) {
        // Deduplicate state/municipal colliding with an active national holiday on the same date (e.g. 20/11)
        if ((scope === 'state' || scope === 'municipal') && nationalActiveDates.has(dateIso)) {
          continue;
        }
        if (scope === 'municipal' && stateActiveDateAndName.has(`${ufUpper}|${dateIso}|${normName}`)) {
          continue;
        }

        // Municipal keys include cityName so two different cities with a holiday on the same date BOTH appear
        const dedupeKey =
          scope === 'state'
            ? `state|${ufUpper}|${dateIso}|${normName}`
            : scope === 'municipal'
              ? `municipal|${ufUpper}|${normCity}|${dateIso}|${normName}`
              : `custom|${dateIso}|${normName}`;
        if (seenScopedKeys.has(dedupeKey)) continue;
        seenScopedKeys.add(dedupeKey);

        if (scope === 'state') {
          stateActiveDateAndName.add(`${ufUpper}|${dateIso}|${normName}`);
        }

        const openOv = openOverrideByDate.get(dateIso);
        const isOpen = !rec.isBlocked || Boolean(openOv);
        effective.push({
          id: rec.id,
          date: dateIso,
          name: rec.name,
          scope,
          uf: ufUpper || null,
          cityName: rec.cityName ?? null,
          isRecurringAnnual: Boolean(rec.isRecurringAnnual),
          isBlocked: !isOpen,
          isOpen,
          customStartTime: openOv ? (openOv.startTime ?? null) : null,
          customEndTime: openOv ? (openOv.endTime ?? null) : null,
          canDelete: true,
          recordId: rec.id,
          blocksByRule: Boolean(rec.isBlocked),
        });
      }
    }

    effective.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      const scopeCmp = scopeOrder[a.scope] - scopeOrder[b.scope];
      if (scopeCmp !== 0) return scopeCmp;
      const nameCmp = a.name.localeCompare(b.name, 'pt-BR');
      if (nameCmp !== 0) return nameCmp;
      return (a.cityName ?? '').localeCompare(b.cityName ?? '', 'pt-BR');
    });

    const hiddenNational = Array.from(hiddenNationalRows.values())
      .filter((item) => item.date >= startIso && item.date <= endIso)
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      holidays: effective,
      hiddenNational,
      activeLocation,
      activeLocations,
      source,
    };
  }

  async getEffectiveHolidaysByDate(
    professionalId: string,
    dateIso: string,
    prismaOverride?: PrismaClient,
  ): Promise<EffectiveHoliday[]> {
    if (!ISO_DATE_REGEX.test(dateIso)) {
      return [];
    }
    const res = await this.getEffectiveHolidaysForRange(
      professionalId,
      dateIso,
      dateIso,
      prismaOverride,
    );
    return res.holidays;
  }

  async getEffectiveHolidayByDate(
    professionalId: string,
    dateIso: string,
    prismaOverride?: PrismaClient,
  ): Promise<EffectiveHoliday | null> {
    const items = await this.getEffectiveHolidaysByDate(
      professionalId,
      dateIso,
      prismaOverride,
    );
    if (items.length === 0) return null;
    if (items.length === 1) return items[0]!;

    const uniqueNames: string[] = [];
    for (const item of items) {
      if (!uniqueNames.includes(item.name)) {
        uniqueNames.push(item.name);
      }
    }
    const isBlocked = items.some((h) => h.isBlocked);
    const firstWithCustomTime = items.find((h) => h.customStartTime && h.customEndTime);
    const firstRecord = items.find((h) => h.recordId && h.scope !== 'national');
    const primary = items.find((h) => h.isBlocked) ?? items[0]!;

    return {
      ...primary,
      name: uniqueNames.join(' · '),
      isBlocked,
      isOpen: !isBlocked,
      blocksByRule: items.some((h) => h.blocksByRule),
      customStartTime: firstWithCustomTime?.customStartTime ?? primary.customStartTime,
      customEndTime: firstWithCustomTime?.customEndTime ?? primary.customEndTime,
      recordId: firstRecord?.recordId ?? primary.recordId,
    };
  }

  async getHolidayDateSetForRange(
    startIso: string,
    endIso: string,
    professionalId?: string,
  ): Promise<Set<string>> {
    if (!ISO_DATE_REGEX.test(startIso) || !ISO_DATE_REGEX.test(endIso) || endIso < startIso) {
      return new Set();
    }

    if (professionalId && this.prisma) {
      const res = await this.getEffectiveHolidaysForRange(professionalId, startIso, endIso);
      const set = new Set<string>();
      for (const h of res.holidays) {
        if (h.blocksByRule) {
          set.add(h.date);
        }
      }
      return set;
    }

    const startYear = Number(startIso.slice(0, 4));
    const endYear = Number(endIso.slice(0, 4));
    const years: number[] = [];
    for (let y = startYear; y <= endYear; y += 1) {
      years.push(y);
    }

    const results = await Promise.all(
      years.map((year) => this.getHolidaysForYear(year)),
    );
    const set = new Set<string>();
    for (const res of results) {
      for (const h of res.holidays) {
        if (h.date >= startIso && h.date <= endIso) {
          set.add(h.date);
        }
      }
    }
    return set;
  }

  async getHolidayByDate(dateIso: string): Promise<NationalHoliday | null> {
    if (!ISO_DATE_REGEX.test(dateIso)) {
      return null;
    }
    const year = Number(dateIso.slice(0, 4));
    const res = await this.getHolidaysForYear(year);
    return res.holidays.find((h) => h.date === dateIso) ?? null;
  }
}
