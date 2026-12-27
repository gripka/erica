import { ChatState, Prisma, PrismaClient } from '@prisma/client';
import { formatDateTimePtBr } from '../../lib/date';
import {
  IntegrationOutboxService,
  OutboxJobRow,
  PermanentOutboxError,
  sanitizeOutboxError,
} from '../../lib/integration-outbox';
import { maskEmail, maskPhone } from '../../lib/phone';
import { buildAppointmentReminderEmailContent } from '../../providers/email/appointment-confirmation-email';
import { EmailProvider } from '../../providers/email/email.provider';
import { WhatsAppProvider } from '../../providers/whatsapp/whatsapp.provider';
import { BotMessages } from '../bot/bot.messages';
import { ChatSessionContext } from '../bot/bot.types';
import { resolveProfessionalDisplayName } from '../profile/professional-identity';
import {
  buildPatientSelfServiceUrl,
  issueAppointmentActionToken,
} from '../self-service/appointment-action-token';

export type ReminderWindowKey = '24H' | '2H';

export interface ReminderSentItem {
  appointmentId: string;
  phone: string;
  message: string;
  channel?: 'WHATSAPP' | 'EMAIL';
  windowKey?: ReminderWindowKey;
}

export interface ReminderRunReport {
  checked: number;
  sent: number;
  skipped: number;
  errors: number;
  emailQueued: number;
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

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  return (error as { code?: unknown }).code === 'P2002';
}

export class ReminderService {
  private readonly hoursBefore: number;
  private readonly logger: ReminderLogger;
  private readonly outbox?: IntegrationOutboxService;
  private readonly emailProvider?: EmailProvider;
  private readonly appBaseUrl: string;
  private readonly enableEmail: boolean;
  private readonly enableWhatsapp: boolean;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly whatsappProvider: WhatsAppProvider,
    options: {
      hoursBefore?: number;
      logger?: ReminderLogger;
      outbox?: IntegrationOutboxService;
      emailProvider?: EmailProvider;
      appBaseUrl?: string;
      enableEmail?: boolean;
      enableWhatsapp?: boolean;
    } = {},
  ) {
    this.hoursBefore = options.hoursBefore ?? 24;
    this.logger = options.logger ?? defaultLogger;
    this.outbox = options.outbox;
    this.emailProvider = options.emailProvider;
    this.appBaseUrl = options.appBaseUrl ?? 'https://vernapsi.com.br';
    this.enableEmail =
      options.enableEmail !== undefined
        ? options.enableEmail
        : Boolean(options.emailProvider && options.emailProvider.name !== 'disabled');
    this.enableWhatsapp =
      options.enableWhatsapp !== undefined ? options.enableWhatsapp : true;
  }

  private async runEmailReminders(
    now: Date,
    report: ReminderRunReport,
  ): Promise<void> {
    if (!this.enableEmail || !this.emailProvider) {
      return;
    }
    const logDelegate = (this.prisma as unknown as {
      appointmentReminderLog?: {
        create?: (args: unknown) => Promise<{ id: string }>;
        findUnique?: (args: unknown) => Promise<{ id: string; status: string } | null>;
      };
    }).appointmentReminderLog;
    if (typeof logDelegate?.create !== 'function') {
      return;
    }

    const nowMs = now.getTime();
    const windows: Array<{ key: ReminderWindowKey; gt: Date; lte: Date }> = [
      {
        key: '24H',
        gt: new Date(nowMs + 2 * 60 * 60_000),
        lte: new Date(nowMs + Math.max(3, this.hoursBefore) * 60 * 60_000),
      },
      {
        key: '2H',
        gt: now,
        lte: new Date(nowMs + 2 * 60 * 60_000),
      },
    ];

    for (const win of windows) {
      const candidates = await this.prisma.appointment.findMany({
        where: {
          status: 'CONFIRMED',
          startsAt: {
            gt: win.gt,
            lte: win.lte,
          },
          professional: {
            isActive: true,
          },
          patient: {
            sendReminders: true,
            email: { not: null },
          },
        },
        include: {
          professional: true,
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
      });

      report.checked += candidates.length;

      for (const appt of candidates) {
        if (!appt.patientId || !appt.patient) {
          report.skipped += 1;
          continue;
        }
        const email = appt.patient.email?.trim() || '';
        if (!email || !email.includes('@')) {
          report.skipped += 1;
          continue;
        }
        if (appt.patient.sendReminders === false) {
          report.skipped += 1;
          continue;
        }

        let logRowId: string;
        try {
          const created = await logDelegate.create({
            data: {
              appointmentId: appt.id,
              professionalId: appt.professionalId,
              channel: 'EMAIL',
              windowKey: win.key,
              status: 'QUEUED',
            },
          });
          logRowId = created.id;
        } catch (err) {
          if (isUniqueConstraintError(err)) {
            report.skipped += 1;
            continue;
          }
          report.errors += 1;
          continue;
        }

        // Enqueue WITHOUT rawToken or PII — rawToken is generated strictly inside worker memory.
        if (this.outbox?.isAvailable()) {
          const enq = await this.outbox.enqueueAndAttemptOnce({
            kind: 'EMAIL_SEND',
            action: 'APPOINTMENT_REMINDER_EMAIL',
            professionalId: appt.professionalId,
            appointmentId: appt.id,
            dedupeKey: `reminder:email:${appt.id}:${win.key}`,
            payload: {
              appointmentId: appt.id,
              reminderLogId: logRowId,
              windowKey: win.key,
            },
          });
          if (enq.queued) {
            report.emailQueued += 1;
            if (enq.succeeded) {
              report.sent += 1;
            }
            continue;
          }
        }

        try {
          await this.deliverReminderEmail({
            appointmentId: appt.id,
            reminderLogId: logRowId,
            windowKey: win.key,
            now,
          });
          report.emailQueued += 1;
          report.sent += 1;
        } catch (err) {
          report.errors += 1;
          this.logger.error(
            {
              appointmentId: appt.id,
              windowKey: win.key,
              email: maskEmail(email),
              err: sanitizeOutboxError(err),
            },
            'Falha ao enviar lembrete por e-mail',
          );
        }
      }
    }
  }

  private async updateReminderLog(
    reminderLogId: string,
    data: { status: 'SENT' | 'FAILED' | 'SKIPPED'; sentAt?: Date | null; errorCode?: string | null },
  ): Promise<void> {
    const logDelegate = (this.prisma as unknown as {
      appointmentReminderLog?: {
        updateMany?: (args: unknown) => Promise<unknown>;
      };
    }).appointmentReminderLog;
    if (typeof logDelegate?.updateMany !== 'function') {
      return;
    }
    await logDelegate
      .updateMany({
        where: { id: reminderLogId },
        data: {
          status: data.status,
          ...(data.sentAt !== undefined ? { sentAt: data.sentAt } : {}),
          ...(data.errorCode !== undefined
            ? { errorCode: data.errorCode ? data.errorCode.slice(0, 120) : null }
            : {}),
        },
      })
      .catch(() => undefined);
  }

  async processReminderEmailOutboxJob(job: OutboxJobRow): Promise<void> {
    const appointmentId = String(job.appointmentId ?? job.payload.appointmentId ?? '');
    const reminderLogId = String(job.payload.reminderLogId ?? '');
    const rawWindow = String(job.payload.windowKey ?? '24H');
    const windowKey: ReminderWindowKey = rawWindow === '2H' ? '2H' : '24H';

    if (!appointmentId || !reminderLogId) {
      throw new PermanentOutboxError('missing_reminder_payload');
    }
    await this.deliverReminderEmail({
      appointmentId,
      reminderLogId,
      windowKey,
    });
  }

  private async deliverReminderEmail(params: {
    appointmentId: string;
    reminderLogId: string;
    windowKey: ReminderWindowKey;
    now?: Date;
  }): Promise<void> {
    const now = params.now ?? new Date();
    if (!this.emailProvider) {
      await this.updateReminderLog(params.reminderLogId, {
        status: 'SKIPPED',
        errorCode: 'email_provider_missing',
      });
      throw new PermanentOutboxError('email_provider_missing');
    }

    const appt = await this.prisma.appointment.findFirst({
      where: { id: params.appointmentId },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (
      !appt ||
      !appt.patientId ||
      !appt.patient ||
      appt.status !== 'CONFIRMED' ||
      appt.startsAt.getTime() <= now.getTime() ||
      appt.patient.sendReminders === false ||
      !appt.patient.email?.trim()
    ) {
      await this.updateReminderLog(params.reminderLogId, {
        status: 'SKIPPED',
        errorCode: !appt
          ? 'appointment_missing'
          : !appt.patientId || !appt.patient
            ? 'patient_unlinked'
            : appt.status !== 'CONFIRMED'
              ? 'appointment_not_confirmed'
              : appt.patient.sendReminders === false
                ? 'reminders_disabled'
                : 'patient_without_email',
      });
      return;
    }

    const issued = await issueAppointmentActionToken(
      this.prisma,
      appt.id,
      appt.endsAt,
    );
    const manageUrl = issued
      ? buildPatientSelfServiceUrl(this.appBaseUrl, issued.rawToken)
      : `${this.appBaseUrl.replace(/\/+$/, '')}/agendar/${encodeURIComponent(appt.professional.slug)}`;

    const profName = resolveProfessionalDisplayName(appt.professional);
    const content = buildAppointmentReminderEmailContent({
      professionalId: appt.professionalId,
      appointmentId: appt.id,
      professionalName: profName,
      professionalCrp: appt.professional.crp,
      professionalEmail: appt.professional.publicEmail ?? null,
      clinicAddress: appt.professional.clinicAddress ?? null,
      patientName: appt.patient.name ?? 'Paciente',
      patientEmail: appt.patient.email.trim(),
      startsAt: appt.startsAt,
      endsAt: appt.endsAt,
      timezone: appt.professional.timezone,
      modality: appt.modality,
      meetingUrl: appt.meetingUrl,
      windowKey: params.windowKey,
      manageUrl,
      appBaseUrl: this.appBaseUrl,
    });

    try {
      const result = await this.emailProvider.sendEmail({
        to: appt.patient.email.trim(),
        replyTo: appt.professional.publicEmail?.trim() || undefined,
        fromName: profName || undefined,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });

      if (!result.sent && this.emailProvider.name !== 'disabled' && result.skippedReason !== 'disabled') {
        const code = sanitizeOutboxError(result.skippedReason || 'email_not_sent').slice(0, 120);
        await this.updateReminderLog(params.reminderLogId, {
          status: 'FAILED',
          errorCode: code,
        });
        throw new Error(code);
      }

      if (!result.sent) {
        await this.updateReminderLog(params.reminderLogId, {
          status: 'SKIPPED',
          errorCode: 'provider_disabled',
        });
        return;
      }

      const sentAt = new Date();
      await this.updateReminderLog(params.reminderLogId, {
        status: 'SENT',
        sentAt,
        errorCode: null,
      });
      await this.prisma.appointment
        .updateMany({
          where: { id: appt.id, reminderSentAt: null },
          data: { reminderSentAt: sentAt },
        })
        .catch(() => undefined);

      this.logger.info(
        {
          appointmentId: appt.id,
          professionalSlug: appt.professional.slug,
          channel: 'EMAIL',
          windowKey: params.windowKey,
          email: maskEmail(appt.patient.email),
        },
        'Lembrete por e-mail enviado',
      );
    } catch (err) {
      const code = sanitizeOutboxError(err).slice(0, 120);
      await this.updateReminderLog(params.reminderLogId, {
        status: 'FAILED',
        errorCode: code,
      });
      throw err;
    }
  }

  async runOnce(params?: {
    now?: Date;
    hoursAhead?: number;
  }): Promise<ReminderRunReport> {
    const now = params?.now ?? new Date();
    const hoursAhead = params?.hoursAhead ?? this.hoursBefore;
    const windowEnd = new Date(now.getTime() + hoursAhead * 60 * 60_000);

    const report: ReminderRunReport = {
      checked: 0,
      sent: 0,
      skipped: 0,
      errors: 0,
      emailQueued: 0,
      sentMessages: [],
    };

    if (this.enableEmail) {
      await this.runEmailReminders(now, report);
    }

    if (!this.enableWhatsapp) {
      return report;
    }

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
        patient: {
          sendReminders: true,
        },
      },
      include: {
        professional: true,
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    report.checked += candidates.length;

    for (const appt of candidates) {
      if (!appt.patientId || !appt.patient) {
        report.skipped += 1;
        continue;
      }
      if (appt.patient.sendReminders === false) {
        report.skipped += 1;
        continue;
      }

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
        channel: 'WHATSAPP',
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
