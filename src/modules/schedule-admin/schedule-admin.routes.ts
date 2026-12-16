import { AvailabilityOverrideType, CalendarProviderType } from '@prisma/client';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { AdminDomainError, ScheduleAdminService } from './schedule-admin.service';

const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato esperado HH:mm');

const dateIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD');

const updateSettingsSchema = z.object({
  isBookingOpen: z.boolean().optional(),
  bookingOpenUntil: dateIsoSchema.nullable().optional(),
  bookingWindowDays: z.number().int().min(1).max(365).optional(),
  sessionDurationMinutes: z.number().int().min(15).max(180).optional(),
  bufferMinutes: z.number().int().min(0).max(120).optional(),
  minAdvanceHours: z.number().int().min(0).max(168).optional(),
  calendarProvider: z.nativeEnum(CalendarProviderType).optional(),
  googleCalendarId: z.string().min(1).max(255).nullable().optional(),
});

const replaceRulesSchema = z.object({
  rules: z.array(
    z.object({
      dayOfWeek: z.number().int().min(1).max(7),
      startTime: timeStringSchema,
      endTime: timeStringSchema,
      isActive: z.boolean().optional(),
    }),
  ),
});

const createOverrideSchema = z.object({
  date: dateIsoSchema,
  type: z.nativeEnum(AvailabilityOverrideType),
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
  reason: z.string().max(120).nullable().optional(),
});

const slugParamsSchema = z.object({
  slug: z.string().min(1),
});

const overrideParamsSchema = z.object({
  slug: z.string().min(1),
  overrideId: z.string().uuid(),
});

function apiKeyMatches(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function registerScheduleAdminRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    scheduleAdminService: ScheduleAdminService;
    adminRateLimiter?: MemoryRateLimiter;
  },
): Promise<void> {
  const adminRateLimiter =
    deps.adminRateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 30 });

  app.register(async (adminApp) => {
    adminApp.addHook(
      'preHandler',
      async (request: FastifyRequest, reply: FastifyReply) => {
        const rate = adminRateLimiter.consume(`admin:${request.ip}`);
        if (!rate.allowed) {
          return reply
            .header('retry-after', String(rate.retryAfterSeconds))
            .status(429)
            .send({
              error: 'Limite de requisições administrativas excedido. Aguarde alguns segundos.',
            });
        }

        const providedKey = request.headers['x-api-key'];
        if (
          typeof providedKey !== 'string' ||
          !apiKeyMatches(deps.env.ADMIN_API_KEY, providedKey)
        ) {
          return reply.status(401).send({ error: 'Unauthorized' });
        }
      },
    );

    adminApp.setErrorHandler((error, _request, reply) => {
      if (error instanceof AdminDomainError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      throw error;
    });

    adminApp.get('/api/admin/professionals/:slug/schedule', async (request, reply) => {
      const params = slugParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Slug inválido' });
      }

      const overview = await deps.scheduleAdminService.getScheduleOverview(
        params.data.slug,
      );
      return reply.status(200).send(overview);
    });

    adminApp.patch(
      '/api/admin/professionals/:slug/schedule/settings',
      async (request, reply) => {
        const params = slugParamsSchema.safeParse(request.params);
        const body = updateSettingsSchema.safeParse(request.body);
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Validation error',
            details: body.success ? undefined : body.error.flatten().fieldErrors,
          });
        }

        const updated = await deps.scheduleAdminService.updateSettings(
          params.data.slug,
          body.data,
        );
        return reply.status(200).send(updated);
      },
    );

    adminApp.put(
      '/api/admin/professionals/:slug/schedule/rules',
      async (request, reply) => {
        const params = slugParamsSchema.safeParse(request.params);
        const body = replaceRulesSchema.safeParse(request.body);
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Validation error',
            details: body.success ? undefined : body.error.flatten().fieldErrors,
          });
        }

        const rules = await deps.scheduleAdminService.replaceWeeklyRules(
          params.data.slug,
          body.data.rules,
        );
        return reply.status(200).send({ rules });
      },
    );

    adminApp.post(
      '/api/admin/professionals/:slug/schedule/overrides',
      async (request, reply) => {
        const params = slugParamsSchema.safeParse(request.params);
        const body = createOverrideSchema.safeParse(request.body);
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Validation error',
            details: body.success ? undefined : body.error.flatten().fieldErrors,
          });
        }

        const result = await deps.scheduleAdminService.createOverride(
          params.data.slug,
          body.data,
        );
        return reply.status(201).send(result);
      },
    );

    adminApp.delete(
      '/api/admin/professionals/:slug/schedule/overrides/:overrideId',
      async (request, reply) => {
        const params = overrideParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'Parâmetros inválidos' });
        }

        await deps.scheduleAdminService.deleteOverride(
          params.data.slug,
          params.data.overrideId,
        );
        return reply.status(204).send();
      },
    );
  });
}
