import { AppointmentModality, PrismaClient } from '@prisma/client';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import {
  IdempotencyConflictError,
  IdempotencyValidationError,
  executeWithIdempotency,
  extractIdempotencyKey,
} from '../../lib/idempotency';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import {
  BOOKING_OG_CACHE_CONTROL,
  fetchSafeGoogleAvatarBuffer,
  getCachedOgImage,
  renderProfessionalOgCardPng,
  resolveOgDisplayHost,
  setCachedOgImage,
} from './booking-og-image';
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
  modality: z.nativeEnum(AppointmentModality).optional(),
});

const professionalQuerySchema = z.object({
  modality: z.nativeEnum(AppointmentModality).optional(),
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
    message: 'É necessário aceitar o aviso de privacidade conforme a LGPD.',
  }),
});

export async function registerPublicBookingRoutes(
  app: FastifyInstance,
  deps: {
    publicBookingService: PublicBookingService;
    prisma?: PrismaClient;
    publicBookingRateLimiter?: MemoryRateLimiter;
    publicReadRateLimiter?: MemoryRateLimiter;
    ogImageRateLimiter?: MemoryRateLimiter;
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
  const ogImageRateLimiter =
    deps.ogImageRateLimiter ??
    new MemoryRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  app.register(async (publicApp) => {
    publicApp.setErrorHandler((error, _request, reply) => {
      if (error instanceof PublicBookingError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof IdempotencyValidationError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof IdempotencyConflictError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: 'IDEMPOTENCY_CONFLICT',
        });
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

      const query = professionalQuerySchema.safeParse(request.query ?? {});
      const data = await deps.publicBookingService.getPublicProfessional(
        params.data.slug,
        query.success ? query.data.modality : undefined,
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
          query.data.modality,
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

        const idempotencyKey = extractIdempotencyKey(request.headers);
        const idempRes = await executeWithIdempotency({
          prisma: deps.prisma,
          scope: 'public:appointments:create',
          actorKey: params.data.slug,
          idempotencyKey,
          requestPayload: body.data,
          execute: async () => {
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
            return { statusCode: 201, body: result };
          },
        });
        if (idempRes.replayed) {
          reply.header('idempotency-replayed', 'true');
        }
        return reply.status(idempRes.statusCode).send(idempRes.body);
      },
    );

    publicApp.get('/agendar/:slug/og-image.png', async (request, reply) => {
      const params = slugParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply
          .status(404)
          .header('cache-control', 'no-cache')
          .header('x-content-type-options', 'nosniff')
          .send('Not Found');
      }

      const rate = ogImageRateLimiter.consume(`pub-og:${request.ip}:${params.data.slug}`);
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send('Muitas requisições. Aguarde alguns segundos.');
      }

      const ogData = await deps.publicBookingService.getPublicProfessionalOgImageData(
        params.data.slug,
      );
      if (!ogData) {
        return reply
          .status(404)
          .header('cache-control', 'no-cache')
          .header('x-content-type-options', 'nosniff')
          .send('Not Found');
      }

      const etag = `"og-${ogData.meta.ogVersion}"`;
      if (request.headers['if-none-match'] === etag) {
        return reply
          .status(304)
          .header('etag', etag)
          .header('cache-control', BOOKING_OG_CACHE_CONTROL)
          .header('x-content-type-options', 'nosniff')
          .send();
      }

      const cacheKey = `pro:${ogData.meta.slug}:${ogData.meta.ogVersion}`;
      let png = getCachedOgImage(cacheKey);
      if (!png) {
        const avatarBuffer =
          ogData.meta.avatarMode === 'custom'
            ? ogData.customAvatarBuffer
            : ogData.meta.avatarMode === 'google'
              ? await fetchSafeGoogleAvatarBuffer(ogData.meta.avatarUrl)
              : null;

        png = await renderProfessionalOgCardPng({
          slug: ogData.meta.slug,
          name: ogData.meta.name,
          crp: ogData.meta.crp,
          headline: ogData.meta.headline,
          offersOnline: ogData.meta.offersOnline,
          offersInPerson: ogData.meta.offersInPerson,
          initials: ogData.meta.initials,
          avatarBuffer,
          siteHost: resolveOgDisplayHost(site.baseUrl),
        });
        setCachedOgImage(cacheKey, png);
      }

      return reply
        .status(200)
        .header('content-type', 'image/png')
        .header('etag', etag)
        .header('cache-control', BOOKING_OG_CACHE_CONTROL)
        .header('x-content-type-options', 'nosniff')
        .send(png);
    });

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
              crp: professional.crp,
              headline: professional.headline,
              offersOnline: professional.offersOnline,
              offersInPerson: professional.offersInPerson,
              ogVersion: professional.ogVersion,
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
