import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import {
  resolveAllowedOrigins,
  sanitizePanelReturnPath,
} from '../../config/public-url';
import {
  isSecureCookieRequest,
  parseCookies,
  serializeCookie,
} from '../../lib/cookies';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { createCsrfProtectionHook } from './auth.middleware';
import {
  AuthError,
  AuthService,
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  STATE_TTL_SECONDS,
} from './auth.service';

const startLoginQuerySchema = z.object({
  next: z.string().optional(),
});

const callbackQuerySchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  error: z.string().min(1).optional(),
});

export async function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    authService: AuthService;
    allowedOrigins?: Iterable<string>;
    authRateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const authRateLimiter =
    deps.authRateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  const csrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: deps.env.NODE_ENV !== 'test',
  });

  app.get('/auth/google', async (request, reply) => {
    const rate = authRateLimiter.consume(`auth-start:${request.ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({
          error: 'Muitas tentativas de login em sequência. Aguarde alguns segundos.',
        });
    }

    const secure = isSecureCookieRequest(deps.env, request);
    if (!deps.authService.isOAuthConfigured()) {
      return reply.redirect('/login?error=oauth_not_configured');
    }

    const query = startLoginQuerySchema.safeParse(request.query);
    const safeReturnTo = query.success
      ? sanitizePanelReturnPath(query.data.next)
      : '/painel';

    const { authUrl, stateCookieValue } = deps.authService.startGoogleLogin(safeReturnTo);
    const stateCookie = serializeCookie(
      OAUTH_STATE_COOKIE_NAME,
      stateCookieValue,
      {
        httpOnly: true,
        secure,
        sameSite: 'Lax',
        path: '/',
        maxAgeSeconds: STATE_TTL_SECONDS,
      },
    );

    return reply.header('set-cookie', stateCookie).redirect(authUrl);
  });

  app.get('/auth/google/callback', async (request, reply) => {
    const rate = authRateLimiter.consume(`auth-callback:${request.ip}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({
          error: 'Muitas tentativas de autenticação em sequência. Aguarde alguns segundos.',
        });
    }

    const secure = isSecureCookieRequest(deps.env, request);
    const query = callbackQuerySchema.safeParse(request.query);
    const clearStateCookie = serializeCookie(OAUTH_STATE_COOKIE_NAME, '', {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAgeSeconds: 0,
    });

    if (!query.success) {
      return reply
        .header('set-cookie', clearStateCookie)
        .redirect('/painel?error=auth_failed');
    }

    if (query.data.error) {
      return reply
        .header('set-cookie', clearStateCookie)
        .redirect('/painel?error=access_denied');
    }

    if (!query.data.code || !query.data.state) {
      return reply
        .header('set-cookie', clearStateCookie)
        .redirect('/painel?error=auth_failed');
    }

    const cookies = parseCookies(request.headers.cookie);
    const stateCookieValue = cookies[OAUTH_STATE_COOKIE_NAME];
    const cfIpHeader = request.headers['cf-connecting-ip'];
    const clientIp =
      typeof cfIpHeader === 'string' && cfIpHeader.trim().length > 0
        ? cfIpHeader.trim()
        : request.ip;
    const uaHeader = request.headers['user-agent'];
    const userAgent = typeof uaHeader === 'string' ? uaHeader : null;

    try {
      const { professional, sessionToken, returnTo } =
        await deps.authService.handleGoogleCallback({
          code: query.data.code,
          state: query.data.state,
          stateCookieValue,
          userAgent,
          ip: clientIp,
        });

      const sessionCookie = serializeCookie(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure,
        sameSite: 'Lax',
        path: '/',
        maxAgeSeconds: SESSION_TTL_SECONDS,
      });

      const redirectTarget =
        professional.accountStatus === 'pending_approval'
          ? '/aguardando-ativacao'
          : returnTo;

      return reply
        .header('set-cookie', [clearStateCookie, sessionCookie])
        .redirect(redirectTarget);
    } catch (error) {
      if (error instanceof AuthError) {
        request.log.warn({ statusCode: error.statusCode }, 'Falha na autenticação Google OAuth');
      } else {
        request.log.error(
          { errName: error instanceof Error ? error.name : 'UnknownError' },
          'Erro inesperado no callback Google OAuth',
        );
      }
      return reply
        .header('set-cookie', clearStateCookie)
        .redirect('/painel?error=auth_failed');
    }
  });

  const handleLogout = async (request: any, reply: any) => {
    const secure = isSecureCookieRequest(deps.env, request);
    const cookies = parseCookies(request.headers.cookie);
    await deps.authService.revokeSessionByToken(cookies[SESSION_COOKIE_NAME]);

    const clearSessionCookie = serializeCookie(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      secure,
      sameSite: 'Lax',
      path: '/',
      maxAgeSeconds: 0,
    });

    return reply
      .header('set-cookie', clearSessionCookie)
      .status(200)
      .send({ ok: true });
  };

  app.post('/auth/logout', { preHandler: csrfProtect }, handleLogout);
  app.post('/api/auth/logout', { preHandler: csrfProtect }, handleLogout);
}
