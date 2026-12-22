import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolveAllowedOrigins } from '../../config/public-url';
import {
  createCsrfProtectionHook,
  createRequireProfessionalAuth,
} from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import {
  InsightsRateLimitError,
  InsightsService,
  InsightsValidationError,
} from './insights.service';

const scopeParamsSchema = z.object({
  scope: z.enum(['today', 'finance', 'occupancy']),
});

const insightQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, 'Formato esperado YYYY-MM')
    .optional(),
});

const refreshBodySchema = z
  .object({
    month: z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'Formato esperado YYYY-MM')
      .optional(),
  })
  .optional();

export async function registerInsightsRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    insightsService: InsightsService;
    env?: Pick<AppEnv, 'APP_BASE_URL' | 'NODE_ENV'>;
    allowedOrigins?: Iterable<string>;
  },
): Promise<void> {
  app.register(async (insightsApp) => {
    const csrfProtect = createCsrfProtectionHook({
      allowedOrigins:
        deps.allowedOrigins ?? resolveAllowedOrigins(deps.env?.APP_BASE_URL),
      requireOriginHeader: deps.env?.NODE_ENV !== 'test',
    });
    const requireAuth = createRequireProfessionalAuth(deps.authService);
    insightsApp.addHook('preHandler', csrfProtect);
    insightsApp.addHook('preHandler', requireAuth);

    insightsApp.setErrorHandler((error, request, reply) => {
      if (error instanceof InsightsRateLimitError) {
        reply.header('retry-after', String(error.retryAfterSeconds));
        return reply.status(429).send({ error: error.message });
      }
      if (error instanceof InsightsValidationError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      request.log.error(error, 'Erro nas rotas de insights');
      return reply.status(500).send({ error: 'Erro interno do servidor.' });
    });

    insightsApp.get('/api/insights/:scope', async (request, reply) => {
      const params = scopeParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Escopo de análise inválido.' });
      }
      const query = insightQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Parâmetro de mês inválido.' });
      }

      const result = await deps.insightsService.getInsight(
        request.professional!.id,
        params.data.scope,
        {
          month: query.data.month,
          forceRefresh: false,
          allowExternalAi: true,
        },
      );
      return reply.status(200).send(result);
    });

    insightsApp.post('/api/insights/:scope/refresh', async (request, reply) => {
      const params = scopeParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Escopo de análise inválido.' });
      }
      const query = insightQuerySchema.safeParse(request.query ?? {});
      const body = refreshBodySchema.safeParse(request.body ?? undefined);
      const month =
        (body.success ? body.data?.month : undefined) ??
        (query.success ? query.data.month : undefined);

      const result = await deps.insightsService.getInsight(
        request.professional!.id,
        params.data.scope,
        {
          month,
          forceRefresh: true,
          allowExternalAi: true,
        },
      );
      return reply.status(200).send(result);
    });
  });
}
