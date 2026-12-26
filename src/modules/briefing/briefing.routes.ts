import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { AppEnv } from '../../config/env';
import { resolveAllowedOrigins } from '../../config/public-url';
import { getClientIp } from '../../lib/client-ip';
import {
  isSecureCookieRequest,
  parseCookies,
  serializeCookie,
} from '../../lib/cookies';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  createCsrfProtectionHook,
  sendStealthNotFound,
} from '../auth/auth.middleware';
import {
  renderBriefingCss,
  renderBriefingGateCss,
  renderBriefingGateJs,
  renderBriefingJs,
} from './briefing.assets';
import {
  BriefingTelemetrySnapshot,
  renderBriefingGateHtml,
  renderBriefingHtml,
} from './briefing.page';

const MIN_BRIEF_TOKEN_LENGTH = 32;
const DEFAULT_EXPIRES_AT = '2027-01-31T23:59:59-03:00';
const BRIEF_SESSION_TTL_SECONDS = 4 * 60 * 60;
export const BRIEF_SESSION_COOKIE_NAME = 'vernapsi_brief_session';

function sha256Buffer(raw: string): Buffer {
  return createHash('sha256').update(raw, 'utf8').digest();
}

export function applyBriefingSecurityHeaders(reply: FastifyReply): void {
  reply.header('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet');
  reply.header('cache-control', 'no-store, no-cache, must-revalidate');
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

function resolveBriefingConfig(
  env: AppEnv,
  nowMs = Date.now(),
): { token: string; expiresLabel: string; expiresMs: number } | null {
  const configuredToken = env.SECURITY_BRIEF_TOKEN?.trim() ?? '';
  if (configuredToken.length < MIN_BRIEF_TOKEN_LENGTH) {
    return null;
  }
  const expiresRaw = env.SECURITY_BRIEF_EXPIRES_AT?.trim() || DEFAULT_EXPIRES_AT;
  const expiresMs = Date.parse(expiresRaw);
  if (Number.isNaN(expiresMs) || nowMs > expiresMs) {
    return null;
  }
  return {
    token: configuredToken,
    expiresLabel: formatExpirationPtBr(expiresRaw),
    expiresMs,
  };
}

function deriveBriefSessionKey(token: string, sessionSecret?: string): Buffer {
  const secretMaterial = sessionSecret?.trim() || 'vernapsi-brief-session';
  return createHmac('sha256', secretMaterial)
    .update(`vernapsi:brief-session:v1:${token}`, 'utf8')
    .digest();
}

export function signBriefSessionCookie(
  token: string,
  sessionSecret: string | undefined,
  expiresMs: number,
  nowMs = Date.now(),
): { value: string; maxAgeSeconds: number } {
  const maxExp = Math.min(nowMs + BRIEF_SESSION_TTL_SECONDS * 1000, expiresMs);
  const maxAgeSeconds = Math.max(1, Math.floor((maxExp - nowMs) / 1000));
  const payloadB64 = Buffer.from(JSON.stringify({ exp: maxExp }), 'utf8').toString(
    'base64url',
  );
  const key = deriveBriefSessionKey(token, sessionSecret);
  const sigB64 = createHmac('sha256', key)
    .update(payloadB64, 'utf8')
    .digest('base64url');
  return {
    value: `${payloadB64}.${sigB64}`,
    maxAgeSeconds,
  };
}

export function verifyBriefSessionCookie(
  rawCookie: string | undefined,
  token: string,
  sessionSecret: string | undefined,
  expiresMs: number,
  nowMs = Date.now(),
): boolean {
  if (!rawCookie || typeof rawCookie !== 'string') return false;
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0 || dotIdx === rawCookie.length - 1) return false;
  const payloadB64 = rawCookie.slice(0, dotIdx);
  const sigB64 = rawCookie.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return false;

  const key = deriveBriefSessionKey(token, sessionSecret);
  const expectedSig = createHmac('sha256', key)
    .update(payloadB64, 'utf8')
    .digest();

  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return false;
  }
  if (providedSig.length !== expectedSig.length) return false;
  if (!timingSafeEqual(expectedSig, providedSig)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { exp?: unknown };
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) {
      return false;
    }
    return parsed.exp > nowMs && parsed.exp <= expiresMs;
  } catch {
    return false;
  }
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
    allowedOrigins?: Iterable<string>;
    rateLimiter?: MemoryRateLimiter;
    unlockRateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const readRateLimiter =
    deps.rateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  const unlockRateLimiter =
    deps.unlockRateLimiter ??
    new MemoryRateLimiter({ windowMs: 15 * 60_000, maxRequests: 5 });

  const csrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: true,
    requireSessionCookie: false,
  });

  const hasValidSession = (
    request: FastifyRequest,
    cfg: { token: string; expiresMs: number },
  ): boolean => {
    const cookies = parseCookies(request.headers.cookie);
    return verifyBriefSessionCookie(
      cookies[BRIEF_SESSION_COOKIE_NAME],
      cfg.token,
      deps.env.SESSION_SECRET,
      cfg.expiresMs,
    );
  };

  app.get('/briefing', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }

    const ip = getClientIp(request);
    const rate = readRateLimiter.consume(`briefing-read:${ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({ error: 'Muitas requisições. Aguarde alguns segundos.' });
    }

    if (!hasValidSession(request, cfg)) {
      return reply
        .status(200)
        .header('content-type', 'text/html; charset=utf-8')
        .send(renderBriefingGateHtml());
    }

    const telemetry = await collectLiveTelemetry(
      deps.prisma,
      deps.env,
      request,
      cfg.expiresMs,
    );
    const html = renderBriefingHtml({
      expiresLabel: cfg.expiresLabel,
      telemetry,
    });
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .send(html);
  });

  app.post(
    '/briefing/unlock',
    { preHandler: csrfProtect },
    async (request, reply) => {
      applyBriefingSecurityHeaders(reply);
      const cfg = resolveBriefingConfig(deps.env);
      if (!cfg) {
        return sendStealthNotFound(request, reply);
      }

      const ip = getClientIp(request);
      const rate = unlockRateLimiter.consume(`briefing-unlock:${ip}`);
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send({ error: 'Muitas tentativas. Aguarde alguns minutos.' });
      }

      const body = (request.body ?? {}) as { code?: unknown };
      const provided = typeof body.code === 'string' ? body.code.trim() : '';
      const expectedHash = sha256Buffer(cfg.token);
      const providedHash = sha256Buffer(provided);
      if (!provided || !timingSafeEqual(expectedHash, providedHash)) {
        return reply.status(401).send({ error: 'Chave inválida ou expirada.' });
      }

      const signed = signBriefSessionCookie(
        cfg.token,
        deps.env.SESSION_SECRET,
        cfg.expiresMs,
      );
      const secure = isSecureCookieRequest(deps.env, request);
      const cookie = serializeCookie(BRIEF_SESSION_COOKIE_NAME, signed.value, {
        httpOnly: true,
        secure,
        sameSite: 'Strict',
        path: '/briefing',
        maxAgeSeconds: signed.maxAgeSeconds,
      });

      return reply
        .header('set-cookie', cookie)
        .status(200)
        .send({ ok: true });
    },
  );

  app.post(
    '/briefing/logout',
    { preHandler: csrfProtect },
    async (request, reply) => {
      applyBriefingSecurityHeaders(reply);
      const cfg = resolveBriefingConfig(deps.env);
      if (!cfg) {
        return sendStealthNotFound(request, reply);
      }

      const secure = isSecureCookieRequest(deps.env, request);
      const cleared = serializeCookie(BRIEF_SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure,
        sameSite: 'Strict',
        path: '/briefing',
        maxAgeSeconds: 0,
      });

      return reply
        .header('set-cookie', cleared)
        .status(200)
        .send({ ok: true });
    },
  );

  app.get('/briefing/telemetry', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }
    if (!hasValidSession(request, cfg)) {
      return reply.status(401).send({ error: 'Sessão não autorizada.' });
    }
    const telemetry = await collectLiveTelemetry(
      deps.prisma,
      deps.env,
      request,
      cfg.expiresMs,
    );
    return reply.status(200).send(telemetry);
  });

  app.get('/briefing/assets/gate.css', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }
    return reply
      .status(200)
      .header('content-type', 'text/css; charset=utf-8')
      .send(renderBriefingGateCss());
  });

  app.get('/briefing/assets/gate.js', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }
    return reply
      .status(200)
      .header('content-type', 'application/javascript; charset=utf-8')
      .send(renderBriefingGateJs());
  });

  app.get('/briefing/assets/briefing.css', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }
    if (!hasValidSession(request, cfg)) {
      return reply.status(401).send({ error: 'Sessão não autorizada.' });
    }
    return reply
      .status(200)
      .header('content-type', 'text/css; charset=utf-8')
      .send(renderBriefingCss());
  });

  app.get('/briefing/assets/briefing.js', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    const cfg = resolveBriefingConfig(deps.env);
    if (!cfg) {
      return sendStealthNotFound(request, reply);
    }
    if (!hasValidSession(request, cfg)) {
      return reply.status(401).send({ error: 'Sessão não autorizada.' });
    }
    return reply
      .status(200)
      .header('content-type', 'application/javascript; charset=utf-8')
      .send(renderBriefingJs());
  });

  // Legacy /briefing/:token* and any unknown path under /briefing/* return stealth 404
  app.get('/briefing/*', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    return sendStealthNotFound(request, reply);
  });

  app.post('/briefing/*', async (request, reply) => {
    applyBriefingSecurityHeaders(reply);
    return sendStealthNotFound(request, reply);
  });
}
