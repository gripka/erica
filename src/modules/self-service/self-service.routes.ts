import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { MemoryRateLimiter } from '../../lib/rate-limit';
import {
  CONSULTA_CSS,
  CONSULTA_CSS_ETAG,
  CONSULTA_JS,
  CONSULTA_JS_ETAG,
} from './self-service.assets';
import {
  renderSelfServiceErrorPage,
  renderSelfServicePage,
} from './self-service.page';
import { SelfServiceError, SelfServiceService } from './self-service.service';

const tokenParamsSchema = z.object({
  token: z.string().trim().min(16).max(160),
});

const slotsQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD')
    .optional(),
});

const rescheduleBodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Horário inválido.'),
});

function setSelfServiceHeaders(reply: any): void {
  reply.header('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet');
  reply.header('cache-control', 'no-store, no-cache, must-revalidate');
  reply.header('pragma', 'no-cache');
  reply.header('referrer-policy', 'no-referrer');
  reply.header('x-content-type-options', 'nosniff');
}

export async function registerSelfServiceRoutes(
  app: FastifyInstance,
  deps: {
    selfService: SelfServiceService;
    allowedOrigins: Set<string>;
  },
): Promise<void> {
  const readLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 40,
  });
  const actionLimiter = new MemoryRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
  });

  app.get('/consulta/assets/consulta.css', async (request, reply) => {
    if (request.headers['if-none-match'] === CONSULTA_CSS_ETAG) {
      return reply.status(304).header('etag', CONSULTA_CSS_ETAG).send();
    }
    return reply
      .status(200)
      .header('content-type', 'text/css; charset=utf-8')
      .header('etag', CONSULTA_CSS_ETAG)
      .header('cache-control', 'public, max-age=3600')
      .header('x-content-type-options', 'nosniff')
      .send(CONSULTA_CSS);
  });

  app.get('/consulta/assets/consulta.js', async (request, reply) => {
    if (request.headers['if-none-match'] === CONSULTA_JS_ETAG) {
      return reply.status(304).header('etag', CONSULTA_JS_ETAG).send();
    }
    return reply
      .status(200)
      .header('content-type', 'application/javascript; charset=utf-8')
      .header('etag', CONSULTA_JS_ETAG)
      .header('cache-control', 'public, max-age=3600')
      .header('x-content-type-options', 'nosniff')
      .send(CONSULTA_JS);
  });

  const checkOrigin = (originHeader: unknown): boolean => {
    if (typeof originHeader !== 'string' || originHeader.trim() === '') {
      return true;
    }
    return deps.allowedOrigins.has(originHeader.trim());
  };

  app.get('/consulta/:token', async (request, reply) => {
    setSelfServiceHeaders(reply);
    const rate = readLimiter.consume(`ss-page:${request.ip}`);
    if (!rate.allowed) {
      return reply
        .status(429)
        .header('content-type', 'text/html; charset=utf-8')
        .send(
          renderSelfServiceErrorPage({
            title: 'Muitas tentativas',
            message: 'Aguarde alguns segundos antes de abrir este link novamente.',
          }),
        );
    }

    const params = tokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply
        .status(404)
        .header('content-type', 'text/html; charset=utf-8')
        .send(
          renderSelfServiceErrorPage({
            title: 'Link não encontrado',
            message: 'Não localizamos nenhum atendimento associado a este endereço.',
          }),
        );
    }

    try {
      const initial = await deps.selfService.getPublicAppointmentByToken(
        params.data.token,
      );
      return reply
        .status(200)
        .header('content-type', 'text/html; charset=utf-8')
        .send(renderSelfServicePage({ token: params.data.token, initial }));
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply
          .status(err.statusCode)
          .header('content-type', 'text/html; charset=utf-8')
          .send(
            renderSelfServiceErrorPage({
              title: err.statusCode === 410 ? 'Link expirado' : 'Link não encontrado',
              message: err.message,
            }),
          );
      }
      throw err;
    }
  });

  app.get('/api/public/appointments/action/:token', async (request, reply) => {
    setSelfServiceHeaders(reply);
    const rate = readLimiter.consume(`ss-read:${request.ip}`);
    if (!rate.allowed) {
      return reply.status(429).send({
        error: 'Muitas consultas em sequência. Aguarde alguns segundos.',
      });
    }
    const params = tokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de atendimento não encontrado.' });
    }
    try {
      const data = await deps.selfService.getPublicAppointmentByToken(
        params.data.token,
      );
      return reply.status(200).send(data);
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.post('/api/public/appointments/action/:token/confirm', async (request, reply) => {
    setSelfServiceHeaders(reply);
    if (!checkOrigin(request.headers.origin)) {
      return reply.status(403).send({ error: 'Origem da requisição não permitida.' });
    }
    const rate = actionLimiter.consume(`ss-act:${request.ip}`);
    if (!rate.allowed) {
      return reply.status(429).send({
        error: 'Muitas ações em sequência. Aguarde alguns segundos.',
      });
    }
    const params = tokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de atendimento não encontrado.' });
    }
    try {
      const data = await deps.selfService.confirmPresence(params.data.token);
      return reply.status(200).send(data);
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.post('/api/public/appointments/action/:token/cancel', async (request, reply) => {
    setSelfServiceHeaders(reply);
    if (!checkOrigin(request.headers.origin)) {
      return reply.status(403).send({ error: 'Origem da requisição não permitida.' });
    }
    const rate = actionLimiter.consume(`ss-act:${request.ip}`);
    if (!rate.allowed) {
      return reply.status(429).send({
        error: 'Muitas ações em sequência. Aguarde alguns segundos.',
      });
    }
    const params = tokenParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de atendimento não encontrado.' });
    }
    try {
      const data = await deps.selfService.cancelAppointment(params.data.token);
      return reply.status(200).send(data);
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.get('/api/public/appointments/action/:token/slots', async (request, reply) => {
    setSelfServiceHeaders(reply);
    const rate = readLimiter.consume(`ss-slots:${request.ip}`);
    if (!rate.allowed) {
      return reply.status(429).send({
        error: 'Muitas consultas em sequência. Aguarde alguns segundos.',
      });
    }
    const params = tokenParamsSchema.safeParse(request.params);
    const query = slotsQuerySchema.safeParse(request.query ?? {});
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de atendimento não encontrado.' });
    }
    if (!query.success) {
      return reply.status(400).send({ error: 'Data inválida. Use YYYY-MM-DD.' });
    }
    try {
      const data = await deps.selfService.getRescheduleAvailability(
        params.data.token,
        query.data.date,
      );
      return reply.status(200).send(data);
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });

  app.post('/api/public/appointments/action/:token/reschedule', async (request, reply) => {
    setSelfServiceHeaders(reply);
    if (!checkOrigin(request.headers.origin)) {
      return reply.status(403).send({ error: 'Origem da requisição não permitida.' });
    }
    const rate = actionLimiter.consume(`ss-act:${request.ip}`);
    if (!rate.allowed) {
      return reply.status(429).send({
        error: 'Muitas ações em sequência. Aguarde alguns segundos.',
      });
    }
    const params = tokenParamsSchema.safeParse(request.params);
    const body = rescheduleBodySchema.safeParse(request.body ?? {});
    if (!params.success) {
      return reply.status(404).send({ error: 'Link de atendimento não encontrado.' });
    }
    if (!body.success) {
      return reply.status(400).send({
        error: body.error.issues[0]?.message ?? 'Data ou horário inválido.',
      });
    }
    try {
      const data = await deps.selfService.rescheduleAppointment(
        params.data.token,
        body.data,
      );
      return reply.status(200).send(data);
    } catch (err) {
      if (err instanceof SelfServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      throw err;
    }
  });
}
