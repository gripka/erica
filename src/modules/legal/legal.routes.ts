import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { FastifyInstance } from 'fastify';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { PopularPlanResolver } from '../entitlements/popular-plan.service';
import { renderHomePage } from './home.page';
import {
  renderPrivacyPolicyPage,
  renderTermsOfServicePage,
} from './legal.pages';
import { renderPlansPage } from './plans.page';

interface CachedAsset {
  buffer: Buffer;
  etag: string;
}

const cachedAssets = new Map<string, CachedAsset>();

async function getResolvedStaticAsset(
  cacheKey: string,
  filePath: string,
): Promise<CachedAsset | null> {
  const existing = cachedAssets.get(cacheKey);
  if (existing) {
    return existing;
  }

  try {
    const buffer = await readFile(filePath);
    const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const asset: CachedAsset = {
      buffer,
      etag: `"${hash}"`,
    };
    cachedAssets.set(cacheKey, asset);
    return asset;
  } catch {
    return null;
  }
}

async function getPublicPngAsset(filename: string): Promise<CachedAsset | null> {
  return getResolvedStaticAsset(filename, path.resolve(process.cwd(), 'public', filename));
}

function resolveAssetCacheControl(
  requestQuery: unknown,
  defaultCacheControl: string,
): string {
  const query = requestQuery as Record<string, unknown> | undefined;
  const versionParam = query?.v;
  if (
    (typeof versionParam === 'string' && versionParam.trim().length > 0) ||
    (Array.isArray(versionParam) && versionParam.some((v) => typeof v === 'string' && v.trim().length > 0))
  ) {
    return 'public, max-age=31536000, immutable';
  }
  return defaultCacheControl;
}

function registerVendorStaticAssetRoute(
  app: FastifyInstance,
  routePath: string,
  absolutePath: string,
  contentType: string,
  cacheControl = 'public, max-age=31536000, immutable',
): void {
  const cacheKey = `vendor:${routePath}`;
  app.get(routePath, async (request, reply) => {
    const asset = await getResolvedStaticAsset(cacheKey, absolutePath);
    if (!asset) {
      return reply.status(404).send({ error: 'Recurso estático não encontrado.' });
    }

    const effectiveCacheControl = resolveAssetCacheControl(request.query, cacheControl);
    const ifNoneMatch = request.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === asset.etag) {
      return reply
        .status(304)
        .header('etag', asset.etag)
        .header('cache-control', effectiveCacheControl)
        .send();
    }

    return reply
      .status(200)
      .header('content-type', contentType)
      .header('etag', asset.etag)
      .header('cache-control', effectiveCacheControl)
      .header('x-content-type-options', 'nosniff')
      .send(asset.buffer);
  });
}

function registerPublicStaticAssetRoute(
  app: FastifyInstance,
  routePath: string,
  filename: string,
  contentType: string,
  cacheControl = 'public, max-age=86400',
): void {
  app.get(routePath, async (request, reply) => {
    const asset = await getPublicPngAsset(filename);
    if (!asset) {
      return reply.status(404).send({ error: 'Recurso estático não encontrado.' });
    }

    const effectiveCacheControl = resolveAssetCacheControl(request.query, cacheControl);
    const ifNoneMatch = request.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === asset.etag) {
      return reply
        .status(304)
        .header('etag', asset.etag)
        .header('cache-control', effectiveCacheControl)
        .send();
    }

    return reply
      .status(200)
      .header('content-type', contentType)
      .header('etag', asset.etag)
      .header('cache-control', effectiveCacheControl)
      .header('x-content-type-options', 'nosniff')
      .send(asset.buffer);
  });
}

function registerPublicPngRoute(
  app: FastifyInstance,
  routePath: string,
  filename: string,
  cacheControl = 'public, max-age=86400',
): void {
  registerPublicStaticAssetRoute(app, routePath, filename, 'image/png', cacheControl);
}

function registerPublicWebpRoute(
  app: FastifyInstance,
  routePath: string,
  filename: string,
): void {
  registerPublicStaticAssetRoute(
    app,
    routePath,
    filename,
    'image/webp',
    'public, max-age=31536000, immutable',
  );
}

export async function registerLegalRoutes(
  app: FastifyInstance,
  env?: Pick<AppEnv, 'APP_BASE_URL' | 'PRIVACY_CONTACT_EMAIL'>,
  options?: {
    prisma?: PrismaClient;
    popularPlanResolver?: PopularPlanResolver;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    env?.APP_BASE_URL,
    env?.PRIVACY_CONTACT_EMAIL,
  );
  const popularPlanResolver =
    options?.popularPlanResolver ??
    (options?.prisma ? new PopularPlanResolver(options.prisma) : null);
  registerPublicPngRoute(app, '/vernapsilogo2.png', 'vernapsilogo2.png');
  registerPublicPngRoute(app, '/vernapsilogo.png', 'vernapsilogo.png');
  registerPublicPngRoute(app, '/vernapsiicon.png', 'vernapsiicon.png');
  registerPublicPngRoute(app, '/apple-touch-icon.png', 'apple-touch-icon.png');
  registerPublicPngRoute(app, '/pwa-icon-192.png', 'pwa-icon-192.png');
  registerPublicPngRoute(app, '/pwa-icon-512.png', 'pwa-icon-512.png');
  registerPublicPngRoute(app, '/pwa-icon-512-maskable.png', 'pwa-icon-512-maskable.png');
  registerPublicPngRoute(app, '/og-vernapsi.png', 'og-vernapsi.png');
  registerPublicPngRoute(
    app,
    '/og-image.png',
    'og-image.png',
    'public, max-age=31536000, immutable',
  );
  registerPublicPngRoute(app, '/clarea.png', 'clarea.png');

  // Landing real screenshots (WebP, immutable)
  registerPublicWebpRoute(
    app,
    '/images/landing/desktop-agenda.webp',
    'images/landing/desktop-agenda.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/desktop-pacientes.webp',
    'images/landing/desktop-pacientes.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/desktop-pacientes-privacidade.webp',
    'images/landing/desktop-pacientes-privacidade.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/desktop-financeiro.webp',
    'images/landing/desktop-financeiro.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/desktop-financeiro-privacidade.webp',
    'images/landing/desktop-financeiro-privacidade.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/mobile-agenda-mes.webp',
    'images/landing/mobile-agenda-mes.webp',
  );
  registerPublicWebpRoute(
    app,
    '/images/landing/mobile-agenda-dia.webp',
    'images/landing/mobile-agenda-dia.webp',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-base.css',
    'panel-base.css',
    'text/css; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-motion.css',
    'panel-motion.css',
    'text/css; charset=utf-8',
    'public, max-age=86400',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-motion.js',
    'panel-motion.js',
    'application/javascript; charset=utf-8',
    'public, max-age=86400',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-editor.css',
    'panel-editor.css',
    'text/css; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-editor.js',
    'panel-editor.js',
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerPublicStaticAssetRoute(
    app,
    '/panel-app.js',
    'panel-app.js',
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerVendorStaticAssetRoute(
    app,
    '/vendor/gsap.min.js',
    path.resolve(process.cwd(), 'node_modules/gsap/dist/gsap.min.js'),
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerVendorStaticAssetRoute(
    app,
    '/vendor/gsap-flip.min.js',
    path.resolve(process.cwd(), 'node_modules/gsap/dist/Flip.min.js'),
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerVendorStaticAssetRoute(
    app,
    '/vendor/gsap-scrolltrigger.min.js',
    path.resolve(process.cwd(), 'node_modules/gsap/dist/ScrollTrigger.min.js'),
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );
  registerPublicStaticAssetRoute(
    app,
    '/landing-home.js',
    'landing-home.js',
    'application/javascript; charset=utf-8',
    'public, max-age=31536000, immutable',
  );

  app.get('/manifest.json', async (_request, reply) => {
    try {
      const content = await readFile(
        path.resolve(process.cwd(), 'public', 'manifest.json'),
        'utf8',
      );
      return reply
        .status(200)
        .header('content-type', 'application/manifest+json; charset=utf-8')
        .header('cache-control', 'public, max-age=3600')
        .send(content);
    } catch {
      return reply.status(404).send({ error: 'Manifest não encontrado.' });
    }
  });

  app.get('/sw.js', async (_request, reply) => {
    try {
      const content = await readFile(
        path.resolve(process.cwd(), 'public', 'sw.js'),
        'utf8',
      );
      return reply
        .status(200)
        .header('content-type', 'application/javascript; charset=utf-8')
        .header('cache-control', 'no-cache')
        .header('service-worker-allowed', '/')
        .send(content);
    } catch {
      return reply.status(404).send({ error: 'Service worker não encontrado.' });
    }
  });

  app.get('/robots.txt', async (_request, reply) => {
    const robotsTxt = [
      'User-agent: *',
      'Allow: /',
      'Allow: /planos',
      'Allow: /privacidade',
      'Allow: /termos',
      'Disallow: /painel',
      'Disallow: /login',
      'Disallow: /acesso',
      'Disallow: /aguardando-ativacao',
      'Disallow: /api/',
      'Disallow: /auth/',
      'Disallow: /anamnese/',
      'Disallow: /agendar/',
      'Disallow: /briefing',
      '',
      `Sitemap: ${site.baseUrl}/sitemap.xml`,
      '',
    ].join('\n');
    return reply
      .status(200)
      .header('content-type', 'text/plain; charset=utf-8')
      .header('cache-control', 'public, max-age=3600')
      .send(robotsTxt);
  });

  app.get('/sitemap.xml', async (_request, reply) => {
    const lastmod = '2026-12-25';
    const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${site.baseUrl}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${site.baseUrl}/planos</loc>
    <lastmod>2026-12-22</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${site.baseUrl}/privacidade</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
  <url>
    <loc>${site.baseUrl}/termos</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
  </url>
</urlset>
`;
    return reply
      .status(200)
      .header('content-type', 'application/xml; charset=utf-8')
      .header('cache-control', 'public, max-age=3600')
      .send(sitemapXml);
  });

  app.get('/', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderHomePage(site));
  });

  app.get('/planos', async (request, reply) => {
    const mostPopularTier = popularPlanResolver
      ? await popularPlanResolver.resolveMostPopularPlanTier()
      : 'solo';
    const rawPlano = (request.query as { plano?: unknown } | undefined)?.plano;
    const initialPlan =
      rawPlano === 'solo' || rawPlano === 'shared_room' || rawPlano === 'clinic'
        ? rawPlano
        : mostPopularTier;
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderPlansPage(site, initialPlan, { mostPopularTier }));
  });

  app.get('/privacidade', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderPrivacyPolicyPage(site));
  });

  app.get('/termos', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderTermsOfServicePage(site));
  });
}
