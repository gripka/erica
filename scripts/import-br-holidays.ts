import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { computeBrazilNationalHolidaysFallback } from '../src/services/holidays.service';

const BASE_RAW_URL =
  'https://raw.githubusercontent.com/joaopbini/feriados-brasil/master';
const REFERENCE_YEARS = [2025, 2026] as const;

interface RawEstado {
  codigo_uf: number;
  uf: string;
  nome: string;
}

interface RawMunicipio {
  codigo_ibge: number;
  nome: string;
  codigo_uf: number;
}

interface RawFeriado {
  data: string; // DD/MM/YYYY
  nome: string;
  tipo: string;
  descricao?: string;
  uf: string;
  codigo_ibge: number | null;
}

type CompactHolidayEntry = [monthDay: string, name: string] | [monthDay: string, name: string, fixedYear: number];

interface CatalogOutput {
  meta: {
    source: string;
    repository: string;
    license: string;
    referenceYears: number[];
    generatedAt: string;
  };
  ufs: Array<{ uf: string; name: string }>;
  cities: Array<[ibgeCode: number, uf: string, name: string]>;
  state: Record<string, CompactHolidayEntry[]>;
  municipal: Record<string, CompactHolidayEntry[]>;
}

function normalizeName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseBrDate(raw: string): { year: number; monthDay: string; iso: string } | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (!m) return null;
  const dd = m[1]!;
  const mm = m[2]!;
  const yyyy = Number(m[3]!);
  if (yyyy < 2000 || yyyy > 2100) return null;
  return {
    year: yyyy,
    monthDay: `${mm}-${dd}`,
    iso: `${yyyy}-${mm}-${dd}`,
  };
}

function isGenericHolidayName(name: string): boolean {
  const norm = normalizeName(name);
  return norm === 'feriado municipal' || norm === 'feriado estadual' || norm === 'feriado';
}

function isKnownNationalMovableName(name: string): boolean {
  const norm = normalizeName(name);
  return (
    norm.includes('carnaval') ||
    norm.includes('sexta feira santa') ||
    norm.includes('sexta feira da paixao') ||
    norm.includes('paixao de cristo') ||
    norm === 'pascoa' ||
    norm.includes('corpus christi') ||
    norm.includes('quarta feira de cinzas') ||
    norm.includes('consciencia negra') ||
    norm.includes('zumbi')
  );
}

function cleanHolidayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

async function fetchJson<T>(relativePath: string, cacheDir?: string): Promise<T> {
  if (cacheDir) {
    const localPath = resolve(cacheDir, relativePath.replace(/\//g, '_'));
    if (existsSync(localPath)) {
      return JSON.parse(readFileSync(localPath, 'utf8')) as T;
    }
  }
  const url = `${BASE_RAW_URL}/${relativePath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha ao baixar ${url}: HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

async function main() {
  const cacheDir = process.env.BR_HOLIDAYS_CACHE_DIR || undefined;
  const outPath = resolve(process.cwd(), 'prisma/data/br-holidays-catalog.json');

  const [estados, municipios, est2025, est2026, mun2025, mun2026] = await Promise.all([
    fetchJson<RawEstado[]>('dados/localizacao/estados/estados.json', cacheDir),
    fetchJson<RawMunicipio[]>('dados/localizacao/municipios/municipios.json', cacheDir),
    fetchJson<RawFeriado[]>('dados/feriados/estadual/json/2025.json', cacheDir),
    fetchJson<RawFeriado[]>('dados/feriados/estadual/json/2026.json', cacheDir),
    fetchJson<RawFeriado[]>('dados/feriados/municipal/json/2025.json', cacheDir),
    fetchJson<RawFeriado[]>('dados/feriados/municipal/json/2026.json', cacheDir),
  ]);

  const ufByCode = new Map<number, string>();
  const ufs = estados
    .map((e) => {
      const uf = e.uf.trim().toUpperCase();
      ufByCode.set(e.codigo_uf, uf);
      return { uf, name: cleanHolidayName(e.nome) };
    })
    .sort((a, b) => a.uf.localeCompare(b.uf, 'pt-BR'));

  const validUfs = new Set(ufs.map((u) => u.uf));
  const cityMetaByIbge = new Map<number, { uf: string; name: string }>();
  const cities: Array<[number, string, string]> = [];
  for (const m of municipios) {
    const uf = ufByCode.get(m.codigo_uf);
    if (!uf || !validUfs.has(uf)) continue;
    const name = cleanHolidayName(m.nome);
    cityMetaByIbge.set(m.codigo_ibge, { uf, name });
    cities.push([m.codigo_ibge, uf, name]);
  }
  cities.sort((a, b) => {
    const ufCmp = a[1].localeCompare(b[1], 'pt-BR');
    if (ufCmp !== 0) return ufCmp;
    return a[2].localeCompare(b[2], 'pt-BR');
  });

  const nationalDatesByYear = new Map<number, Set<string>>();
  for (const y of REFERENCE_YEARS) {
    const list = computeBrazilNationalHolidaysFallback(y);
    nationalDatesByYear.set(y, new Set(list.map((h) => h.date)));
  }

  function processScoped(
    rows2025: RawFeriado[],
    rows2026: RawFeriado[],
    keyFn: (row: RawFeriado) => string | null,
    scopeLabel: 'state' | 'municipal',
    stateMonthDaysByUf?: Map<string, Set<string>>,
  ): Record<string, CompactHolidayEntry[]> {
    // Track occurrences across 2025 and 2026 by (groupKey, normName) -> set of monthDays per year
    type ParsedItem = {
      groupKey: string;
      year: number;
      monthDay: string;
      name: string;
      normName: string;
      uf: string;
    };

    const parseAll = (rows: RawFeriado[], expectedYear: number): ParsedItem[] => {
      const out: ParsedItem[] = [];
      const nationalDates = nationalDatesByYear.get(expectedYear) ?? new Set<string>();
      for (const row of rows) {
        const parsed = parseBrDate(row.data);
        if (!parsed || parsed.year !== expectedYear) continue;
        const name = cleanHolidayName(row.nome || '');
        if (!name) continue;
        // Skip anything colliding with a national holiday date in that year
        if (nationalDates.has(parsed.iso)) continue;
        // Also skip known national movable names if listed on an alternate day in source
        if (isKnownNationalMovableName(name)) continue;

        const groupKey = keyFn(row);
        if (!groupKey) continue;
        const uf = (row.uf || '').trim().toUpperCase() || (scopeLabel === 'municipal'
          ? (cityMetaByIbge.get(Number(groupKey))?.uf ?? '')
          : groupKey);
        if (!validUfs.has(uf)) continue;

        out.push({
          groupKey,
          year: expectedYear,
          monthDay: parsed.monthDay,
          name,
          normName: normalizeName(name),
          uf,
        });
      }
      return out;
    };

    const items2025 = parseAll(rows2025, 2025);
    const items2026 = parseAll(rows2026, 2026);

    const map2025ByName = new Map<string, Set<string>>();
    for (const it of items2025) {
      const k = `${it.groupKey}|${it.normName}`;
      let set = map2025ByName.get(k);
      if (!set) {
        set = new Set();
        map2025ByName.set(k, set);
      }
      set.add(it.monthDay);
    }

    const grouped = new Map<string, Map<string, { monthDay: string; name: string; fixedYear: number | null }>>();

    const addCandidate = (it: ParsedItem, fixedYear: number | null) => {
      if (scopeLabel === 'municipal' && stateMonthDaysByUf) {
        if (stateMonthDaysByUf.get(it.uf)?.has(it.monthDay)) {
          return;
        }
      }
      let byMonthDay = grouped.get(it.groupKey);
      if (!byMonthDay) {
        byMonthDay = new Map();
        grouped.set(it.groupKey, byMonthDay);
      }
      const existing = byMonthDay.get(it.monthDay);
      if (!existing) {
        byMonthDay.set(it.monthDay, { monthDay: it.monthDay, name: it.name, fixedYear });
        return;
      }
      // Prefer more specific name over generic "Feriado Municipal"
      if (isGenericHolidayName(existing.name) && !isGenericHolidayName(it.name)) {
        byMonthDay.set(it.monthDay, { monthDay: it.monthDay, name: it.name, fixedYear });
        return;
      }
      // Prefer recurring annual over fixedYear
      if (existing.fixedYear !== null && fixedYear === null && !isGenericHolidayName(it.name)) {
        byMonthDay.set(it.monthDay, { monthDay: it.monthDay, name: it.name, fixedYear: null });
      }
    };

    const names2026 = new Set<string>();
    for (const it of items2026) {
      names2026.add(`${it.groupKey}|${it.normName}`);
      const prevMonthDays = map2025ByName.get(`${it.groupKey}|${it.normName}`);
      let fixedYear: number | null = null;
      if (
        prevMonthDays &&
        prevMonthDays.size > 0 &&
        !prevMonthDays.has(it.monthDay) &&
        !isGenericHolidayName(it.name)
      ) {
        fixedYear = 2026;
      }
      addCandidate(it, fixedYear);
    }

    // Also include fixed recurring items that only appeared in 2025 on the same month-day
    // (avoiding generic duplicates already added for 2026 on another day)
    for (const it of items2025) {
      const existsIn2026 = names2026.has(`${it.groupKey}|${it.normName}`);
      if (!existsIn2026) {
        const byMonthDay = grouped.get(it.groupKey);
        if (!byMonthDay || !byMonthDay.has(it.monthDay)) {
          addCandidate(it, null);
        }
      }
    }

    const result: Record<string, CompactHolidayEntry[]> = {};
    const sortedKeys = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));
    for (const gk of sortedKeys) {
      const entries = Array.from(grouped.get(gk)!.values())
        .sort((a, b) => a.monthDay.localeCompare(b.monthDay))
        .map<CompactHolidayEntry>((e) =>
          e.fixedYear !== null ? [e.monthDay, e.name, e.fixedYear] : [e.monthDay, e.name],
        );
      if (entries.length > 0) {
        result[gk] = entries;
      }
    }
    return result;
  }

  const state = processScoped(
    est2025,
    est2026,
    (row) => {
      const uf = (row.uf || '').trim().toUpperCase();
      return validUfs.has(uf) ? uf : null;
    },
    'state',
  );

  const stateMonthDaysByUf = new Map<string, Set<string>>();
  for (const [uf, list] of Object.entries(state)) {
    stateMonthDaysByUf.set(uf, new Set(list.map((entry) => entry[0])));
  }

  const municipal = processScoped(
    mun2025,
    mun2026,
    (row) => {
      const code = Number(row.codigo_ibge);
      return Number.isInteger(code) && cityMetaByIbge.has(code) ? String(code) : null;
    },
    'municipal',
    stateMonthDaysByUf,
  );

  const output: CatalogOutput = {
    meta: {
      source: 'joaopbini/feriados-brasil',
      repository: 'https://github.com/joaopbini/feriados-brasil',
      license: 'MIT',
      referenceYears: [...REFERENCE_YEARS],
      generatedAt: new Date().toISOString(),
    },
    ufs,
    cities,
    state,
    municipal,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(output), 'utf8');

  const sizeKb = Math.round(Buffer.byteLength(JSON.stringify(output), 'utf8') / 1024);
  console.log(
    `Catalogo salvo em ${outPath} (${sizeKb} KB): ${ufs.length} UFs, ${cities.length} cidades, ${Object.keys(state).length} UFs com feriados estaduais, ${Object.keys(municipal).length} cidades com feriados municipais.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
