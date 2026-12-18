import multipart from '@fastify/multipart';
import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  createCsrfProtectionHook,
  createRequireProfessionalAuth,
  isAccountActive,
} from '../auth/auth.middleware';
import { AuthError, AuthService } from '../auth/auth.service';
import { PanelError, PanelService } from '../panel/panel.service';
import {
  AvatarCropParams,
  AvatarProcessingError,
  MAX_AVATAR_UPLOAD_BYTES,
  processProfessionalAvatar,
} from './avatar-processor';

const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/i, 'Slug inválido.'),
});

const deleteAvatarSchema = z.object({
  fallbackMode: z.enum(['google', 'initials']).optional(),
});

const updateProfilePatchSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  displayName: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(400).nullable().optional(),
  publicEmail: z
    .string()
    .trim()
    .max(160)
    .email('Informe um e-mail profissional válido.')
    .nullable()
    .optional()
    .or(z.literal('')),
  avatarMode: z.enum(['custom', 'google', 'initials']).optional(),
  crp: z.string().trim().max(40).nullable().optional(),
  phone: z.string().trim().max(25).nullable().optional(),
  slug: z.string().trim().min(1).max(80).optional(),
  publicSlug: z.string().trim().min(1).max(80).optional(),
  clinicAddress: z.string().trim().max(255).nullable().optional(),
});

function parseOptionalCropNumber(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

export async function registerProfileRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    prisma: PrismaClient;
    authService: AuthService;
    panelService: PanelService;
    allowedOrigins: Set<string>;
  },
): Promise<void> {
  // Public cached WebP avatar delivery (GET & HEAD /avatars/:slug)
  const handleServeAvatar = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const parsed = slugParamSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.status(404).send({ error: 'Avatar não encontrado.' });
    }

    const slug = parsed.data.slug.toLowerCase();
    const prof = await deps.prisma.professional.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        isActive: true,
        accountStatus: true,
        avatarMode: true,
        avatarVersion: true,
        avatar: {
          select: {
            imageData: true,
            contentType: true,
            etag: true,
          },
        },
      },
    });

    if (
      !prof ||
      !isAccountActive(prof) ||
      prof.avatarMode !== 'custom' ||
      !prof.avatar ||
      !prof.avatar.imageData
    ) {
      return reply
        .status(404)
        .header('cache-control', 'no-cache')
        .send({ error: 'Avatar não encontrado.' });
    }

    const query = (request.query ?? {}) as { v?: string };
    const hasVersionQuery =
      typeof query.v === 'string' && query.v.trim().length > 0;
    const cacheControl = hasVersionQuery
      ? 'public, max-age=31536000, immutable'
      : 'public, max-age=300, must-revalidate';

    const etag = prof.avatar.etag;
    reply.header('content-type', prof.avatar.contentType || 'image/webp');
    reply.header('etag', etag);
    reply.header('cache-control', cacheControl);
    reply.header('x-content-type-options', 'nosniff');
    reply.header('cross-origin-resource-policy', 'same-site');

    const ifNoneMatch = request.headers['if-none-match'];
    if (typeof ifNoneMatch === 'string' && ifNoneMatch.trim() === etag) {
      return reply.status(304).send();
    }

    if (request.method === 'HEAD') {
      return reply.status(200).send();
    }

    return reply.status(200).send(Buffer.from(prof.avatar.imageData));
  };

  app.get('/avatars/:slug', handleServeAvatar);

  // Authenticated profile & avatar management endpoints (CSRF + Auth + Rate Limit)
  await app.register(async (profileApi) => {
    const avatarUploadLimiter = new MemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 15,
    });

    await profileApi.register(multipart, {
      limits: {
        fileSize: MAX_AVATAR_UPLOAD_BYTES,
        files: 1,
        fields: 8,
        fieldSize: 2048,
      },
    });

    // Also accept raw binary image payloads (and reject spoofed SVG/binary via magic bytes)
    const rawBinaryTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/octet-stream',
    ];
    for (const mime of rawBinaryTypes) {
      profileApi.addContentTypeParser(
        mime,
        { parseAs: 'buffer', bodyLimit: MAX_AVATAR_UPLOAD_BYTES + 1024 },
        (_req, body, done) => {
          done(null, body);
        },
      );
    }

    const csrfProtect = createCsrfProtectionHook({
      allowedOrigins: deps.allowedOrigins,
      requireOriginHeader: deps.env.NODE_ENV === 'production',
    });
    const requireAuth = createRequireProfessionalAuth(deps.authService);
    profileApi.addHook('preHandler', csrfProtect);
    profileApi.addHook('preHandler', requireAuth);

    profileApi.setErrorHandler((error, request, reply) => {
      const errCode = (error as { code?: string }).code;
      if (
        errCode === 'FST_REQ_FILE_TOO_LARGE' ||
        errCode === 'FST_ERR_CTP_BODY_TOO_LARGE'
      ) {
        return reply.status(413).send({
          error: 'A imagem excede o limite máximo de 5 MB.',
        });
      }
      if (error instanceof AvatarProcessingError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof PanelError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof AuthError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      request.log.error(
        {
          method: request.method,
          path: (request.url.split('?')[0] ?? '/api/profile').slice(0, 120),
          errName: error instanceof Error ? error.name : 'UnknownError',
          ...(errCode ? { errCode } : {}),
        },
        'Erro interno nas rotas de perfil profissional',
      );
      return reply.status(500).send({ error: 'Erro interno do servidor.' });
    });

    const handleAvatarUpload = async (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => {
      const professionalId = request.professional!.id;
      const rate = avatarUploadLimiter.consume(
        `avatar:${professionalId}:${request.ip}`,
      );
      if (!rate.allowed) {
        return reply
          .header('retry-after', String(rate.retryAfterSeconds))
          .status(429)
          .send({
            error:
              'Muitos envios de foto em sequência. Aguarde alguns segundos e tente novamente.',
          });
      }

      let rawBuffer: Buffer | null = null;
      const crop: AvatarCropParams = {};

      if (request.isMultipart()) {
        const parts = request.parts();
        for await (const part of parts) {
          if (part.type === 'file') {
            if (rawBuffer) {
              // Drain extra file safely
              await part.toBuffer();
              continue;
            }
            const buf = await part.toBuffer();
            if (part.file.truncated || buf.length > MAX_AVATAR_UPLOAD_BYTES) {
              throw new AvatarProcessingError(
                'A imagem excede o limite máximo de 5 MB.',
                413,
              );
            }
            rawBuffer = buf;
          } else {
            const val = String(part.value ?? '').trim();
            if (part.fieldname === 'cropX') {
              crop.cropX = parseOptionalCropNumber(val);
            } else if (part.fieldname === 'cropY') {
              crop.cropY = parseOptionalCropNumber(val);
            } else if (part.fieldname === 'cropSize') {
              crop.cropSize = parseOptionalCropNumber(val);
            }
          }
        }
      } else if (Buffer.isBuffer(request.body)) {
        rawBuffer = request.body;
        const q = (request.query ?? {}) as Record<string, unknown>;
        crop.cropX = parseOptionalCropNumber(q.cropX);
        crop.cropY = parseOptionalCropNumber(q.cropY);
        crop.cropSize = parseOptionalCropNumber(q.cropSize);
      } else {
        throw new AvatarProcessingError(
          'Envie a imagem via multipart/form-data (campo file) ou conteúdo binário de imagem.',
          400,
        );
      }

      if (!rawBuffer || rawBuffer.length === 0) {
        throw new AvatarProcessingError('Nenhuma imagem foi enviada.', 400);
      }

      const processed = await processProfessionalAvatar(rawBuffer, crop);
      const updated = await deps.panelService.saveCustomAvatar(
        professionalId,
        processed,
      );
      return reply.status(200).send(updated);
    };

    const handleAvatarDelete = async (
      request: FastifyRequest,
      reply: FastifyReply,
    ) => {
      const professionalId = request.professional!.id;
      const rawInput =
        request.body && typeof request.body === 'object'
          ? request.body
          : (request.query ?? {});
      const parsed = deleteAvatarSchema.safeParse(rawInput);
      const fallbackMode = parsed.success
        ? parsed.data.fallbackMode
        : undefined;

      const updated = await deps.panelService.deleteCustomAvatar(
        professionalId,
        fallbackMode,
      );
      return reply.status(200).send(updated);
    };

    profileApi.post('/api/profile/avatar', handleAvatarUpload);
    profileApi.post('/api/panel/me/avatar', handleAvatarUpload);

    profileApi.delete('/api/profile/avatar', handleAvatarDelete);
    profileApi.delete('/api/panel/me/avatar', handleAvatarDelete);

    profileApi.patch('/api/profile', async (request, reply) => {
      const body = updateProfilePatchSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const updated = await deps.panelService.updateProfile(
        request.professional!.id,
        {
          ...body.data,
          publicEmail:
            body.data.publicEmail === '' ? null : body.data.publicEmail,
        },
      );
      return reply.status(200).send(updated);
    });
  });
}
