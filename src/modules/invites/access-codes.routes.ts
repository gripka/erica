import { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolveAllowedOrigins, resolvePublicSiteConfig } from '../../config/public-url';
import { getClientIp } from '../../lib/client-ip';
import {
  isSecureCookieRequest,
  parseCookies,
  serializeCookie,
} from '../../lib/cookies';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { createCsrfProtectionHook } from '../auth/auth.middleware';
import { renderAwaitingActivationPage } from '../auth/awaiting-activation.page';
import {
  AuthService,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from '../auth/auth.service';
import { PLAN_TIERS } from '../entitlements/entitlements';
import { renderAccessCodePage } from './access-code.page';
import {
  AccessCodeError,
  AccessCodesService,
  INVALID_ACCESS_CODE_MESSAGE,
} from './access-codes.service';

const validateCodeSchema = z.object({
  code: z.string().trim().min(1, INVALID_ACCESS_CODE_MESSAGE).max(64),
});

const redeemCodeSchema = z.object({
  code: z.string().trim().min(1, INVALID_ACCESS_CODE_MESSAGE).max(64),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().max(160).optional(),
  password: z.string().max(128).optional(),
  crp: z.string().trim().max(40).optional(),
});

const passwordLoginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(160),
  password: z.string().min(1, 'Informe sua senha.').max(128),
});

const waitlistRequestSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(120),
  email: z.string().trim().email('Informe um e-mail válido.').max(160),
  desiredPlanTier: z.enum(PLAN_TIERS).default('solo'),
  note: z.string().trim().max(400).optional().nullable(),
});

function getClientMeta(request: FastifyRequest) {
  const ip = getClientIp(request);
  const uaHeader = request.headers['user-agent'];
  const userAgent = typeof uaHeader === 'string' ? uaHeader : null;
  return { ip, userAgent };
}

export async function registerAccessCodeRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    authService: AuthService;
    accessCodesService: AccessCodesService;
    allowedOrigins?: Iterable<string>;
    accessCodeRateLimiter?: MemoryRateLimiter;
    passwordLoginRateLimiter?: MemoryRateLimiter;
    waitlistRateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    deps.env.APP_BASE_URL,
    deps.env.PRIVACY_CONTACT_EMAIL,
  );
  const csrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: deps.env.NODE_ENV !== 'test',
  });
  const loginCsrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: deps.env.NODE_ENV !== 'test',
    requireSessionCookie: false,
  });
  const codeLimiter =
    deps.accessCodeRateLimiter ??
    new MemoryRateLimiter({ windowMs: 15 * 60_000, maxRequests: 8 });
  const pwdLoginLimiter =
    deps.passwordLoginRateLimiter ??
    new MemoryRateLimiter({ windowMs: 15 * 60_000, maxRequests: 10 });
  const waitlistLimiter =
    deps.waitlistRateLimiter ??
    new MemoryRateLimiter({ windowMs: 15 * 60_000, maxRequests: 6 });

  app.get('/aguardando-ativacao', async (request, reply) => {
    const cookies = parseCookies(request.headers.cookie);
    const sessionResolved = await deps.authService
      .getAuthenticatedSession(cookies[SESSION_COOKIE_NAME])
      .catch(() => null);
    if (!sessionResolved?.professional) {
      return reply.redirect('/login');
    }
    const prof = sessionResolved.professional;
    if (prof.accountStatus === 'active') {
      return reply.redirect('/painel');
    }
    if (prof.accountStatus === 'suspended') {
      return reply.redirect('/painel');
    }

    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('pragma', 'no-cache')
      .header('vary', 'Cookie')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(
        renderAwaitingActivationPage({
          name: prof.displayName || prof.name,
          email: prof.email ?? null,
          site,
        }),
      );
  });

  app.post('/api/access-requests', async (request, reply) => {
    const meta = getClientMeta(request);
    const rate = waitlistLimiter.consume(`waitlist:${meta.ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({
          error: 'Muitos pedidos enviados em sequência. Aguarde alguns minutos.',
        });
    }

    const parsed = waitlistRequestSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.status(400).send({
        error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
      });
    }

    try {
      const created = await deps.accessCodesService.createWaitlistRequest({
        name: parsed.data.name,
        email: parsed.data.email,
        desiredPlanTier: parsed.data.desiredPlanTier,
        note: parsed.data.note ?? null,
      });
      return reply.status(201).header('cache-control', 'no-store').send({
        ok: true,
        id: created.id,
        desiredPlanTier: created.desiredPlanTier,
        desiredPlanLabel: created.desiredPlanLabel,
      });
    } catch (error) {
      if (error instanceof AccessCodeError) {
        return reply
          .status(error.statusCode)
          .header('cache-control', 'no-store')
          .send({ error: error.message });
      }
      throw error;
    }
  });

  app.get('/acesso', async (request, reply) => {
    const query = (request.query ?? {}) as { codigo?: unknown };
    const initialCode =
      typeof query.codigo === 'string' ? query.codigo.trim().slice(0, 40) : '';
    const cookies = parseCookies(request.headers.cookie);
    const sessionResolved = await deps.authService
      .getAuthenticatedSession(cookies[SESSION_COOKIE_NAME])
      .catch(() => null);

    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('pragma', 'no-cache')
      .header('vary', 'Cookie')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(
        renderAccessCodePage({
          initialCode,
          authenticatedUser: sessionResolved?.professional
            ? {
                name:
                  sessionResolved.professional.displayName ||
                  sessionResolved.professional.name,
                email: sessionResolved.professional.email ?? null,
                accountStatus: sessionResolved.professional.accountStatus,
              }
            : null,
          site,
        }),
      );
  });

  app.post('/api/access-codes/validate', async (request, reply) => {
    const meta = getClientMeta(request);
    const rate = codeLimiter.consume(`access-code:${meta.ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({
          error: 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.',
        });
    }

    const parsed = validateCodeSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.status(400).send({ error: INVALID_ACCESS_CODE_MESSAGE });
    }

    try {
      const data = await deps.accessCodesService.validateAccessCode(parsed.data.code);
      return reply.status(200).header('cache-control', 'no-store').send(data);
    } catch (error) {
      if (error instanceof AccessCodeError) {
        return reply
          .status(error.statusCode)
          .header('cache-control', 'no-store')
          .send({ error: error.message });
      }
      throw error;
    }
  });

  app.post(
    '/api/access-codes/redeem',
    { preHandler: csrfProtect },
    async (request, reply) => {
      const meta = getClientMeta(request);
      const rate = codeLimiter.consume(`access-code:${meta.ip}`);
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send({
            error: 'Muitas tentativas em sequência. Aguarde alguns minutos e tente novamente.',
          });
      }

      const parsed = redeemCodeSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({ error: INVALID_ACCESS_CODE_MESSAGE });
      }

      const cookies = parseCookies(request.headers.cookie);
      const sessionResolved = await deps.authService
        .getAuthenticatedSession(cookies[SESSION_COOKIE_NAME])
        .catch(() => null);

      try {
        const result = await deps.accessCodesService.redeemAccessCode({
          code: parsed.data.code,
          ip: meta.ip,
          userAgent: meta.userAgent,
          authenticatedProfessional: sessionResolved?.professional ?? null,
          registration: sessionResolved?.professional
            ? null
            : {
                name: parsed.data.name ?? '',
                email: parsed.data.email ?? '',
                password: parsed.data.password ?? '',
                crp: parsed.data.crp ?? null,
              },
        });

        if (result.sessionToken) {
          const secure = isSecureCookieRequest(deps.env, request);
          const sessionCookie = serializeCookie(
            SESSION_COOKIE_NAME,
            result.sessionToken,
            {
              httpOnly: true,
              secure,
              sameSite: 'Lax',
              path: '/',
              maxAgeSeconds: SESSION_TTL_SECONDS,
            },
          );
          reply.header('set-cookie', sessionCookie);
        }

        return reply
          .status(result.mode === 'registered' ? 201 : 200)
          .header('cache-control', 'no-store')
          .send({
            ok: true,
            mode: result.mode,
            planTier: result.planTier,
            planLabel: result.planLabel,
            professional: result.professional,
          });
      } catch (error) {
        if (error instanceof AccessCodeError) {
          return reply
            .status(error.statusCode)
            .header('cache-control', 'no-store')
            .send({ error: error.message });
        }
        throw error;
      }
    },
  );

  app.post(
    '/auth/password-login',
    { preHandler: loginCsrfProtect },
    async (request, reply) => {
    const meta = getClientMeta(request);
    const rate = pwdLoginLimiter.consume(`pwd-login:${meta.ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({
          error: 'Muitas tentativas de login em sequência. Aguarde alguns minutos.',
        });
    }

    const parsed = passwordLoginSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Informe e-mail e senha válidos.' });
    }

    try {
      const { sessionToken, professional } =
        await deps.accessCodesService.loginWithPassword(
          parsed.data.email,
          parsed.data.password,
          meta,
        );
      const secure = isSecureCookieRequest(deps.env, request);
      const sessionCookie = serializeCookie(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure,
        sameSite: 'Lax',
        path: '/',
        maxAgeSeconds: SESSION_TTL_SECONDS,
      });
      return reply
        .header('set-cookie', sessionCookie)
        .status(200)
        .header('cache-control', 'no-store')
        .send({
          ok: true,
          professional: {
            id: professional.id,
            name: professional.name,
            accountStatus: professional.accountStatus,
          },
        });
    } catch (error) {
      if (error instanceof AccessCodeError) {
        return reply
          .status(error.statusCode)
          .header('cache-control', 'no-store')
          .send({ error: error.message });
      }
      throw error;
    }
  });
}
