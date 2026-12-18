import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import {
  resolveAllowedOrigins,
  resolvePublicSiteConfig,
} from '../../config/public-url';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  createCsrfProtectionHook,
  createRequireAdmin,
} from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { renderAdminPage } from './admin.page';
import { AdminService, AdminServiceError } from './admin.service';

const accountsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z
    .enum(['all', 'active', 'pending_approval', 'suspended'])
    .default('all'),
});

const accountIdParamsSchema = z.object({
  id: z.string().uuid('Identificador de conta inválido.'),
});

const accountStatusActionSchema = z.object({
  action: z.enum(['approve', 'suspend', 'reactivate']),
});

const updatePlatformSettingsSchema = z.object({
  requireManualApproval: z.boolean(),
});

const auditLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

function extractRequestMeta(request: FastifyRequest) {
  const cfIpHeader = request.headers['cf-connecting-ip'];
  const ip =
    typeof cfIpHeader === 'string' && cfIpHeader.trim().length > 0
      ? cfIpHeader.trim()
      : request.ip;
  const uaHeader = request.headers['user-agent'];
  const userAgent = typeof uaHeader === 'string' ? uaHeader : null;
  return { ip, userAgent };
}

export async function registerAdminRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    prisma: PrismaClient;
    authService: AuthService;
    adminService: AdminService;
    allowedOrigins?: Iterable<string>;
    adminRateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    deps.env.APP_BASE_URL,
    deps.env.PRIVACY_CONTACT_EMAIL,
  );
  const requireAdmin = createRequireAdmin(deps.authService, deps.prisma);
  const csrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: deps.env.NODE_ENV !== 'test',
  });
  const rateLimiter =
    deps.adminRateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 120 });

  // Stealth SSR page: unauthenticated or non-admin users receive strict 404 (no redirect, no leak)
  app.get(
    '/admin',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const admin = request.professional!;
      return reply
        .status(200)
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-store')
        .header('pragma', 'no-cache')
        .header('vary', 'Cookie')
        .header('x-robots-tag', 'noindex, nofollow')
        .send(
          renderAdminPage({
            admin: {
              id: admin.id,
              name: admin.name,
              email: admin.email ?? null,
            },
            site,
          }),
        );
    },
  );

  // Scoped admin JSON API plugin: requireAdmin runs BEFORE csrfProtect so unauthorized probes always get 404
  app.register(async (adminApi) => {
    adminApi.addHook('preHandler', requireAdmin);
    adminApi.addHook('preHandler', csrfProtect);
    adminApi.addHook('preHandler', async (request, reply) => {
      const adminId = request.professional?.id ?? request.ip;
      const rate = rateLimiter.consume(`platform-admin:${adminId}`);
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send({
            error: 'Muitas requisições administrativas em sequência. Aguarde alguns segundos.',
          });
      }
      reply.header('cache-control', 'no-store');
      reply.header('pragma', 'no-cache');
      reply.header('x-robots-tag', 'noindex, nofollow');
    });

    adminApi.setErrorHandler((error, _request, reply) => {
      if (error instanceof AdminServiceError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      throw error;
    });

    adminApi.get('/api/admin/overview', async (_request, reply) => {
      const data = await deps.adminService.getOverview();
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/accounts', async (request, reply) => {
      const query = accountsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Parâmetros de filtro inválidos.',
        });
      }

      const data = await deps.adminService.listAccounts({
        currentAdminId: request.professional!.id,
        search: query.data.search,
        status: query.data.status,
      });
      return reply.status(200).send(data);
    });

    adminApi.patch('/api/admin/accounts/:id/status', async (request, reply) => {
      const params = accountIdParamsSchema.safeParse(request.params);
      const body = accountStatusActionSchema.safeParse(request.body);
      if (!params.success || !body.success) {
        return reply.status(400).send({
          error: 'Dados inválidos para alteração de status da conta.',
        });
      }

      const updated = await deps.adminService.updateAccountStatus({
        actorId: request.professional!.id,
        targetId: params.data.id,
        action: body.data.action,
        meta: extractRequestMeta(request),
      });
      return reply.status(200).send(updated);
    });

    adminApi.patch('/api/admin/settings', async (request, reply) => {
      const body = updatePlatformSettingsSchema.safeParse(request.body);
      if (!body.success) {
        return reply.status(400).send({
          error: 'Payload inválido para configuração da plataforma.',
        });
      }

      const updated = await deps.adminService.setRequireManualApproval({
        actorId: request.professional!.id,
        requireManualApproval: body.data.requireManualApproval,
        meta: extractRequestMeta(request),
      });
      return reply.status(200).send(updated);
    });

    adminApi.get('/api/admin/audit-logs', async (request, reply) => {
      const query = auditLogsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Limite de registros inválido.',
        });
      }

      const data = await deps.adminService.listAuditLogs(query.data.limit);
      return reply.status(200).send(data);
    });
  });
}
