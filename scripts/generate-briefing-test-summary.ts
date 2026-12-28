import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type TestLayerKey = 'unit' | 'integrationPg' | 'e2e';

export interface LayerStats {
  passed: number;
  total: number;
  suites: number;
}

export interface DomainCoverageEntry {
  id: string;
  label: string;
  summary: string;
  layer: TestLayerKey;
  passed: number;
  total: number;
  suites: number;
}

export interface BriefingTestSummary {
  generatedAt: string;
  totals: LayerStats;
  layers: {
    unit: LayerStats;
    integrationPg: LayerStats;
    e2e: LayerStats;
  };
  domains: DomainCoverageEntry[];
}

interface ParsedSuiteRecord {
  baseName: string;
  passed: number;
  total: number;
}

interface DomainDefinition {
  id: string;
  label: string;
  summary: string;
  layer: TestLayerKey;
  files: string[];
}

const UNIT_DOMAIN_DEFINITIONS: DomainDefinition[] = [
  {
    id: 'security-auth',
    label: 'Autenticação, sessões e proteções de borda',
    summary:
      'Login, cookies de sessão, CSRF, CSP, rate limit, convites de acesso, cabeçalhos de segurança e painel temporário.',
    layer: 'unit',
    files: [
      'security-hardening',
      'security-briefing',
      'auth-and-panel',
      'privilege-escalation-and-entitlements',
      'access-codes',
      'backup-and-health',
      'legal-pages',
    ],
  },
  {
    id: 'entitlements-clinic',
    label: 'Licenças, clínicas, salas e isolamento por papel',
    summary:
      'Separação por papel no servidor (dono, gestor, psicólogo e recepção), salas compartilhadas, limites de plano e console administrativo.',
    layer: 'unit',
    files: [
      'entitlements-and-admin-subs',
      'clinic-rbac',
      'clinic-rooms',
      'clinic-phase4',
      'admin',
      'admin-executive',
      'stage22-trial-waitlist',
    ],
  },
  {
    id: 'clinical-privacy',
    label: 'Sigilo clínico, prontuário e documentos CFP',
    summary:
      'Criptografia de prontuários, evoluções, anamnese estruturada, modelos CFP 06/2019, papel timbrado e texto rico.',
    layer: 'unit',
    files: [
      'clinical-and-documents',
      'clinical-routine-qol',
      'letterhead',
      'rich-text',
      'dedicated-calendar-and-transcript',
      'wave2a-briefing-and-routing',
    ],
  },
  {
    id: 'scheduling-public',
    label: 'Agenda, feriados, agendamento público e revisões',
    summary:
      'Cálculo de horários, bloqueios, feriados, agendamento público, revisão de cadastro, prévia de compartilhamento, lembretes e autoatendimento.',
    layer: 'unit',
    files: [
      'slot-calculator',
      'agenda-robusta-stage1',
      'holidays',
      'holidays-catalog-and-custom',
      'public-booking',
      'public-booking-patient-review',
      'booking-og',
      'bot-state-machine',
      'qol-backend-rules',
      'wave1b-recurrence-tz-waitlist',
      'wave2b-series-reconcile-agenda',
      'wave3a-reminders-selfservice',
      'reminder-service',
    ],
  },
  {
    id: 'finance-packages',
    label: 'Financeiro, pacotes de sessões e relatórios fiscais',
    summary:
      'Cobranças, Pix, pacotes com validade e estorno, extrato anual IRPF, Receita Saúde e análises agregadas sem dados sensíveis.',
    layer: 'unit',
    files: [
      'finance-and-pix',
      'finance-brazil-qol',
      'clinical-finance-pwa',
      'wave3b-packages-irpf-cfp',
      'insights',
    ],
  },
  {
    id: 'integrations-resilience',
    label: 'Integrações externas, e-mail e fila de entrega',
    summary:
      'Google Calendar, timeouts, envio de e-mails transacionais, validação de telefone e fila persistente de reenvio.',
    layer: 'unit',
    files: [
      'google-calendar-provider',
      'email-confirmation',
      'providers-and-phone',
      'wave1c-resilience-outbox',
    ],
  },
];

const FALLBACK_UNIT_DOMAIN = {
  id: 'other-system-tests',
  label: 'Outros testes de sistema',
  summary: 'Demais verificações automatizadas adicionadas ao sistema.',
  layer: 'unit' as const,
};

const PG_INTEGRATION_DOMAIN = {
  id: 'pg-integration',
  label: 'Concorrência, transações e travas no PostgreSQL real',
  summary:
    'Sobreposição de horários, trava de sala, idempotência, fila transacional, estorno de pacotes e revisão de cadastro direto no banco.',
  layer: 'integrationPg' as const,
};

const E2E_DOMAIN = {
  id: 'browser-e2e',
  label: 'Fluxos completos no navegador (E2E)',
  summary:
    'Agendamento público, login, agenda, prontuário, modo privacidade, financeiro anual, autoatendimento e checagem CSP em navegador real.',
  layer: 'e2e' as const,
};

function normalizeSuiteBaseName(filePath: string): string {
  const base = path.basename(filePath || '');
  return base
    .replace(/\.(integration\.)?(test|spec)\.(ts|tsx|js|mjs|cjs)$/i, '')
    .toLowerCase();
}

function parseJsonSafe(rawText: string): any {
  const trimmed = rawText.trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace < firstBrace) {
    throw new Error('Relatório JSON inválido: objeto JSON não encontrado.');
  }
  return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
}

function parseVitestReport(rawJson: any): ParsedSuiteRecord[] {
  const results = Array.isArray(rawJson?.testResults) ? rawJson.testResults : [];
  const suites: ParsedSuiteRecord[] = [];
  for (const suite of results) {
    const assertions = Array.isArray(suite?.assertionResults)
      ? suite.assertionResults
      : [];
    const active = assertions.filter(
      (a: any) => a?.status !== 'skipped' && a?.status !== 'pending' && a?.status !== 'todo',
    );
    const passed = active.filter((a: any) => a?.status === 'passed').length;
    const total = active.length;
    if (total > 0) {
      suites.push({
        baseName: normalizeSuiteBaseName(String(suite?.name ?? '')),
        passed,
        total,
      });
    }
  }
  return suites;
}

function collectPlaywrightSpecs(
  suites: any[],
  acc: Map<string, { passed: number; total: number }>,
  inheritedFile = '',
): void {
  if (!Array.isArray(suites)) return;
  for (const suite of suites) {
    const file = String(suite?.file || inheritedFile || 'e2e');
    const key = normalizeSuiteBaseName(file);
    if (Array.isArray(suite?.specs)) {
      for (const spec of suite.specs) {
        const tests = Array.isArray(spec?.tests) ? spec.tests : [];
        for (const t of tests) {
          const results = Array.isArray(t?.results) ? t.results : [];
          const lastStatus = results.length > 0 ? results[results.length - 1]?.status : t?.status;
          if (lastStatus === 'skipped') continue;
          const cur = acc.get(key) ?? { passed: 0, total: 0 };
          cur.total += 1;
          if (lastStatus === 'passed' || t?.status === 'expected') {
            cur.passed += 1;
          }
          acc.set(key, cur);
        }
      }
    }
    if (Array.isArray(suite?.suites)) {
      collectPlaywrightSpecs(suite.suites, acc, file);
    }
  }
}

function parsePlaywrightReport(rawJson: any): ParsedSuiteRecord[] {
  const acc = new Map<string, { passed: number; total: number }>();
  if (Array.isArray(rawJson?.suites)) {
    collectPlaywrightSpecs(rawJson.suites, acc);
  }
  if (acc.size === 0 && rawJson?.stats) {
    const passed = Number(rawJson.stats.expected ?? 0);
    const failed = Number(rawJson.stats.unexpected ?? 0);
    const flaky = Number(rawJson.stats.flaky ?? 0);
    const total = passed + failed + flaky;
    if (total > 0) {
      return [{ baseName: 'e2e', passed: passed + flaky, total }];
    }
  }
  return Array.from(acc.entries()).map(([baseName, counts]) => ({
    baseName,
    passed: counts.passed,
    total: counts.total,
  }));
}

function sumSuites(suites: ParsedSuiteRecord[]): LayerStats {
  return suites.reduce(
    (acc, s) => ({
      passed: acc.passed + s.passed,
      total: acc.total + s.total,
      suites: acc.suites + 1,
    }),
    { passed: 0, total: 0, suites: 0 },
  );
}

function buildSummary(params: {
  unitSuites: ParsedSuiteRecord[];
  integrationSuites: ParsedSuiteRecord[];
  e2eSuites: ParsedSuiteRecord[];
}): BriefingTestSummary {
  const unitLookup = new Map<string, DomainDefinition>();
  for (const def of UNIT_DOMAIN_DEFINITIONS) {
    for (const fileKey of def.files) {
      unitLookup.set(fileKey.toLowerCase(), def);
    }
  }

  const unitBuckets = new Map<string, DomainCoverageEntry>();
  for (const def of UNIT_DOMAIN_DEFINITIONS) {
    unitBuckets.set(def.id, {
      id: def.id,
      label: def.label,
      summary: def.summary,
      layer: 'unit',
      passed: 0,
      total: 0,
      suites: 0,
    });
  }
  const fallbackBucket: DomainCoverageEntry = {
    ...FALLBACK_UNIT_DOMAIN,
    passed: 0,
    total: 0,
    suites: 0,
  };

  for (const suite of params.unitSuites) {
    const def = unitLookup.get(suite.baseName);
    const bucket = def ? unitBuckets.get(def.id)! : fallbackBucket;
    bucket.passed += suite.passed;
    bucket.total += suite.total;
    bucket.suites += 1;
  }

  const unitStats = sumSuites(params.unitSuites);
  const integrationStats = sumSuites(params.integrationSuites);
  const e2eStats = sumSuites(params.e2eSuites);

  const domains: DomainCoverageEntry[] = [];
  for (const entry of unitBuckets.values()) {
    if (entry.total > 0) domains.push(entry);
  }
  if (fallbackBucket.total > 0) {
    domains.push(fallbackBucket);
  }
  if (integrationStats.total > 0) {
    domains.push({
      ...PG_INTEGRATION_DOMAIN,
      passed: integrationStats.passed,
      total: integrationStats.total,
      suites: integrationStats.suites,
    });
  }
  if (e2eStats.total > 0) {
    domains.push({
      ...E2E_DOMAIN,
      passed: e2eStats.passed,
      total: e2eStats.total,
      suites: e2eStats.suites,
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      passed: unitStats.passed + integrationStats.passed + e2eStats.passed,
      total: unitStats.total + integrationStats.total + e2eStats.total,
      suites: unitStats.suites + integrationStats.suites + e2eStats.suites,
    },
    layers: {
      unit: unitStats,
      integrationPg: integrationStats,
      e2e: e2eStats,
    },
    domains,
  };
}

function assertOpSecClean(jsonText: string): void {
  const forbidden: Array<{ name: string; re: RegExp }> = [
    { name: 'test filename (.test.ts / .spec.ts)', re: /\.(test|spec)\.(ts|js|mjs)/i },
    { name: 'directory path (tests/ or src/)', re: /\b(tests|src)\//i },
    { name: 'host filesystem path', re: /\/home\/|\/app\/|\/tmp\//i },
    { name: 'internal API route path', re: /\/api\/(panel|admin|public)\//i },
    { name: 'stack trace frame', re: /\bat\s+[A-Za-z0-9_$.]+\s*\(/ },
  ];
  for (const check of forbidden) {
    if (check.re.test(jsonText)) {
      throw new Error(`OpSec bloqueou gravação do resumo: padrão proibido detectado (${check.name}).`);
    }
  }
}

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

function runVitestToTempJson(command: string, label: string): any {
  const tmpFile = path.join(os.tmpdir(), `vernapsi-briefing-${label}-${Date.now()}.json`);
  try {
    execSync(`${command} --reporter=json --outputFile="${tmpFile}"`, {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    });
    return parseJsonSafe(readFileSync(tmpFile, 'utf8'));
  } finally {
    if (existsSync(tmpFile)) {
      unlinkSync(tmpFile);
    }
  }
}

function main(): void {
  const unitPath = parseArg('unit') || process.env.BRIEFING_UNIT_JSON;
  const integrationPath = parseArg('integration') || process.env.BRIEFING_INTEGRATION_JSON;
  const e2ePath = parseArg('e2e') || process.env.BRIEFING_E2E_JSON;
  const outPath = path.resolve(
    process.cwd(),
    parseArg('out') || 'src/modules/briefing/test-summary.generated.json',
  );

  const unitJson = unitPath
    ? parseJsonSafe(readFileSync(path.resolve(unitPath), 'utf8'))
    : runVitestToTempJson('npx vitest run', 'unit');

  const integrationJson = integrationPath
    ? parseJsonSafe(readFileSync(path.resolve(integrationPath), 'utf8'))
    : process.env.TEST_DATABASE_URL || process.env.DATABASE_URL
      ? runVitestToTempJson('npx vitest run --config vitest.integration.config.ts', 'integration')
      : null;

  const e2eJson = e2ePath
    ? parseJsonSafe(readFileSync(path.resolve(e2ePath), 'utf8'))
    : null;

  const summary = buildSummary({
    unitSuites: parseVitestReport(unitJson),
    integrationSuites: integrationJson ? parseVitestReport(integrationJson) : [],
    e2eSuites: e2eJson ? parsePlaywrightReport(e2eJson) : [],
  });

  const serialized = `${JSON.stringify(summary, null, 2)}\n`;
  assertOpSecClean(serialized);

  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, serialized, 'utf8');

  console.log(
    JSON.stringify({
      ok: true,
      outPath: path.relative(process.cwd(), outPath),
      totals: summary.totals,
      layers: summary.layers,
      domainsCount: summary.domains.length,
    }),
  );
}

main();
