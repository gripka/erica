import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { BRIEFING_TEST_SUMMARY } from '../src/modules/briefing/briefing.data';

const APP_ORIGIN = 'https://vernapsi.com.br';
const VALID_TOKEN = randomBytes(32).toString('hex');

function createTestEnv(overrides: Record<string, string | undefined> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
    APP_BASE_URL: APP_ORIGIN,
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

function extractBriefCookie(setCookieHeader: string | string[] | undefined): string {
  const first = Array.isArray(setCookieHeader) ? setCookieHeader[0] : setCookieHeader;
  expect(first).toBeTruthy();
  return String(first).split(';')[0]!;
}

describe('Painel temporário de segurança (/briefing com cookie HttpOnly, sem segredo na URL)', () => {
  it('retorna 404 stealth em todas as rotas quando SECURITY_BRIEF_TOKEN está ausente, curto ou expirado', async () => {
    for (const cfg of [
      { SECURITY_BRIEF_TOKEN: undefined, SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00' },
      { SECURITY_BRIEF_TOKEN: '', SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00' },
      { SECURITY_BRIEF_TOKEN: 'curto-demais', SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00' },
      { SECURITY_BRIEF_TOKEN: VALID_TOKEN, SECURITY_BRIEF_EXPIRES_AT: '2020-01-01T00:00:00-03:00' },
    ]) {
      const app = await buildApp({
        env: createTestEnv(cfg),
        prisma: createMinimalPrisma(),
      });
      try {
        for (const url of [
          '/briefing',
          '/briefing/telemetry',
          '/briefing/assets/gate.css',
          '/briefing/assets/gate.js',
          '/briefing/assets/briefing.css',
          '/briefing/assets/briefing.js',
          `/briefing/${VALID_TOKEN}`,
          `/briefing/${VALID_TOKEN}/telemetry`,
        ]) {
          const res = await app.inject({ method: 'GET', url });
          expect(res.statusCode).toBe(404);
          expectStealthHeaders(res.headers);
        }

        const unlockRes = await app.inject({
          method: 'POST',
          url: '/briefing/unlock',
          headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
          payload: { code: VALID_TOKEN },
        });
        expect(unlockRes.statusCode).toBe(404);
        expectStealthHeaders(unlockRes.headers);
      } finally {
        await app.close();
      }
    }
  });

  it('bloqueia rotas legadas com token na URL e exige cookie nas rotas privadas', async () => {
    const app = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      // Legacy URL-token routes must return 404
      for (const legacyUrl of [
        `/briefing/${VALID_TOKEN}`,
        `/briefing/${VALID_TOKEN}/telemetry`,
        `/briefing/${VALID_TOKEN}/briefing.js`,
        `/briefing/${VALID_TOKEN}/briefing.css`,
      ]) {
        const res = await app.inject({ method: 'GET', url: legacyUrl });
        expect(res.statusCode).toBe(404);
        expectStealthHeaders(res.headers);
      }

      // Unauthenticated GET /briefing renders clean lock screen with zero leaked data
      const gateRes = await app.inject({ method: 'GET', url: '/briefing' });
      expect(gateRes.statusCode).toBe(200);
      expectStealthHeaders(gateRes.headers);
      const csp = String(gateRes.headers['content-security-policy'] ?? '');
      expect(csp).toContain("script-src 'self'");
      expect(csp).toContain("form-action 'self'");
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).not.toContain('unsafe-inline');

      const gateHtml = gateRes.body;
      expect(gateHtml).toContain('Briefing técnico');
      expect(gateHtml).toContain('Acesso ao resumo técnico');
      expect(gateHtml).toContain('Informe a chave enviada para visualizar o documento.');
      expect(gateHtml).toContain('Chave de acesso');
      expect(gateHtml).toContain('Cole a chave aqui');
      expect(gateHtml).toContain('Mostrar');
      expect(gateHtml).toContain('Continuar');
      expect(gateHtml).not.toContain('Fora de buscadores');
      expect(gateHtml).toContain('type="password"');
      expect(gateHtml).toContain('autocomplete="off"');
      expect(gateHtml).toContain('src="/briefing/assets/gate.js"');
      expect(gateHtml).toContain('href="/briefing/assets/gate.css"');
      expect(gateHtml).not.toMatch(/\son[a-z]+\s*=/i);
      expect(gateHtml).not.toMatch(/<style[\s>]/i);
      expect(gateHtml).not.toMatch(/\sstyle\s*=/i);
      expect(gateHtml).not.toMatch(/SEC-\d|bf-kpi|bf-finding|npm audit|217|31\/01\/2027/i);

      // Gate assets accessible without cookie (no-store)
      const gateCss = await app.inject({ method: 'GET', url: '/briefing/assets/gate.css' });
      expect(gateCss.statusCode).toBe(200);
      expectStealthHeaders(gateCss.headers);
      const gateJs = await app.inject({ method: 'GET', url: '/briefing/assets/gate.js' });
      expect(gateJs.statusCode).toBe(200);
      expectStealthHeaders(gateJs.headers);
      expect(() => new Function(gateJs.body)).not.toThrow();
      expect(gateJs.body).not.toMatch(/\.style\.|localStorage|sessionStorage/);
      expect(gateJs.body).toContain('Ocultar');
      expect(gateJs.body).toContain('Verificando...');

      // Private endpoints require valid session cookie
      for (const privUrl of [
        '/briefing/telemetry',
        '/briefing/assets/briefing.css',
        '/briefing/assets/briefing.js',
      ]) {
        const res = await app.inject({ method: 'GET', url: privUrl });
        expect(res.statusCode).toBe(401);
        expectStealthHeaders(res.headers);
      }
    } finally {
      await app.close();
    }
  });

  it('valida CSRF, rate limit (5/15m), unlock por cookie HttpOnly/SameSite=Strict, painel completo, logout e rotação de token', async () => {
    const app = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: VALID_TOKEN,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });

    let mintedCookie = '';
    try {
      // External Origin blocked (CSRF)
      const csrfFail = await app.inject({
        method: 'POST',
        url: '/briefing/unlock',
        remoteAddress: '203.0.113.10',
        headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
        payload: { code: VALID_TOKEN },
      });
      expect(csrfFail.statusCode).toBe(403);

      // 5 wrong attempts return 401; 6th returns 429
      for (let i = 0; i < 5; i += 1) {
        const bad = await app.inject({
          method: 'POST',
          url: '/briefing/unlock',
          remoteAddress: '203.0.113.55',
          headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
          payload: { code: `wrong-${i}` },
        });
        expect(bad.statusCode).toBe(401);
        expect(bad.json().error).toBe('Chave inválida ou expirada.');
      }
      const rateLimited = await app.inject({
        method: 'POST',
        url: '/briefing/unlock',
        remoteAddress: '203.0.113.55',
        headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
        payload: { code: VALID_TOKEN },
      });
      expect(rateLimited.statusCode).toBe(429);

      // Valid unlock from fresh IP sets secure HttpOnly SameSite=Strict Path=/briefing cookie
      const okUnlock = await app.inject({
        method: 'POST',
        url: '/briefing/unlock',
        remoteAddress: '198.51.100.10',
        headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
        payload: { code: `  ${VALID_TOKEN}  ` },
      });
      expect(okUnlock.statusCode).toBe(200);
      expect(okUnlock.json()).toEqual({ ok: true });
      const rawSetCookie = String(
        Array.isArray(okUnlock.headers['set-cookie'])
          ? okUnlock.headers['set-cookie'][0]
          : okUnlock.headers['set-cookie'],
      );
      expect(rawSetCookie).toContain('vernapsi_brief_session=');
      expect(rawSetCookie).toContain('HttpOnly');
      expect(rawSetCookie).toContain('SameSite=Strict');
      expect(rawSetCookie).toContain('Path=/briefing');
      expect(rawSetCookie).toContain('Secure');
      mintedCookie = extractBriefCookie(okUnlock.headers['set-cookie']);

      // Authenticated GET /briefing renders complete panel with #bf-btn-lock
      const htmlRes = await app.inject({
        method: 'GET',
        url: '/briefing',
        remoteAddress: '198.51.100.10',
        headers: { cookie: mintedCookie },
      });
      expect(htmlRes.statusCode).toBe(200);
      expectStealthHeaders(htmlRes.headers);
      const html = htmlRes.body;
      expect(html).toContain('id="bf-btn-lock"');
      expect(html).toContain('Bloquear');
      expect(html).toContain('src="/briefing/assets/briefing.js"');
      expect(html).toContain('href="/briefing/assets/briefing.css"');
      expect(html).toContain('Aplicação prática em produção: VernaPsi');
      expect(html).toContain('VernaPsi é uma aplicação web para consultórios de psicologia (agenda, prontuário cifrado e financeiro) rodando em produção em servidor Linux próprio.');
      expect(html).toContain('Achados de segurança');
      expect(html).toContain('6/6 alta · 16 corrigidos');
      expect(html).toContain('2 decisões aceitas');
      expect(html).toContain('Acesso temporário · até');
      expect(html).not.toContain('Link temporário');
      expect(html).not.toContain('Fora de buscadores');
      expect(html).toContain('VernaPsi · Resumo técnico');
      expect(html).toContain(`${BRIEFING_TEST_SUMMARY.totals.passed} <span>/ ${BRIEFING_TEST_SUMMARY.totals.total}</span>`);
      expect(html).toContain(`em ${BRIEFING_TEST_SUMMARY.totals.suites} suítes:`);
      expect(html).toContain('id="bf-btn-coverage"');
      expect(html).toContain('id="bf-coverage-modal"');
      expect(html).toContain('Ver cobertura por área');
      expect(html).not.toMatch(/\.(test|spec)\.(ts|js)/i);
      expect(html).not.toMatch(/\b(tests|src)\//i);
      expect(html).toContain('Do acesso do usuário ao banco de dados');
      expect(html).toContain('Trajeto de cada acesso (paciente ou psicólogo) até o PostgreSQL. Selecione uma camada para ver os controles e como foram testados.');
      expect(html).toContain('SEC-CF-01');
      expect(html).toContain('SEC-14');
      expect(html).not.toContain(VALID_TOKEN);
      expect(html).not.toMatch(/\son[a-z]+\s*=/i);
      expect(html).not.toMatch(/<style[\s>]/i);
      expect(html).not.toMatch(/\sstyle\s*=/i);
      expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(html).not.toMatch(/\/\s*10\b/);
      expect(html).not.toMatch(/\/home\/|\/etc\/nginx|DATABASE_URL|SESSION_SECRET|RESEND_API_KEY/i);
      expect(html).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);

      // Authenticated assets & telemetry
      const cssRes = await app.inject({
        method: 'GET',
        url: '/briefing/assets/briefing.css',
        headers: { cookie: mintedCookie },
      });
      expect(cssRes.statusCode).toBe(200);
      expect(cssRes.body).toContain('@media print');

      const jsRes = await app.inject({
        method: 'GET',
        url: '/briefing/assets/briefing.js',
        headers: { cookie: mintedCookie },
      });
      expect(jsRes.statusCode).toBe(200);
      expect(() => new Function(jsRes.body)).not.toThrow();
      expect(jsRes.body).toContain('/briefing/logout');
      expect(jsRes.body).toContain('/briefing/telemetry');
      expect(jsRes.body).not.toMatch(/\.style\./);

      const telRes = await app.inject({
        method: 'GET',
        url: '/briefing/telemetry',
        headers: { cookie: mintedCookie, 'cf-ray': '8f1234567890abcd-GRU' },
      });
      expect(telRes.statusCode).toBe(200);
      expectStealthHeaders(telRes.headers);
      expect(telRes.json().databaseOk).toBe(true);
      expect(telRes.json().viaCloudflare).toBe(true);

      // Logout requires valid Origin and clears cookie
      const badLogout = await app.inject({
        method: 'POST',
        url: '/briefing/logout',
        headers: { origin: 'https://evil.example', cookie: mintedCookie },
      });
      expect(badLogout.statusCode).toBe(403);

      const okLogout = await app.inject({
        method: 'POST',
        url: '/briefing/logout',
        headers: { origin: APP_ORIGIN, cookie: mintedCookie },
      });
      expect(okLogout.statusCode).toBe(200);
      expect(okLogout.json()).toEqual({ ok: true });
      const clearHeader = String(
        Array.isArray(okLogout.headers['set-cookie'])
          ? okLogout.headers['set-cookie'][0]
          : okLogout.headers['set-cookie'],
      );
      expect(clearHeader).toContain('Max-Age=0');
      expect(clearHeader).toContain('Path=/briefing');

      // After logout (no cookie), /briefing shows lock screen again
      const afterLogout = await app.inject({ method: 'GET', url: '/briefing' });
      expect(afterLogout.statusCode).toBe(200);
      expect(afterLogout.body).toContain('Acesso ao resumo técnico');
      expect(afterLogout.body).not.toContain('SEC-CF-01');

      // robots.txt & sw.js isolation
      const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
      expect(robotsRes.statusCode).toBe(200);
      expect(robotsRes.body).toContain('Disallow: /briefing');

      const swRaw = readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
      expect(swRaw).toContain("path === '/briefing'");
      expect(swRaw).toContain("path.startsWith('/briefing/')");
    } finally {
      await app.close();
    }

    // Token rotation immediately invalidates previously minted session cookies
    const rotatedToken = randomBytes(32).toString('hex');
    const appRotated = await buildApp({
      env: createTestEnv({
        SECURITY_BRIEF_TOKEN: rotatedToken,
        SECURITY_BRIEF_EXPIRES_AT: '2027-01-31T23:59:59-03:00',
      }),
      prisma: createMinimalPrisma(),
    });
    try {
      const gateAfterRotate = await appRotated.inject({
        method: 'GET',
        url: '/briefing',
        headers: { cookie: mintedCookie },
      });
      expect(gateAfterRotate.statusCode).toBe(200);
      expect(gateAfterRotate.body).toContain('Acesso ao resumo técnico');
      expect(gateAfterRotate.body).not.toContain('SEC-CF-01');

      const telAfterRotate = await appRotated.inject({
        method: 'GET',
        url: '/briefing/telemetry',
        headers: { cookie: mintedCookie },
      });
      expect(telAfterRotate.statusCode).toBe(401);
    } finally {
      await appRotated.close();
    }
  });
});
