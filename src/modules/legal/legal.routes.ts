import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { FastifyInstance } from 'fastify';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { renderHomePage } from './home.page';
import {
  renderPrivacyPolicyPage,
  renderTermsOfServicePage,
} from './legal.pages';

interface CachedAsset {
  buffer: Buffer;
  etag: string;
}

const cachedAssets = new Map<string, CachedAsset>();

async function getPublicPngAsset(filename: string): Promise<CachedAsset | null> {
  const existing = cachedAssets.get(filename);
  if (existing) {
    return existing;
  }

  const filePath = path.resolve(process.cwd(), 'public', filename);
  try {
    const buffer = await readFile(filePath);
    const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const asset: CachedAsset = {
      buffer,
      etag: `"${hash}"`,
    };
    cachedAssets.set(filename, asset);
    return asset;
  } catch {
    return null;
  }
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

    const ifNoneMatch = request.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === asset.etag) {
      return reply
        .status(304)
        .header('etag', asset.etag)
        .header('cache-control', cacheControl)
        .send();
    }

    return reply
      .status(200)
      .header('content-type', contentType)
      .header('etag', asset.etag)
      .header('cache-control', cacheControl)
      .send(asset.buffer);
  });
}

function registerPublicPngRoute(
  app: FastifyInstance,
  routePath: string,
  filename: string,
): void {
  registerPublicStaticAssetRoute(app, routePath, filename, 'image/png', 'public, max-age=86400');
}

export async function registerLegalRoutes(
  app: FastifyInstance,
  env?: Pick<AppEnv, 'APP_BASE_URL' | 'PRIVACY_CONTACT_EMAIL'>,
): Promise<void> {
  const site = resolvePublicSiteConfig(
    env?.APP_BASE_URL,
    env?.PRIVACY_CONTACT_EMAIL,
  );
  registerPublicPngRoute(app, '/vernapsilogo2.png', 'vernapsilogo2.png');
  registerPublicPngRoute(app, '/vernapsilogo.png', 'vernapsilogo.png');
  registerPublicPngRoute(app, '/vernapsiicon.png', 'vernapsiicon.png');
  registerPublicPngRoute(app, '/apple-touch-icon.png', 'apple-touch-icon.png');
  registerPublicPngRoute(app, '/pwa-icon-192.png', 'pwa-icon-192.png');
  registerPublicPngRoute(app, '/pwa-icon-512.png', 'pwa-icon-512.png');
  registerPublicPngRoute(app, '/pwa-icon-512-maskable.png', 'pwa-icon-512-maskable.png');
  registerPublicPngRoute(app, '/og-vernapsi.png', 'og-vernapsi.png');
  registerPublicPngRoute(app, '/clarea.png', 'clarea.png');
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

  app.get('/', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderHomePage(site));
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
