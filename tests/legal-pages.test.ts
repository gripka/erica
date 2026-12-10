import { PrismaClient, Professional } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';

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

describe('Public Brand Pages (/, /clarea.png, /privacidade, /termos) & Links', () => {
  it('serves GET /clarea.png with image/png, Cache-Control, ETag, and 304 support', async () => {
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const res = await app.inject({ method: 'GET', url: '/clarea.png' });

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

    const cachedRes = await app.inject({
      method: 'GET',
      url: '/clarea.png',
      headers: { 'if-none-match': etag },
    });
    expect(cachedRes.statusCode).toBe(304);
  });

  it('serves GET / publicly with Clarea editorial identity, real pillars, and legal links', async () => {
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

    expect(html).toContain('Clarea');
    expect(html).toContain('/clarea.png');
    expect(html).toContain('<link rel="icon" type="image/png" href="/clarea.png" />');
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
    expect(html).toContain('@media (max-width: 480px)');
    expect(html).toContain('@media (prefers-reduced-motion: reduce)');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('serves GET /privacidade publicly with Clarea identity, LGPD, encryption, and Google API Limited Use disclosures', async () => {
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
    expect(html).toContain('Clarea');
    expect(html).toContain('/clarea.png');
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
    expect(html).toContain('Clarea');
    expect(html).toContain('/clarea.png');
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
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });

  it('includes Clarea favicon/logo, legal links, valid script syntax, and intact DOM IDs on /painel and /agendar/:slug', async () => {
    const prof = makeProfessional();
    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { slug?: string } }) => {
          return where.slug === prof.slug ? prof : null;
        }),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });

    const panelRes = await app.inject({ method: 'GET', url: '/painel' });
    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.body).toContain('<link rel="icon" type="image/png" href="/clarea.png" />');
    expect(panelRes.body).toContain('class="brand-logo"');
    expect(panelRes.body).toContain('src="/clarea.png"');
    expect(panelRes.body).toContain('Painel Clarea');
    expect(panelRes.body).not.toContain('Agenda Psico');
    expect(panelRes.body).toContain('#134a31');
    expect(panelRes.body).toContain('#f8f7f3');
    expect(panelRes.body).toContain('Plus Jakarta Sans');
    expect(panelRes.body).toContain('href="/"');
    expect(panelRes.body).toContain('href="/privacidade"');
    expect(panelRes.body).toContain('href="/termos"');
    expect(panelRes.body).toContain('Política de Privacidade');
    expect(panelRes.body).toContain('Termos de Serviço');
    expect(panelRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const panelScriptMatch = panelRes.body.match(/<script>([\s\S]*?)<\/script>/);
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
    expect(bookingRes.body).toContain('<link rel="icon" type="image/png" href="/clarea.png" />');
    expect(bookingRes.body).toContain('class="footer-brand-logo"');
    expect(bookingRes.body).toContain('src="/clarea.png"');
    expect(bookingRes.body).toContain('Clarea');
    expect(bookingRes.body).toContain('#134a31');
    expect(bookingRes.body).toContain('#f8f7f3');
    expect(bookingRes.body).toContain('Plus Jakarta Sans');
    expect(bookingRes.body).toContain('href="/privacidade"');
    expect(bookingRes.body).toContain('href="/termos"');
    expect(bookingRes.body).toContain('Política de Privacidade');
    expect(bookingRes.body).toContain('Termos de Serviço');
    expect(bookingRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    const notFoundBookingRes = await app.inject({
      method: 'GET',
      url: '/agendar/inexistente-clarea-test',
    });
    expect(notFoundBookingRes.statusCode).toBe(404);
    expect(notFoundBookingRes.body).toContain('Agenda não encontrada');
    expect(notFoundBookingRes.body).toContain('/clarea.png');
    expect(notFoundBookingRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});
