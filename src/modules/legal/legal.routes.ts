import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { FastifyInstance } from 'fastify';
import { renderHomePage } from './home.page';
import {
  renderPrivacyPolicyPage,
  renderTermsOfServicePage,
} from './legal.pages';

interface CachedAsset {
  buffer: Buffer;
  etag: string;
}

let cachedClareaLogo: CachedAsset | null = null;

async function getClareaLogoAsset(): Promise<CachedAsset | null> {
  if (cachedClareaLogo) {
    return cachedClareaLogo;
  }

  const filePath = path.resolve(process.cwd(), 'public', 'clarea.png');
  try {
    const buffer = await readFile(filePath);
    const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    cachedClareaLogo = {
      buffer,
      etag: `"${hash}"`,
    };
    return cachedClareaLogo;
  } catch {
    return null;
  }
}

export async function registerLegalRoutes(app: FastifyInstance): Promise<void> {
  app.get('/clarea.png', async (request, reply) => {
    const asset = await getClareaLogoAsset();
    if (!asset) {
      return reply.status(404).send({ error: 'Logo não encontrado.' });
    }

    const ifNoneMatch = request.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch === asset.etag) {
      return reply
        .status(304)
        .header('etag', asset.etag)
        .header('cache-control', 'public, max-age=86400, immutable')
        .send();
    }

    return reply
      .status(200)
      .header('content-type', 'image/png')
      .header('etag', asset.etag)
      .header('cache-control', 'public, max-age=86400, immutable')
      .send(asset.buffer);
  });

  app.get('/', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderHomePage());
  });

  app.get('/privacidade', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderPrivacyPolicyPage());
  });

  app.get('/termos', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(renderTermsOfServicePage());
  });
}
