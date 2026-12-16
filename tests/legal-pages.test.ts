import { PrismaClient, Professional } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'https://agenda.ngtserver.com.br',
    SESSION_SECRET: randomBytes(32).toString('hex'),
    TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  });
}

function makeProfessional(): Professional {
  return {
    id: 'prof-legal-1',
    name: 'Dra. Ana Silva',
    slug: 'psicologo-principal',
    email: 'ana@exemplo.com',
    googleSub: 'sub-ana',
    avatarUrl: null,
    crp: '06/123456',
    whatsappInstance: null,
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 1000',
    defaultSessionPriceCents: null,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('Public Brand Pages (/, /vernapsilogo2.png, /vernapsiicon.png, /vernapsilogo.png, /privacidade, /termos) & Links', () => {
  it('serves GET /vernapsilogo2.png, /vernapsiicon.png, and /vernapsilogo.png with image/png, Cache-Control, ETag, and 304 support', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    for (const assetUrl of [
      '/vernapsilogo2.png',
      '/vernapsiicon.png',
      '/vernapsilogo.png',
      '/og-vernapsi.png',
      '/apple-touch-icon.png',
      '/pwa-icon-192.png',
      '/pwa-icon-512.png',
      '/pwa-icon-512-maskable.png',
    ]) {
      const res = await app.inject({ method: 'GET', url: assetUrl });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('image/png');
      expect(String(res.headers['cache-control'] || '')).toContain('max-age=');
      const etag = String(res.headers['etag'] || '');
      expect(etag.length).toBeGreaterThan(4);

      const payload = res.rawPayload;
      expect(payload.length).toBeGreaterThan(1000);
      expect(payload[0]).toBe(0x89);
      expect(payload[1]).toBe(0x50);
      expect(payload[2]).toBe(0x4e);
      expect(payload[3]).toBe(0x47);
      if (assetUrl === '/og-vernapsi.png') {
        expect(payload.length).toBeLessThan(300_000);
        // PNG IHDR chunk width (bytes 16..19) and height (bytes 20..23)
        expect(payload.readUInt32BE(16)).toBe(1200);
        expect(payload.readUInt32BE(20)).toBe(630);
      }

      const cachedRes = await app.inject({
        method: 'GET',
        url: assetUrl,
        headers: { 'if-none-match': etag },
      });
      expect(cachedRes.statusCode).toBe(304);
    }
  });

  it('serves GET / publicly with VernaPsi editorial identity, real pillars, and legal links', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const res = await app.inject({ method: 'GET', url: '/' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    const html = res.body;

    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('class="brand-logo-img" src="/vernapsilogo2.png?v=2"');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 121 / 68');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/painel"');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/termos"');
    expect(html).toContain('privacidade@ngtserver.com.br');
    expect(html).toContain('Modo Privacidade');
    expect(html).toContain('CFP 06/2019');
    expect(html).toContain('Pix');
    expect(html).toContain('Google Calendar');
    expect(html).toContain('Google Meet');
    expect(html).not.toContain('AES-256-GCM');
    expect(html).not.toContain('professional_id');
    expect(html).not.toContain('Bloqueio automático de feriados nacionais');
    expect(html).toContain('@media (max-width: 768px)');
    expect(html).toContain('@media (max-width: 640px)');
    expect(html).toContain('@media (max-width: 480px)');
    expect(html).toContain('@media (prefers-reduced-motion: reduce)');
    expect(html).toContain('padding-inline: 20px');
    expect(html).toContain('class="site-mobile-subnav"');
    expect(html).toContain('class="btn-label-mobile">Entrar<');
    expect(html).toContain('class="btn-label-desktop">Acessar painel<');
    expect(html).toContain('clamp(');
    expect(html).toContain('@view-transition');
    expect(html).toContain('rel="preload" as="style"');
    expect(html).toContain('IntersectionObserver');
    expect(html).toContain('scroll-reveal');
    expect(html).toContain('id="site-mobile-menu-btn"');
    expect(html).toContain('id="site-mobile-subnav"');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const homeScriptMatch = html.match(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/);
    expect(homeScriptMatch).not.toBeNull();
    expect(() => new Function(homeScriptMatch![1])).not.toThrow();
  });

  it('serves GET /privacidade publicly with VernaPsi identity, LGPD, encryption, and Google API Limited Use disclosures', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const res = await app.inject({ method: 'GET', url: '/privacidade' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    const html = res.body;

    expect(html).toContain('Política de Privacidade');
    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('class="brand-logo-img" src="/vernapsilogo2.png?v=2"');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 121 / 68');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/"');
    expect(html).toContain('agenda.ngtserver.com.br');
    expect(html).toContain('LGPD');
    expect(html).toContain('13.709/2018');
    expect(html).toContain('Criptografia');
    expect(html).not.toContain('AES-256-GCM');
    expect(html).not.toContain('professional_id');
    expect(html).toContain('Google API Services User Data Policy');
    expect(html).toContain('Limited Use');
    expect(html).toContain('https://myaccount.google.com/permissions');
    expect(html).toContain('href="/termos"');
    expect(html).toContain('href="/painel"');
    expect(html).toContain('@media (max-width: 768px)');
    expect(html).toContain('@media (max-width: 480px)');
    expect(html).toContain('padding-inline: 20px');
    expect(html).toContain('class="site-mobile-subnav"');
    expect(html).toContain('<details class="doc-toc-mobile');
    expect(html).not.toMatch(/<details[^>]*class="[^"]*doc-toc-mobile[^"]*"[^>]*\bopen\b/);
    expect(html).toContain('Neste documento');
    expect(html).toContain('@view-transition');
    expect(html).toContain('rel="preload" as="style"');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('serves GET /termos publicly with CFP obligations, consent, backups, and responsibility limits', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const res = await app.inject({ method: 'GET', url: '/termos' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    const html = res.body;

    expect(html).toContain('Termos de Serviço');
    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('class="brand-logo-img" src="/vernapsilogo2.png?v=2"');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 121 / 68');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/"');
    expect(html).toContain('agenda.ngtserver.com.br');
    expect(html).toContain('Conselho Federal de Psicologia (CFP)');
    expect(html).toContain('06/2019');
    expect(html).toContain('transcrições');
    expect(html).toContain('backup');
    expect(html).toContain('Limitações de Responsabilidade');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/painel"');
    expect(html).toContain('@media (max-width: 768px)');
    expect(html).toContain('@media (max-width: 480px)');
    expect(html).toContain('padding-inline: 20px');
    expect(html).toContain('class="site-mobile-subnav"');
    expect(html).toContain('<details class="doc-toc-mobile');
    expect(html).not.toMatch(/<details[^>]*class="[^"]*doc-toc-mobile[^"]*"[^>]*\bopen\b/);
    expect(html).toContain('@view-transition');
    expect(html).toContain('rel="preload" as="style"');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('includes VernaPsi favicon/logo, legal links, valid script syntax, and intact DOM IDs on /login, /painel, and /agendar/:slug', async () => {
    const prof = makeProfessional();
    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(
          async ({ where }: { where: { slug?: string; id?: string } }) => {
            if (where.slug) return where.slug === prof.slug ? prof : null;
            if (where.id) return where.id === prof.id ? prof : null;
            return null;
          },
        ),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const env = makeEnv();
    const app = await buildApp({ env, prisma });

    const unauthPanel = await app.inject({ method: 'GET', url: '/painel' });
    expect(unauthPanel.statusCode).toBe(302);
    expect(unauthPanel.headers.location).toBe('/login');

    // Dedicated lightweight /login SSR page
    const loginRes = await app.inject({ method: 'GET', url: '/login' });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.body.length).toBeLessThan(20_000);
    expect(loginRes.body).toContain('@view-transition');
    expect(loginRes.body).toContain('rel="preload" as="style"');
    expect(loginRes.body).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(loginRes.body).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(loginRes.body).toContain('class="login-logo" src="/vernapsilogo2.png?v=2"');
    expect(loginRes.body).toContain('Acesse seu consultório');
    expect(loginRes.body).not.toContain('Clarea');
    expect(loginRes.body).not.toContain('Agenda Psico');
    expect(loginRes.body).toContain('#134a31');
    expect(loginRes.body).toContain('#f8f7f3');
    expect(loginRes.body).toContain('Plus Jakarta Sans');
    expect(loginRes.body).toContain('href="/"');
    expect(loginRes.body).toContain('href="/privacidade"');
    expect(loginRes.body).toContain('href="/termos"');
    expect(loginRes.body).toContain('Política de Privacidade');
    expect(loginRes.body).toContain('Termos de Uso');
    expect(loginRes.body).toContain('@media (hover: hover) and (pointer: fine)');
    expect(loginRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const loginScriptMatch = loginRes.body.match(
      /<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/,
    );
    expect(loginScriptMatch).not.toBeNull();
    expect(() => new Function(loginScriptMatch![1])).not.toThrow();
    const loginHtmlIds = new Set(Array.from(loginRes.body.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const loginReferencedIds = Array.from(
      loginScriptMatch![1].matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g),
      (m) => m[1],
    );
    expect(loginReferencedIds.filter((id) => !loginHtmlIds.has(id))).toEqual([]);

    // Authenticated /painel SSR page
    const sessionCookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, env.SESSION_SECRET)}`;
    const panelRes = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie: sessionCookie },
    });
    expect(panelRes.statusCode).toBe(200);
    expect(loginRes.body.length).toBeLessThan(panelRes.body.length / 10);
    expect(panelRes.body).toContain('@view-transition');
    expect(panelRes.body).toContain('rel="preload" as="style"');
    expect(panelRes.body).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(panelRes.body).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(panelRes.body).toContain('class="login-logo" src="/vernapsilogo2.png?v=2"');
    expect(panelRes.body).toContain('class="brand-logo" src="/vernapsilogo2.png?v=2"');
    expect(panelRes.body).toContain('Acesse seu consultório');
    expect(panelRes.body).not.toContain('Clarea');
    expect(panelRes.body).not.toContain('Agenda Psico');
    expect(panelRes.body).toContain('#134a31');
    expect(panelRes.body).toContain('#f8f7f3');
    expect(panelRes.body).toContain('Plus Jakarta Sans');
    expect(panelRes.body).toContain('href="/"');
    expect(panelRes.body).toContain('href="/privacidade"');
    expect(panelRes.body).toContain('href="/termos"');
    expect(panelRes.body).toContain('Política de Privacidade');
    expect(panelRes.body).toContain('Termos de Uso');
    expect(panelRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const panelScriptMatch = panelRes.body.match(
      /<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/,
    );
    expect(panelScriptMatch).not.toBeNull();
    expect(() => new Function(panelScriptMatch![1])).not.toThrow();

    const htmlIds = new Set(Array.from(panelRes.body.matchAll(/\bid=["']([^"']+)["']/g), (m) => m[1]));
    const referencedIds = Array.from(
      panelScriptMatch![1].matchAll(/document\.getElementById\(['"]([^'"]+)['"]\)/g),
      (m) => m[1],
    );
    const missingIds = referencedIds.filter((id) => !htmlIds.has(id));
    expect(missingIds).toEqual([]);

    const bookingRes = await app.inject({
      method: 'GET',
      url: '/agendar/psicologo-principal',
    });
    expect(bookingRes.statusCode).toBe(200);
    expect(bookingRes.body).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(bookingRes.body).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(bookingRes.body).toContain('class="booking-header-logo" src="/vernapsilogo2.png?v=2"');
    expect(bookingRes.body).toContain('class="footer-brand-logo" src="/vernapsiicon.png?v=2"');
    expect(bookingRes.body).toContain('VernaPsi');
    expect(bookingRes.body).not.toContain('Clarea');
    expect(bookingRes.body).toContain('#134a31');
    expect(bookingRes.body).toContain('#f8f7f3');
    expect(bookingRes.body).toContain('Plus Jakarta Sans');
    expect(bookingRes.body).toContain('href="/privacidade"');
    expect(bookingRes.body).toContain('href="/termos"');
    expect(bookingRes.body).toContain('Política de Privacidade');
    expect(bookingRes.body).toContain('Termos de Serviço');
    expect(bookingRes.body).toContain('overflow-x: clip');
    expect(bookingRes.body).toContain('booking-reveal');
    expect(bookingRes.body).toContain('bookingShimmer');
    expect(bookingRes.body).toContain('bk-cal-skeleton');
    expect(bookingRes.body).toContain('bk-slots-skeleton');
    expect(bookingRes.body).toContain('id="prof-avatar"');
    expect(bookingRes.body).toContain('width="58" height="58"');
    expect(bookingRes.body).toContain('min-height: 1.35em');
    expect(bookingRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const notFoundBookingRes = await app.inject({
      method: 'GET',
      url: '/agendar/inexistente-vernapsi-test',
    });
    expect(notFoundBookingRes.statusCode).toBe(404);
    expect(notFoundBookingRes.body).toContain('Agenda não encontrada');
    expect(notFoundBookingRes.body).toContain('/vernapsilogo2.png?v=2');
    expect(notFoundBookingRes.body).not.toContain('Clarea');
    expect(notFoundBookingRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('dynamically resolves vernapsi.com.br in /, /privacidade, and /termos when APP_BASE_URL switches without legacy hardcodes', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const vernapsiEnv = loadEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
      ADMIN_API_KEY: 'test-admin-key-1234',
      WHATSAPP_PROVIDER: 'disabled',
      CALENDAR_PROVIDER: 'local',
      APP_BASE_URL: 'https://vernapsi.com.br',
      SESSION_SECRET: randomBytes(32).toString('hex'),
      TOKEN_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
    });

    const app = await buildApp({ env: vernapsiEnv, prisma });

    for (const routePath of ['/', '/privacidade', '/termos']) {
      const res = await app.inject({ method: 'GET', url: routePath });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain('vernapsi.com.br');
      expect(res.body).toContain('privacidade@vernapsi.com.br');
      expect(res.body).toContain(`href="https://vernapsi.com.br${routePath}"`);
      expect(res.body).not.toContain('ngtserver');

      // Open Graph & Twitter Card tags
      expect(res.body).toContain('<meta name="description" content="');
      expect(res.body).toContain('<meta property="og:type" content="website" />');
      expect(res.body).toContain('<meta property="og:site_name" content="VernaPsi" />');
      expect(res.body).toContain('<meta property="og:locale" content="pt_BR" />');
      expect(res.body).toContain(`<meta property="og:url" content="https://vernapsi.com.br${routePath}" />`);
      expect(res.body).toContain('<meta property="og:title" content="');
      expect(res.body).toContain('<meta property="og:description" content="');
      expect(res.body).toContain('<meta property="og:image" content="https://vernapsi.com.br/og-vernapsi.png" />');
      expect(res.body).toContain('<meta property="og:image:width" content="1200" />');
      expect(res.body).toContain('<meta property="og:image:height" content="630" />');
      expect(res.body).toContain('<meta name="twitter:card" content="summary_large_image" />');
      expect(res.body).toContain('<meta name="twitter:image" content="https://vernapsi.com.br/og-vernapsi.png" />');
    }
  });
});
