import { ChatState, Prisma, PrismaClient, Professional } from '@prisma/client';
import { CHAT_SESSION_TTL_MINUTES } from '../../config/constants';
import { normalizePhone } from '../../lib/phone';
import { WhatsAppProvider } from '../../providers/whatsapp/whatsapp.provider';
import { SchedulingService } from '../scheduling/scheduling.service';
import { BotStateMachine } from './bot.state-machine';
import { ChatSessionContext } from './bot.types';

export interface HandleIncomingMessageResult {
  reply: string;
  sessionState: ChatState;
  expiresAt: Date;
}

export class BotService {
  private readonly stateMachine: BotStateMachine;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly scheduling: SchedulingService,
    private readonly whatsappProvider: WhatsAppProvider,
  ) {
    this.stateMachine = new BotStateMachine(scheduling);
  }

  async handleIncomingMessage(params: {
    professional: Professional;
    phone: string;
    messageText: string;
    now?: Date;
  }): Promise<HandleIncomingMessageResult> {
    const now = params.now ?? new Date();
    const phone = normalizePhone(params.phone);
    if (!phone) {
      throw new Error('Telefone inválido para atendimento no bot.');
    }

    const patient = await this.scheduling.findOrCreatePatient(
      params.professional.id,
      phone,
    );

    const existingSession = await this.prisma.chatSession.findUnique({
      where: {
        professionalId_phone: {
          professionalId: params.professional.id,
          phone,
        },
      },
    });

    const isSessionExpired = existingSession
      ? existingSession.expiresAt.getTime() < now.getTime()
      : false;

    const currentState = existingSession?.state ?? ChatState.IDLE;
    const currentContext =
      existingSession &&
      existingSession.context &&
      typeof existingSession.context === 'object' &&
      !Array.isArray(existingSession.context)
        ? (existingSession.context as ChatSessionContext)
        : {};

    const transition = await this.stateMachine.handleInput({
      professional: params.professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired,
      messageText: params.messageText,
      now,
    });

    const nextExpiresAt = new Date(
      now.getTime() + CHAT_SESSION_TTL_MINUTES * 60_000,
    );

    await this.prisma.chatSession.upsert({
      where: {
        professionalId_phone: {
          professionalId: params.professional.id,
          phone,
        },
      },
      update: {
        state: transition.nextState,
        context: transition.nextContext as Prisma.InputJsonValue,
        expiresAt: nextExpiresAt,
      },
      create: {
        professionalId: params.professional.id,
        phone,
        state: transition.nextState,
        context: transition.nextContext as Prisma.InputJsonValue,
        expiresAt: nextExpiresAt,
      },
    });

    await this.whatsappProvider.sendText(phone, transition.reply, {
      instance: params.professional.whatsappInstance ?? undefined,
    });

    return {
      reply: transition.reply,
      sessionState: transition.nextState,
      expiresAt: nextExpiresAt,
    };
  }
}
