import multipart from '@fastify/multipart';
import { PrismaClient } from '@prisma/client';
import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppEnv } from '../../config/env';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  createCsrfProtectionHook,
  createRequireProfessionalAuth,
} from '../auth/auth.middleware';
import { AuthError, AuthService } from '../auth/auth.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import {
  LetterheadAssetType,
  LetterheadProcessingError,
  MAX_LETTERHEAD_UPLOAD_BYTES,
  processLetterheadAsset,
} from './letterhead-processor';
import { LetterheadError, LetterheadService } from './letterhead.service';
import {
  RbacForbiddenError,
  getActiveClinicMemberForUser,
} from '../clinic/rbac';

const updateLetterheadSchema = z.object({
  layout: z.enum(['classic', 'editorial', 'minimal']).optional(),
  accentColor: z.enum(['green', 'graphite', 'navy']).optional(),
  fontSize: z.enum(['10pt', '11pt', '12pt', '13pt']).optional(),
  showLogo: z.boolean().optional(),
  logoScale: z.enum(['sm', 'md', 'lg']).optional(),
  showWatermark: z.boolean().optional(),
  showSignature: z.boolean().optional(),
  applyToReceipts: z.boolean().optional(),
  headerName: z.string().max(120).nullable().optional(),
  headerCrp: z.string().max(40).nullable().optional(),
  headerSpecialty: z.string().max(160).nullable().optional(),
  headerContact: z.string().max(200).nullable().optional(),
  headerAddress: z.string().max(240).nullable().optional(),
  footerText: z.string().max(240).nullable().optional(),
  useClinicLetterhead: z.boolean().optional(),
});

const assetTypeParamSchema = z.object({
  type: z.enum(['logo', 'signature']),
});

export async function registerLetterheadRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    prisma: PrismaClient;
    authService: AuthService;
    entitlementsService?: EntitlementsService;
    allowedOrigins: Set<string>;
  },
): Promise<void> {
  const letterheadService = new LetterheadService(
    deps.prisma,
    deps.entitlementsService,
  );

  await app.register(async (lhApi) => {
    const uploadLimiter = new MemoryRateLimiter({
      windowMs: 60_000,
      maxRequests: 20,
    });

    await lhApi.register(multipart, {
      limits: {
        fileSize: MAX_LETTERHEAD_UPLOAD_BYTES,
        files: 1,
        fields: 4,
        fieldSize: 2048,
      },
    });

    const rawBinaryTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/pdf',
      'application/octet-stream',
    ];
    for (const mime of rawBinaryTypes) {
      lhApi.addContentTypeParser(
        mime,
        { parseAs: 'buffer', bodyLimit: MAX_LETTERHEAD_UPLOAD_BYTES + 1024 },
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
    lhApi.addHook('preHandler', csrfProtect);
    lhApi.addHook('preHandler', requireAuth);

    lhApi.setErrorHandler((error, request, reply) => {
      const errCode = (error as { code?: string }).code;
      if (
        errCode === 'FST_REQ_FILE_TOO_LARGE' ||
        errCode === 'FST_ERR_CTP_BODY_TOO_LARGE'
      ) {
        return reply.status(413).send({
          error: 'A imagem excede o limite máximo de 5 MB.',
        });
      }
      if (error instanceof LetterheadProcessingError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof LetterheadError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof RbacForbiddenError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: error.code,
        });
      }
      if (error instanceof AuthError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      request.log.error(
        {
          method: request.method,
          path: (request.url.split('?')[0] ?? '/api/letterhead').slice(0, 120),
          errName: error instanceof Error ? error.name : 'UnknownError',
          ...(errCode ? { errCode } : {}),
        },
        'Erro interno nas rotas de papel timbrado',
      );
      return reply.status(500).send({ error: 'Erro interno do servidor.' });
    });

    // Hard Clinical Firewall: receptionist NEVER accesses letterhead/signature;
    // nobody (including owner/admin) can download or modify another psychologist's signature.
    async function assertLetterheadOwnerAccess(
      request: FastifyRequest,
      assetType?: LetterheadAssetType,
    ): Promise<void> {
      const loggedId = request.professional!.id;
      const member = await getActiveClinicMemberForUser(deps.prisma, loggedId);
      if (member?.role === 'receptionist') {
        throw new RbacForbiddenError(
          'Acesso restrito ao psicólogo titular do papel timbrado e assinatura (Sigilo CFP/LGPD).',
          'CLINICAL_FIREWALL',
        );
      }
      const query = (request.query ?? {}) as { professionalId?: unknown };
      const headerTarget = request.headers['x-acting-professional-id'];
      const requestedTarget =
        (typeof query.professionalId === 'string' && query.professionalId.trim()) ||
        (typeof headerTarget === 'string' && headerTarget.trim()) ||
        null;
      if (requestedTarget && requestedTarget !== loggedId) {
        throw new RbacForbiddenError(
          assetType === 'signature'
            ? 'Acesso proibido à assinatura digitalizada de outro profissional (Sigilo CFP/LGPD).'
            : 'Acesso restrito ao psicólogo titular do papel timbrado.',
          'CLINICAL_FIREWALL',
        );
      }
    }

    lhApi.get('/api/letterhead', async (request, reply) => {
      await assertLetterheadOwnerAccess(request);
      const data = await letterheadService.getLetterhead(
        request.professional!.id,
      );
      return reply.status(200).send(data);
    });

    lhApi.put('/api/letterhead', async (request, reply) => {
      await assertLetterheadOwnerAccess(request);
      const parsed = updateLetterheadSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados de papel timbrado inválidos.',
          details: parsed.error.flatten().fieldErrors,
        });
      }
      const updated = await letterheadService.updateLetterhead(
        request.professional!.id,
        parsed.data,
      );
      return reply.status(200).send(updated);
    });

    async function extractUploadedBuffer(
      request: FastifyRequest,
    ): Promise<Buffer> {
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
            if (
              part.file.truncated ||
              buf.length > MAX_LETTERHEAD_UPLOAD_BYTES
            ) {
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
          'Envie a imagem via multipart/form-data ou conteúdo binário de imagem.',
          400,
        );
      }

      if (!rawBuffer || rawBuffer.length === 0) {
        throw new LetterheadProcessingError('Nenhuma imagem foi enviada.', 400);
      }
      return rawBuffer;
    }

    const createUploadHandler =
      (assetType: LetterheadAssetType) =>
      async (request: FastifyRequest, reply: FastifyReply) => {
        await assertLetterheadOwnerAccess(request, assetType);
        const professionalId = request.professional!.id;
        const rate = uploadLimiter.consume(
          `letterhead:${assetType}:${professionalId}:${request.ip}`,
        );
        if (!rate.allowed) {
          return reply
            .header('retry-after', String(rate.retryAfterSeconds))
            .status(429)
            .send({
              error:
                'Muitos envios em sequência. Aguarde alguns segundos e tente novamente.',
            });
        }

        const rawBuffer = await extractUploadedBuffer(request);
        const processed = await processLetterheadAsset(rawBuffer, assetType);
        const updated = await letterheadService.saveAsset(
          professionalId,
          assetType,
          processed,
        );
        return reply.status(200).send(updated);
      };

    const createDeleteHandler =
      (assetType: LetterheadAssetType) =>
      async (request: FastifyRequest, reply: FastifyReply) => {
        await assertLetterheadOwnerAccess(request, assetType);
        const updated = await letterheadService.deleteAsset(
          request.professional!.id,
          assetType,
        );
        return reply.status(200).send(updated);
      };

    lhApi.post('/api/letterhead/logo', createUploadHandler('logo'));
    lhApi.delete('/api/letterhead/logo', createDeleteHandler('logo'));
    lhApi.post('/api/letterhead/signature', createUploadHandler('signature'));
    lhApi.delete('/api/letterhead/signature', createDeleteHandler('signature'));

    // Strictly authenticated & owner-isolated binary WebP delivery (NEVER public)
    lhApi.get('/api/letterhead/assets/:type', async (request, reply) => {
      const parsed = assetTypeParamSchema.safeParse(request.params);
      if (!parsed.success) {
        return reply.status(404).send({ error: 'Arquivo não encontrado.' });
      }
      await assertLetterheadOwnerAccess(request, parsed.data.type);

      const asset = await letterheadService.getAssetBinary(
        request.professional!.id,
        parsed.data.type,
      );
      if (!asset) {
        return reply
          .status(404)
          .header('cache-control', 'private, no-store')
          .send({ error: 'Arquivo não encontrado.' });
      }

      const query = (request.query ?? {}) as { v?: string };
      const hasVersion =
        typeof query.v === 'string' && query.v.trim().length > 0;
      const cacheControl = hasVersion
        ? 'private, max-age=31536000, immutable'
        : 'private, no-cache';

      reply.header('content-type', asset.contentType || 'image/webp');
      reply.header('etag', asset.etag);
      reply.header('cache-control', cacheControl);
      reply.header('x-content-type-options', 'nosniff');
      reply.header('cross-origin-resource-policy', 'same-origin');
      reply.header('vary', 'Cookie');

      const ifNoneMatch = request.headers['if-none-match'];
      if (typeof ifNoneMatch === 'string' && ifNoneMatch.trim() === asset.etag) {
        return reply.status(304).send();
      }

      return reply.status(200).send(asset.imageData);
    });
  });
}
