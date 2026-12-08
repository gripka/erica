import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { maskPhone, normalizePhone } from '../../lib/phone';
import { MockWhatsAppProvider } from '../../providers/whatsapp/mock-whatsapp.provider';
import { WhatsAppProvider } from '../../providers/whatsapp/whatsapp.provider';
import { BotService } from '../bot/bot.service';
import { ReminderService } from '../reminders/reminder.service';
import { SchedulingService } from '../scheduling/scheduling.service';

const simulateMessageSchema = z.object({
  phone: z.string().min(8, 'Informe um telefone válido'),
  message: z.string().min(1, 'Mensagem não pode ser vazia'),
  professionalSlug: z.string().min(1).optional(),
});

const runRemindersSchema = z
  .object({
    nowIso: z.string().datetime({ offset: true }).optional(),
    hoursAhead: z.number().int().min(1).max(168).optional(),
  })
  .optional();

export async function registerDevRoutes(
  app: FastifyInstance,
  deps: {
    whatsappProvider: WhatsAppProvider;
    schedulingService: SchedulingService;
    botService: BotService;
    reminderService: ReminderService;
  },
): Promise<void> {
  app.post('/api/dev/simulate-message', async (request, reply) => {
    const parsed = simulateMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation error',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { phone, message, professionalSlug } = parsed.data;
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) {
      return reply.status(400).send({ error: 'Telefone inválido' });
    }

    const professional = professionalSlug
      ? await deps.schedulingService.getProfessionalBySlug(professionalSlug)
      : await deps.schedulingService.getProfessionalByInstance();

    if (!professional) {
      return reply.status(404).send({
        error: 'Profissional não encontrado. Execute o seed antes de simular mensagens.',
      });
    }

    // Clear previous pending outbox entries for this phone if using MockWhatsAppProvider
    if (deps.whatsappProvider instanceof MockWhatsAppProvider) {
      deps.whatsappProvider.consumeOutbox(normalizedPhone);
    }

    const result = await deps.botService.handleIncomingMessage({
      professional,
      phone: normalizedPhone,
      messageText: message,
    });

    const replies =
      deps.whatsappProvider instanceof MockWhatsAppProvider
        ? deps.whatsappProvider.consumeOutbox(normalizedPhone).map((m) => m.message)
        : [result.reply];

    request.log.info(
      {
        professionalSlug: professional.slug,
        phone: maskPhone(normalizedPhone),
        sessionState: result.sessionState,
      },
      'Mensagem simulada processada',
    );

    return reply.status(200).send({
      professionalSlug: professional.slug,
      phone: normalizedPhone,
      replies,
      sessionState: result.sessionState,
      expiresAt: result.expiresAt.toISOString(),
    });
  });

  app.post('/api/dev/run-reminders', async (request, reply) => {
    const parsed = runRemindersSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation error',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const now = parsed.data?.nowIso ? new Date(parsed.data.nowIso) : undefined;
    const report = await deps.reminderService.runOnce({
      now,
      hoursAhead: parsed.data?.hoursAhead,
    });

    if (deps.whatsappProvider instanceof MockWhatsAppProvider) {
      for (const item of report.sentMessages) {
        deps.whatsappProvider.consumeOutbox(item.phone);
      }
    }

    return reply.status(200).send(report);
  });
}
