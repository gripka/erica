import { AppointmentStatus, PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv, loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import { sanitizeMetricsForAi } from '../src/modules/insights/insights.firewall';
import { InsightsService, formatListPtBr } from '../src/modules/insights/insights.service';
import { HolidaysService } from '../src/services/holidays.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

const PROF_ID = '11111111-1111-4111-8111-111111111111';

function makeEnv(overrides: Partial<Record<string, string>> = {}): AppEnv {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'admin-api-key-test-1234',
    APP_BASE_URL: 'https://vernapsi.com.br',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
    AI_INSIGHTS_PROVIDER: 'off',
    ...overrides,
  });
}

function makeAuthCookie(pid = PROF_ID): string {
  const token = signToken(
    { pid, exp: Date.now() + 3600_000 },
    TEST_SESSION_SECRET,
  );
  return `${SESSION_COOKIE_NAME}=${token}`;
}

function makeFakePrisma(seed?: {
  appointments?: any[];
  evolutions?: any[];
  rules?: any[];
  overrides?: any[];
  agendaItems?: any[];
}) {
  const prof = {
    id: PROF_ID,
    name: 'Gabriel Ripka',
    displayName: 'Dr. Gabriel Ripka',
    crp: '08/45678',
    headline: 'Psicologia Clínica · TCC',
    bio: 'Atendimento adulto e jovem.',
    phone: '42998222385',
    publicEmail: 'contato@gabrielpsi.com.br',
    clinicAddress: 'Rua das Flores, 200',
    slug: 'dr-gabriel-ripka',
    email: 'gabriel@example.com',
    role: 'professional',
    accountStatus: 'active',
    isActive: true,
    avatarUrl: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: true,
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    googleCalendarConnected: true,
    googleCalendarId: 'primary',
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: true,
    offersOnline: true,
    offersInPerson: true,
    defaultSessionPriceCents: 20000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    chargeNoShowByDefault: false,
  };

  const appointments = seed?.appointments ?? [];
  const evolutions = seed?.evolutions ?? [];
  const rules = seed?.rules ?? [
    { dayOfWeek: 1, startTime: '08:00', endTime: '18:00', isActive: true },
    { dayOfWeek: 2, startTime: '08:00', endTime: '18:00', isActive: true },
    { dayOfWeek: 3, startTime: '08:00', endTime: '18:00', isActive: true },
    { dayOfWeek: 4, startTime: '08:00', endTime: '18:00', isActive: true },
    { dayOfWeek: 5, startTime: '08:00', endTime: '18:00', isActive: true },
  ];
  const overrides = seed?.overrides ?? [];
  const agendaItems = seed?.agendaItems ?? [];
  const cacheMap = new Map<string, any>();

  const filterAppts = (where: any) =>
    appointments.filter((a) => {
      if (where?.professionalId && a.professionalId !== where.professionalId) return false;
      if (where?.status) {
        if (typeof where.status === 'string' && a.status !== where.status) return false;
        if (where.status?.not && a.status === where.status.not) return false;
      }
      if (where?.patientId?.in && !where.patientId.in.includes(a.patientId)) return false;
      if (where?.startsAt) {
        const ms = a.startsAt.getTime();
        if (where.startsAt.gte && ms < where.startsAt.gte.getTime()) return false;
        if (where.startsAt.lt && ms >= where.startsAt.lt.getTime()) return false;
        if (where.startsAt.lte && ms > where.startsAt.lte.getTime()) return false;
      }
      return true;
    });

  const cacheKey = (pid: string, scope: string, periodKey: string) =>
    `${pid}|${scope}|${periodKey}`;

  const prisma = {
    professional: {
      findUnique: vi.fn(async ({ where }: any) => (where?.id === PROF_ID ? prof : null)),
      findFirst: vi.fn(async ({ where }: any) => (where?.id === PROF_ID ? prof : null)),
    },
    session: {
      findUnique: vi.fn(async () => null),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    professionalAvatar: {
      findUnique: vi.fn(async () => null),
    },
    appointment: {
      findMany: vi.fn(async ({ where, distinct }: any) => {
        const list = filterAppts(where).sort(
          (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
        );
        if (distinct?.includes('patientId')) {
          const seen = new Set<string>();
          return list.filter((item) => {
            if (seen.has(item.patientId)) return false;
            seen.add(item.patientId);
            return true;
          });
        }
        return list;
      }),
      count: vi.fn(async ({ where }: any) => filterAppts(where).length),
    },
    clinicalEvolution: {
      findMany: vi.fn(async ({ where }: any) =>
        evolutions.filter((e) => {
          if (where?.professionalId && e.professionalId !== where.professionalId) return false;
          return true;
        }),
      ),
    },
    availabilityRule: {
      findMany: vi.fn(async () => rules),
    },
    availabilityOverride: {
      findMany: vi.fn(async () => overrides),
    },
    agendaItem: {
      findMany: vi.fn(async () => agendaItems),
    },
    operationalInsightCache: {
      findUnique: vi.fn(async ({ where }: any) => {
        const k = where.professionalId_scope_periodKey;
        return cacheMap.get(cacheKey(k.professionalId, k.scope, k.periodKey)) ?? null;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const k = where.professionalId_scope_periodKey;
        const key = cacheKey(k.professionalId, k.scope, k.periodKey);
        const existing = cacheMap.get(key);
        const row = existing ? { ...existing, ...update } : { ...create };
        cacheMap.set(key, row);
        return row;
      }),
    },
  };

  return { prisma: prisma as unknown as PrismaClient, cacheMap, appointments };
}

function checkBalancedCssBraces(css: string): number {
  let depth = 0;
  let inStr: string | null = null;
  let inComment = false;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    const next = css[i + 1];
    if (inComment) {
      if (ch === '*' && next === '/') {
        inComment = false;
        i += 1;
      }
      continue;
    }
    if (!inStr && ch === '/' && next === '*') {
      inComment = true;
      i += 1;
      continue;
    }
    if (inStr) {
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') depth -= 1;
    if (depth < 0) return depth;
  }
  return depth;
}

describe('Operational Insights & Zero-Flash SSR Shell', () => {
  it('enforces strict LGPD/CFP allowlist firewall stripping all PII and clinical fields', () => {
    const dirty = {
      periodKey: '2026-12-21',
      currentHour: 15,
      currentTime: '15:30',
      timeOfDay: 'tarde',
      totalToday: 4,
      remainingCount: 2,
      maxConsecutiveStart: '14:00',
      maxConsecutiveEnd: '18:00',
      // Forbidden PII / clinical injection attempts
      patientName: 'Maria Clara Fernandes',
      cpf: '123.456.789-00',
      phone: '11988776655',
      email: 'maria.clara@privado.com',
      evolutionText: 'Paciente relatou crise de ansiedade intensa.',
      nextFreeWindow: 'Maria Clara 14:00', // invalid pattern -> must be dropped
    };

    const sanitized = sanitizeMetricsForAi('today', dirty);
    const serialized = JSON.stringify(sanitized);

    expect(sanitized.totalToday).toBe(4);
    expect(sanitized.remainingCount).toBe(2);
    expect(sanitized.maxConsecutiveStart).toBe('14:00');
    expect(sanitized.nextFreeWindow).toBeUndefined();
    expect(serialized).not.toContain('Maria');
    expect(serialized).not.toContain('123.456');
    expect(serialized).not.toContain('11988776655');
    expect(serialized).not.toContain('privado.com');
    expect(serialized).not.toContain('ansiedade');
  });

  it('sends ZERO PII or clinical text to external AI provider even when DB has rich patient records', async () => {
    const fixedNow = new Date('2026-12-21T16:30:00-03:00');
    const piiPatient = {
      id: 'pat-1',
      name: 'Maria Clara Fernandes',
      cpf: '123.456.789-00',
      phone: '11988776655',
      email: 'maria.clara@privado.com',
      customSessionPriceCents: 25000,
    };

    const { prisma } = makeFakePrisma({
      appointments: [
        // Morning session already ended (must NOT be counted as remainingUnconfirmed at 16:30)
        {
          id: 'appt-morning',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          patient: piiPatient,
          startsAt: new Date('2026-12-21T09:00:00-03:00'),
          endsAt: new Date('2026-12-21T09:50:00-03:00'),
          status: AppointmentStatus.CONFIRMED,
          modality: 'ONLINE',
          presenceConfirmedAt: null,
          priceCents: 25000,
          paymentStatus: 'PAID',
          notes: 'Anotação sigilosa sobre terapia',
        },
        // 4 consecutive afternoon/evening sessions (14:00 -> 18:00)
        {
          id: 'appt-14',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          patient: piiPatient,
          startsAt: new Date('2026-12-21T14:00:00-03:00'),
          endsAt: new Date('2026-12-21T14:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
          modality: 'ONLINE',
          presenceConfirmedAt: new Date('2026-12-21T13:00:00-03:00'),
          priceCents: 25000,
          paymentStatus: 'PAID',
        },
        {
          id: 'appt-15',
          professionalId: PROF_ID,
          patientId: 'pat-2',
          patient: { id: 'pat-2', name: 'Carlos Eduardo Souza', customSessionPriceCents: 20000 },
          startsAt: new Date('2026-12-21T15:00:00-03:00'),
          endsAt: new Date('2026-12-21T15:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
          modality: 'IN_PERSON',
          presenceConfirmedAt: new Date('2026-12-21T14:00:00-03:00'),
          priceCents: 20000,
          paymentStatus: 'PENDING',
        },
        {
          id: 'appt-16',
          professionalId: PROF_ID,
          patientId: 'pat-3',
          patient: { id: 'pat-3', name: 'Fernanda Lima', customSessionPriceCents: 20000 },
          startsAt: new Date('2026-12-21T16:00:00-03:00'),
          endsAt: new Date('2026-12-21T16:50:00-03:00'),
          status: AppointmentStatus.CONFIRMED,
          modality: 'ONLINE',
          presenceConfirmedAt: new Date('2026-12-21T15:00:00-03:00'),
          priceCents: 20000,
          paymentStatus: 'PENDING',
        },
        {
          id: 'appt-17',
          professionalId: PROF_ID,
          patientId: 'pat-4',
          patient: { id: 'pat-4', name: 'João Pedro Costa', customSessionPriceCents: 20000 },
          startsAt: new Date('2026-12-21T17:00:00-03:00'),
          endsAt: new Date('2026-12-21T17:50:00-03:00'),
          status: AppointmentStatus.CONFIRMED,
          modality: 'ONLINE',
          presenceConfirmedAt: null,
          priceCents: 20000,
          paymentStatus: 'PENDING',
        },
      ],
      evolutions: [
        {
          id: 'evo-1',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          appointmentId: 'appt-14',
          sessionDate: new Date('2026-12-21T00:00:00.000Z'),
          content: 'Relato clínico ultraconfidencial sobre histórico familiar',
        },
      ],
    });

    const capturedBodies: string[] = [];
    const mockFetch = vi.fn(async (_url: any, init?: any) => {
      capturedBodies.push(String(init?.body ?? ''));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline:
                    'Restam 2 sessões hoje dentro de um bloco contínuo de 4 atendimentos (14:00–17:50).',
                  highlights: [
                    '1 próxima sessão ainda sem confirmação de presença.',
                    '1 evolução pendente nos últimos 7 dias para atualizar.',
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const service = new InsightsService(prisma, {
      env: makeEnv({
        AI_INSIGHTS_PROVIDER: 'groq',
        AI_INSIGHTS_API_KEY: 'test-groq-key',
        AI_INSIGHTS_MODEL: 'openai/gpt-oss-120b',
      }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
      fetchImpl: mockFetch,
    });

    const res = await service.getInsight(PROF_ID, 'today', { now: fixedNow });
    expect(res.source).toBe('ai');
    expect(res.provider).toBe('groq');
    expect(capturedBodies.length).toBe(1);

    const sentPayload = capturedBodies[0]!;
    // ZERO PII / clinical text sent to external AI
    expect(sentPayload).not.toContain('Maria Clara');
    expect(sentPayload).not.toContain('Carlos Eduardo');
    expect(sentPayload).not.toContain('Fernanda Lima');
    expect(sentPayload).not.toContain('123.456.789-00');
    expect(sentPayload).not.toContain('11988776655');
    expect(sentPayload).not.toContain('maria.clara@privado.com');
    expect(sentPayload).not.toContain('ultraconfidencial');
    expect(sentPayload).not.toContain('sigilosa');

    // Verify exact operational math inside the sanitized payload
    const parsedReq = JSON.parse(sentPayload);
    const userMsg = JSON.parse(parsedReq.messages[1].content);
    expect(userMsg.metrics.totalToday).toBe(5);
    expect(userMsg.metrics.remainingCount).toBe(2);
    // Morning session already ended -> ONLY 17:00 is remainingUnconfirmedCount!
    expect(userMsg.metrics.remainingUnconfirmedCount).toBe(1);
    expect(userMsg.metrics.maxConsecutiveSessions).toBe(4);
    expect(userMsg.metrics.maxConsecutiveStart).toBe('14:00');
    expect(userMsg.metrics.maxConsecutiveEnd).toBe('17:50');
    // appt-15 is COMPLETED without evolution -> 1 pending evolution
    expect(userMsg.metrics.pendingEvolutionsLast7DaysCount).toBe(1);

    // Second call with unchanged metrics hits cache (0 extra fetch calls)
    const cachedRes = await service.getInsight(PROF_ID, 'today', { now: fixedNow });
    expect(cachedRes.cacheHit).toBe(true);
    expect(capturedBodies.length).toBe(1);
  });

  it('performs fair month-to-date comparison in finance (day 1..N vs prev month day 1..N)', async () => {
    // Current date: 2026-12-10
    const fixedNow = new Date('2026-12-10T14:00:00-03:00');
    const { prisma } = makeFakePrisma({
      appointments: [
        // Current month day 5: R$ 300 paid
        {
          id: 'cur-1',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          patient: { customSessionPriceCents: 30000 },
          startsAt: new Date('2026-12-05T10:00:00-03:00'),
          endsAt: new Date('2026-12-05T10:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
          priceCents: 30000,
          paymentStatus: 'PAID',
        },
        // Previous month day 4 (inside MTD 1..10): R$ 200 paid
        {
          id: 'prev-early',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          patient: { customSessionPriceCents: 20000 },
          startsAt: new Date('2026-11-04T10:00:00-03:00'),
          endsAt: new Date('2026-11-04T10:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
          priceCents: 20000,
          paymentStatus: 'PAID',
        },
        // Previous month day 25 (OUTSIDE MTD 1..10!): R$ 2000 paid -> must NOT trigger false drop!
        {
          id: 'prev-late',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          patient: { customSessionPriceCents: 200000 },
          startsAt: new Date('2026-11-25T10:00:00-03:00'),
          endsAt: new Date('2026-11-25T10:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
          priceCents: 200000,
          paymentStatus: 'PAID',
        },
      ],
    });

    const service = new InsightsService(prisma, {
      env: makeEnv({ AI_INSIGHTS_PROVIDER: 'off' }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });

    const res = await service.getInsight(PROF_ID, 'finance', {
      month: '2026-12',
      now: fixedNow,
    });
    expect(res.source).toBe('local');
    // 300 vs 200 up to day 10 => +50% (NOT a false negative from Nov 25!)
    expect(res.highlights.join(' ')).toContain('+50%');
    expect(res.highlights.join(' ')).toContain('dia 10');
  });

  it('respects 30-min AI cooldown when metrics change, enforces manual refresh rate limit, and falls back on 429/cliché/timeout', async () => {
    const t0 = new Date('2026-12-21T10:00:00-03:00');
    const { prisma, appointments } = makeFakePrisma({ appointments: [] });

    let mode: 'ok' | '429' | 'cliche' = 'ok';
    const fetchMock = vi.fn(async () => {
      if (mode === '429') {
        return new Response('rate limited', { status: 429 });
      }
      if (mode === 'cliche') {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    headline: 'Parabéns! Ótimo trabalho hoje na sua clínica!',
                    highlights: ['Continue assim!', 'Você está arrasando!'],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline: 'Agenda livre hoje, sem pendências imediatas na operação.',
                  highlights: [
                    'Sem sessões confirmadas para o restante do dia.',
                    'Nenhum pedido aguardando aprovação no momento.',
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const service = new InsightsService(prisma, {
      env: makeEnv({
        AI_INSIGHTS_PROVIDER: 'groq',
        AI_INSIGHTS_API_KEY: 'test-key',
      }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
      fetchImpl: fetchMock,
      cooldownMs: 30 * 60_000,
      manualRefreshLimitPerHour: 2,
    });

    // Initial call uses AI
    const r1 = await service.getInsight(PROF_ID, 'today', { now: t0 });
    expect(r1.source).toBe('ai');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Metrics change 5 minutes later -> within 30-min cooldown -> local deterministic update, ZERO external call!
    appointments.push({
      id: 'new-pending',
      professionalId: PROF_ID,
      patientId: 'pat-9',
      startsAt: new Date('2026-12-22T10:00:00-03:00'),
      endsAt: new Date('2026-12-22T10:50:00-03:00'),
      status: AppointmentStatus.PENDING,
      modality: 'ONLINE',
      presenceConfirmedAt: null,
    });
    const r2 = await service.getInsight(PROF_ID, 'today', {
      now: new Date(t0.getTime() + 5 * 60_000),
    });
    expect(r2.source).toBe('local');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(r2.actions.some((a) => a.action === 'open-tab' && a.target === 'requests')).toBe(
      true,
    );

    // Cliché response rejected -> seamlessly falls back to local
    mode = 'cliche';
    const r3 = await service.getInsight(PROF_ID, 'today', {
      forceRefresh: true,
      now: new Date(t0.getTime() + 6 * 60_000),
    });
    expect(r3.source).toBe('local');
    expect(r3.headline).not.toContain('Parabéns');

    // 429 response -> seamlessly falls back to local
    mode = '429';
    const r4 = await service.getInsight(PROF_ID, 'today', {
      forceRefresh: true,
      now: new Date(t0.getTime() + 7 * 60_000),
    });
    expect(r4.source).toBe('local');

    // 3rd manual refresh within the hour exceeds limit (2/h) -> throws 429 InsightsRateLimitError
    await expect(
      service.getInsight(PROF_ID, 'today', {
        forceRefresh: true,
        now: new Date(t0.getTime() + 8 * 60_000),
      }),
    ).rejects.toThrow(/Limite de atualizações manuais/i);
  });

  it('serves SSR shell without delayed placeholders, protects /api/insights with auth & no-store, and preserves CSP/CSS/JS invariants', async () => {
    const { prisma } = makeFakePrisma({
      appointments: [
        {
          id: 'req-1',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          startsAt: new Date('2026-12-22T10:00:00-03:00'),
          endsAt: new Date('2026-12-22T10:50:00-03:00'),
          status: AppointmentStatus.PENDING,
          modality: 'ONLINE',
          presenceConfirmedAt: null,
        },
      ],
    });
    const app = await buildApp({ env: makeEnv(), prisma });
    try {
      // Unauthenticated -> 401
      const unauthRes = await app.inject({ method: 'GET', url: '/api/insights/today' });
      expect(unauthRes.statusCode).toBe(401);

      const cookie = makeAuthCookie();

      // Authenticated SSR of /painel contains hydrated shell metadata from byte 0 (zero "Carregando data...")
      const panelRes = await app.inject({
        method: 'GET',
        url: '/painel',
        headers: { cookie },
      });
      expect(panelRes.statusCode).toBe(200);
      expect(panelRes.headers['content-language']).toBe('pt-BR');
      expect(panelRes.headers['content-security-policy']).toContain("script-src 'self' 'nonce-");
      expect(panelRes.body).not.toContain('Carregando data...');
      expect(panelRes.body).toContain('Dr. Gabriel Ripka');
      expect(panelRes.body).toContain('https://vernapsi.com.br/agendar/dr-gabriel-ripka');
      expect(panelRes.body).toContain('id="ovw-ai-brief"');
      expect(panelRes.body).toContain('id="fin-ai-brief"');
      expect(panelRes.body).toContain('id="occ-ai-brief"');
      // Updated mature titles (zero "Briefing inteligente" / "Leitura de caixa" / "Radar de ocupação")
      expect(panelRes.body).toContain('Resumo do dia');
      expect(panelRes.body).toContain('Análise do caixa');
      expect(panelRes.body).toContain('Ocupação da grade');
      expect(panelRes.body).not.toContain('Briefing inteligente');
      expect(panelRes.body).not.toContain('Leitura de caixa');
      expect(panelRes.body).not.toContain('Radar de ocupação');
      // Pure-SVG pulse rings indicator (n3r4zzurr0/svg-spinners inspired) & data-loading attribute
      expect(panelRes.body).toContain('class="ai-brief-indicator"');
      expect(panelRes.body).toContain('ai-brief-pulse-svg');
      expect(panelRes.body).toContain('ai-brief-pulse-ring-1');
      expect(panelRes.body).toContain('ai-brief-pulse-ring-2');
      expect(panelRes.body).toContain('data-loading="false"');
      expect(panelRes.body).toContain('class="ai-brief-collapsible"');
      expect(panelRes.body).not.toContain('class="ai-brief-emblem"');
      // Availability standard h1 header above #occ-ai-brief
      expect(panelRes.body).toContain('<h1 class="availability-page-title">Horários e Bloqueios</h1>');
      expect(panelRes.body.indexOf('class="availability-page-title"')).toBeLessThan(
        panelRes.body.indexOf('id="occ-ai-brief"'),
      );
      // Finance actions header right-aligned class
      expect(panelRes.body).toContain('<th class="fin-th-actions">Ações</th>');
      // Agenda Reconnect hidden when Google Calendar is already connected (removed from global topbar)
      expect(panelRes.body).not.toContain('id="topbar-gcal-reconnect-btn"');
      expect(panelRes.body).toMatch(/id="agenda-gcal-reconnect-btn"[^>]*hidden/);
      // Pending requests badge pre-rendered as 1 without hidden class
      expect(panelRes.body).toContain('id="nav-requests-badge" class="nav-badge" data-last-count="1">1<');
      // Finance month label pre-rendered (non-empty)
      expect(panelRes.body).toMatch(/id="fin-month-label">[A-ZÀ-Ú][a-zà-ú]+ de \d{4}<\/strong>/);
      // Overdue R$ value protected with privacy-blur from byte 0
      expect(panelRes.body).toContain('Em atraso: <span class="privacy-blur">R$ 0,00</span>');
      // Zero inline event handlers
      expect(panelRes.body).not.toMatch(/\son(?:click|change|input|submit|keydown|keyup|focus|blur)=/i);

      // Authenticated API calls return 200 with Cache-Control: no-store
      const [todayApi, financeApi, occApi] = await Promise.all([
        app.inject({ method: 'GET', url: '/api/insights/today', headers: { cookie } }),
        app.inject({ method: 'GET', url: '/api/insights/finance', headers: { cookie } }),
        app.inject({ method: 'GET', url: '/api/insights/occupancy', headers: { cookie } }),
      ]);
      expect(todayApi.statusCode).toBe(200);
      expect(todayApi.headers['cache-control']).toBe('no-store');
      expect(financeApi.statusCode).toBe(200);
      expect(financeApi.headers['cache-control']).toBe('no-store');
      expect(occApi.statusCode).toBe(200);
      expect(occApi.json().occupancySummary).toBeDefined();

      // Static assets: balanced CSS braces + valid JS syntax + light luminous .ai-brief-card + pulse rings + privacy-blur currency helper + zero window.alert in refresh
      const baseCss = readFileSync(join(process.cwd(), 'public/panel-base.css'), 'utf8');
      const motionCss = readFileSync(join(process.cwd(), 'public/panel-motion.css'), 'utf8');
      const motionJs = readFileSync(join(process.cwd(), 'public/panel-motion.js'), 'utf8');
      const appJs = readFileSync(join(process.cwd(), 'public/panel-app.js'), 'utf8');

      expect(checkBalancedCssBraces(baseCss)).toBe(0);
      expect(checkBalancedCssBraces(motionCss)).toBe(0);
      expect(baseCss).toContain('.ai-brief-card');
      expect(baseCss).toContain('#f3f8f5');
      expect(baseCss).not.toContain('#103826');
      expect(baseCss).toContain('grid-template-rows: 1fr');
      expect(baseCss).toContain('grid-template-rows: 0fr');
      const aiCardMatch = baseCss.match(/\.ai-brief-card\s*\{[\s\S]*?\}/);
      expect(aiCardMatch).not.toBeNull();
      expect(aiCardMatch![0]).not.toContain('inset 0 1px 0');
      expect(motionCss).toContain('@keyframes ai-brief-shimmer');
      expect(motionCss).toContain('@keyframes ai-brief-pulse-ring');
      expect(motionCss).toContain('prefers-reduced-motion');
      expect(motionCss).toContain('--ease-out-quint');
      expect(motionCss).toContain('--ease-press');
      expect(motionCss).toContain('vmRingResize');
      expect(appJs).toContain('appendTextWithCurrencyPrivacyBlur');
      expect(appJs).toContain('applyAiBriefCooldownState');
      expect(appJs).toContain("card.setAttribute('data-loading'");
      expect(motionJs).toContain('autoAnimateList');
      const refreshFnMatch = appJs.match(/async function refreshInsightForScope[\s\S]*?finally\s*\{[\s\S]*?\}\s*\}/);
      expect(refreshFnMatch).not.toBeNull();
      expect(refreshFnMatch![0]).not.toMatch(/\balert\(/);
      expect(refreshFnMatch![0]).toContain('showToast');
      expect(() => new vm.Script(motionJs)).not.toThrow();
      expect(() => new vm.Script(appJs)).not.toThrow();
    } finally {
      await app.close();
    }
  });

  it('enriches anonymous signals for empty today, unpriced finance, occupancy sample size, and skips rate-limit quota on unchanged AI cache hits', async () => {
    // 1. Empty today with upcoming session in next 7 days + unpriced session in month
    const nowEmpty = new Date('2026-12-21T09:00:00-03:00');
    const { prisma: pToday } = makeFakePrisma({
      appointments: [
        {
          id: 'next-wed',
          professionalId: PROF_ID,
          patientId: 'pat-x',
          patient: { name: 'Sigiloso Paciente', customSessionPriceCents: null },
          startsAt: new Date('2026-12-23T08:00:00-03:00'),
          endsAt: new Date('2026-12-23T08:50:00-03:00'),
          status: AppointmentStatus.CONFIRMED,
          modality: 'ONLINE',
          presenceConfirmedAt: null,
          priceCents: null,
          paymentStatus: 'PENDING',
        },
        {
          id: 'next-thu',
          professionalId: PROF_ID,
          patientId: 'pat-y',
          patient: { name: 'Outro Paciente', customSessionPriceCents: null },
          startsAt: new Date('2026-12-24T10:00:00-03:00'),
          endsAt: new Date('2026-12-24T10:50:00-03:00'),
          status: AppointmentStatus.CONFIRMED,
          modality: 'IN_PERSON',
          presenceConfirmedAt: null,
          priceCents: 0,
          paymentStatus: 'PAID',
        },
      ],
    });
    // Force defaultSessionPriceCents = null to test unpriced session detection
    const profRef = await (pToday.professional.findUnique as any)({ where: { id: PROF_ID } });
    profRef.defaultSessionPriceCents = null;

    const capturedPayloads: string[] = [];
    const mockFetch = vi.fn(async (_url: any, init?: any) => {
      capturedPayloads.push(String(init?.body ?? ''));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  headline:
                    'Hoje está livre para organização clínica — próxima sessão quarta-feira às 08:00 (2 na semana).',
                  highlights: ['Há 2 sessões do mês ainda sem valor informado no financeiro.'],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const svcLocal = new InsightsService(pToday, {
      env: makeEnv({ AI_INSIGHTS_PROVIDER: 'off' }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const localToday = await svcLocal.getInsight(PROF_ID, 'today', { now: nowEmpty });
    expect(localToday.headline).toContain('quarta-feira');
    expect(localToday.headline).toContain('08:00');
    expect(localToday.headline).not.toContain('Sigiloso');

    const localFinance = await svcLocal.getInsight(PROF_ID, 'finance', {
      month: '2026-12',
      now: nowEmpty,
    });
    expect(localFinance.headline).toContain('sem valor informado');
    expect(localFinance.headline).toContain('1 já paga');
    expect(localFinance.headline).not.toContain('valores nulos');
    expect(localFinance.actions.some((a) => a.id === 'finance-missing-price' && a.action === 'finance-filter' && a.target === 'UNPRICED' && a.label === 'Filtrar sem valor')).toBe(true);
    expect(localFinance.actions.some((a) => a.id === 'finance-set-default-price' && a.action === 'open-settings-pane' && a.target === 'finance')).toBe(true);
    expect(localFinance.actions.some((a) => a.action === 'open-tab' && a.target === 'finance')).toBe(false);

    // 2. Occupancy highlights show absolute sample ("1 de 2 sessões") and do NOT repeat busiest weekday
    const { prisma: pOcc } = makeFakePrisma({
      appointments: [
        {
          id: 'occ-1',
          professionalId: PROF_ID,
          patientId: 'pat-1',
          startsAt: new Date('2026-12-10T10:00:00-03:00'),
          endsAt: new Date('2026-12-10T10:50:00-03:00'),
          status: AppointmentStatus.NO_SHOW,
        },
        {
          id: 'occ-2',
          professionalId: PROF_ID,
          patientId: 'pat-2',
          startsAt: new Date('2026-12-12T10:00:00-03:00'),
          endsAt: new Date('2026-12-12T10:50:00-03:00'),
          status: AppointmentStatus.COMPLETED,
        },
      ],
    });
    const occSvc = new InsightsService(pOcc, {
      env: makeEnv({ AI_INSIGHTS_PROVIDER: 'off' }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const occRes = await occSvc.getInsight(PROF_ID, 'occupancy', { now: nowEmpty });
    const occText = occRes.highlights.join(' ');
    expect(occText).toContain('Capacidade aberta:');
    expect(occText).not.toContain('falta ou cancelamento');
    expect(occText).not.toMatch(/mais cheio|mais movimentad|mais ocioso/i);
    expect(occRes.actions.length).toBeGreaterThan(0);
    expect(occRes.actions.some((a) => a.action === 'focus-weekday' || a.action === 'scroll-section')).toBe(true);
    expect(occRes.actions.some((a) => a.action === 'open-tab')).toBe(false);
    expect(formatListPtBr([])).toBe('');
    expect(formatListPtBr(['1 já paga'])).toBe('1 já paga');
    expect(formatListPtBr(['1 já paga', '1 em atraso'])).toBe('1 já paga e 1 em atraso');
    expect(formatListPtBr(['1 já paga', '1 em atraso', '3 futuras'])).toBe('1 já paga, 1 em atraso e 3 futuras');

    // 3. Unchanged AI cache hit on manual refresh consumes ZERO manual rate-limit quota
    const svcAi = new InsightsService(pToday, {
      env: makeEnv({ AI_INSIGHTS_PROVIDER: 'groq', AI_INSIGHTS_API_KEY: 'test-key' }),
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
      fetchImpl: mockFetch,
      manualRefreshLimitPerHour: 1,
    });
    const firstAi = await svcAi.getInsight(PROF_ID, 'today', {
      forceRefresh: true,
      now: nowEmpty,
    });
    expect(firstAi.source).toBe('ai');
    expect(capturedPayloads.length).toBe(1);
    expect(capturedPayloads[0]).not.toContain('Sigiloso');
    expect(capturedPayloads[0]).not.toContain('Outro Paciente');
    const sentMetrics = JSON.parse(JSON.parse(capturedPayloads[0]!).messages[1].content).metrics;
    expect(sentMetrics.proximas_sessoes_7d).toBe(2);
    expect(sentMetrics.proximo_atendimento_dia_semana).toBe('quarta-feira');
    expect(sentMetrics.proximo_atendimento_hora).toBe('08:00');
    expect(sentMetrics.sessoes_sem_valor_mes).toBe(2);

    // Repeat manual refresh with unchanged metrics (same snapshot -> identical metrics_hash) -> served from AI cache, NO 429, NO extra fetch
    const secondAi = await svcAi.getInsight(PROF_ID, 'today', {
      forceRefresh: true,
      now: nowEmpty,
    });
    expect(secondAi.cacheHit).toBe(true);
    expect(secondAi.source).toBe('ai');
    expect(capturedPayloads.length).toBe(1);
  });
});
