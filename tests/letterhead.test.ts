import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { AppEnv, loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { SESSION_COOKIE_NAME } from '../src/modules/auth/auth.service';
import { renderDocumentVariables } from '../src/modules/clinical/document-templates';
import { processLetterheadAsset } from '../src/modules/letterhead/letterhead-processor';
import { formatBrPhone } from '../src/modules/letterhead/letterhead.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

function makeEnv(): AppEnv {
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
  });
}

function makeFakePrisma() {
  const profs = new Map<string, any>([
    [
      '11111111-1111-4111-8111-111111111111',
      {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Dra. Alice Mendes',
        displayName: 'Dra. Alice Mendes',
        crp: '08/11111',
        headline: 'Psicóloga Clínica · TCC',
        phone: '41999990001',
        publicEmail: 'contato@alicepsi.com.br',
        clinicAddress: 'Rua XV, 100 · Curitiba/PR',
        slug: 'dra-alice',
        email: 'alice@example.com',
        role: 'professional',
        accountStatus: 'active',
        isActive: true,
        avatarUrl: null,
        avatarMode: 'initials',
        avatarVersion: 0,
        profileCustomized: true,
        timezone: 'America/Sao_Paulo',
        timeFormat: '24h',
      },
    ],
    [
      '22222222-2222-4222-8222-222222222222',
      {
        id: '22222222-2222-4222-8222-222222222222',
        name: 'Dr. Bruno Silva',
        displayName: 'Dr. Bruno Silva',
        crp: '06/22222',
        headline: 'Psicanálise',
        phone: '11988880002',
        publicEmail: 'bruno@psi.com.br',
        clinicAddress: 'Av. Paulista, 500 · São Paulo/SP',
        slug: 'dr-bruno',
        email: 'bruno@example.com',
        role: 'professional',
        accountStatus: 'active',
        isActive: true,
        avatarUrl: null,
        avatarMode: 'initials',
        avatarVersion: 0,
        profileCustomized: false,
        timezone: 'America/Sao_Paulo',
        timeFormat: '24h',
      },
    ],
  ]);

  const settings = new Map<string, any>();
  const assets = new Map<string, any>();
  const assetKey = (profId: string, type: string) => `${profId}:${type}`;

  const prisma = {
    professional: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.id) return profs.get(where.id) ?? null;
        return null;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const p of profs.values()) {
          if (where?.id && p.id !== where.id) continue;
          if (where?.slug && p.slug !== where.slug) continue;
          return p;
        }
        return null;
      }),
    },
    session: {
      findUnique: vi.fn(async () => null),
      updateMany: vi.fn(async () => ({ count: 0 })),
    },
    professionalAvatar: {
      findUnique: vi.fn(async () => null),
    },
    professionalLetterheadSetting: {
      findUnique: vi.fn(async ({ where }: any) => {
        return settings.get(where.professionalId) ?? null;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = settings.get(where.professionalId);
        const now = new Date();
        const row = existing
          ? { ...existing, ...update, updatedAt: now }
          : { ...create, updatedAt: now };
        settings.set(where.professionalId, row);
        return row;
      }),
    },
    professionalLetterheadAsset: {
      findMany: vi.fn(async ({ where }: any) => {
        const out: any[] = [];
        for (const row of assets.values()) {
          if (row.professionalId === where.professionalId) {
            out.push({ ...row });
          }
        }
        return out;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const key = where?.professionalId_assetType;
        if (!key) return null;
        return assets.get(assetKey(key.professionalId, key.assetType)) ?? null;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const key = where.professionalId_assetType;
        const k = assetKey(key.professionalId, key.assetType);
        const existing = assets.get(k);
        const now = new Date();
        let row: any;
        if (existing) {
          const nextVer =
            update?.version && typeof update.version === 'object' && typeof update.version.increment === 'number'
              ? (existing.version ?? 0) + update.version.increment
              : (update?.version ?? existing.version);
          row = { ...existing, ...update, version: nextVer, updatedAt: now };
        } else {
          row = { ...create, updatedAt: now };
        }
        assets.set(k, row);
        return row;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        const k = assetKey(where.professionalId, where.assetType);
        const existed = assets.delete(k);
        return { count: existed ? 1 : 0 };
      }),
    },
  } as unknown as PrismaClient;

  return { prisma, profs, settings, assets };
}

function makeCookie(env: AppEnv, professionalId: string): string {
  const token = signToken(
    { pid: professionalId, exp: Date.now() + 3_600_000 },
    env.SESSION_SECRET,
  );
  return `${SESSION_COOKIE_NAME}=${token}`;
}

async function makeTransparentPng(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 19, g: 74, b: 49, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
}

describe('Customizable Professional Letterhead (Settings, Private WebP Assets & Print Integration)', () => {
  it('enforces 401 for unauthenticated requests on all /api/letterhead endpoints', async () => {
    const env = makeEnv();
    const { prisma } = makeFakePrisma();
    const app = await buildApp({ env, prisma });

    const endpoints: Array<{ method: 'GET' | 'PUT' | 'POST' | 'DELETE'; url: string }> = [
      { method: 'GET', url: '/api/letterhead' },
      { method: 'PUT', url: '/api/letterhead' },
      { method: 'POST', url: '/api/letterhead/logo' },
      { method: 'DELETE', url: '/api/letterhead/logo' },
      { method: 'POST', url: '/api/letterhead/signature' },
      { method: 'DELETE', url: '/api/letterhead/signature' },
      { method: 'GET', url: '/api/letterhead/assets/logo?v=1' },
      { method: 'GET', url: '/api/letterhead/assets/signature?v=1' },
    ];

    for (const ep of endpoints) {
      const res = await app.inject({ method: ep.method, url: ep.url });
      expect(res.statusCode).toBe(401);
    }
  });

  it('supports GET/PUT /api/letterhead with profile fallbacks, strict enum validation, and HTML stripping', async () => {
    const env = makeEnv();
    const { prisma } = makeFakePrisma();
    const app = await buildApp({ env, prisma });
    const cookieA = makeCookie(env, '11111111-1111-4111-8111-111111111111');

    // Initial GET returns sensible defaults + profile fallbacks
    const getInit = await app.inject({
      method: 'GET',
      url: '/api/letterhead',
      headers: { cookie: cookieA },
    });
    expect(getInit.statusCode).toBe(200);
    expect(getInit.headers['cache-control']).toBe('no-store');
    const initBody = getInit.json();
    expect(initBody.layout).toBe('classic');
    expect(initBody.accentColor).toBe('green');
    expect(initBody.accentHex).toBe('#134a31');
    expect(initBody.fontSize).toBe('11pt');
    expect(initBody.resolved.headerName).toBe('Dra. Alice Mendes');
    expect(initBody.resolved.headerCrp).toBe('08/11111');
    expect(initBody.resolved.headerContact).toBe('(41) 99999-0001 · contato@alicepsi.com.br');
    expect(initBody.hasLogo).toBe(false);
    expect(initBody.hasSignature).toBe(false);

    // Phone formatter handles Brazilian 10/11-digit & 55-prefixed numbers while preserving emails/separators
    expect(formatBrPhone('5542998222385')).toBe('(42) 99822-2385');
    expect(formatBrPhone('42998222385')).toBe('(42) 99822-2385');
    expect(formatBrPhone('4232222385')).toBe('(42) 3222-2385');
    expect(formatBrPhone('5542998222385 · contato@clinica.com.br')).toBe('(42) 99822-2385 · contato@clinica.com.br');

    // Empty CRP must NEVER emit "CRP não informado" in rendered templates
    const renderedNoCrp = renderDocumentVariables(
      'Autor(a): {{profissional_nome}} — CRP {{profissional_crp}}',
      { patientName: 'Paciente', professionalName: 'Gabriel Ripka', professionalCrp: null },
    );
    expect(renderedNoCrp).toBe('Autor(a): Gabriel Ripka');
    expect(renderedNoCrp.toLowerCase()).not.toContain('crp');
    expect(renderedNoCrp.toLowerCase()).not.toContain('não informado');

    // Invalid enum (including invalid fontSize) rejected with 400
    const invalidEnum = await app.inject({
      method: 'PUT',
      url: '/api/letterhead',
      headers: { cookie: cookieA, 'content-type': 'application/json' },
      payload: { layout: 'fancy', accentColor: 'pink', fontSize: '18pt' },
    });
    expect(invalidEnum.statusCode).toBe(400);

    // Footer > 240 chars rejected with 400
    const tooLongFooter = await app.inject({
      method: 'PUT',
      url: '/api/letterhead',
      headers: { cookie: cookieA, 'content-type': 'application/json' },
      payload: { footerText: 'x'.repeat(241) },
    });
    expect(tooLongFooter.statusCode).toBe(400);

    // Valid PUT strips HTML tags and persists cleanly
    const updatedRes = await app.inject({
      method: 'PUT',
      url: '/api/letterhead',
      headers: { cookie: cookieA, 'content-type': 'application/json' },
      payload: {
        layout: 'editorial',
        accentColor: 'navy',
        fontSize: '12pt',
        showLogo: true,
        logoScale: 'lg',
        showWatermark: true,
        showSignature: true,
        applyToReceipts: false,
        headerName: '<b>Dra. Alice Mendes</b><script>alert(1)</script>',
        headerCrp: 'CRP 08/11111',
        headerSpecialty: 'Psicologia Clínica & Neuropsicologia',
        headerContact: '5542998222385 · contato@alicepsi.com.br',
        headerAddress: 'Curitiba / PR',
        footerText: 'Documento confidencial — Res. CFP nº 06/2019.',
      },
    });
    expect(updatedRes.statusCode).toBe(200);
    const updated = updatedRes.json();
    expect(updated.layout).toBe('editorial');
    expect(updated.accentColor).toBe('navy');
    expect(updated.accentHex).toBe('#1e3a5f');
    expect(updated.fontSize).toBe('12pt');
    expect(updated.logoScale).toBe('lg');
    expect(updated.headerContact).toBe('(42) 99822-2385 · contato@alicepsi.com.br');
    expect(updated.showWatermark).toBe(true);
    expect(updated.applyToReceipts).toBe(false);
    expect(updated.headerName).not.toContain('<');
    expect(updated.headerName).not.toContain('>');
    expect(updated.headerName).toContain('Dra. Alice Mendes');
    expect(updated.footerText).toBe('Documento confidencial — Res. CFP nº 06/2019.');
  });

  it('processes transparent PNG logo & signature to WebP preserving alpha, strips EXIF, enforces max dimensions, and isolates by owner', async () => {
    const env = makeEnv();
    const { prisma } = makeFakePrisma();
    const app = await buildApp({ env, prisma });
    const cookieA = makeCookie(env, '11111111-1111-4111-8111-111111111111');
    const cookieB = makeCookie(env, '22222222-2222-4222-8222-222222222222');

    // 1200x600 transparent PNG -> logo must fit inside 600x240 and preserve alpha
    const bigLogoPng = await makeTransparentPng(1200, 600);
    const upLogo = await app.inject({
      method: 'POST',
      url: '/api/letterhead/logo',
      headers: { cookie: cookieA, 'content-type': 'image/png' },
      payload: bigLogoPng,
    });
    expect(upLogo.statusCode).toBe(200);
    const upLogoJson = upLogo.json();
    expect(upLogoJson.hasLogo).toBe(true);
    expect(upLogoJson.logoVersion).toBe(1);
    expect(upLogoJson.logoWidth).toBeLessThanOrEqual(600);
    expect(upLogoJson.logoHeight).toBeLessThanOrEqual(240);
    expect(upLogoJson.logoUrl).toBe('/api/letterhead/assets/logo?v=1');

    // 960x400 transparent PNG -> signature must fit inside 480x160 and preserve alpha
    const bigSigPng = await makeTransparentPng(960, 400);
    const upSig = await app.inject({
      method: 'POST',
      url: '/api/letterhead/signature',
      headers: { cookie: cookieA, 'content-type': 'image/png' },
      payload: bigSigPng,
    });
    expect(upSig.statusCode).toBe(200);
    const upSigJson = upSig.json();
    expect(upSigJson.hasSignature).toBe(true);
    expect(upSigJson.signatureVersion).toBe(1);
    expect(upSigJson.signatureWidth).toBeLessThanOrEqual(480);
    expect(upSigJson.signatureHeight).toBeLessThanOrEqual(160);

    // Owner A fetches private logo WebP with strict private Cache-Control, ETag, nosniff & preserved alpha
    const getLogoA = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/logo?v=1',
      headers: { cookie: cookieA },
    });
    expect(getLogoA.statusCode).toBe(200);
    expect(getLogoA.headers['content-type']).toBe('image/webp');
    expect(getLogoA.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(getLogoA.headers['x-content-type-options']).toBe('nosniff');
    expect(getLogoA.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(String(getLogoA.headers['vary'] || '')).toContain('Cookie');
    const etag = String(getLogoA.headers['etag'] || '');
    expect(etag).toMatch(/^"lh-logo-/);

    const metaLogo = await sharp(getLogoA.rawPayload).metadata();
    expect(metaLogo.format).toBe('webp');
    expect(metaLogo.hasAlpha).toBe(true);
    expect(metaLogo.exif).toBeUndefined();
    expect(metaLogo.width).toBeLessThanOrEqual(600);
    expect(metaLogo.height).toBeLessThanOrEqual(240);

    // 304 Not Modified on matching ETag
    const logo304 = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/logo?v=1',
      headers: { cookie: cookieA, 'if-none-match': etag },
    });
    expect(logo304.statusCode).toBe(304);

    // Owner A fetches private signature WebP (v1)
    const getSigA = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/signature?v=1',
      headers: { cookie: cookieA },
    });
    expect(getSigA.statusCode).toBe(200);
    expect(getSigA.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    const sigEtag1 = String(getSigA.headers['etag'] || '');
    const metaSig = await sharp(getSigA.rawPayload).metadata();
    expect(metaSig.format).toBe('webp');
    expect(metaSig.hasAlpha).toBe(true);
    expect(metaSig.exif).toBeUndefined();

    // Replacing signature increments version (1 -> 2), updates ETag & URL, and returns new WebP bytes
    const secondSigPng = await sharp({
      create: { width: 300, height: 100, channels: 4, background: { r: 30, g: 58, b: 95, alpha: 0.9 } },
    })
      .png()
      .toBuffer();
    const upSig2 = await app.inject({
      method: 'POST',
      url: '/api/letterhead/signature',
      headers: { cookie: cookieA, 'content-type': 'image/png' },
      payload: secondSigPng,
    });
    expect(upSig2.statusCode).toBe(200);
    const upSig2Json = upSig2.json();
    expect(upSig2Json.signatureVersion).toBe(2);
    expect(upSig2Json.signatureUrl).toBe('/api/letterhead/assets/signature?v=2');
    const getSigA2 = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/signature?v=2',
      headers: { cookie: cookieA },
    });
    expect(getSigA2.statusCode).toBe(200);
    expect(String(getSigA2.headers['etag'] || '')).not.toBe(sigEtag1);
    expect(Buffer.compare(getSigA2.rawPayload, getSigA.rawPayload)).not.toBe(0);

    // STRICT MULTI-TENANT ISOLATION: Professional B CANNOT access A's logo, signature, or settings
    const getLogoB = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/logo?v=1',
      headers: { cookie: cookieB },
    });
    expect(getLogoB.statusCode).toBe(404);

    const getSigB = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/signature?v=1',
      headers: { cookie: cookieB },
    });
    expect(getSigB.statusCode).toBe(404);

    const getSettingsB = await app.inject({
      method: 'GET',
      url: '/api/letterhead',
      headers: { cookie: cookieB },
    });
    expect(getSettingsB.statusCode).toBe(200);
    expect(getSettingsB.json().hasLogo).toBe(false);
    expect(getSettingsB.json().hasSignature).toBe(false);
    expect(getSettingsB.json().resolved.headerName).toBe('Dr. Bruno Silva');

    // DELETE removes only owner's asset cleanly
    const delSigA = await app.inject({
      method: 'DELETE',
      url: '/api/letterhead/signature',
      headers: { cookie: cookieA },
    });
    expect(delSigA.statusCode).toBe(200);
    expect(delSigA.json().hasSignature).toBe(false);
    const getSigAfterDel = await app.inject({
      method: 'GET',
      url: '/api/letterhead/assets/signature?v=1',
      headers: { cookie: cookieA },
    });
    expect(getSigAfterDel.statusCode).toBe(404);
  });

  it('rejects SVG, spoofed MIME/HTML payloads, PDFs, and oversized (>5 MB) uploads', async () => {
    const env = makeEnv();
    const { prisma } = makeFakePrisma();
    const app = await buildApp({ env, prisma });
    const cookieA = makeCookie(env, '11111111-1111-4111-8111-111111111111');

    // SVG rejected
    const svgRes = await app.inject({
      method: 'POST',
      url: '/api/letterhead/logo',
      headers: { cookie: cookieA, 'content-type': 'image/svg+xml' },
      payload: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    });
    expect(svgRes.statusCode).toBe(400);

    // Spoofed PNG header containing HTML rejected
    const htmlSpoof = await app.inject({
      method: 'POST',
      url: '/api/letterhead/signature',
      headers: { cookie: cookieA, 'content-type': 'image/png' },
      payload: Buffer.from('<!doctype html><html><script>alert(1)</script></html>'),
    });
    expect(htmlSpoof.statusCode).toBe(400);

    // PDF rejected
    const pdfRes = await app.inject({
      method: 'POST',
      url: '/api/letterhead/logo',
      headers: { cookie: cookieA, 'content-type': 'application/pdf' },
      payload: Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n'),
    });
    expect(pdfRes.statusCode).toBe(400);

    // > 5 MB rejected with 413
    const hugeBuf = Buffer.alloc(5 * 1024 * 1024 + 2048, 0x41);
    const hugeRes = await app.inject({
      method: 'POST',
      url: '/api/letterhead/logo',
      headers: { cookie: cookieA, 'content-type': 'image/png' },
      payload: hugeBuf,
    });
    expect(hugeRes.statusCode).toBe(413);

    // Direct processor strips EXIF metadata from JPEG with EXIF tag
    const jpegWithExif = await sharp({
      create: { width: 200, height: 100, channels: 3, background: { r: 20, g: 60, b: 40 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: 'Secret GPS/Author' } } })
      .toBuffer();
    const processed = await processLetterheadAsset(jpegWithExif, 'logo');
    const outMeta = await sharp(processed.imageData).metadata();
    expect(outMeta.format).toBe('webp');
    expect(outMeta.exif).toBeUndefined();
  });

  it('renders Letterhead Settings UI, live A4 preview, and unified print integration in /painel with strict CSP & zero emojis', async () => {
    const env = makeEnv();
    const { prisma } = makeFakePrisma();
    const app = await buildApp({ env, prisma });
    const cookieA = makeCookie(env, '11111111-1111-4111-8111-111111111111');

    const [panelRes, baseCssRes, appJsRes] = await Promise.all([
      app.inject({ method: 'GET', url: '/painel/configuracoes', headers: { cookie: cookieA } }),
      app.inject({ method: 'GET', url: '/panel-base.css?v=13' }),
      app.inject({ method: 'GET', url: '/panel-app.js?v=12' }),
    ]);

    expect(panelRes.statusCode).toBe(200);
    expect(panelRes.body).toContain('id="cfg-nav-letterhead"');
    expect(panelRes.body).toContain('id="cfg-pane-letterhead"');
    expect(panelRes.body).toContain('id="lh-a4-preview"');
    expect(panelRes.body).toContain('id="lh-save-btn"');
    expect(panelRes.body).toContain('id="lh-test-print-btn"');
    expect(panelRes.body).toContain('id="letterhead-print-modal"');
    expect(panelRes.body).toContain('id="rec-evo-print-all-btn"');
    expect(panelRes.body).toContain('id="pdoc-preview-btn"');
    expect(panelRes.body).toContain('id="dv-issue-save-btn"');
    expect(panelRes.body).toContain('id="dv-warnings-bar"');
    expect(panelRes.body).toContain('data-lh-font-size="11pt"');
    expect(panelRes.body).toContain('data-dv-font-size="11pt"');
    expect(panelRes.body).toContain('class="lh-print-shell"');
    const markupOnly = panelRes.body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
    expect(markupOnly).not.toMatch(/\son[a-z]+\s*=/i);
    expect(panelRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

    expect(baseCssRes.statusCode).toBe(200);
    expect(baseCssRes.body).toMatch(/@page\s*\{\s*size:\s*A4;\s*margin:\s*0;\s*\}/);
    expect(baseCssRes.body).toContain('print-color-adjust: exact');
    expect(baseCssRes.body).toContain('.lh-editor-grid');
    expect(baseCssRes.body).toContain('.lh-sheet');
    expect(baseCssRes.body).toContain('--doc-font-size');
    expect(baseCssRes.body).toContain('.lh-sig-space');
    expect(baseCssRes.body).toContain('.lh-sheet-footer-block');
    expect(baseCssRes.body).toContain('.lh-a4-modal-stage');
    expect(baseCssRes.body).toContain('.lh-print-shell');
    expect(baseCssRes.body).toContain('table-header-group');
    expect(baseCssRes.body).toContain('table-footer-group');
    expect(baseCssRes.body).toContain('height: 18mm');
    expect(baseCssRes.body).toContain('padding: 0 18mm');
    // @media print must hide ALL floating toasts and UI chrome
    const printBlock = baseCssRes.body.slice(baseCssRes.body.indexOf('@media print'));
    expect(printBlock).toContain('.vm-toast-stack');
    expect(printBlock).toContain('.toast');
    expect(printBlock).toContain('[role="status"]');
    expect(baseCssRes.body.match(/\{/g)?.length).toBe(baseCssRes.body.match(/\}/g)?.length);

    expect(appJsRes.statusCode).toBe(200);
    expect(() => new Function(appJsRes.body)).not.toThrow();
    expect(appJsRes.body).toContain('/api/letterhead');
    expect(appJsRes.body).toContain('wrapInPrintShell');
    expect(appJsRes.body).toContain('printSheetWhenImagesReady');
    expect(appJsRes.body).toContain('cleanDocumentBodyForPrint');
    expect(appJsRes.body).toContain('formatLetterheadPhoneContact');
    expect(appJsRes.body).toContain('issueAndSaveCurrentDocument');
    expect(appJsRes.body).toContain("window.addEventListener('afterprint'");
    expect(appJsRes.body).toContain('Evolucao-Clinica-');
    expect(appJsRes.body).toContain('Historico-Evolucoes-');
    expect(appJsRes.body).toContain('Recibo-');
    expect(appJsRes.body).toContain('Papel-Timbrado-VernaPsi');
    expect(appJsRes.body).toContain('openEvolutionPrintModal');
    expect(appJsRes.body).toContain('renderLetterheadLivePreview');
    expect(appJsRes.body).not.toContain("profissional_crp: prof.crp || 'não informado'");
    // Anti-regression: PUT /api/letterhead MUST send Content-Type: application/json and single JSON.stringify
    const putCallMatch = appJsRes.body.match(
      /apiFetch\(\s*'\/api\/letterhead'\s*,\s*\{([\s\S]*?)\}\s*\)/,
    );
    expect(putCallMatch).not.toBeNull();
    expect(putCallMatch![1]).toContain("method: 'PUT'");
    expect(putCallMatch![1]).toContain("'Content-Type': 'application/json'");
    expect(putCallMatch![1]).toContain('body: JSON.stringify(payload)');
    expect(putCallMatch![1]).not.toMatch(/JSON\.stringify\(\s*JSON\.stringify/);
    expect(appJsRes.body).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});
