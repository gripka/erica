import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyRequest } from 'fastify';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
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
import {
  PLAN_TIERS,
  SUBSCRIPTION_STATUSES,
  entitlementOverridesSchema,
} from '../entitlements/entitlements';
import {
  AccessCodeError,
  AccessCodesService,
} from '../invites/access-codes.service';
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
  planTier: z.enum(PLAN_TIERS).optional(),
  subscriptionStatus: z.enum(['active', 'trialing']).optional(),
  status: z.enum(['active', 'trialing']).optional(),
  trialDays: z.coerce.number().int().min(1).max(365).optional(),
  reason: z.string().trim().max(300).optional(),
});

const updatePlatformSettingsSchema = z.object({
  requireManualApproval: z.boolean(),
});

const auditLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
  actorSource: z.enum(['all', 'admin', 'gateway', 'system']).default('all'),
  search: z.string().trim().max(100).optional(),
});

const subscriptionsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['all', ...SUBSCRIPTION_STATUSES]).default('all'),
  planTier: z.enum(['all', ...PLAN_TIERS]).default('all'),
});

const subscriptionIdParamsSchema = z.object({
  subscriptionId: z.string().uuid('Identificador de assinatura inválido.'),
});

const updateSubscriptionBodySchema = z.object({
  planTier: z.enum(PLAN_TIERS).optional(),
  status: z.enum(SUBSCRIPTION_STATUSES).optional(),
  currentPeriodEnd: z.string().trim().max(64).nullable().optional(),
  graceUntil: z.string().trim().max(64).nullable().optional(),
  manualLockUntil: z.string().trim().max(64).nullable().optional(),
  entitlementOverrides: entitlementOverridesSchema.optional(),
  restoreDefaults: z.boolean().optional(),
  adminNote: z.string().max(500).nullable().optional(),
  reason: z
    .string({ required_error: 'Informe o motivo da alteração.' })
    .trim()
    .min(5, 'Informe o motivo da alteração (mínimo de 5 caracteres).')
    .max(400),
});

const createAccessCodeSchema = z.object({
  planTier: z.enum(PLAN_TIERS).default('solo'),
  boundEmail: z
    .string()
    .trim()
    .email('E-mail restrito inválido.')
    .max(160)
    .optional()
    .nullable()
    .or(z.literal('')),
  maxUses: z.coerce.number().int().min(1).max(100).default(1),
  expiresInDays: z.coerce
    .number()
    .int()
    .min(1)
    .max(365)
    .nullable()
    .optional(),
  label: z.string().trim().max(120).nullable().optional(),
  waitlistRequestId: z.string().uuid().nullable().optional(),
});

const accessCodeIdParamsSchema = z.object({
  id: z.string().uuid('Identificador de código inválido.'),
});

const waitlistQuerySchema = z.object({
  status: z.enum(['all', 'pending', 'invited', 'dismissed']).default('all'),
});

const waitlistStatusBodySchema = z.object({
  status: z.enum(['pending', 'invited', 'dismissed']),
});

const executiveRangeQuerySchema = z.object({
  range: z.enum(['7d', '30d', '90d', '12m']).default('30d'),
});

const exportQuerySchema = z.object({
  dataset: z.enum(['accounts', 'waitlist', 'audit', 'executive']).default('executive'),
  range: z.enum(['7d', '30d', '90d', '12m']).default('30d'),
});

const extendTrialBodySchema = z.object({
  days: z.coerce.number().int().min(1).max(365),
  reason: z.string().trim().max(300).optional(),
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
    accessCodesService?: AccessCodesService;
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

  // Stealth admin-only static assets (404 for non-admins, immutable private cache + ETag for admins)
  const registerAdminStaticAsset = (
    routePath: string,
    fileName: string,
    contentType: string,
  ) => {
    const absPath = path.resolve(process.cwd(), 'public', fileName);
    let cachedBuf: Buffer | null = null;
    let cachedEtag: string | null = null;
    app.get(routePath, { preHandler: requireAdmin }, async (request, reply) => {
      if (!cachedBuf || !cachedEtag) {
        cachedBuf = readFileSync(absPath);
        cachedEtag = `"${createHash('sha256').update(cachedBuf).digest('hex').slice(0, 16)}"`;
      }
      reply
        .header('content-type', contentType)
        .header('etag', cachedEtag)
        .header('cache-control', 'private, max-age=31536000, immutable')
        .header('x-content-type-options', 'nosniff')
        .header('x-robots-tag', 'noindex, nofollow')
        .header('vary', 'Cookie');
      if (request.headers['if-none-match'] === cachedEtag) {
        return reply.status(304).send();
      }
      return reply.status(200).send(cachedBuf);
    });
  };

  registerAdminStaticAsset('/admin-base.css', 'admin-base.css', 'text/css; charset=utf-8');
  registerAdminStaticAsset('/admin-app.js', 'admin-app.js', 'application/javascript; charset=utf-8');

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
      if (error instanceof AccessCodeError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      throw error;
    });

    adminApi.get('/api/admin/overview', async (_request, reply) => {
      const data = await deps.adminService.getOverview();
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/executive-summary', async (request, reply) => {
      const query = executiveRangeQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({
          error: 'Período inválido. Use 7d, 30d, 90d ou 12m.',
        });
      }
      const data = await deps.adminService.getExecutiveSummary(query.data.range);
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/system-health', async (_request, reply) => {
      const data = await deps.adminService.getSystemHealth();
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/export', async (request, reply) => {
      const query = exportQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({
          error: 'Parâmetros de exportação inválidos.',
        });
      }
      let waitlistRows: Array<any> = [];
      if (query.data.dataset === 'waitlist' && deps.accessCodesService) {
        const res = await deps.accessCodesService.listWaitlistRequests('all');
        waitlistRows = Array.isArray(res?.requests) ? res.requests : [];
      }
      const { filename, csv } = await deps.adminService.exportDatasetCsv({
        currentAdminId: request.professional!.id,
        dataset: query.data.dataset,
        range: query.data.range,
        waitlistRows,
      });
      return reply
        .status(200)
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', `attachment; filename="${filename}"`)
        .header('x-content-type-options', 'nosniff')
        .send(csv);
    });

    adminApi.get('/api/admin/accounts/:id/summary', async (request, reply) => {
      const params = accountIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificador de conta inválido.' });
      }
      const data = await deps.adminService.getAccountSummary({
        currentAdminId: request.professional!.id,
        targetId: params.data.id,
      });
      return reply.status(200).send(data);
    });

    adminApi.post('/api/admin/accounts/:id/subscription', async (request, reply) => {
      const params = accountIdParamsSchema.safeParse(request.params);
      const body = updateSubscriptionBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para atualização da licença.',
        });
      }
      const updated = await deps.adminService.upsertAccountSubscription({
        actorId: request.professional!.id,
        targetId: params.data.id,
        payload: body.data,
        meta: extractRequestMeta(request),
      });
      return reply.status(200).send(updated);
    });

    adminApi.post('/api/admin/accounts/:id/extend-trial', async (request, reply) => {
      const params = accountIdParamsSchema.safeParse(request.params);
      const body = extendTrialBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({
          error: 'Informe uma quantidade válida de dias para estender o teste.',
        });
      }
      const updated = await deps.adminService.extendAccountTrial({
        actorId: request.professional!.id,
        targetId: params.data.id,
        days: body.data.days,
        reason: body.data.reason,
        meta: extractRequestMeta(request),
      });
      return reply.status(200).send(updated);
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
        approvalPlanTier: body.data.planTier,
        approvalSubscriptionStatus: body.data.subscriptionStatus ?? body.data.status,
        approvalTrialDays: body.data.trialDays,
        reason: body.data.reason,
        meta: extractRequestMeta(request),
      });
      return reply.status(200).send(updated);
    });

    adminApi.post(
      '/api/admin/accounts/:id/resend-approval-email',
      async (request, reply) => {
        const params = accountIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({
            error: 'Identificador de conta inválido.',
          });
        }
        const result = await deps.adminService.resendApprovalEmail({
          actorId: request.professional!.id,
          targetId: params.data.id,
          meta: extractRequestMeta(request),
        });
        return reply.status(200).send(result);
      },
    );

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

      const data = await deps.adminService.listAuditLogs({
        limit: query.data.limit,
        actorSource: query.data.actorSource,
        search: query.data.search,
      });
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/clinics', async (_request, reply) => {
      const data = await deps.adminService.listClinics();
      return reply.status(200).send(data);
    });

    adminApi.get('/api/admin/access-codes', async (_request, reply) => {
      if (!deps.accessCodesService) {
        return reply.status(503).send({ error: 'Serviço de convites indisponível.' });
      }
      const data = await deps.accessCodesService.listAccessCodes();
      return reply.status(200).send(data);
    });

    adminApi.post('/api/admin/access-codes', async (request, reply) => {
      if (!deps.accessCodesService) {
        return reply.status(503).send({ error: 'Serviço de convites indisponível.' });
      }
      const parsed = createAccessCodeSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message ?? 'Dados inválidos para gerar o código.',
        });
      }
      const created = await deps.accessCodesService.createAccessCode(
        request.professional!.id,
        {
          planTier: parsed.data.planTier,
          boundEmail: parsed.data.boundEmail ? parsed.data.boundEmail : null,
          maxUses: parsed.data.maxUses,
          expiresInDays:
            parsed.data.expiresInDays !== undefined ? parsed.data.expiresInDays : null,
          label: parsed.data.label ?? null,
          waitlistRequestId: parsed.data.waitlistRequestId ?? null,
        },
        extractRequestMeta(request),
      );
      return reply.status(201).send(created);
    });

    const handleRevokeCode = async (request: FastifyRequest, reply: any) => {
      if (!deps.accessCodesService) {
        return reply.status(503).send({ error: 'Serviço de convites indisponível.' });
      }
      const params = accessCodeIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificador de código inválido.' });
      }
      const result = await deps.accessCodesService.revokeAccessCode(
        request.professional!.id,
        params.data.id,
        extractRequestMeta(request),
      );
      return reply.status(200).send(result);
    };

    adminApi.delete('/api/admin/access-codes/:id', handleRevokeCode);
    adminApi.post('/api/admin/access-codes/:id/revoke', handleRevokeCode);

    adminApi.get('/api/admin/access-requests', async (request, reply) => {
      if (!deps.accessCodesService) {
        return reply.status(503).send({ error: 'Serviço de pedidos indisponível.' });
      }
      const query = waitlistQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Filtro inválido.' });
      }
      const data = await deps.accessCodesService.listWaitlistRequests(query.data.status);
      return reply.status(200).send(data);
    });

    adminApi.patch('/api/admin/access-requests/:id', async (request, reply) => {
      if (!deps.accessCodesService) {
        return reply.status(503).send({ error: 'Serviço de pedidos indisponível.' });
      }
      const params = accessCodeIdParamsSchema.safeParse(request.params);
      const body = waitlistStatusBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para atualizar o pedido.' });
      }
      const updated = await deps.accessCodesService.updateWaitlistStatus(
        request.professional!.id,
        params.data.id,
        body.data.status,
        extractRequestMeta(request),
      );
      return reply.status(200).send(updated);
    });

    adminApi.get('/api/admin/subscriptions', async (request, reply) => {
      const query = subscriptionsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Filtros inválidos para consulta de licenças.',
        });
      }

      const data = await deps.adminService.listSubscriptions({
        search: query.data.search,
        status: query.data.status === 'all' ? undefined : query.data.status,
        planTier: query.data.planTier === 'all' ? undefined : query.data.planTier,
      });
      return reply.status(200).send(data);
    });

    adminApi.put(
      '/api/admin/subscriptions/:subscriptionId',
      async (request, reply) => {
        const params = subscriptionIdParamsSchema.safeParse(request.params);
        const body = updateSubscriptionBodySchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para atualização da assinatura.',
          });
        }

        const updated = await deps.adminService.updateSubscription({
          actorId: request.professional!.id,
          subscriptionId: params.data.subscriptionId,
          payload: body.data,
        });
        return reply.status(200).send(updated);
      },
    );

    adminApi.get(
      '/api/admin/subscriptions/:subscriptionId/audit',
      async (request, reply) => {
        const params = subscriptionIdParamsSchema.safeParse(request.params);
        const query = auditLogsQuerySchema.safeParse(request.query);
        if (!params.success || !query.success) {
          return reply.status(400).send({
            error: 'Parâmetros inválidos para histórico da assinatura.',
          });
        }

        const data = await deps.adminService.listSubscriptionAuditLogs(
          params.data.subscriptionId,
          query.data.limit,
        );
        return reply.status(200).send(data);
      },
    );
  });
}
