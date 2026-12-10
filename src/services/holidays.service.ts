export interface NationalHoliday {
  date: string;
  name: string;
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

  async getHolidayDateSetForRange(
    startIso: string,
    endIso: string,
  ): Promise<Set<string>> {
    if (!ISO_DATE_REGEX.test(startIso) || !ISO_DATE_REGEX.test(endIso) || endIso < startIso) {
      return new Set();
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
