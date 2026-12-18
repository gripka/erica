import { ChatState, Prisma, PrismaClient } from '@prisma/client';
import { formatDateTimePtBr } from '../../lib/date';
import { maskPhone } from '../../lib/phone';
import { WhatsAppProvider } from '../../providers/whatsapp/whatsapp.provider';
import { BotMessages } from '../bot/bot.messages';
import { resolveProfessionalDisplayName } from '../profile/professional-identity';
import { ChatSessionContext } from '../bot/bot.types';

export interface ReminderSentItem {
  appointmentId: string;
  phone: string;
  message: string;
}

export interface ReminderRunReport {
  checked: number;
  sent: number;
  skipped: number;
  errors: number;
  sentMessages: ReminderSentItem[];
}

export interface ReminderLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

const defaultLogger: ReminderLogger = {
  info(obj, msg) {
    console.log(JSON.stringify({ level: 'info', msg, ...obj }));
  },
  error(obj, msg) {
    console.error(JSON.stringify({ level: 'error', msg, ...obj }));
  },
};

export class ReminderService {
  private readonly hoursBefore: number;
  private readonly logger: ReminderLogger;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly whatsappProvider: WhatsAppProvider,
    options: { hoursBefore?: number; logger?: ReminderLogger } = {},
  ) {
    this.hoursBefore = options.hoursBefore ?? 24;
    this.logger = options.logger ?? defaultLogger;
  }

  async runOnce(params?: {
    now?: Date;
    hoursAhead?: number;
  }): Promise<ReminderRunReport> {
    const now = params?.now ?? new Date();
    const hoursAhead = params?.hoursAhead ?? this.hoursBefore;
    const windowEnd = new Date(now.getTime() + hoursAhead * 60 * 60_000);

    const candidates = await this.prisma.appointment.findMany({
      where: {
        status: 'CONFIRMED',
        reminderSentAt: null,
        startsAt: {
          gt: now,
          lte: windowEnd,
        },
        professional: {
          isActive: true,
        },
      },
      include: {
        professional: true,
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    const report: ReminderRunReport = {
      checked: candidates.length,
      sent: 0,
      skipped: 0,
      errors: 0,
      sentMessages: [],
    };

    for (const appt of candidates) {
      // Atomic conditional claim prevents duplicate reminders across restarts or concurrent runs
      const claimed = await this.prisma.appointment.updateMany({
        where: {
          id: appt.id,
          status: 'CONFIRMED',
          reminderSentAt: null,
        },
        data: {
          reminderSentAt: now,
        },
      });

      if (claimed.count === 0) {
        report.skipped += 1;
        continue;
      }

      const dateTimeLabel = formatDateTimePtBr(
        appt.startsAt,
        appt.professional.timezone,
      );
      const message = BotMessages.appointmentReminder({
        patientName: appt.patient.name,
        professionalName: resolveProfessionalDisplayName(appt.professional),
        dateTimeLabel,
      });

      try {
        await this.whatsappProvider.sendText(appt.patient.phone, message, {
          instance: appt.professional.whatsappInstance ?? undefined,
        });
      } catch (error) {
        // Revert claim if WhatsApp delivery failed so it can be retried in the next cycle
        await this.prisma.appointment
          .updateMany({
            where: {
              id: appt.id,
              reminderSentAt: now,
            },
            data: {
              reminderSentAt: null,
            },
          })
          .catch(() => undefined);

        report.errors += 1;
        this.logger.error(
          {
            appointmentId: appt.id,
            phone: maskPhone(appt.patient.phone),
            err: error instanceof Error ? error.message : String(error),
          },
          'Falha ao enviar lembrete de consulta',
        );
        continue;
      }

      // Attach reminder context to chat_session if no active non-expired conversation is in progress
      const existingSession = await this.prisma.chatSession.findUnique({
        where: {
          professionalId_phone: {
            professionalId: appt.professionalId,
            phone: appt.patient.phone,
          },
        },
      });

      const canAttachSession =
        !existingSession ||
        existingSession.state === ChatState.IDLE ||
        existingSession.expiresAt.getTime() < now.getTime();

      if (canAttachSession) {
        const context: ChatSessionContext = {
          reminderAppointment: {
            id: appt.id,
            startsAtIso: appt.startsAt.toISOString(),
            label: dateTimeLabel,
          },
        };

        await this.prisma.chatSession.upsert({
          where: {
            professionalId_phone: {
              professionalId: appt.professionalId,
              phone: appt.patient.phone,
            },
          },
          update: {
            state: ChatState.AWAITING_REMINDER_RESPONSE,
            context: context as Prisma.InputJsonValue,
            expiresAt: appt.startsAt,
          },
          create: {
            professionalId: appt.professionalId,
            phone: appt.patient.phone,
            state: ChatState.AWAITING_REMINDER_RESPONSE,
            context: context as Prisma.InputJsonValue,
            expiresAt: appt.startsAt,
          },
        });
      }

      report.sent += 1;
      report.sentMessages.push({
        appointmentId: appt.id,
        phone: appt.patient.phone,
        message,
      });

      this.logger.info(
        {
          appointmentId: appt.id,
          professionalSlug: appt.professional.slug,
          phone: maskPhone(appt.patient.phone),
        },
        'Lembrete 24h enviado',
      );
    }

    return report;
  }
}
