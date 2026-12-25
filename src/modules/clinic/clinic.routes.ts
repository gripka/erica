import multipart from '@fastify/multipart';
import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { resolveAllowedOrigins, resolvePublicSiteConfig } from '../../config/public-url';
import { parseCookies } from '../../lib/cookies';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  createCsrfProtectionHook,
  createRequireProfessionalAuth,
} from '../auth/auth.middleware';
import { AuthService, SESSION_COOKIE_NAME } from '../auth/auth.service';
import { EntitlementError } from '../entitlements/entitlements';
import { EntitlementsService } from '../entitlements/entitlements.service';
import {
  LetterheadProcessingError,
  MAX_LETTERHEAD_UPLOAD_BYTES,
  processLetterheadAsset,
} from '../letterhead/letterhead-processor';
import {
  BOOKING_OG_CACHE_CONTROL,
  getCachedOgImage,
  renderClinicOgCardPng,
  resolveOgDisplayHost,
  setCachedOgImage,
} from '../public-booking/booking-og-image';
import { ClinicFinanceService } from './clinic-finance.service';
import { renderClinicInvitePage } from './clinic-invite.page';
import { renderClinicPublicPage } from './clinic-public.page';
import {
  ClinicError,
  ClinicPublicSchedulingLike,
  ClinicService,
  ROOM_CONFLICT_MESSAGE,
  isRoomOverlapDbError,
} from './clinic.service';
import { RbacForbiddenError, resolveOperationalContext } from './rbac';

const uuidParamsSchema = z.object({
  roomId: z.string().uuid().optional(),
  inviteId: z.string().uuid().optional(),
  memberId: z.string().uuid().optional(),
});

const tokenParamsSchema = z.object({
  token: z.string().trim().min(16).max(128),
});

const createClinicSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do consultório.').max(120),
  firstRoomName: z.string().trim().min(1).max(60).optional(),
});

const updateClinicSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do consultório.').max(120).optional(),
  showColleagueNameOnBusy: z.boolean().optional(),
  turnaroundMinutes: z.number().int().min(0).max(60).optional(),
  publicBookingEnabled: z.boolean().optional(),
  publicDescription: z.string().max(500).nullable().optional(),
  publicAddress: z.string().max(240).nullable().optional(),
  publicPhone: z.string().max(60).nullable().optional(),
  publicWebsite: z.string().max(200).nullable().optional(),
});

const clinicSlugParamsSchema = z.object({
  clinicSlug: z.string().trim().min(1).max(120),
});

const updateClinicLetterheadSchema = z.object({
  layout: z.enum(['classic', 'editorial', 'minimal']).optional(),
  accentColor: z.enum(['green', 'graphite', 'navy']).optional(),
  logoScale: z.enum(['sm', 'md', 'lg']).optional(),
  headerTitle: z.string().trim().min(1, 'Informe o título da clínica.').max(120).optional(),
  headerContact: z.string().max(200).nullable().optional(),
  headerAddress: z.string().max(240).nullable().optional(),
  footerText: z.string().max(240).nullable().optional(),
});

const financeMonthQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Formato esperado YYYY-MM.').optional(),
});

const financeRuleParamsSchema = z.object({
  professionalId: z.string().uuid('ID de profissional inválido.'),
});

const financeRuleBodySchema = z.object({
  model: z.enum(['none', 'percentage', 'fixed_per_session', 'room_hourly']),
  clinicSharePct: z.number().min(0).max(100).nullable().optional(),
  fixedFeeCents: z.number().int().min(0).max(1_000_000).nullable().optional(),
  roomHourlyCents: z.number().int().min(0).max(1_000_000).nullable().optional(),
  applyToOnline: z.boolean().optional(),
});

const updateMemberPrefsSchema = z.object({
  defaultRoomId: z.string().uuid().nullable(),
});

const createRoomSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da sala.').max(60),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida.')
    .optional(),
  description: z.string().trim().max(240).nullable().optional(),
});

const updateRoomSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida.')
    .optional(),
  description: z.string().trim().max(240).nullable().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

const createInviteSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(160),
  role: z.enum(['psychologist', 'admin', 'receptionist', 'owner']).optional(),
  canManageFinance: z.boolean().optional(),
  canManageAllAgendas: z.boolean().optional(),
});

const updateMemberSchema = z.object({
  role: z.enum(['admin', 'psychologist', 'receptionist']).optional(),
  canManageFinance: z.boolean().optional(),
  canManageAllAgendas: z.boolean().optional(),
});

const roomViewQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  professionalId: z.string().trim().optional(),
});

const auditLogsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const occupancyQuerySchema = z.object({
  start: z.string().trim().min(10),
  end: z.string().trim().min(10),
});

function parseRangeDate(raw: string, isEnd: boolean): Date | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const suffix = isEnd ? 'T23:59:59.999Z' : 'T00:00:00.000Z';
    const d = new Date(`${raw}${suffix}`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function registerClinicRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    clinicService: ClinicService;
    clinicFinanceService?: ClinicFinanceService;
    schedulingService?: ClinicPublicSchedulingLike;
    entitlementsService?: EntitlementsService;
    prisma?: PrismaClient;
    env: AppEnv;
    allowedOrigins?: Iterable<string>;
  },
): Promise<void> {
  const site = resolvePublicSiteConfig(
    deps.env.APP_BASE_URL,
    deps.env.PRIVACY_CONTACT_EMAIL,
  );
  const requireAuth = createRequireProfessionalAuth(deps.authService);
  const csrfProtect = createCsrfProtectionHook({
    allowedOrigins:
      deps.allowedOrigins ?? resolveAllowedOrigins(deps.env.APP_BASE_URL),
    requireOriginHeader: deps.env.NODE_ENV !== 'test',
  });
  const publicClinicReadLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 60,
  });
  const clinicLogoUploadLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
  });

  // Public clinic OG preview card (1200x630 PNG, cached with ETag/304)
  app.get('/agendar/clinica/:clinicSlug/og-image.png', async (request, reply) => {
    const params = clinicSlugParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply
        .status(404)
        .header('cache-control', 'no-cache')
        .header('x-content-type-options', 'nosniff')
        .send('Not Found');
    }
    const rate = publicClinicReadLimiter.consume(`pub-clinic-og:${request.ip}:${params.data.clinicSlug}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send('Muitas requisições. Aguarde alguns segundos.');
    }

    const ogData = await deps.clinicService.getPublicClinicOgImageData(
      params.data.clinicSlug,
    );
    if (!ogData) {
      return reply
        .status(404)
        .header('cache-control', 'no-cache')
        .header('x-content-type-options', 'nosniff')
        .send('Not Found');
    }

    const etag = `"clinic-og-${ogData.ogVersion}"`;
    if (request.headers['if-none-match'] === etag) {
      return reply
        .status(304)
        .header('etag', etag)
        .header('cache-control', BOOKING_OG_CACHE_CONTROL)
        .header('x-content-type-options', 'nosniff')
        .send();
    }

    const cacheKey = `clinic:${ogData.slug}:${ogData.ogVersion}`;
    let png = getCachedOgImage(cacheKey);
    if (!png) {
      png = await renderClinicOgCardPng({
        slug: ogData.slug,
        name: ogData.name,
        description: ogData.description,
        address: ogData.address,
        logoBuffer: ogData.logoBuffer,
        initials: ogData.initials,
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

  // Public clinic booking page (SSR, no /panel-app.js, gated by entitlements.canUseClinicPublicPage)
  app.get('/agendar/clinica/:clinicSlug', async (request, reply) => {
    const params = clinicSlugParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply
        .status(404)
        .header('content-type', 'text/plain; charset=utf-8')
        .header('x-robots-tag', 'noindex, nofollow')
        .send('Página da clínica não encontrada.');
    }
    const rate = publicClinicReadLimiter.consume(`pub-clinic:${request.ip}:${params.data.clinicSlug}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send('Muitas requisições. Aguarde alguns segundos.');
    }
    try {
      const clinic = await deps.clinicService.getPublicClinicPageData(
        params.data.clinicSlug,
        deps.schedulingService,
      );
      return reply
        .status(200)
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-cache')
        .header('x-robots-tag', 'noindex, nofollow')
        .send(renderClinicPublicPage({ clinic, site }));
    } catch (error) {
      if (error instanceof ClinicError && error.statusCode === 404) {
        return reply
          .status(404)
          .header('content-type', 'text/plain; charset=utf-8')
          .header('x-robots-tag', 'noindex, nofollow')
          .send('Página da clínica não encontrada.');
      }
      throw error;
    }
  });

  app.get('/api/public/clinics/:clinicSlug', async (request, reply) => {
    const params = clinicSlugParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Página da clínica não encontrada.' });
    }
    const rate = publicClinicReadLimiter.consume(`pub-clinic-api:${request.ip}:${params.data.clinicSlug}`);
    if (!rate.allowed) {
      return reply
        .header('retry-after', String(rate.retryAfterSeconds))
        .status(429)
        .send({ error: 'Muitas requisições. Aguarde alguns segundos.' });
    }
    try {
      const clinic = await deps.clinicService.getPublicClinicPageData(
        params.data.clinicSlug,
        deps.schedulingService,
      );
      return reply.status(200).header('cache-control', 'no-cache').send(clinic);
    } catch (error) {
      if (error instanceof ClinicError && error.statusCode === 404) {
        return reply.status(404).send({ error: error.message });
      }
      throw error;
    }
  });

  app.get('/api/public/clinics/:clinicSlug/logo', async (request, reply) => {
    const params = clinicSlugParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Logo não encontrado.' });
    }
    const asset = await deps.clinicService.getPublicClinicLogoBinary(params.data.clinicSlug);
    if (!asset) {
      return reply
        .status(404)
        .header('cache-control', 'no-store')
        .send({ error: 'Logo não encontrado.' });
    }
    const query = (request.query ?? {}) as { v?: string };
    const hasVersion = typeof query.v === 'string' && query.v.trim().length > 0;
    reply.header('content-type', asset.contentType || 'image/webp');
    reply.header('etag', asset.etag);
    reply.header(
      'cache-control',
      hasVersion ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
    );
    reply.header('x-content-type-options', 'nosniff');
    const ifNoneMatch = request.headers['if-none-match'];
    if (typeof ifNoneMatch === 'string' && ifNoneMatch.trim() === asset.etag) {
      return reply.status(304).send();
    }
    return reply.status(200).send(asset.imageData);
  });

  // Public/authenticated SSR invite acceptance page
  app.get('/convite-consultorio/:token', async (request, reply) => {
    const rawParams = (request.params ?? {}) as { token?: string };
    const token = typeof rawParams.token === 'string' ? rawParams.token.trim() : '';
    const cookies = parseCookies(request.headers.cookie);
    const professional = await deps.authService
      .getAuthenticatedProfessional(cookies[SESSION_COOKIE_NAME])
      .catch(() => null);
    const preview = await deps.clinicService.getInvitePreview(token);

    return reply
      .status(preview.status === 'not_found' ? 404 : 200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(
        renderClinicInvitePage({
          token,
          status: preview.status,
          clinicName: preview.clinicName,
          inviterFirstName: preview.inviterFirstName,
          isAuthenticated: Boolean(professional),
          authenticatedName: professional?.displayName || professional?.name || null,
          site,
        }),
      );
  });

  // Lightweight invite preview API (safe metadata only, no patient/email data)
  app.get('/api/clinic/invites/:token', async (request, reply) => {
    const params = tokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ status: 'not_found' });
    }
    const preview = await deps.clinicService.getInvitePreview(params.data.token);
    return reply
      .status(preview.status === 'not_found' ? 404 : 200)
      .header('cache-control', 'no-store')
      .send(preview);
  });

  app.register(async (clinicApp) => {
    clinicApp.addHook('preHandler', requireAuth);
    clinicApp.addHook('preHandler', async (request, reply) => {
      if (
        request.method === 'POST' ||
        request.method === 'PUT' ||
        request.method === 'PATCH' ||
        request.method === 'DELETE'
      ) {
        await csrfProtect(request, reply);
      }
    });

    clinicApp.setErrorHandler((error, _request, reply) => {
      if (error instanceof EntitlementError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: error.code,
        });
      }
      if (error instanceof RbacForbiddenError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: error.code,
        });
      }
      if (error instanceof ClinicError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          ...(error.code ? { code: error.code } : {}),
        });
      }
      if (error instanceof LetterheadProcessingError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (isRoomOverlapDbError(error)) {
        return reply.status(409).send({
          error: ROOM_CONFLICT_MESSAGE,
          code: 'ROOM_CONFLICT',
        });
      }
      throw error;
    });

    // Shared clinic letterhead (metadata + multipart logo upload)
    clinicApp.get('/api/clinic/letterhead', async (request, reply) => {
      const data = await deps.clinicService.getClinicLetterhead(request.professional!.id);
      return reply.status(200).send(data);
    });

    clinicApp.put('/api/clinic/letterhead', async (request, reply) => {
      const body = updateClinicLetterheadSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({
          error: body.error.issues[0]?.message ?? 'Dados de timbre inválidos.',
        });
      }
      const data = await deps.clinicService.updateClinicLetterhead(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(data);
    });

    clinicApp.delete('/api/clinic/letterhead/logo', async (request, reply) => {
      const data = await deps.clinicService.deleteClinicLetterheadLogo(
        request.professional!.id,
      );
      return reply.status(200).send(data);
    });

    clinicApp.get('/api/clinic/letterhead/logo', async (request, reply) => {
      const asset = await deps.clinicService.getClinicLetterheadLogoBinary(
        request.professional!.id,
      );
      if (!asset) {
        return reply.status(404).send({ error: 'Logo da clínica não encontrado.' });
      }
      const query = (request.query ?? {}) as { v?: string };
      const hasVersion = typeof query.v === 'string' && query.v.trim().length > 0;
      reply.header('content-type', asset.contentType || 'image/webp');
      reply.header('etag', asset.etag);
      reply.header(
        'cache-control',
        hasVersion ? 'private, max-age=31536000, immutable' : 'private, no-cache',
      );
      reply.header('x-content-type-options', 'nosniff');
      reply.header('vary', 'Cookie');
      const ifNoneMatch = request.headers['if-none-match'];
      if (typeof ifNoneMatch === 'string' && ifNoneMatch.trim() === asset.etag) {
        return reply.status(304).send();
      }
      return reply.status(200).send(asset.imageData);
    });

    clinicApp.register(async (logoApp) => {
      await logoApp.register(multipart, {
        limits: {
          fileSize: MAX_LETTERHEAD_UPLOAD_BYTES,
          files: 1,
          fields: 2,
          fieldSize: 1024,
        },
      });
      const rawBinaryTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/svg+xml',
        'application/octet-stream',
      ];
      for (const mime of rawBinaryTypes) {
        logoApp.addContentTypeParser(
          mime,
          { parseAs: 'buffer', bodyLimit: MAX_LETTERHEAD_UPLOAD_BYTES + 1024 },
          (_req, body, done) => done(null, body),
        );
      }

      async function extractBuffer(request: FastifyRequest): Promise<Buffer> {
        let rawBuffer: Buffer | null = null;
        if (request.isMultipart()) {
          const parts = request.parts();
          for await (const part of parts) {
            if (part.type === 'file') {
              if (rawBuffer) {
                await part.toBuffer();
                continue;
              }
              const buf = await part.toBuffer();
              if (part.file.truncated || buf.length > MAX_LETTERHEAD_UPLOAD_BYTES) {
                throw new LetterheadProcessingError(
                  'A imagem excede o limite máximo de 5 MB.',
                  413,
                );
              }
              rawBuffer = buf;
            }
          }
        } else if (Buffer.isBuffer(request.body)) {
          rawBuffer = request.body;
        } else {
          throw new LetterheadProcessingError(
            'Envie a imagem via multipart/form-data ou conteúdo binário.',
            400,
          );
        }
        if (!rawBuffer || rawBuffer.length === 0) {
          throw new LetterheadProcessingError('Nenhuma imagem foi enviada.', 400);
        }
        return rawBuffer;
      }

      logoApp.post('/api/clinic/letterhead/logo', async (request, reply) => {
        const rate = clinicLogoUploadLimiter.consume(
          `clinic-logo:${request.professional!.id}:${request.ip}`,
        );
        if (!rate.allowed) {
          return reply
            .header('retry-after', String(rate.retryAfterSeconds))
            .status(429)
            .send({ error: 'Muitos envios em sequência. Aguarde alguns segundos.' });
        }
        const rawBuffer = await extractBuffer(request);
        const processed = await processLetterheadAsset(rawBuffer, 'logo');
        const updated = await deps.clinicService.saveClinicLetterheadLogo(
          request.professional!.id,
          processed,
        );
        return reply.status(200).send(updated);
      });
    });

    // Consolidated clinic finance & payouts (owner/admin + entitlements.canUseClinicFinance)
    clinicApp.get('/api/clinic/finance/summary', async (request, reply) => {
      if (!deps.clinicFinanceService) {
        return reply.status(503).send({ error: 'Serviço financeiro indisponível.' });
      }
      const query = financeMonthQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Mês inválido. Use YYYY-MM.' });
      }
      const data = await deps.clinicFinanceService.getClinicFinanceSummary(
        request.professional!.id,
        query.data.month,
      );
      return reply.status(200).send(data);
    });

    clinicApp.put('/api/clinic/finance/rules/:professionalId', async (request, reply) => {
      if (!deps.clinicFinanceService) {
        return reply.status(503).send({ error: 'Serviço financeiro indisponível.' });
      }
      const params = financeRuleParamsSchema.safeParse(request.params);
      const body = financeRuleBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({
          error: 'Dados inválidos para a regra de repasse.',
        });
      }
      const data = await deps.clinicFinanceService.upsertClinicFinanceRule(
        request.professional!.id,
        params.data.professionalId,
        body.data,
      );
      return reply.status(200).send(data);
    });

    clinicApp.get('/api/clinic/finance/export.csv', async (request, reply) => {
      if (!deps.clinicFinanceService) {
        return reply.status(503).send({ error: 'Serviço financeiro indisponível.' });
      }
      const query = financeMonthQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Mês inválido. Use YYYY-MM.' });
      }
      const summary = await deps.clinicFinanceService.getClinicFinanceSummary(
        request.professional!.id,
        query.data.month,
      );
      const csv = deps.clinicFinanceService.buildClinicFinanceCsv(summary);
      return reply
        .status(200)
        .header('content-type', 'text/csv; charset=utf-8')
        .header(
          'content-disposition',
          `attachment; filename="financeiro-clinica-${summary.month}.csv"`,
        )
        .header('x-content-type-options', 'nosniff')
        .send(csv);
    });

    clinicApp.get('/api/clinic', async (request, reply) => {
      const workspace = await deps.clinicService.getClinicWorkspace(
        request.professional!.id,
      );
      return reply.status(200).send(workspace);
    });

    clinicApp.post('/api/clinic', async (request, reply) => {
      const body = createClinicSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({
          error: body.error.issues[0]?.message ?? 'Dados inválidos para criar o consultório.',
        });
      }
      const workspace = await deps.clinicService.createClinic(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(workspace);
    });

    clinicApp.put('/api/clinic', async (request, reply) => {
      const body = updateClinicSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({
          error: body.error.issues[0]?.message ?? 'Dados inválidos.',
        });
      }
      const workspace = await deps.clinicService.updateClinic(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(workspace);
    });

    clinicApp.get('/api/clinic/my-repasse', async (request, reply) => {
      if (!deps.clinicFinanceService) {
        return reply.status(503).send({ error: 'Serviço financeiro indisponível.' });
      }
      const query = financeMonthQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Mês inválido. Use YYYY-MM.' });
      }
      const data = await deps.clinicFinanceService.getMyClinicRepasse(
        request.professional!.id,
        query.data.month,
      );
      return reply.status(200).header('cache-control', 'no-store').send(data);
    });

    clinicApp.patch('/api/clinic/my-preferences', async (request, reply) => {
      const schema = z.object({
        defaultRoomId: z.string().uuid().nullable().optional(),
        showInVitrine: z.boolean().optional(),
        useClinicLetterhead: z.boolean().optional(),
      });
      const body = schema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({ error: 'Preferências inválidas.' });
      }
      const workspace = await deps.clinicService.updateMemberPreferences(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(workspace);
    });

    clinicApp.post('/api/clinic/appointments/:id/check-in', async (request, reply) => {
      const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
      const body = z
        .object({ undo: z.boolean().optional() })
        .safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para check-in.' });
      }
      const result = await deps.clinicService.checkInAppointment(
        request.professional!.id,
        params.data.id,
        Boolean(body.data.undo),
      );
      return reply.status(200).send(result);
    });

    clinicApp.get('/api/clinic/day-board', async (request, reply) => {
      const query = z
        .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })
        .safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Data inválida. Use YYYY-MM-DD.' });
      }
      const board = await deps.clinicService.getClinicDayBoard(
        request.professional!.id,
        query.data.date,
      );
      return reply.status(200).header('cache-control', 'no-store').send(board);
    });

    clinicApp.patch('/api/clinic/member/preferences', async (request, reply) => {
      const body = updateMemberPrefsSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({ error: 'Sala padrão inválida.' });
      }
      const workspace = await deps.clinicService.updateMemberPreferences(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(workspace);
    });

    clinicApp.post('/api/clinic/rooms', async (request, reply) => {
      const body = createRoomSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({
          error: body.error.issues[0]?.message ?? 'Dados inválidos para a sala.',
        });
      }
      const result = await deps.clinicService.createRoom(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(result);
    });

    clinicApp.put('/api/clinic/rooms/:roomId', async (request, reply) => {
      const params = uuidParamsSchema.safeParse(request.params);
      const body = updateRoomSchema.safeParse(request.body ?? {});
      if (!params.success || !params.data.roomId || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para atualizar a sala.' });
      }
      const result = await deps.clinicService.updateRoom(
        request.professional!.id,
        params.data.roomId,
        body.data,
      );
      return reply.status(200).send(result);
    });

    clinicApp.delete('/api/clinic/rooms/:roomId', async (request, reply) => {
      const params = uuidParamsSchema.safeParse(request.params);
      if (!params.success || !params.data.roomId) {
        return reply.status(400).send({ error: 'ID de sala inválido.' });
      }
      const result = await deps.clinicService.deleteRoom(
        request.professional!.id,
        params.data.roomId,
      );
      return reply.status(200).send(result);
    });

    clinicApp.post('/api/clinic/invites', async (request, reply) => {
      const body = createInviteSchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({
          error: body.error.issues[0]?.message ?? 'E-mail inválido para convite.',
        });
      }
      const result = await deps.clinicService.createInvite(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(result);
    });

    clinicApp.delete('/api/clinic/invites/:inviteId', async (request, reply) => {
      const params = uuidParamsSchema.safeParse(request.params);
      if (!params.success || !params.data.inviteId) {
        return reply.status(400).send({ error: 'ID de convite inválido.' });
      }
      const result = await deps.clinicService.revokeInvite(
        request.professional!.id,
        params.data.inviteId,
      );
      return reply.status(200).send(result);
    });

    clinicApp.post('/api/clinic/invites/:token/accept', async (request, reply) => {
      const params = tokenParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Token de convite inválido.' });
      }
      const result = await deps.clinicService.acceptInvite(
        request.professional!.id,
        params.data.token,
      );
      return reply.status(200).send(result);
    });

    clinicApp.patch('/api/clinic/members/:memberId', async (request, reply) => {
      const params = uuidParamsSchema.safeParse(request.params);
      const body = updateMemberSchema.safeParse(request.body ?? {});
      if (!params.success || !params.data.memberId || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para atualizar permissões.' });
      }
      const result = await deps.clinicService.updateMemberPermissions(
        request.professional!.id,
        params.data.memberId,
        body.data,
      );
      return reply.status(200).send(result);
    });

    clinicApp.get('/api/clinic/audit-logs', async (request, reply) => {
      const query = auditLogsQuerySchema.safeParse(request.query ?? {});
      const limit = query.success ? (query.data.limit ?? 50) : 50;
      const result = await deps.clinicService.listAuditLogs(
        request.professional!.id,
        limit,
      );
      return reply.status(200).send(result);
    });

    clinicApp.get('/api/clinic/room-view', async (request, reply) => {
      const query = roomViewQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Informe ?date=YYYY-MM-DD.' });
      }
      const ctx = await resolveOperationalContext(
        deps.prisma ?? ({} as PrismaClient),
        deps.entitlementsService ?? null,
        request,
      );
      const result = await deps.clinicService.getRoomViewDay(
        ctx,
        query.data.date,
        query.data.professionalId ?? null,
      );
      return reply.status(200).send(result);
    });

    clinicApp.delete('/api/clinic/members/:memberId', async (request, reply) => {
      const params = uuidParamsSchema.safeParse(request.params);
      if (!params.success || !params.data.memberId) {
        return reply.status(400).send({ error: 'ID de membro inválido.' });
      }
      const result = await deps.clinicService.removeMember(
        request.professional!.id,
        params.data.memberId,
      );
      return reply.status(200).send(result);
    });

    clinicApp.post('/api/clinic/leave', async (request, reply) => {
      const result = await deps.clinicService.leaveClinic(request.professional!.id);
      return reply.status(200).send(result);
    });

    clinicApp.get('/api/clinic/pulse', async (request, reply) => {
      const data = await deps.clinicService.getClinicPulse(request.professional!.id);
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(data);
    });

    clinicApp.get('/api/clinic/room-occupancy', async (request, reply) => {
      const query = occupancyQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Informe os parâmetros start e end no formato ISO.',
        });
      }
      const start = parseRangeDate(query.data.start, false);
      const end = parseRangeDate(query.data.end, true);
      if (!start || !end || end.getTime() <= start.getTime()) {
        return reply.status(400).send({ error: 'Período inválido.' });
      }
      const data = await deps.clinicService.getRoomOccupancy(
        request.professional!.id,
        start,
        end,
      );
      return reply.status(200).send(data);
    });
  });
}
