import { Professional } from '@prisma/client';
import { FastifyReply, FastifyRequest } from 'fastify';
import { parseCookies } from '../../lib/cookies';
import { AuthService, SESSION_COOKIE_NAME } from './auth.service';

declare module 'fastify' {
  interface FastifyRequest {
    professional?: Professional;
  }
}

export function createRequireProfessionalAuth(authService: AuthService) {
  return async function requireProfessionalAuth(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<void> {
    const cookies = parseCookies(request.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE_NAME];
    const professional =
      await authService.getAuthenticatedProfessional(sessionToken);

    if (!professional) {
      await reply.status(401).send({ error: 'Não autenticado.' });
      return;
    }

    request.professional = professional;
  };
}
