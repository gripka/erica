import { AppointmentModality } from '@prisma/client';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { renderPublicBookingPage } from './public-booking.page';
import {
  PublicBookingError,
  PublicBookingService,
} from './public-booking.service';

const slugParamsSchema = z.object({
  slug: z.string().min(1).max(100),
});

const slotsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD'),
});

const createPublicAppointmentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato esperado HH:mm'),
  name: z.string().trim().min(2, 'Informe seu nome completo').max(120),
  phone: z.string().trim().min(8, 'Informe um WhatsApp válido').max(25),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .max(160)
    .optional()
    .or(z.literal('')),
  modality: z.nativeEnum(AppointmentModality).optional(),
  lgpdConsent: z.literal(true, {
    errorMap: () => ({
      message: 'É necessário aceitar o aviso de privacidade conforme a LGPD.',
    }),
  }),
});

export async function registerPublicBookingRoutes(
  app: FastifyInstance,
  deps: {
    publicBookingService: PublicBookingService;
    publicBookingRateLimiter?: MemoryRateLimiter;
    publicReadRateLimiter?: MemoryRateLimiter;
    env?: Pick<AppEnv, 'APP_BASE_URL' | 'PRIVACY_CONTACT_EMAIL'>;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    deps.env?.APP_BASE_URL,
    deps.env?.PRIVACY_CONTACT_EMAIL,
  );
  const bookingCreateLimiter =
    deps.publicBookingRateLimiter ??
    new MemoryRateLimiter({ windowMs: 10 * 60_000, maxRequests: 10 });
  const publicReadLimiter =
    deps.publicReadRateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  app.register(async (publicApp) => {
    publicApp.setErrorHandler((error, _request, reply) => {
      if (error instanceof PublicBookingError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof SlotUnavailableError) {
        return reply.status(409).send({ error: error.message });
      }
      throw error;
    });

    publicApp.get('/api/public/professionals/:slug', async (request, reply) => {
      const params = slugParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Endereço da agenda inválido.' });
      }

      const rate = publicReadLimiter.consume(`pub-read:${request.ip}:${params.data.slug}`);
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send({
            error: 'Muitas consultas em sequência. Aguarde alguns segundos.',
          });
      }

      const data = await deps.publicBookingService.getPublicProfessional(
        params.data.slug,
      );
      return reply.status(200).send(data);
    });

    publicApp.get(
      '/api/public/professionals/:slug/slots',
      async (request, reply) => {
        const params = slugParamsSchema.safeParse(request.params);
        const query = slotsQuerySchema.safeParse(request.query);
        if (!params.success || !query.success) {
          return reply.status(400).send({
            error: 'Parâmetros inválidos. Informe ?date=YYYY-MM-DD.',
          });
        }

        const rate = publicReadLimiter.consume(`pub-read:${request.ip}:${params.data.slug}`);
        if (!rate.allowed) {
          return reply
            .header('retry-after', String(rate.retryAfterSeconds))
            .status(429)
            .send({
              error: 'Muitas consultas em sequência. Aguarde alguns segundos.',
            });
        }

        const data = await deps.publicBookingService.getPublicSlots(
          params.data.slug,
          query.data.date,
        );
        return reply.status(200).send(data);
      },
    );

    publicApp.post(
      '/api/public/professionals/:slug/appointments',
      async (request, reply) => {
        const params = slugParamsSchema.safeParse(request.params);
        const body = createPublicAppointmentSchema.safeParse(request.body);
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para agendamento.',
            details: body.success ? undefined : body.error.flatten().fieldErrors,
          });
        }

        const rate = bookingCreateLimiter.consume(
          `pub-book:${request.ip}:${params.data.slug}`,
        );
        if (!rate.allowed) {
          return reply
            .header('retry-after', String(rate.retryAfterSeconds))
            .status(429)
            .send({
              error: 'Muitas tentativas de agendamento em sequência. Aguarde alguns minutos.',
            });
        }

        const result = await deps.publicBookingService.createPublicAppointment(
          params.data.slug,
          {
            date: body.data.date,
            time: body.data.time,
            name: body.data.name,
            phone: body.data.phone,
            email: body.data.email || null,
            modality: body.data.modality,
            lgpdConsent: body.data.lgpdConsent,
          },
        );

        return reply.status(201).send(result);
      },
    );

    publicApp.get('/agendar/:slug', async (request, reply) => {
      const params = slugParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply
          .status(404)
          .header('content-type', 'text/html; charset=utf-8')
          .header('cache-control', 'no-store')
          .header('x-robots-tag', 'noindex, nofollow')
          .send(renderPublicBookingPage({ slug: '', notFound: true, site }));
      }

      try {
        const professional =
          await deps.publicBookingService.getPublicProfessionalHeader(
            params.data.slug,
          );
        return reply
          .status(200)
          .header('content-type', 'text/html; charset=utf-8')
          .header('cache-control', 'no-store')
          .header('x-robots-tag', 'noindex, nofollow')
          .send(
            renderPublicBookingPage({
              slug: professional.slug,
              professionalName: professional.name,
              site,
            }),
          );
      } catch (error) {
        if (error instanceof PublicBookingError && error.statusCode === 404) {
          return reply
            .status(404)
            .header('content-type', 'text/html; charset=utf-8')
            .header('cache-control', 'no-store')
            .header('x-robots-tag', 'noindex, nofollow')
            .send(
              renderPublicBookingPage({
                slug: params.data.slug,
                notFound: true,
                site,
              }),
            );
        }
        throw error;
      }
    });
  });
}
