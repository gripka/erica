import { Professional } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { parseCookies } from '../../lib/cookies';
import { AuthService, SESSION_COOKIE_NAME } from './auth.service';

declare module 'fastify' {
  interface FastifyRequest {
    professional?: Professional;
    sessionId?: string | null;
  }
}

export function createRequireProfessionalAuth(authService: AuthService) {
  return async function requireProfessionalAuth(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const cookies = parseCookies(request.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE_NAME];
    const resolved = await authService.getAuthenticatedSession(sessionToken);

    if (!resolved) {
      await reply.status(401).send({ error: 'Não autenticado.' });
      return;
    }

    request.professional = resolved.professional;
    request.sessionId = resolved.sessionId;
  };
}

const MUTATING_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createCsrfProtectionHook(options: {
  allowedOrigins: Iterable<string>;
  requireOriginHeader?: boolean;
}) {
  const allowedSet = new Set(
    Array.from(options.allowedOrigins)
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  );
  const requireOriginHeader = options.requireOriginHeader ?? true;

  return async function csrfProtectionHook(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    if (!MUTATING_HTTP_METHODS.has(request.method.toUpperCase())) {
      return;
    }

    const cookies = parseCookies(request.headers.cookie);
    if (!cookies[SESSION_COOKIE_NAME]) {
      return;
    }

    const secFetchSiteRaw = request.headers['sec-fetch-site'];
    const secFetchSite = Array.isArray(secFetchSiteRaw)
      ? secFetchSiteRaw[0]
      : secFetchSiteRaw;
    if (
      typeof secFetchSite === 'string' &&
      secFetchSite.trim().length > 0 &&
      secFetchSite.trim().toLowerCase() !== 'same-origin'
    ) {
      await reply
        .status(403)
        .send({ error: 'Origem da requisição não permitida.' });
      return;
    }

    const originRaw = request.headers.origin;
    const origin = Array.isArray(originRaw) ? originRaw[0] : originRaw;
    if (typeof origin === 'string' && origin.trim().length > 0) {
      if (!allowedSet.has(origin.trim())) {
        await reply
          .status(403)
          .send({ error: 'Origem da requisição não permitida.' });
        return;
      }
      return;
    }

    if (requireOriginHeader) {
      await reply
        .status(403)
        .send({ error: 'Cabeçalho Origin obrigatório para esta operação.' });
      return;
    }
  };
}
