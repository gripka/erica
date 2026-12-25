import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type CatalogCompactEntry =
  | [monthDay: string, name: string]
  | [monthDay: string, name: string, fixedYear: number];

interface BrHolidaysCatalogRaw {
  meta: {
    source: string;
    repository: string;
    license: string;
    referenceYears: number[];
    generatedAt: string;
  };
  ufs: Array<{ uf: string; name: string }>;
  cities: Array<[ibgeCode: number, uf: string, name: string]>;
  state: Record<string, CatalogCompactEntry[]>;
  municipal: Record<string, CatalogCompactEntry[]>;
}

export interface CatalogUf {
  uf: string;
  name: string;
}

export interface CatalogCitySummary {
  ibgeCode: number;
  uf: string;
  name: string;
  holidayCount: number;
}

export interface CatalogHolidayItem {
  scope: 'state' | 'municipal';
  name: string;
  monthDay: string;
  fixedYear: number | null;
  date: string;
  uf: string;
  cityName: string | null;
  ibgeCode: number | null;
  isOptional: boolean;
}

export interface CatalogPreviewResult {
  uf: string;
  ufName: string;
  city: {
    ibgeCode: number;
    name: string;
    uf: string;
  } | null;
  year: number;
  stateHolidays: CatalogHolidayItem[];
  municipalHolidays: CatalogHolidayItem[];
}

export function normalizeHolidaySearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeHolidayKeyText(value: string): string {
  return normalizeHolidaySearchText(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface IndexedCity {
  ibgeCode: number;
  uf: string;
  name: string;
  normalized: string;
  holidayCount: number;
}

interface LoadedCatalog {
  ufs: CatalogUf[];
  ufNameByCode: Map<string, string>;
  citiesByUf: Map<string, IndexedCity[]>;
  state: Record<string, CatalogCompactEntry[]>;
  municipal: Record<string, CatalogCompactEntry[]>;
}

let cachedCatalog: LoadedCatalog | null = null;

function resolveCatalogPath(): string {
  const candidates = [
    resolve(process.cwd(), 'prisma/data/br-holidays-catalog.json'),
    resolve(__dirname, '../../prisma/data/br-holidays-catalog.json'),
    resolve(__dirname, '../../../prisma/data/br-holidays-catalog.json'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0]!;
}

function loadCatalog(): LoadedCatalog {
  if (cachedCatalog) {
    return cachedCatalog;
  }
  const filePath = resolveCatalogPath();
  const raw = JSON.parse(readFileSync(filePath, 'utf8')) as BrHolidaysCatalogRaw;

  const ufNameByCode = new Map<string, string>();
  const ufs = raw.ufs.map((u) => {
    const code = u.uf.toUpperCase();
    ufNameByCode.set(code, u.name);
    return { uf: code, name: u.name };
  });

  const citiesByUf = new Map<string, IndexedCity[]>();
  for (const [ibgeCode, ufRaw, name] of raw.cities) {
    const uf = ufRaw.toUpperCase();
    const list = citiesByUf.get(uf) ?? [];
    const munEntries = raw.municipal[String(ibgeCode)];
    list.push({
      ibgeCode,
      uf,
      name,
      normalized: normalizeHolidaySearchText(name),
      holidayCount: Array.isArray(munEntries) ? munEntries.length : 0,
    });
    citiesByUf.set(uf, list);
  }

  cachedCatalog = {
    ufs,
    ufNameByCode,
    citiesByUf,
    state: raw.state,
    municipal: raw.municipal,
  };
  return cachedCatalog;
}

function isValidMonthDayForYear(year: number, monthDay: string): boolean {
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

export class BrHolidaysCatalogService {
  listUfs(): CatalogUf[] {
    return loadCatalog().ufs.slice();
  }

  isValidUf(uf: string): boolean {
    if (!uf) return false;
    return loadCatalog().ufNameByCode.has(uf.trim().toUpperCase());
  }

  searchCities(uf: string, q?: string, limit = 30): CatalogCitySummary[] {
    const catalog = loadCatalog();
    const ufCode = (uf || '').trim().toUpperCase();
    const allCities = catalog.citiesByUf.get(ufCode);
    if (!allCities) return [];

    const maxItems = Math.max(1, Math.min(30, Number(limit) || 30));
    const normQuery = normalizeHolidaySearchText(q || '');

    if (!normQuery) {
      return allCities.slice(0, maxItems).map((c) => ({
        ibgeCode: c.ibgeCode,
        uf: c.uf,
        name: c.name,
        holidayCount: c.holidayCount,
      }));
    }

    const prefixMatches: IndexedCity[] = [];
    const containsMatches: IndexedCity[] = [];
    for (const city of allCities) {
      if (city.normalized.startsWith(normQuery)) {
        prefixMatches.push(city);
      } else if (city.normalized.includes(normQuery)) {
        containsMatches.push(city);
      }
    }

    const combined = prefixMatches.concat(containsMatches).slice(0, maxItems);
    return combined.map((c) => ({
      ibgeCode: c.ibgeCode,
      uf: c.uf,
      name: c.name,
      holidayCount: c.holidayCount,
    }));
  }

  findCity(uf: string, cityNameOrIbge: string | number): CatalogCitySummary | null {
    const catalog = loadCatalog();
    const ufCode = (uf || '').trim().toUpperCase();
    const allCities = catalog.citiesByUf.get(ufCode);
    if (!allCities) return null;

    if (typeof cityNameOrIbge === 'number' || /^\d{6,8}$/.test(String(cityNameOrIbge).trim())) {
      const code = Number(cityNameOrIbge);
      const found = allCities.find((c) => c.ibgeCode === code);
      return found
        ? {
            ibgeCode: found.ibgeCode,
            uf: found.uf,
            name: found.name,
            holidayCount: found.holidayCount,
          }
        : null;
    }

    const target = normalizeHolidaySearchText(String(cityNameOrIbge || ''));
    if (!target) return null;
    const exact = allCities.find((c) => c.normalized === target);
    if (!exact) return null;
    return {
      ibgeCode: exact.ibgeCode,
      uf: exact.uf,
      name: exact.name,
      holidayCount: exact.holidayCount,
    };
  }

  getCatalogPreview(
    uf: string,
    cityNameOrIbge: string | number | null | undefined,
    year: number,
  ): CatalogPreviewResult | null {
    const catalog = loadCatalog();
    const ufCode = (uf || '').trim().toUpperCase();
    const ufName = catalog.ufNameByCode.get(ufCode);
    if (!ufName) return null;

    const hasCity =
      cityNameOrIbge !== null &&
      cityNameOrIbge !== undefined &&
      String(cityNameOrIbge).trim().length > 0;
    const city = hasCity ? this.findCity(ufCode, cityNameOrIbge!) : null;
    if (hasCity && !city) return null;

    const mapEntries = (
      entries: CatalogCompactEntry[] | undefined,
      scope: 'state' | 'municipal',
    ): CatalogHolidayItem[] => {
      if (!Array.isArray(entries)) return [];
      const out: CatalogHolidayItem[] = [];
      for (const entry of entries) {
        const monthDay = entry[0];
        const name = entry[1];
        const fixedYear = entry.length >= 3 && typeof entry[2] === 'number' ? entry[2] : null;
        if (fixedYear !== null && fixedYear !== year) continue;
        if (!isValidMonthDayForYear(year, monthDay)) continue;
        const normName = normalizeHolidaySearchText(name);
        out.push({
          scope,
          name,
          monthDay,
          fixedYear,
          date: `${year}-${monthDay}`,
          uf: ufCode,
          cityName: scope === 'municipal' ? (city?.name ?? null) : null,
          ibgeCode: scope === 'municipal' ? (city?.ibgeCode ?? null) : null,
          isOptional: normName.includes('facultativo'),
        });
      }
      return out.sort((a, b) => a.date.localeCompare(b.date));
    };

    return {
      uf: ufCode,
      ufName,
      city: city
        ? {
            ibgeCode: city.ibgeCode,
            name: city.name,
            uf: city.uf,
          }
        : null,
      year,
      stateHolidays: mapEntries(catalog.state[ufCode], 'state'),
      municipalHolidays: city
        ? mapEntries(catalog.municipal[String(city.ibgeCode)], 'municipal')
        : [],
    };
  }
}

export const brHolidaysCatalogService = new BrHolidaysCatalogService();
