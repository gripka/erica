import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { PanelError, PanelService } from '../panel/panel.service';
import { renderIntakePage } from './intake.page';

const intakeTokenParamsSchema = z.object({
  token: z.string().trim().min(8).max(160),
});

const dateIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data de nascimento inválida');

const submitIntakeSchema = z.object({
  cpf: z.string().trim().max(20).nullable().optional(),
  birthDate: dateIsoSchema.nullable().optional().or(z.literal('')),
  zipCode: z.string().trim().max(15).nullable().optional(),
  street: z.string().trim().max(160).nullable().optional(),
  addressNumber: z.string().trim().max(30).nullable().optional(),
  addressComplement: z.string().trim().max(100).nullable().optional(),
  neighborhood: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(10).nullable().optional(),
  emergencyContactName: z.string().trim().max(120).nullable().optional(),
  emergencyContactRelationship: z.string().trim().max(60).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(25).nullable().optional(),
  initialAnamnesis: z.string().trim().max(10_000).nullable().optional(),
  lgpdConsent: z.boolean(),
});

export async function registerIntakeRoutes(
  app: FastifyInstance,
  deps: {
    env: Pick<AppEnv, 'APP_BASE_URL' | 'PRIVACY_CONTACT_EMAIL'>;
    panelService: PanelService;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    deps.env.APP_BASE_URL,
    deps.env.PRIVACY_CONTACT_EMAIL,
  );
  const publicIntakeReadLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
  });
  const publicIntakeSubmitLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 12,
  });

  app.get('/anamnese/:token', async (request, reply) => {
    const params = intakeTokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(400).send({ error: 'Link inválido.' });
    }
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderIntakePage({ token: params.data.token, site }));
  });

  app.get('/api/public/intake/:token', async (request, reply) => {
    const allowed = publicIntakeReadLimiter.consume(`read:${request.ip}`);
    if (!allowed.allowed) {
      return reply.status(429).send({
        error: 'Muitas tentativas em sequência. Aguarde alguns segundos.',
      });
    }

    const params = intakeTokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de pré-cadastro não encontrado.' });
    }

    try {
      const info = await deps.panelService.getPublicIntakeInfo(params.data.token);
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(info);
    } catch (error) {
      if (error instanceof PanelError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      throw error;
    }
  });

  app.post('/api/public/intake/:token', async (request, reply) => {
    const allowed = publicIntakeSubmitLimiter.consume(`submit:${request.ip}`);
    if (!allowed.allowed) {
      return reply.status(429).send({
        error: 'Muitas tentativas em sequência. Aguarde alguns segundos.',
      });
    }

    const params = intakeTokenParamsSchema.safeParse(request.params);
    const body = submitIntakeSchema.safeParse(request.body ?? {});
    if (!params.success || !body.success) {
      const firstIssue = body.success
        ? undefined
        : body.error.issues[0]?.message;
      return reply.status(400).send({
        error: firstIssue ?? 'Dados inválidos no formulário.',
      });
    }

    try {
      const result = await deps.panelService.submitPublicIntake(
        params.data.token,
        {
          ...body.data,
          birthDate: body.data.birthDate || null,
        },
      );
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(result);
    } catch (error) {
      if (error instanceof PanelError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      throw error;
    }
  });
}
