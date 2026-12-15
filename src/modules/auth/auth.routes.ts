import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { sanitizePanelReturnPath } from '../../config/public-url';
import {
  isSecureCookieRequest,
  parseCookies,
  serializeCookie,
} from '../../lib/cookies';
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
  },
): Promise<void> {
  app.get('/auth/google', async (request, reply) => {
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

    try {
      const { sessionToken, returnTo } = await deps.authService.handleGoogleCallback({
        code: query.data.code,
        state: query.data.state,
        stateCookieValue,
      });

      const sessionCookie = serializeCookie(SESSION_COOKIE_NAME, sessionToken, {
        httpOnly: true,
        secure,
        sameSite: 'Lax',
        path: '/',
        maxAgeSeconds: SESSION_TTL_SECONDS,
      });

      return reply
        .header('set-cookie', [clearStateCookie, sessionCookie])
        .redirect(returnTo);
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

  app.post('/auth/logout', async (request, reply) => {
    const secure = isSecureCookieRequest(deps.env, request);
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
  });
}
