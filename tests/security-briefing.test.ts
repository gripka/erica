import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';

const VALID_TOKEN = randomBytes(32).toString('hex');

function createTestEnv(overrides: Record<string, string | undefined> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    APP_BASE_URL: 'https://vernapsi.com.br',
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY:
      'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    ADMIN_API_KEY: 'test-admin-api-key-super-secret',
    ...overrides,
  });
}

function createMinimalPrisma() {
  return {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    professional: { findUnique: vi.fn(async () => null), findFirst: vi.fn(async () => null) },
    session: { findUnique: vi.fn(async () => null) },
  } as any;
}

function expectStealthHeaders(headers: Record<string, unknown>) {
  expect(String(headers['x-robots-tag'] ?? '')).toContain('noindex');
  expect(String(headers['x-robots-tag'] ?? '')).toContain('nofollow');
  expect(String(headers['x-robots-tag'] ?? '')).toContain('noarchive');
  expect(String(headers['x-robots-tag'] ?? '')).toContain('nosnippet');
  expect(String(headers['cache-control'] ?? '')).toContain('no-store');
  expect(String(headers['pragma'] ?? '')).toBe('no-cache');
  expect(String(headers['referrer-policy'] ?? '')).toBe('no-referrer');
}

describe('Resumo técnico temporário de segurança (/briefing/:token)', () => {
  it('retorna 404 stealth em todas as rotas quando SECURITY_BRIEF_TOKEN está ausente ou curto', async () => {
    for (const badConfig of [undefined, '', 'token-curto-demais']) {
      const app = await buildApp({
        env: createTestEnv({
          SECURITY_BRIEF_TOKEN: badConfig,
          SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
        }),
        prisma: createMinimalPrisma(),
      });
      try {
        for (const url of [
          `/briefing/${VALID_TOKEN}`,
          `/briefing/${VALID_TOKEN}/briefing.css`,
          `/briefing/${VALID_TOKEN}/briefing.js`,
          `/briefing/${VALID_TOKEN}/telemetry`,
          '/briefing',
        ]) {
          const res = await app.inject({ method: 'GET', url });
          expect(res.statusCode).toBe(404);
          expectStealthHeaders(res.headers);
        }
      } finally {
        await app.close();
      }
    }
  });

  it('retorna 404 stealth para token incorreto ou expirado', async () => {
    const appWrong = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      const wrongToken = randomBytes(32).toString('hex');
      for (const suffix of ['', '/briefing.css', '/briefing.js', '/telemetry']) {
        const res = await appWrong.inject({
          method: 'GET',
          url: `/briefing/${wrongToken}${suffix}`,
        });
        expect(res.statusCode).toBe(404);
        expectStealthHeaders(res.headers);
      }
    } finally {
      await appWrong.close();
    }

    const appExpired = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2020-01-01T00:00:00-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      for (const suffix of ['', '/briefing.css', '/briefing.js', '/telemetry']) {
        const res = await appExpired.inject({
          method: 'GET',
          url: `/briefing/${VALID_TOKEN}${suffix}`,
        });
        expect(res.statusCode).toBe(404);
        expectStealthHeaders(res.headers);
      }
    } finally {
      await appExpired.close();
    }
  });

  it('serve apenas dados objetivos (zero notas /10, zero jargão pesado, zero OpSec leaks) com CSP estrita', async () => {
    const app = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      const htmlRes = await app.inject({
        method: 'GET',
        url: `/briefing/${VALID_TOKEN}`,
        remoteAddress: '198.51.100.10',
      });
      expect(htmlRes.statusCode).toBe(200);
      expectStealthHeaders(htmlRes.headers);
      const csp = String(htmlRes.headers['content-security-policy'] ?? '');
      expect(csp).toContain("script-src 'self'");
      expect(csp).toContain("style-src 'self'");
      expect(csp).not.toContain('unsafe-inline');
      expect(csp).not.toContain('fonts.googleapis.com');

      const html = htmlRes.body;
      expect(html).toContain('lang="pt-BR"');
      expect(html).toContain('<meta name="robots" content="noindex, nofollow, noarchive" />');
      expect(html).not.toMatch(/\son[a-z]+\s*=/i);
      expect(html).not.toMatch(/<style[\s>]/i);
      expect(html).not.toMatch(/\sstyle\s*=/i);
      const scriptTags = html.match(/<script\b[^>]*>/gi) ?? [];
      expect(scriptTags.length).toBe(1);
      expect(scriptTags[0]).toContain(`src="/briefing/${VALID_TOKEN}/briefing.js"`);

      // No external CDNs or emojis
      expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.|unpkg\.com|cdn\.jsdelivr/i);
      expect(html).not.toMatch(/\p{Extended_Pictographic}/u);

      // Zero self-assigned scores (/10 or fake maturity deltas)
      expect(html).not.toMatch(/\/\s*10\b/);
      expect(html).not.toContain('9,4');
      expect(html).not.toContain('7,7');
      expect(html).not.toContain('6,2');

      // Zero heavy jargon or AI clichés
      const banned = [
        'robusto',
        'ecossistema',
        'holístico',
        'jornada',
        'excelência',
        'revolucionar',
        'potencializar',
        'estado da arte',
        'nível enterprise',
        'solução definitiva',
        'pilares estratégicos',
        'toctou',
        'fail-closed',
        'compliance-by-design',
        'vetores ofensivos',
      ];
      for (const word of banned) {
        expect(html.toLowerCase()).not.toContain(word);
      }

      // OpSec hygiene: no local paths, no raw IP addresses, no secrets
      expect(html).not.toMatch(/\/home\/|\/etc\/nginx|DATABASE_URL|SESSION_SECRET|RESEND_API_KEY/i);
      expect(html).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);

      // Official brand icon instead of generic square "V"
      expect(html).toContain('/vernapsiicon.png?v=2');
      expect(html).not.toContain('bf-brand-mark');

      // New natural copy & removal of defensive/meta AI lines
      expect(html).toContain('Aplicação prática em produção: VernaPsi');
      expect(html).toContain('Resumo técnico de segurança · Gabriel Ripka');
      expect(html).toContain('Testes tentando burlar o sistema (6 cenários)');
      expect(html).toContain('Cenários automatizados direto na API. Clique em um item para ver o que é testado.');
      expect((html.match(/class="bf-vector-btn"/g) ?? []).length).toBe(6);
      expect((html.match(/class="bf-vector-detail" hidden/g) ?? []).length).toBe(6);
      expect(html).not.toContain('O que simula:');
      expect(html).not.toContain('Como o servidor segura:');
      expect(html).toContain('Envia campos proibidos (role, plan, accountStatus, trialEndsAt) em alterações de perfil e resgate de convite. A validação descarta ou rejeita qualquer campo fora do permitido antes de chegar ao banco.');
      expect(html).toContain('A checagem fechou três pontos: login de conta suspensa passou a retornar 403 sem abrir sessão, o link público de agendamento fecha automaticamente e as escritas operacionais ficam bloqueadas, mantendo leitura e exportação liberadas.');
      expect(html).toContain('Ao tentar alterar o papel de membros (como adicionar recepção ou novos profissionais) acima do teto do plano, a operação roda em transação com trava no registro da clínica e recusa a mudança.');
      expect(html).toContain('Dispara duas aceitações simultâneas para o mesmo convite de uso único; a atualização atômica no banco garante que só a primeira conclui. Também barra com 403 qualquer tentativa de emitir convite com papel de dono.');
      expect(html).toContain('Valida que um admin não consegue desativar o dono da clínica (403), que consultas e edições filtram sempre pelo profissional dono do dado e que rotas de /admin devolvem 404 para usuários comuns.');
      expect(html).toContain('Confere que o PostgreSQL roda isolado na rede interna sem porta publicada no host e que rotas antigas de gestão ou de desenvolvimento permanecem desligadas, retornando 404.');
      expect(html).toContain('Cópias de segurança lógicas periódicas do banco');
      expect(html).toContain('bf-hatch-edge');
      expect(html).not.toContain('bf-outcome-ok');
      expect(html).not.toContain('bf-outcome-fixed');
      expect(html).toContain('Selecione uma etapa para ver os controles ativos e como foram validados.');
      expect(html).toContain('Distribuição dos 18 itens levantados na revisão.');
      expect(html).not.toContain('Borda e Rede');
      expect(html).not.toContain('Borda/Rede');
      expect(html).toContain('data-filter-front="edge" aria-pressed="false">Rede</button>');
      expect(html).toContain('Decisões tomadas nos ajustes');
      expect(html).not.toContain('O que ficou de fora agora');
      expect(html).toContain('Onde optei por equilibrar segurança sem travar o uso do sistema.');
      expect(html).toContain('Mostrando 6 de 18 itens — filtro: Alta');
      expect(html).toContain('Ver todos os 18');
      expect((html.match(/class="bf-finding-row"[^>]*\bhidden\b/g) ?? []).length).toBe(12);
      expect(html).toContain('id="bf-btn-criteria"');
      expect(html).toContain('Ver critério de classificação');
      expect(html).toContain('id="bf-kpi-status" class="bf-kpi-status-text">Operacional</span>');
      expect(html).not.toContain('id="bf-kpi-latency"');
      expect(html).toContain('bf-print-layers print-only');
      expect(html).toContain('Listagem completa — 18 itens verificados');
      expect(html).toContain('id="bf-criteria-box" class="bf-criteria-box" aria-label="Critério usado na classificação" hidden');
      expect(html).not.toContain('sem notas subjetivas nem dados de clientes');
      expect(html).not.toContain('Contagem direta de itens da revisão, sem notas');
      expect(html).not.toContain('sem caminhos internos de servidor, IPs de origem ou dados pessoais');
      expect(html).not.toContain('Escolhas conscientes para manter o sistema confiável e dentro da lei');

      // Mature layout + interactive controls
      expect(html).toContain('bf-kpi-strip');
      expect(html).toContain('bf-tabs');
      expect(html).toContain('bf-tab-count');
      expect(html).toContain('bf-status-badge');
      expect(html).toContain('AES-256-GCM ativa');
      expect(html).toContain('Rotas legadas desligadas');
      expect(html).toContain('Link temporário · até 31/01/2027 (');
      expect(html).toContain('bf-search-input');
      expect(html).toContain('bf-btn-clear-filters');
      expect((html.match(/class="bf-seg-btn/g) ?? []).length).toBe(18);
      expect((html.match(/class="bf-front-row"/g) ?? []).length).toBe(4);
      expect(html).not.toContain('class="bf-tradeoff"');

      // Explicit priority classification criteria legend
      expect(html).toContain('Critério usado na classificação');
      expect(html).toContain('bf-pill-critical');
      expect(html).toContain('acesso direto a dados clínicos, invasão de conta ou controle do servidor sem autenticação.');
      expect(html).toContain('permite contornar a borda, enfraquecer conexão/criptografia ou explorar falha em pacote em uso.');
      expect(html).toContain('falha de regra de negócio (exige conta ou condição específica) ou reforço de isolamento e cabeçalhos.');
      expect(html).toContain('ajuste preventivo, higiene de e-mail/logs ou melhoria planejada sem risco imediato.');

      // Factual anchors present
      expect(html).toContain('npm audit');
      expect(html).toContain('Mantido assim');
      expect(html).toContain('217');
      expect(html).toContain('16');
      expect(html).toContain('18');
      for (const id of [
        'SEC-CF-01', 'SEC-CF-02', 'SEC-CF-03', 'SEC-CF-04',
        'SEC-01', 'SEC-02', 'SEC-03', 'SEC-04', 'SEC-05', 'SEC-06', 'SEC-07',
        'SEC-08', 'SEC-09', 'SEC-10', 'SEC-11', 'SEC-12', 'SEC-13', 'SEC-14',
      ]) {
        expect(html).toContain(id);
      }

      // CSS & JS checks
      const cssRes = await app.inject({
        method: 'GET',
        url: `/briefing/${VALID_TOKEN}/briefing.css`,
        remoteAddress: '198.51.100.10',
      });
      expect(cssRes.statusCode).toBe(200);
      expectStealthHeaders(cssRes.headers);
      expect(cssRes.body).toContain('color-scheme: light only');
      expect(cssRes.body).toContain('#f8f7f3');
      expect(cssRes.body).toContain('#134a31');
      expect(cssRes.body).toContain('@media print');
      expect(cssRes.body).toContain('size: A4 portrait;');
      expect(cssRes.body).toContain('print-color-adjust: exact;');
      expect(cssRes.body).toContain('counter(page)');
      expect(cssRes.body).toContain('@bottom-left');
      expect(cssRes.body).toContain('@bottom-right');
      expect(cssRes.body).not.toContain('repeating-linear-gradient');
      expect(cssRes.body).toContain('height: 22px;');
      expect(cssRes.body).toContain('.bf-status-badge');
      expect(cssRes.body).toContain('.bf-vector-detail');
      expect(cssRes.body).toContain('.bf-vector-chevron');
      expect(cssRes.body).not.toMatch(/border-(left|top|bottom|right):\s*[2-9]px/);
      expect(cssRes.body).not.toContain('is-passed');

      const jsRes = await app.inject({
        method: 'GET',
        url: `/briefing/${VALID_TOKEN}/briefing.js`,
        remoteAddress: '198.51.100.10',
      });
      expect(jsRes.statusCode).toBe(200);
      expectStealthHeaders(jsRes.headers);
      expect(() => new Function(jsRes.body)).not.toThrow();
      expect(jsRes.body.toLowerCase()).not.toContain('fail-closed');
      expect(jsRes.body).not.toMatch(/\.style\./);
      expect(jsRes.body).not.toContain('Borda/Rede');
      expect(jsRes.body).not.toContain('Borda e Rede');

      // Telemetry JSON (direct + via Cloudflare header)
      const telRes = await app.inject({
        method: 'GET',
        url: `/briefing/${VALID_TOKEN}/telemetry`,
        remoteAddress: '198.51.100.10',
      });
      expect(telRes.statusCode).toBe(200);
      expectStealthHeaders(telRes.headers);
      const tel = telRes.json();
      expect(tel.databaseOk).toBe(true);
      expect(tel.dbOk).toBe(true);
      expect(typeof tel.databaseLatencyMs).toBe('number');
      expect(typeof tel.dbLatencyMs).toBe('number');
      expect(typeof tel.memoryRssMb).toBe('number');
      expect(tel.memoryRssMb).toBeGreaterThan(0);
      expect(tel.viaCloudflare).toBe(false);
      expect(tel.edgeLabel).toBe('HTTPS + HSTS');
      expect(tel.clinicalKeyLoaded).toBe(true);
      expect(tel.devAndLegacyRoutesDisabled).toBe(true);
      expect(typeof tel.daysRemaining).toBe('number');
      expect(tel.daysRemaining).toBeGreaterThan(0);
      expect(tel.httpsMode).toBe('HTTPS + HSTS');
      expect(tel.originAuthMode).toBe('mTLS ativo');
      expect(typeof tel.uptimeLabel).toBe('string');

      // No software versions, hostnames, paths, IPs or secrets in telemetry JSON
      expect(telRes.body).not.toMatch(/\/home\/|\/etc\/nginx|v\d+\.\d+\.\d+|node\/|nginx\/|CLINICAL_DATA_ENCRYPTION_KEY|SESSION_SECRET/i);
      expect(telRes.body).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);

      const telCfRes = await app.inject({
        method: 'GET',
        url: `/briefing/${VALID_TOKEN}/telemetry`,
        remoteAddress: '198.51.100.10',
        headers: { 'cf-ray': '8f1234567890abcd-GRU' },
      });
      expect(telCfRes.statusCode).toBe(200);
      expect(telCfRes.json().viaCloudflare).toBe(true);
      expect(telCfRes.json().edgeLabel).toBe('Via Cloudflare');

      // robots.txt & sw.js isolation
      const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
      expect(robotsRes.statusCode).toBe(200);
      expect(robotsRes.body).not.toContain('briefing');

      const swRaw = readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
      expect(swRaw).toContain("path.startsWith('/briefing/')");
    } finally {
      await app.close();
    }
  });

  it('aplica rate limit de 30 req/min por IP nas rotas de briefing', async () => {
    const app = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      let lastStatus = 0;
      for (let i = 0; i < 31; i += 1) {
        const res = await app.inject({
          method: 'GET',
          url: `/briefing/${VALID_TOKEN}/telemetry`,
          remoteAddress: '203.0.113.77',
        });
        lastStatus = res.statusCode;
      }
      expect(lastStatus).toBe(429);
    } finally {
      await app.close();
    }
  });
});
