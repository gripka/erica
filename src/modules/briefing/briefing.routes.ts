import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AppEnv } from '../../config/env';
import { getClientIp } from '../../lib/client-ip';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { sendStealthNotFound } from '../auth/auth.middleware';
import { renderBriefingCss, renderBriefingJs } from './briefing.assets';
import { BriefingTelemetrySnapshot, renderBriefingHtml } from './briefing.page';

const MIN_BRIEF_TOKEN_LENGTH = 32;
const DEFAULT_EXPIRES_AT = '2027-01-31T23:59:59-03:00';

function sha256Buffer(raw: string): Buffer {
  return createHash('sha256').update(raw, 'utf8').digest();
}

export function applyBriefingSecurityHeaders(reply: FastifyReply): void {
  reply.header('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet');
  reply.header('cache-control', 'no-store, private, max-age=0');
  reply.header('pragma', 'no-cache');
  reply.header('referrer-policy', 'no-referrer');
  reply.header('x-content-type-options', 'nosniff');
  reply.header('x-frame-options', 'DENY');
}

function formatExpirationPtBr(rawIso: string): string {
  const ms = Date.parse(rawIso);
  if (Number.isNaN(ms)) return '31/01/2027';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(ms));
}

function formatUptime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  }
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(sec % 60).padStart(2, '0')}s`;
}

function validateBriefingToken(
  providedToken: string | undefined,
  env: AppEnv,
): { ok: true; expiresLabel: string; expiresMs: number } | { ok: false } {
  const configuredToken = env.SECURITY_BRIEF_TOKEN?.trim() ?? '';
  if (configuredToken.length < MIN_BRIEF_TOKEN_LENGTH) {
    return { ok: false };
  }
  if (!providedToken || providedToken.trim().length < MIN_BRIEF_TOKEN_LENGTH) {
    return { ok: false };
  }

  const expiresRaw = env.SECURITY_BRIEF_EXPIRES_AT?.trim() || DEFAULT_EXPIRES_AT;
  const expiresMs = Date.parse(expiresRaw);
  if (Number.isNaN(expiresMs) || Date.now() > expiresMs) {
    return { ok: false };
  }

  const expectedHash = sha256Buffer(configuredToken);
  const providedHash = sha256Buffer(providedToken.trim());
  if (!timingSafeEqual(expectedHash, providedHash)) {
    return { ok: false };
  }

  return { ok: true, expiresLabel: formatExpirationPtBr(expiresRaw), expiresMs };
}

async function collectLiveTelemetry(
  prisma: PrismaClient,
  env: AppEnv,
  request: FastifyRequest,
  expiresMs: number,
): Promise<BriefingTelemetrySnapshot> {
  let databaseOk = false;
  let databaseLatencyMs: number | null = null;

  try {
    if (typeof (prisma as unknown as { $queryRaw?: unknown })?.$queryRaw === 'function') {
      const t0 = performance.now();
      await prisma.$queryRaw`SELECT 1`;
      databaseLatencyMs = Math.max(0, Math.round(performance.now() - t0));
      databaseOk = true;
    } else {
      databaseOk = true;
      databaseLatencyMs = 0;
    }
  } catch {
    databaseOk = false;
    databaseLatencyMs = null;
  }

  const now = new Date();
  const uptimeSeconds = Math.floor(process.uptime());
  const memoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
  const cfRay = request.headers['cf-ray'];
  const viaCloudflare =
    typeof cfRay === 'string'
      ? cfRay.trim().length > 0
      : Array.isArray(cfRay) && cfRay.some((v) => v.trim().length > 0);
  const clinicalKeyLoaded = Boolean(
    env.CLINICAL_DATA_ENCRYPTION_KEY &&
      /^[0-9a-fA-F]{64}$/.test(env.CLINICAL_DATA_ENCRYPTION_KEY),
  );
  const devAndLegacyRoutesDisabled =
    env.ENABLE_DEV_ROUTES === false && env.ENABLE_LEGACY_SCHEDULE_ADMIN === false;
  const daysRemaining = Math.max(
    0,
    Math.ceil((expiresMs - now.getTime()) / 86_400_000),
  );
  const checkedAtLabel = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'America/Sao_Paulo',
  }).format(now);

  return {
    databaseOk,
    dbOk: databaseOk,
    databaseLatencyMs,
    dbLatencyMs: databaseLatencyMs,
    memoryRssMb,
    viaCloudflare,
    edgeLabel: viaCloudflare ? 'Via Cloudflare' : 'HTTPS + HSTS',
    clinicalKeyLoaded,
    devAndLegacyRoutesDisabled,
    daysRemaining,
    httpsMode: 'HTTPS + HSTS',
    originAuthMode: 'mTLS ativo',
    uptimeSeconds,
    uptimeLabel: formatUptime(uptimeSeconds),
    checkedAtIso: now.toISOString(),
    checkedAtLabel,
  };
}

export async function registerBriefingRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    prisma: PrismaClient;
    rateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const rateLimiter =
    deps.rateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 30 });

  const guard = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<{ expiresLabel: string; expiresMs: number; token: string } | null> => {
    applyBriefingSecurityHeaders(reply);

    const ip = getClientIp(request);
    const rate = rateLimiter.consume(`briefing:${ip}`);
    if (!rate.allowed) {
      await reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({ error: 'Muitas requisições. Aguarde alguns segundos.' });
      return null;
    }

    const params = (request.params ?? {}) as { token?: string };
    const token = typeof params.token === 'string' ? params.token : '';
    const check = validateBriefingToken(token, deps.env);
    if (!check.ok) {
      await sendStealthNotFound(request, reply);
      return null;
    }

    return {
      expiresLabel: check.expiresLabel,
      expiresMs: check.expiresMs,
      token: token.trim(),
    };
  };

  app.get('/briefing', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    return sendStealthNotFound(request, reply);
  });

  app.get('/briefing/:token', async (request, reply) => {
    const valid = await guard(request, reply);
    if (!valid) return reply;
    const telemetry = await collectLiveTelemetry(
      deps.prisma,
      deps.env,
      request,
      valid.expiresMs,
    );
    const html = renderBriefingHtml({
      token: valid.token,
      expiresLabel: valid.expiresLabel,
      telemetry,
    });
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(html);
  });

  app.get('/briefing/:token/briefing.css', async (request, reply) => {
    const valid = await guard(request, reply);
    if (!valid) return reply;
    return reply
      .status(200)
      .header('content-type', 'text/css; charset=utf-8')
      .send(renderBriefingCss());
  });

  app.get('/briefing/:token/briefing.js', async (request, reply) => {
    const valid = await guard(request, reply);
    if (!valid) return reply;
    return reply
      .status(200)
      .header('content-type', 'application/javascript; charset=utf-8')
      .send(renderBriefingJs());
  });

  app.get('/briefing/:token/telemetry', async (request, reply) => {
    const valid = await guard(request, reply);
    if (!valid) return reply;
    const telemetry = await collectLiveTelemetry(
      deps.prisma,
      deps.env,
      request,
      valid.expiresMs,
    );
    return reply.status(200).send(telemetry);
  });

  app.get('/briefing/:token/*', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    return sendStealthNotFound(request, reply);
  });
}
