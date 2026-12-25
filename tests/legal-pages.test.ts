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
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('Public Brand Pages (/, /privacidade, /termos, /robots.txt, /sitemap.xml, WebP/OG assets) & SEO', () => {
  it('serves PNG, OG image (1200x630), and WebP landing screenshots with immutable Cache-Control, ETag, and 304 support', async () => {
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
      '/og-image.png',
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
      if (assetUrl === '/og-image.png' || assetUrl === '/og-vernapsi.png') {
        expect(payload.length).toBeLessThan(300_000);
        // PNG IHDR chunk width (bytes 16..19) and height (bytes 20..23)
        expect(payload.readUInt32BE(16)).toBe(1200);
        expect(payload.readUInt32BE(20)).toBe(630);
      }
      if (assetUrl === '/og-image.png') {
        expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      }

      const cachedRes = await app.inject({
        method: 'GET',
        url: assetUrl,
        headers: { 'if-none-match': etag },
      });
      expect(cachedRes.statusCode).toBe(304);
    }

    for (const webpUrl of [
      '/images/landing/desktop-agenda.webp',
      '/images/landing/desktop-pacientes.webp',
      '/images/landing/desktop-pacientes-privacidade.webp',
      '/images/landing/desktop-financeiro.webp',
      '/images/landing/desktop-financeiro-privacidade.webp',
      '/images/landing/mobile-agenda-mes.webp',
      '/images/landing/mobile-agenda-dia.webp',
    ]) {
      const res = await app.inject({ method: 'GET', url: `${webpUrl}?v=3` });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('image/webp');
      expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      const etag = String(res.headers['etag'] || '');
      expect(etag.length).toBeGreaterThan(4);

      const payload = res.rawPayload;
      expect(payload.length).toBeGreaterThan(5_000);
      expect(payload.length).toBeLessThan(200_000);
      // RIFF....WEBP magic header
      expect(payload.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(payload.subarray(8, 12).toString('ascii')).toBe('WEBP');

      const cachedRes = await app.inject({
        method: 'GET',
        url: webpUrl,
        headers: { 'if-none-match': etag },
      });
      expect(cachedRes.statusCode).toBe(304);
    }
  });

  it('serves GET /robots.txt and GET /sitemap.xml with exact crawl policies and dynamic base URL', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });

    const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robotsRes.statusCode).toBe(200);
    expect(robotsRes.headers['content-type']).toContain('text/plain');
    expect(robotsRes.body).toContain('User-agent: *');
    expect(robotsRes.body).toContain('Allow: /');
    expect(robotsRes.body).toContain('Allow: /planos');
    expect(robotsRes.body).toContain('Allow: /privacidade');
    expect(robotsRes.body).toContain('Allow: /termos');
    expect(robotsRes.body).toContain('Disallow: /painel');
    expect(robotsRes.body).toContain('Disallow: /login');
    expect(robotsRes.body).toContain('Disallow: /acesso');
    expect(robotsRes.body).toContain('Disallow: /api/');
    expect(robotsRes.body).toContain('Disallow: /auth/');
    expect(robotsRes.body).toContain('Disallow: /anamnese/');
    expect(robotsRes.body).toContain('Disallow: /agendar/');
    expect(robotsRes.body).toContain('Sitemap: https://agenda.ngtserver.com.br/sitemap.xml');

    const sitemapRes = await app.inject({ method: 'GET', url: '/sitemap.xml' });
    expect(sitemapRes.statusCode).toBe(200);
    expect(sitemapRes.headers['content-type']).toContain('application/xml');
    expect(sitemapRes.body).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(sitemapRes.body).toContain('<loc>https://agenda.ngtserver.com.br/</loc>');
    expect(sitemapRes.body).toContain('<loc>https://agenda.ngtserver.com.br/planos</loc>');
    expect(sitemapRes.body).toContain('<loc>https://agenda.ngtserver.com.br/privacidade</loc>');
    expect(sitemapRes.body).toContain('<loc>https://agenda.ngtserver.com.br/termos</loc>');
    expect(sitemapRes.body).toContain('<lastmod>2026-12-25</lastmod>');
    expect(sitemapRes.body).not.toContain('/painel');
    expect(sitemapRes.body).not.toContain('/login');
  });

function extractVisibleText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseJsonLdGraph(html: string, expectedNonce: string): Array<Record<string, unknown>> {
  const matches = Array.from(
    html.matchAll(/<script\s+nonce="([^"]+)"\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g),
  );
  expect(matches.length).toBeGreaterThan(0);
  const graph: Array<Record<string, unknown>> = [];
  for (const [, scriptNonce, rawJson] of matches) {
    expect(scriptNonce).toBe(expectedNonce);
    const parsed = JSON.parse(rawJson) as { '@graph'?: Array<Record<string, unknown>> };
    expect(Array.isArray(parsed['@graph'])).toBe(true);
    graph.push(...(parsed['@graph'] ?? []));
  }
  return graph;
}

function assertNoInlineHandlersAndValidScripts(html: string, cspHeader: string | undefined): string {
  const csp = String(cspHeader || '');
  const nonceMatch = csp.match(/'nonce-([^']+)'/);
  expect(nonceMatch).not.toBeNull();
  const nonce = nonceMatch![1];

  const htmlWithoutScripts = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  expect(htmlWithoutScripts).not.toMatch(/\son(?:click|change|submit|input|keydown|keyup|focus|blur|load|error|mouseover|mouseout)\s*=/i);

  const scriptMatches = Array.from(html.matchAll(/<script(?:\s+nonce="([^"]+)")?>([\s\S]*?)<\/script>/g));
  expect(scriptMatches.length).toBeGreaterThan(0);
  for (const [, scriptNonce, scriptBody] of scriptMatches) {
    expect(scriptNonce).toBe(nonce);
    expect(() => new Function(scriptBody)).not.toThrow();
  }
  return nonce;
}

  it('serves GET / publicly with real WebP screenshots, commercial human copy, lightbox, and full JSON-LD SEO', async () => {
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
    const visibleText = extractVisibleText(html);

    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect((html.match(/<h1\b/gi) ?? []).length).toBe(1);
    expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
    expect(html).toContain('<meta name="theme-color" content="#134a31" />');
    expect(html).toContain('class="brand-icon-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('<span class="brand-wordmark">VernaPsi</span>');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/painel"');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/termos"');
    expect(html).toContain('contato@ngtserver.com.br');

    // Real optimized WebP screenshots, interactive Normal x Privacy comparator, lazy loading, dimensions, alt text, and zero-scroll lightbox
    expect(html).toContain('/images/landing/desktop-agenda.webp?v=3');
    expect(html).toContain('/images/landing/mobile-agenda-mes.webp?v=3');
    expect(html).toContain('/images/landing/mobile-agenda-dia.webp?v=3');
    expect(html).toContain('/images/landing/desktop-pacientes.webp?v=3');
    expect(html).toContain('/images/landing/desktop-pacientes-privacidade.webp?v=3');
    expect(html).toContain('/images/landing/desktop-financeiro.webp?v=3');
    expect(html).toContain('/images/landing/desktop-financeiro-privacidade.webp?v=3');
    expect(html).toContain('fetchpriority="high"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('id="landing-lightbox"');
    expect(html).toContain('id="lightbox-privacy-btn"');
    expect(html).toContain('data-compare-id="pacientes"');
    expect(html).toContain('data-compare-id="financeiro"');
    expect(html).toContain('role="slider"');
    expect(html).toContain('data-lightbox-privacy-src="/images/landing/desktop-pacientes-privacidade.webp?v=3"');
    expect(html).toContain('data-lightbox-privacy-src="/images/landing/desktop-financeiro-privacidade.webp?v=3"');
    const landingImgs = Array.from(html.matchAll(/<img\b[^>]*src="\/images\/landing\/[^"]+"[^>]*>/gi));
    expect(landingImgs.length).toBeGreaterThanOrEqual(7);
    for (const [imgTag] of landingImgs) {
      expect(imgTag).toMatch(/\bwidth="\d+"/);
      expect(imgTag).toMatch(/\bheight="\d+"/);
      expect(imgTag).toMatch(/\balt="[^"]{20,}"/);
    }

    // Structural CSS & anti-regression integrity check (balanced braces + zero undefined CSS variables)
    const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
    expect(styleMatch).not.toBeNull();
    const css = styleMatch![1];
    const openBraces = (css.match(/\{/g) ?? []).length;
    const closeBraces = (css.match(/\}/g) ?? []).length;
    expect(openBraces).toBe(closeBraces);
    expect(openBraces).toBeGreaterThan(40);

    const declaredVars = new Set(Array.from(css.matchAll(/(--[a-z0-9-]+)\s*:/gi), (m) => m[1]));
    const referencedVars = Array.from(css.matchAll(/var\(\s*(--[a-z0-9-]+)/gi), (m) => m[1]);
    const undefinedVars = referencedVars.filter(
      (varName) => !declaredVars.has(varName) && varName !== '--reveal-delay',
    );
    expect(undefinedVars).toEqual([]);

    for (const selector of [
      '.container',
      '.btn-primary',
      '.btn-secondary',
      '.cta-btn-light',
      '.hero-grid',
      '.hero-mobile-overlay',
      '.showcase-row',
      '.mobile-pair-grid',
      '.phone-frame',
      '.security-card',
      '.faq-trigger',
      '.faq-panel',
      '.cta-box',
      '.compare-card',
      '.compare-stage',
      '.compare-img-privacy',
      '.compare-divider',
      '.compare-handle',
      '.compare-pill-btn',
      '.compare-expand-btn',
      '.lightbox-backdrop',
      '.lightbox-privacy-btn',
      '.mobile-menu-btn',
      '.site-mobile-subnav',
      '.mobile-subnav-cta',
    ]) {
      expect(css).toContain(selector);
    }

    // Comparator clip-path & touch-action + zero-scroll, zero-crop Lightbox CSS guarantees
    expect(css).toContain('clip-path: inset(0 0 0 var(--split, 50%))');
    expect(css).toContain('touch-action: pan-y');
    expect(css).toMatch(/\.lightbox-backdrop\s*\{[^}]*overflow:\s*hidden/);
    expect(css).toMatch(/\.lightbox-dialog\s*\{[^}]*width:\s*fit-content[^}]*overflow:\s*hidden/);
    expect(css).toMatch(/\.lightbox-stage\s*\{[^}]*min-height:\s*0[^}]*overflow:\s*hidden/);
    expect(css).not.toMatch(/\.lightbox-stage\s*\{[^}]*overflow:\s*auto/);
    expect(css).toMatch(/\.lightbox-img\s*\{[^}]*max-width:\s*100%[^}]*max-height:\s*calc\(100dvh - 120px\)[^}]*object-fit:\s*contain/);

    // Mobile menu drawer completeness & self-contained JS wiring (no ReferenceError)
    const subnavMatch = html.match(/<div id="site-mobile-subnav"[\s\S]*?<\/div>\s*<\/header>/);
    expect(subnavMatch).not.toBeNull();
    const subnavHtml = subnavMatch![0];
    expect(subnavHtml).toContain('href="#fluxo"');
    expect(subnavHtml).toContain('href="#seguranca"');
    expect(subnavHtml).toContain('href="#faq"');
    expect(subnavHtml).toContain('href="/privacidade"');
    expect(subnavHtml).toContain('href="/termos"');
    expect(subnavHtml).toContain('class="mobile-subnav-cta" href="/painel"');
    expect(html).toContain('chromeReduceMotion');
    expect(html).toContain('headerEl.contains(target)');
    expect(html).toContain('aria-expanded');

    // Standardized public header across /, /privacidade, and /termos + non-overridden mobile hide rule
    for (const publicPath of ['/', '/privacidade', '/termos']) {
      const pageRes = publicPath === '/' ? res : await app.inject({ method: 'GET', url: publicPath });
      expect(pageRes.statusCode).toBe(200);
      const pageStyleMatch = pageRes.body.match(/<style>([\s\S]*?)<\/style>/);
      expect(pageStyleMatch).not.toBeNull();
      const pageCss = pageStyleMatch![1];

      expect(pageCss).toMatch(/\.wrap,\s*\.container\s*\{[^}]*max-width:\s*1180px[^}]*padding-inline:\s*clamp\(20px,\s*4vw,\s*32px\)/);
      expect(pageCss).toMatch(/\.site-header-inner\s*\{[^}]*align-items:\s*center[^}]*justify-content:\s*space-between[^}]*flex-wrap:\s*nowrap/);
      expect(pageCss).toMatch(/\.brand-link\s*\{[^}]*flex-shrink:\s*0[^}]*white-space:\s*nowrap[^}]*padding:\s*4px 0/);
      expect(pageCss).toContain('.nav-text-link.active::after');
      expect(pageCss).toMatch(/@media \(max-width:\s*860px\)\s*\{[\s\S]*?\.nav-text-link\.nav-desktop-only\s*\{\s*display:\s*none\s*!important;\s*\}/);
      expect(pageCss).toMatch(/@media \(max-width:\s*860px\)\s*\{[\s\S]*?\.has-mobile-menu-toggle \.mobile-menu-btn\s*\{\s*display:\s*inline-flex;\s*\}/);
      // Ensure @media (max-width: 768px) never re-applies display: inline-flex to .nav-text-link
      const mq768 = pageCss.match(/@media \(max-width:\s*768px\)\s*\{([\s\S]*?)\n    \}/);
      expect(mq768).not.toBeNull();
      expect(mq768![1]).not.toContain('.nav-text-link');
      expect(pageRes.body).toContain('id="site-mobile-menu-btn"');
      expect(pageRes.body).toContain('id="site-mobile-subnav"');
    }

    // Concrete product sections & commercial copy
    expect(html).toContain('id="fluxo"');
    expect(html).toContain('id="formatos"');
    expect(html).toContain('Atendimento autônomo');
    expect(html).toContain('Sala compartilhada');
    expect(html).toContain('Clínica completa');
    expect(html).toContain('href="/planos"');
    expect(html).toContain('href="/acesso"');
    expect(html).toContain('Entrar com código de convite');
    expect(html).toContain('id="seguranca"');
    expect(html).toContain('id="faq"');
    expect(html).toContain('Papel timbrado');
    expect(html).toContain('data-lh-demo');
    expect(html).toContain('Clássico');
    expect(html).toContain('Editorial');
    expect(html).toContain('Minimalista');
    expect(html).toContain('data-insight-demo');
    expect(html).toContain('Resumo do dia');
    expect(html).toContain('Análise do caixa');
    expect(html).toContain('Ocupação da grade');
    expect(html).toContain('nenhum nome ou dado clínico é exposto');
    expect(html).toContain('Modo Privacidade');
    expect(html).toContain('Resolução CFP nº 06/2019');
    expect(html).toContain('calendário separado no Google Calendar');
    expect(html).toContain('isolados até quando há recepção');
    expect(html).toContain('container-wide');
    expect(html).toContain('max-width: min(1560px, 100%)');
    expect(visibleText).not.toContain('Google Limited Use');
    expect(visibleText).not.toContain('Controlador dos dados');
    expect(html).toContain('Pix');
    expect(html).toContain('Google Calendar');
    expect(html).toContain('Google Meet');
    expect(html).toContain('tabular-nums');

    // Zero AI clichés and zero internal dev jargon in visible copy
    const lowerVisible = visibleText.toLowerCase();
    expect(lowerVisible).not.toContain('revolucione');
    expect(lowerVisible).not.toContain('potencialize');
    expect(lowerVisible).not.toContain('transforme sua rotina');
    expect(lowerVisible).not.toContain('tudo em um só lugar');
    expect(lowerVisible).not.toContain('simples e intuitivo');
    expect(lowerVisible).not.toContain('impulsionado por ia');
    expect(lowerVisible).not.toContain('ecossistema inteligente');
    expect(lowerVisible).not.toContain('eleve sua prática');
    expect(visibleText).not.toMatch(/\b(FreeBusy|localStorage|sessionStorage|PWA|24h|CSP|nonce|OAuth|PKCE|GCM|AES-256|multi-tenant|SSR|WebP|JSON-LD)\b/i);
    expect(visibleText).not.toContain('em Configurações');
    expect(html).not.toContain('professional_id');
    expect(html).not.toContain('Bloqueio automático de feriados nacionais');

    // Local GSAP + ScrollTrigger + landing-home.js (zero external CDNs, zero /panel-app.js)
    expect(html).toContain('src="/vendor/gsap.min.js?v=1"');
    expect(html).toContain('src="/vendor/gsap-scrolltrigger.min.js?v=1"');
    expect(html).toContain('src="/landing-home.js?v=4"');
    expect(html).not.toContain('panel-app.js');
    expect(html).not.toMatch(/cdnjs|jsdelivr|unpkg/i);

    for (const homeAsset of ['/vendor/gsap-scrolltrigger.min.js?v=1', '/landing-home.js?v=4']) {
      const aRes = await app.inject({ method: 'GET', url: homeAsset });
      expect(aRes.statusCode).toBe(200);
      expect(aRes.headers['content-type']).toContain('application/javascript');
      expect(aRes.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect(aRes.headers['x-content-type-options']).toBe('nosniff');
      const etag = String(aRes.headers['etag'] || '');
      expect(etag.length).toBeGreaterThan(4);
      const a304 = await app.inject({
        method: 'GET',
        url: homeAsset,
        headers: { 'if-none-match': etag },
      });
      expect(a304.statusCode).toBe(304);
      if (homeAsset.startsWith('/landing-home.js')) {
        expect(() => new Function(aRes.body)).not.toThrow();
        expect(aRes.body).toContain('ScrollTrigger');
        expect(aRes.body).toContain('IntersectionObserver');
        expect(aRes.body).toContain('prefers-reduced-motion');
        expect(aRes.body).not.toContain('localStorage');
        expect(aRes.body).not.toContain('sessionStorage');
        expect(aRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      }
    }

    // Motion, responsive & accessibility rules
    expect(html).toContain('grid-template-rows: 0fr');
    expect(html).toContain('site-header.is-scrolled');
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
    expect(html).toContain('scroll-reveal');
    expect(html).toContain('id="site-mobile-menu-btn"');
    expect(html).toContain('id="site-mobile-subnav"');
    expect(html).toContain('@media (hover: hover) and (pointer: fine)');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const nonce = assertNoInlineHandlersAndValidScripts(html, String(res.headers['content-security-policy'] || ''));

    // Structured data @graph (Organization, WebSite, SoftwareApplication, FAQPage synced 1:1 with visible FAQ)
    const graph = parseJsonLdGraph(html, nonce);
    const types = new Set(graph.map((node) => node['@type']));
    expect(types.has('Organization')).toBe(true);
    expect(types.has('WebSite')).toBe(true);
    expect(types.has('SoftwareApplication')).toBe(true);
    expect(types.has('FAQPage')).toBe(true);
    const faqNode = graph.find((node) => node['@type'] === 'FAQPage') as {
      mainEntity?: Array<{ name: string; acceptedAnswer?: { text: string } }>;
    };
    const visibleFaqSummaries = Array.from(
      html.matchAll(/<button class="faq-trigger"[^>]*>\s*<span>([^<]+)<\/span>/g),
      (m) => m[1],
    );
    expect(faqNode.mainEntity?.length).toBe(visibleFaqSummaries.length);
    expect(faqNode.mainEntity?.map((q) => q.name)).toEqual(visibleFaqSummaries);
  });

  it('serves GET /planos publicly with compact above-the-fold interactive cards synced to comparison table & waitlist', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const res = await app.inject({ method: 'GET', url: '/planos' });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['content-language']).toBe('pt-BR');
    const html = res.body;
    const visibleText = extractVisibleText(html);

    expect(html).toContain('<html lang="pt-BR">');
    expect((html.match(/<h1\b/gi) ?? []).length).toBe(1);
    expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
    expect(html).toContain('<link rel="canonical" href="https://agenda.ngtserver.com.br/planos" />');
    expect(html).toContain('property="og:url" content="https://agenda.ngtserver.com.br/planos"');

    // Old routine selector and "Selecionado" badge removed
    expect(html).not.toContain('Qual é a sua rotina hoje?');
    expect(html).not.toContain('Atendo sozinho');
    expect(html).not.toContain('Divido sala com colegas');
    expect(html).not.toContain('Gerencio uma clínica');
    expect(html).not.toContain('data-routine-selector');
    expect(html).not.toContain('Selecionado');
    expect(html).not.toContain('plan-select-indicator');

    // Interactive radio cards synced with table & waitlist
    expect(html).toContain('Autônomo');
    expect(html).toContain('Sala compartilhada');
    expect(html).toContain('Clínica');
    expect(html).toContain('Sala ocupada');
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('data-plan-card="solo"');
    expect(html).toContain('data-plan-card="shared_room"');
    expect(html).toContain('data-plan-card="clinic"');
    expect(html).toMatch(/data-plan-card="solo"[^>]*role="radio"[^>]*aria-checked="true"/);
    expect(html).toContain('id="compare-table-wrap" class="compare-table-wrap scroll-reveal" data-selected-plan="solo"');
    expect((html.match(/class="plan-popular-tag">Mais procurado<\/span>/g) ?? []).length).toBe(1);
    expect(html).toContain('class="cmp-mobile-tabs"');
    expect(html).toContain('data-select-plan="solo"');
    expect(html).toContain('data-select-plan="shared_room"');
    expect(html).toContain('data-select-plan="clinic"');
    expect(html).toContain('Prontuário sempre individual');
    expect(html).toContain('Seus dados continuam seus');
    expect(html).toContain('Sem treinar IA com seus pacientes');
    expect(html).toContain('id="pedir-acesso"');
    expect(html).toContain('id="plans-waitlist-form"');
    expect(html).toContain('href="/acesso"');
    const disabledBtns = html.match(/disabled aria-disabled="true">Assinatura online em breve<\/button>/g) ?? [];
    expect(disabledBtns.length).toBe(3);

    // SSR query param preselection (?plano=clinic) preserves canonical URL
    const clinicRes = await app.inject({ method: 'GET', url: '/planos?plano=clinic' });
    expect(clinicRes.statusCode).toBe(200);
    expect(clinicRes.body).toContain('<link rel="canonical" href="https://agenda.ngtserver.com.br/planos" />');
    expect(clinicRes.body).toContain('data-selected-plan="clinic"');
    expect(clinicRes.body).toMatch(/data-plan-card="clinic"[^>]*role="radio"[^>]*aria-checked="true"/);
    expect(clinicRes.body).toContain('<option value="clinic" selected>Clínica</option>');

    // 4 comparison groups
    expect(html).toContain('Agenda e horários');
    expect(html).toContain('Prontuário e documentos');
    expect(html).toContain('Salas e equipe');
    expect(html).toContain('Financeiro e rotina');

    // CSS balance, locked geometry (zero transform/scale transition, 1px border + ring shadow), centered headers & zero undefined vars
    const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
    expect(styleMatch).not.toBeNull();
    const css = styleMatch![1];
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);
    const declaredVars = new Set(Array.from(css.matchAll(/(--[a-z0-9-]+)\s*:/gi), (m) => m[1]));
    const referencedVars = Array.from(css.matchAll(/var\(\s*(--[a-z0-9-]+)/gi), (m) => m[1]);
    expect(referencedVars.filter((v) => !declaredVars.has(v) && v !== '--reveal-delay')).toEqual([]);
    expect(css).toContain('box-shadow: 0 0 0 1.5px var(--brand), 0 14px 32px -18px rgba(19, 74, 49, 0.24)');
    expect(css).toMatch(/\.plan-card\s*\{[^}]*transition:\s*border-color 200ms ease,\s*box-shadow 220ms ease,\s*background-color 200ms ease;/);
    expect(css).not.toMatch(/\.plan-card[^{]*\{[^}]*scale\s*[:(]/);
    expect(css).toMatch(/\.plan-card-head\s*\{[^}]*text-align:\s*center;/);
    expect(css).toMatch(/\.plan-features\s*\{[^}]*text-align:\s*left;/);

    // Zero emojis, zero AI clichés, zero forbidden dev jargon
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    const lowerVisible = visibleText.toLowerCase();
    for (const cliche of ['revolucione', 'potencialize', 'escale', 'ecossistema', 'impulsionado por ia', 'eleve sua prática', 'tudo em um só lugar', 'o melhor do mercado']) {
      expect(lowerVisible).not.toContain(cliche);
    }
    expect(visibleText).not.toMatch(/\b(AES-256|GCM|RBAC|SSR|multi-tenant|API|SHA-256|WebP|JSON-LD|FreeBusy|OAuth|PKCE|CSP|nonce|localStorage|sessionStorage|PWA)\b/i);

    // Local GSAP + zero /panel-app.js + CSP nonce + JSON-LD FAQ sync (6 questions)
    expect(html).toContain('src="/vendor/gsap.min.js?v=1"');
    expect(html).toContain('src="/vendor/gsap-scrolltrigger.min.js?v=1"');
    expect(html).toContain('src="/landing-home.js?v=4"');
    expect(html).not.toContain('panel-app.js');
    expect(html).not.toMatch(/cdnjs|jsdelivr|unpkg/i);
    const nonce = assertNoInlineHandlersAndValidScripts(html, String(res.headers['content-security-policy'] || ''));
    const graph = parseJsonLdGraph(html, nonce);
    const types = new Set(graph.map((node) => node['@type']));
    expect(types.has('BreadcrumbList')).toBe(true);
    expect(types.has('FAQPage')).toBe(true);
    const faqNode = graph.find((node) => node['@type'] === 'FAQPage') as {
      mainEntity?: Array<{ name: string }>;
    };
    const visibleFaq = Array.from(
      html.matchAll(/<button class="faq-trigger"[^>]*>\s*<span>([^<]+)<\/span>/g),
      (m) => m[1],
    );
    expect(visibleFaq.length).toBe(6);
    expect(faqNode.mainEntity?.map((q) => q.name)).toEqual(visibleFaq);
  });

  it('serves GET /privacidade publicly with LGPD roles, CFP retention, Limited Use, BreadcrumbList JSON-LD, and clean technical-legal wording', async () => {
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
    expect(html).toContain('25 de dezembro de 2026');
    expect(html).toContain('Como o VernaPsi protege os dados de psicólogos, clínicas e pacientes');
    expect(html).not.toContain('papéis na LGPD, criptografia de prontuários, regras do CFP e conformidade com a Google API Limited Use');
    expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('class="brand-icon-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('<span class="brand-wordmark">VernaPsi</span>');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/"');
    expect(html).toContain('agenda.ngtserver.com.br');

    // Legal & technical rigor with clean technical-legal wording
    expect(html).toContain('LGPD');
    expect(html).toContain('13.709/2018');
    expect(html).toContain('Controlador');
    expect(html).toContain('Operador');
    expect(html).toContain('arts. 5º, II');
    expect(html).toContain('Criptografia forte em repouso');
    expect(html).toContain('verificação de disponibilidade');
    expect(html).toContain('armazenamento local do navegador');
    expect(html).toContain('expiração automática por inatividade');
    expect(html).toContain('proteções técnicas contra acessos e scripts não autorizados');
    expect(html).not.toContain('FreeBusy');
    expect(html).not.toContain('localStorage');
    expect(html).not.toContain('sessionStorage');
    expect(html).not.toContain('CSP com nonce');
    expect(html).not.toContain('24 horas');
    expect(html).not.toContain('professional_id');
    expect(html).toContain('Google API Services User Data Policy');
    expect(html).toContain('https://developers.google.com/terms/api-services-user-data-policy');
    expect(html).toContain('Limited Use');
    expect(html).toContain('nenhum membro administrativo ou colega tem acesso a prontuários');
    expect(html).toContain('Sala ocupada');
    expect(html).toContain('localmente dentro da própria plataforma');
    expect(html).toContain('https://myaccount.google.com/permissions');
    expect(html).toContain('art. 33 da LGPD');
    expect(html).toContain('Resolução CFP nº 01/2009');
    expect(html).toContain('art. 18 da LGPD');
    expect(html).toContain('art. 48 da LGPD');
    expect(html).toContain('DPO');
    expect(html).toContain('href="/termos"');
    expect(html).toContain('href="/painel"');

    // Layout, TOC & CSP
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
    const nonce = assertNoInlineHandlersAndValidScripts(html, String(res.headers['content-security-policy'] || ''));

    const graph = parseJsonLdGraph(html, nonce);
    expect(graph.some((n) => n['@type'] === 'WebPage')).toBe(true);
    expect(graph.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
  });

  it('serves GET /termos publicly with Termos de Uso, CRP/CFP obligations, ownership, backups, CDC limits, and BreadcrumbList JSON-LD', async () => {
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

    expect(html).toContain('Termos de Uso');
    expect(html).toContain('25 de dezembro de 2026');
    expect(html).toContain('Condições de uso do VernaPsi para psicólogos autônomos, consultórios compartilhados e clínicas');
    expect(html).toContain('caráter estritamente auxiliar');
    expect(html).toContain('Receita Saúde');
    expect(html).toContain('sala compartilhada');
    expect(html).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
    expect(html).toContain('VernaPsi');
    expect(html).not.toContain('Clarea');
    expect(html).toContain('class="brand-icon-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('<span class="brand-wordmark">VernaPsi</span>');
    expect(html).toContain('class="footer-logo-img" src="/vernapsiicon.png?v=2"');
    expect(html).toContain('overflow-x: clip');
    expect(html).toContain('reveal-stagger');
    expect(html).toContain('aspect-ratio: 1 / 1');
    expect(html).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(html).toContain('Cormorant Garamond');
    expect(html).toContain('Plus Jakarta Sans');
    expect(html).toContain('href="/"');
    expect(html).toContain('agenda.ngtserver.com.br');

    // Legal clauses
    expect(html).toContain('não presta serviços psicológicos');
    expect(html).toContain('Conselho Regional de Psicologia (CRP)');
    expect(html).toContain('Conselho Federal de Psicologia (CFP)');
    expect(html).toContain('Resolução CFP nº 01/2009');
    expect(html).toContain('Resolução CFP nº 06/2019');
    expect(html).toContain('pessoal e intransferível');
    expect(html).toContain('pertencem integralmente ao profissional');
    expect(html).toContain('30 (trinta) dias');
    expect(html).toContain('transcrições');
    expect(html).toContain('backup');
    expect(html).toContain('Limitação de Responsabilidade');
    expect(html).toContain('Código de Defesa do Consumidor');
    expect(html).toContain('foro');
    expect(html).toContain('href="/privacidade"');
    expect(html).toContain('href="/painel"');
    expect(html).not.toContain('FreeBusy');
    expect(html).not.toContain('localStorage');
    expect(html).not.toContain('nas Configurações');

    // Layout, TOC & CSP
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
    const nonce = assertNoInlineHandlersAndValidScripts(html, String(res.headers['content-security-policy'] || ''));

    const graph = parseJsonLdGraph(html, nonce);
    expect(graph.some((n) => n['@type'] === 'WebPage')).toBe(true);
    expect(graph.some((n) => n['@type'] === 'BreadcrumbList')).toBe(true);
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
    expect(loginRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(loginRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(loginRes.body.length).toBeLessThan(20_000);
    expect(loginRes.body).toContain('@view-transition');
    expect(loginRes.body).toContain('rel="preload" as="style"');
    expect(loginRes.body).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(loginRes.body).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(loginRes.body).toContain('class="login-brand-icon" src="/vernapsiicon.png?v=2"');
    expect(loginRes.body).toContain('<span class="login-brand-wordmark">VernaPsi</span>');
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
    expect(panelRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(panelRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(loginRes.body.length).toBeLessThan(panelRes.body.length / 5);
    expect(loginRes.body).not.toContain('panel-app.js');
    expect(loginRes.body).not.toContain('/vendor/gsap');
    expect(panelRes.body).toContain('<script nonce="');
    expect(panelRes.body).toContain('src="/vendor/gsap.min.js?v=1"');
    expect(panelRes.body).toContain('src="/vendor/gsap-flip.min.js?v=1"');
    expect(panelRes.body).toContain('src="/panel-app.js?v=37"');
    expect(panelRes.body).not.toMatch(/cdnjs|jsdelivr|unpkg/i);
    const panelBaseCssRes = await app.inject({ method: 'GET', url: '/panel-base.css?v=40' });
    expect(panelBaseCssRes.statusCode).toBe(200);
    expect(panelRes.body).toContain('<link rel="stylesheet" href="/panel-base.css?v=40" />');
    expect(panelBaseCssRes.body).toContain('@view-transition');
    expect(panelBaseCssRes.body).toContain('#134a31');
    expect(panelBaseCssRes.body).toContain('#f8f7f3');
    expect(panelRes.body).toContain('rel="preload" as="style"');
    expect(panelRes.body).toContain('<link rel="icon" type="image/png" href="/vernapsiicon.png?v=2" />');
    expect(panelRes.body).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3" />');
    expect(panelRes.body).toContain('class="login-logo" src="/vernapsilogo2.png?v=2"');
    expect(panelRes.body).toContain('class="brand-icon-mini" src="/vernapsiicon.png?v=2"');
    expect(panelRes.body).toContain('<span class="brand-wordmark">VernaPsi</span>');
    expect(panelRes.body).toContain('Acesse seu consultório');
    expect(panelRes.body).not.toContain('Clarea');
    expect(panelRes.body).not.toContain('Agenda Psico');
    expect(panelRes.body).toContain('#134a31');
    expect(panelBaseCssRes.body).toContain('#f8f7f3');
    expect(panelBaseCssRes.body).toContain('Plus Jakarta Sans');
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
    expect(bookingRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(bookingRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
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
    expect(bookingRes.body).toContain('Termos de Uso');
    expect(bookingRes.body).toContain('Horário de Brasília');
    expect(bookingRes.body).not.toContain('Privacidade protegida conforme a LGPD');
    expect(bookingRes.body).toContain('overflow-x: clip');
    expect(bookingRes.body).toContain('booking-reveal');
    expect(bookingRes.body).toContain('bookingShimmer');
    expect(bookingRes.body).toContain('bk-cal-skeleton');
    expect(bookingRes.body).toContain('bk-slots-skeleton');
    expect(bookingRes.body).toContain('id="prof-avatar"');
    expect(bookingRes.body).toContain('width="64" height="64"');
    expect(bookingRes.body).toContain('min-height: 1.35em');
    expect(bookingRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const notFoundBookingRes = await app.inject({
      method: 'GET',
      url: '/agendar/inexistente-vernapsi-test',
    });
    expect(notFoundBookingRes.statusCode).toBe(404);
    expect(notFoundBookingRes.headers['x-robots-tag']).toBe('noindex, nofollow');
    expect(notFoundBookingRes.body).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(notFoundBookingRes.body).toContain('Agenda não encontrada');
    expect(notFoundBookingRes.body).toContain('/vernapsiicon.png?v=2');
    expect(notFoundBookingRes.body).toContain('not-found-wordmark');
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
      if (routePath === '/') {
        expect(res.body).toContain('contato@vernapsi.com.br');
      } else if (routePath === '/privacidade') {
        expect(res.body).toContain('privacidade@vernapsi.com.br');
        expect(res.body).toContain('suporte@vernapsi.com.br');
      } else if (routePath === '/termos') {
        expect(res.body).toContain('suporte@vernapsi.com.br');
        expect(res.body).toContain('contato@vernapsi.com.br');
      }
      expect(res.body).toContain(`href="https://vernapsi.com.br${routePath}"`);
      expect(res.body).not.toContain('ngtserver');

      // Open Graph, Twitter Card, and indexable SEO tags
      expect(res.body).toContain('<meta name="robots" content="index, follow, max-image-preview:large" />');
      expect(res.body).toContain('<meta name="description" content="');
      expect(res.body).toContain('<meta property="og:type" content="website" />');
      expect(res.body).toContain('<meta property="og:site_name" content="VernaPsi" />');
      expect(res.body).toContain('<meta property="og:locale" content="pt_BR" />');
      expect(res.body).toContain(`<meta property="og:url" content="https://vernapsi.com.br${routePath}" />`);
      expect(res.body).toContain('<meta property="og:title" content="');
      expect(res.body).toContain('<meta property="og:description" content="');
      expect(res.body).toContain('<meta property="og:image" content="https://vernapsi.com.br/og-image.png" />');
      expect(res.body).toContain('<meta property="og:image:width" content="1200" />');
      expect(res.body).toContain('<meta property="og:image:height" content="630" />');
      expect(res.body).toContain('<meta name="twitter:card" content="summary_large_image" />');
      expect(res.body).toContain('<meta name="twitter:image" content="https://vernapsi.com.br/og-image.png" />');
    }

    const robotsRes = await app.inject({ method: 'GET', url: '/robots.txt' });
    expect(robotsRes.statusCode).toBe(200);
    expect(robotsRes.body).toContain('Sitemap: https://vernapsi.com.br/sitemap.xml');

    const sitemapRes = await app.inject({ method: 'GET', url: '/sitemap.xml' });
    expect(sitemapRes.statusCode).toBe(200);
    expect(sitemapRes.body).toContain('<loc>https://vernapsi.com.br/</loc>');
    expect(sitemapRes.body).toContain('<loc>https://vernapsi.com.br/privacidade</loc>');
    expect(sitemapRes.body).toContain('<loc>https://vernapsi.com.br/termos</loc>');
  });
});
