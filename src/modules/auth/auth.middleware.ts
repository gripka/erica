import { PrismaClient, Professional } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { parseCookies } from '../../lib/cookies';
import { AuthService, SESSION_COOKIE_NAME } from './auth.service';

declare module 'fastify' {
  interface FastifyRequest {
    professional?: Professional;
    sessionId?: string | null;
  }
}

export function isAccountActive(
  professional: Pick<Professional, 'isActive'> & { accountStatus?: string | null },
): boolean {
  if (!professional.isActive) return false;
  const status = professional.accountStatus ?? 'active';
  return status === 'active';
}

export function isActiveAdmin(
  professional: Pick<Professional, 'isActive'> & {
    role?: string | null;
    accountStatus?: string | null;
  },
): boolean {
  return (
    professional.isActive === true &&
    professional.role === 'admin' &&
    professional.accountStatus === 'active'
  );
}

export function sendStealthNotFound(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  return reply.status(404).send({
    message: `Route ${request.method}:${request.url} not found`,
    error: 'Not Found',
    statusCode: 404,
  });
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

    if (!isAccountActive(resolved.professional)) {
      const status = resolved.professional.accountStatus;
      const message =
        status === 'suspended'
          ? 'Sua conta está suspensa. Entre em contato com o suporte.'
          : 'Sua conta aguarda aprovação para acessar o painel.';
      await reply.status(403).send({
        error: message,
        code: status === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_PENDING',
        accountStatus: status ?? 'pending_approval',
      });
      return;
    }

    request.professional = resolved.professional;
    request.sessionId = resolved.sessionId;
  };
}

export function createRequireAdmin(
  authService: AuthService,
  prisma: PrismaClient,
) {
  return async function requireAdmin(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const cookies = parseCookies(request.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE_NAME];
    const resolved = await authService.getAuthenticatedSession(sessionToken);

    if (!resolved) {
      await sendStealthNotFound(request, reply);
      return;
    }

    // Re-validate live role and account_status directly against PostgreSQL on every request
    const fresh =
      typeof prisma.professional?.findUnique === 'function'
        ? await prisma.professional.findUnique({
            where: { id: resolved.professional.id },
          })
        : resolved.professional;

    if (!fresh || !isActiveAdmin(fresh)) {
      await sendStealthNotFound(request, reply);
      return;
    }

    request.professional = fresh;
    request.sessionId = resolved.sessionId;
  };
}

const MUTATING_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createCsrfProtectionHook(options: {
  allowedOrigins: Iterable<string>;
  requireOriginHeader?: boolean;
  requireSessionCookie?: boolean;
}) {
  const allowedSet = new Set(
    Array.from(options.allowedOrigins)
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  );
  const requireOriginHeader = options.requireOriginHeader ?? true;
  const requireSessionCookie = options.requireSessionCookie ?? true;

  return async function csrfProtectionHook(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    if (!MUTATING_HTTP_METHODS.has(request.method.toUpperCase())) {
      return;
    }

    if (requireSessionCookie) {
      const cookies = parseCookies(request.headers.cookie);
      if (!cookies[SESSION_COOKIE_NAME]) {
        return;
      }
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
