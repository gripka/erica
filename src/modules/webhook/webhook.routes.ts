import { FastifyInstance } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import { AppEnv } from '../../config/env';
import { maskPhone } from '../../lib/phone';
import { WhatsAppProvider } from '../../providers/whatsapp/whatsapp.provider';
import { BotService } from '../bot/bot.service';
import { SchedulingService } from '../scheduling/scheduling.service';

function secretsMatch(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function registerWebhookRoutes(
  app: FastifyInstance,
  deps: {
    env: AppEnv;
    whatsappProvider: WhatsAppProvider;
    schedulingService: SchedulingService;
    botService: BotService;
  },
): Promise<void> {
  app.post('/webhooks/whatsapp', async (request, reply) => {
    if (deps.env.WHATSAPP_PROVIDER === 'disabled') {
      return reply.status(503).send({ error: 'Webhook WhatsApp desativado.' });
    }

    if (!deps.env.WEBHOOK_SECRET || deps.env.WEBHOOK_SECRET.trim().length === 0) {
      return reply.status(503).send({ error: 'Webhook não configurado.' });
    }

    const providedSecret =
      request.headers['x-webhook-secret'] ?? request.headers['apikey'];
    if (
      typeof providedSecret !== 'string' ||
      !secretsMatch(deps.env.WEBHOOK_SECRET, providedSecret)
    ) {
      return reply.status(401).send({ error: 'Unauthorized webhook' });
    }

    const incoming = deps.whatsappProvider.parseWebhook(request.body);
    if (!incoming) {
      return reply.status(200).send({ ignored: true });
    }

    const professional = await deps.schedulingService.getProfessionalByInstance(
      incoming.instance,
    );

    if (!professional) {
      request.log.warn(
        { instance: incoming.instance ?? null },
        'Nenhum profissional ativo encontrado para a instância do WhatsApp',
      );
      return reply.status(404).send({ error: 'Professional not found for instance' });
    }

    const result = await deps.botService.handleIncomingMessage({
      professional,
      phone: incoming.phone,
      messageText: incoming.text,
    });

    request.log.info(
      {
        professionalSlug: professional.slug,
        phone: maskPhone(incoming.phone),
        sessionState: result.sessionState,
      },
      'Mensagem de WhatsApp processada',
    );

    return reply.status(200).send({
      processed: true,
      sessionState: result.sessionState,
    });
  });
}
