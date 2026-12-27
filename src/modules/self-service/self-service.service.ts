import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  classifyAppointmentDbConflict,
  getAppointmentConflictMessage,
  ROOM_CONFLICT_MESSAGE,
} from '../../lib/db-conflicts';
import { formatFullDatePtBr, formatTimePtBr, parseLocalDateTime } from '../../lib/date';
import { AppointmentConfirmationEmailService } from '../../providers/email/appointment-confirmation-email';
import { ClinicService } from '../clinic/clinic.service';
import { resolveProfessionalDisplayName } from '../profile/professional-identity';
import { SchedulingService } from '../scheduling/scheduling.service';
import {
  buildPatientSelfServiceUrl,
  hashAppointmentActionToken,
  revokeAppointmentActionTokens,
} from './appointment-action-token';

export class SelfServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = 'SelfServiceError';
  }
}

export interface PublicAppointmentActionView {
  patientFirstName: string;
  professionalName: string;
  professionalCrp: string | null;
  professionalTimezone: string;
  startsAt: string;
  endsAt: string;
  dateIso: string;
  dateLabel: string;
  timeLabel: string;
  endTimeLabel: string;
  durationMinutes: number;
  modality: AppointmentModality;
  clinicAddress: string | null;
  status: AppointmentStatus;
  presenceConfirmedAt: string | null;
  meetingUrl: string | null;
  minNoticeHours: number;
  canConfirmPresence: boolean;
  canCancelOrReschedule: boolean;
  noticeBlockedMessage: string | null;
}

export function resolveMinNoticeHours(professional: {
  minAdvanceHours?: number | null;
}): number {
  return Math.max(24, Number(professional.minAdvanceHours ?? 0));
}

function getFirstName(fullName: string | null | undefined): string {
  const clean = (fullName ?? '').trim();
  if (!clean) return 'Paciente';
  return clean.split(/\s+/)[0] || 'Paciente';
}

export class SelfServiceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly schedulingService: SchedulingService,
    private readonly confirmationEmailService?: AppointmentConfirmationEmailService,
    private readonly clinicService?: ClinicService,
    private readonly appBaseUrl = 'https://vernapsi.com.br',
  ) {}

  private async resolveActiveToken(rawToken: string, now = new Date()) {
    const clean = rawToken.trim();
    if (!clean || clean.length < 16 || clean.length > 160) {
      throw new SelfServiceError('Link de atendimento não encontrado.', 404);
    }
    const tokenHash = hashAppointmentActionToken(clean);
    const record = await this.prisma.appointmentActionToken.findUnique({
      where: { tokenHash },
      include: {
        appointment: {
          include: {
            professional: true,
            patient: true,
          },
        },
      },
    });
    if (!record || !record.appointment) {
      throw new SelfServiceError('Link de atendimento não encontrado.', 404);
    }
    if (record.revokedAt) {
      throw new SelfServiceError(
        'Este link foi encerrado ou já não está mais disponível.',
        410,
      );
    }
    if (record.expiresAt.getTime() < now.getTime()) {
      throw new SelfServiceError(
        'Este link expirou porque o horário do atendimento já passou.',
        410,
      );
    }
    const appt = record.appointment;
    if (
      appt.status === AppointmentStatus.COMPLETED ||
      appt.status === AppointmentStatus.NO_SHOW
    ) {
      throw new SelfServiceError(
        'Este atendimento já foi encerrado.',
        410,
      );
    }
    return { record, appointment: appt, professional: appt.professional };
  }

  private buildPublicView(
    appointment: any,
    professional: any,
    now: Date,
  ): PublicAppointmentActionView {
    const tz = professional.timezone || 'America/Sao_Paulo';
    const startDt = DateTime.fromJSDate(appointment.startsAt, { zone: tz });
    const durationMinutes = Math.max(
      15,
      Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000),
    );
    const minNoticeHours = resolveMinNoticeHours(professional);
    const isConfirmed = appointment.status === AppointmentStatus.CONFIRMED;
    const msUntilStart = appointment.startsAt.getTime() - now.getTime();
    const meetsNotice = msUntilStart >= minNoticeHours * 3600_000;
    const canCancelOrReschedule = isConfirmed && meetsNotice;
    const noticeBlockedMessage =
      isConfirmed && !meetsNotice
        ? `Alterações online estão disponíveis até ${minNoticeHours} horas antes do horário marcado. Entre em contato diretamente com o profissional.`
        : null;

    return {
      patientFirstName: getFirstName(appointment.patient?.name),
      professionalName: resolveProfessionalDisplayName(professional),
      professionalCrp: professional.crp?.trim() || null,
      professionalTimezone: tz,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      dateIso: startDt.toISODate()!,
      dateLabel: formatFullDatePtBr(appointment.startsAt, tz),
      timeLabel: formatTimePtBr(appointment.startsAt, tz),
      endTimeLabel: formatTimePtBr(appointment.endsAt, tz),
      durationMinutes,
      modality: appointment.modality,
      clinicAddress:
        appointment.modality === AppointmentModality.IN_PERSON
          ? (professional.clinicAddress?.trim() || null)
          : null,
      status: appointment.status,
      presenceConfirmedAt: appointment.presenceConfirmedAt
        ? appointment.presenceConfirmedAt.toISOString()
        : null,
      meetingUrl:
        appointment.modality === AppointmentModality.ONLINE &&
        appointment.status === AppointmentStatus.CONFIRMED
          ? (appointment.meetingUrl ?? null)
          : null,
      minNoticeHours,
      canConfirmPresence: isConfirmed && msUntilStart > 0,
      canCancelOrReschedule,
      noticeBlockedMessage,
    };
  }

  async getPublicAppointmentByToken(
    rawToken: string,
    now = new Date(),
  ): Promise<PublicAppointmentActionView> {
    const { appointment, professional } = await this.resolveActiveToken(rawToken, now);
    return this.buildPublicView(appointment, professional, now);
  }

  async confirmPresence(
    rawToken: string,
    now = new Date(),
  ): Promise<PublicAppointmentActionView> {
    const { record, appointment, professional } = await this.resolveActiveToken(
      rawToken,
      now,
    );
    if (appointment.status !== AppointmentStatus.CONFIRMED) {
      throw new SelfServiceError(
        'Apenas consultas confirmadas podem ter presença confirmada.',
        409,
      );
    }

    const nextConfirmedAt = appointment.presenceConfirmedAt ?? now;
    if (!appointment.presenceConfirmedAt) {
      await this.prisma.appointment.updateMany({
        where: {
          id: appointment.id,
          status: AppointmentStatus.CONFIRMED,
          presenceConfirmedAt: null,
        },
        data: { presenceConfirmedAt: nextConfirmedAt },
      });
    }
    if (typeof this.prisma.appointmentActionToken?.updateMany === 'function') {
      await this.prisma.appointmentActionToken
        .updateMany({
          where: { id: record.id },
          data: { lastUsedAt: now },
        })
        .catch(() => undefined);
    }

    return this.buildPublicView(
      { ...appointment, presenceConfirmedAt: nextConfirmedAt },
      professional,
      now,
    );
  }

  async cancelAppointment(
    rawToken: string,
    now = new Date(),
  ): Promise<PublicAppointmentActionView> {
    const { appointment, professional } = await this.resolveActiveToken(rawToken, now);
    if (appointment.status !== AppointmentStatus.CONFIRMED) {
      throw new SelfServiceError(
        'Este atendimento não está mais disponível para cancelamento.',
        409,
      );
    }
    const minNoticeHours = resolveMinNoticeHours(professional);
    if (appointment.startsAt.getTime() - now.getTime() < minNoticeHours * 3600_000) {
      throw new SelfServiceError(
        `O cancelamento online está disponível até ${minNoticeHours} horas antes do atendimento. Entre em contato diretamente com o profissional.`,
        409,
      );
    }

    const runCancelTx = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointment.id}::uuid FOR UPDATE`;
      }
      const locked = await tx.appointment.findFirst({
        where: { id: appointment.id },
        select: { id: true, status: true },
      });
      if (!locked || locked.status !== AppointmentStatus.CONFIRMED) {
        throw new SelfServiceError(
          'Este atendimento já foi alterado ou cancelado.',
          409,
        );
      }
      await tx.appointment.update({
        where: { id: appointment.id },
        data: {
          status: AppointmentStatus.CANCELLED,
          cancelledAt: now,
        },
      });
      await revokeAppointmentActionTokens(tx, appointment.id, now);
    };

    if (typeof (this.prisma as any).$transaction === 'function') {
      await (this.prisma as any).$transaction(runCancelTx);
    } else {
      await runCancelTx(this.prisma);
    }

    // Best-effort Google Calendar removal via outbox (non-blocking)
    if (
      appointment.googleEventId &&
      professional.googleCalendarConnected &&
      typeof this.schedulingService.enqueueGoogleSyncForAppointment === 'function'
    ) {
      await this.schedulingService
        .enqueueGoogleSyncForAppointment({
          professional,
          appointmentId: appointment.id,
          action: 'google_delete',
          googleEventId: appointment.googleEventId,
        })
        .catch(() => undefined);
    }

    // Count compatible waiting list patients without leaking any names in email
    let waitingListMatchCount = 0;
    if (typeof this.prisma.patient?.count === 'function') {
      waitingListMatchCount = await this.prisma.patient
        .count({
          where: {
            professionalId: professional.id,
            waitingList: true,
            status: 'ACTIVE',
            OR: [
              { preferredModality: null },
              { preferredModality: appointment.modality },
            ],
          },
        })
        .catch(() => 0);
    }

    const profEmail = professional.publicEmail?.trim() || professional.email?.trim() || null;
    if (this.confirmationEmailService && profEmail) {
      await this.confirmationEmailService
        .sendPatientSelfCancelledAlertToProfessional({
          professionalId: professional.id,
          appointmentId: appointment.id,
          professionalName: resolveProfessionalDisplayName(professional),
          professionalEmail: profEmail,
          patientName: appointment.patient?.name ?? 'Paciente',
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
          timezone: professional.timezone,
          modality: appointment.modality,
          waitingListMatchCount,
          appBaseUrl: this.appBaseUrl,
        })
        .catch(() => undefined);
    }

    return this.buildPublicView(
      { ...appointment, status: AppointmentStatus.CANCELLED, cancelledAt: now },
      professional,
      now,
    );
  }

  async getRescheduleAvailability(
    rawToken: string,
    dateIso?: string,
    now = new Date(),
  ) {
    const { appointment, professional } = await this.resolveActiveToken(rawToken, now);
    if (appointment.status !== AppointmentStatus.CONFIRMED) {
      throw new SelfServiceError(
        'Este atendimento não está disponível para remarcação.',
        409,
      );
    }
    const minNoticeHours = resolveMinNoticeHours(professional);
    if (appointment.startsAt.getTime() - now.getTime() < minNoticeHours * 3600_000) {
      throw new SelfServiceError(
        `A remarcação online está disponível até ${minNoticeHours} horas antes do atendimento. Entre em contato diretamente com o profissional.`,
        409,
      );
    }

    const tz = professional.timezone || 'America/Sao_Paulo';
    if (!dateIso) {
      const days = await this.schedulingService.getAvailableDays(
        professional,
        professional.bookingWindowDays || 30,
        now,
      );
      return {
        timezone: tz,
        minNoticeHours,
        days: days.map((d) => ({
          dateIso: d.dateIso,
          label: d.label,
          slotsCount: d.slotsCount,
        })),
      };
    }

    const slots = await this.schedulingService.getAvailableSlots(
      professional,
      dateIso,
      now,
    );
    const filteredSlots: Array<{ startsAt: string; endsAt: string; time: string; endTime: string; label: string }> = [];
    for (const slot of slots) {
      if (slot.startsAt.getTime() - now.getTime() < minNoticeHours * 3600_000) {
        continue;
      }
      if (
        appointment.modality === AppointmentModality.IN_PERSON &&
        appointment.roomId &&
        this.clinicService &&
        typeof (this.clinicService as any).isRoomAvailable === 'function'
      ) {
        const available = await (this.clinicService as any).isRoomAvailable({
          roomId: appointment.roomId,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          excludeAppointmentId: appointment.id,
        });
        if (!available) continue;
      }
      filteredSlots.push({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        time: formatTimePtBr(slot.startsAt, tz),
        endTime: formatTimePtBr(slot.endsAt, tz),
        label: slot.label,
      });
    }

    return {
      timezone: tz,
      dateIso,
      minNoticeHours,
      slots: filteredSlots,
    };
  }

  async rescheduleAppointment(
    rawToken: string,
    input: { date: string; time: string },
    now = new Date(),
  ): Promise<PublicAppointmentActionView> {
    const { record, appointment, professional } = await this.resolveActiveToken(
      rawToken,
      now,
    );
    if (appointment.status !== AppointmentStatus.CONFIRMED) {
      throw new SelfServiceError(
        'Este atendimento não está disponível para remarcação.',
        409,
      );
    }
    const minNoticeHours = resolveMinNoticeHours(professional);
    if (appointment.startsAt.getTime() - now.getTime() < minNoticeHours * 3600_000) {
      throw new SelfServiceError(
        `A remarcação online está disponível até ${minNoticeHours} horas antes do atendimento. Entre em contato diretamente com o profissional.`,
        409,
      );
    }

    const tz = professional.timezone || 'America/Sao_Paulo';
    const startDt = parseLocalDateTime(input.date, input.time, tz);
    if (!startDt.isValid) {
      throw new SelfServiceError('Data ou horário inválido.', 400);
    }
    const durationMinutes = Math.max(
      15,
      Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60_000),
    );
    const newStartsAt = startDt.toJSDate();
    const newEndsAt = startDt.plus({ minutes: durationMinutes }).toJSDate();

    if (newStartsAt.getTime() - now.getTime() < minNoticeHours * 3600_000) {
      throw new SelfServiceError(
        `Escolha um horário com pelo menos ${minNoticeHours} horas de antecedência.`,
        409,
      );
    }

    const previousStartsAt = appointment.startsAt;
    const previousEndsAt = appointment.endsAt;

    const runRescheduleTx = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM professionals WHERE id = ${professional.id}::uuid FOR UPDATE`;
      }
      if (appointment.roomId && typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM clinic_rooms WHERE id = ${appointment.roomId}::uuid FOR UPDATE`;
      }

      const profClash = await tx.appointment.findFirst({
        where: {
          professionalId: professional.id,
          id: { not: appointment.id },
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: newStartsAt },
          startsAt: { lt: newEndsAt },
        },
        select: { id: true },
      });
      if (profClash) {
        throw new SelfServiceError(
          'Este horário acabou de ser ocupado. Escolha outro horário disponível.',
          409,
        );
      }

      if (appointment.roomId) {
        let turnaroundMinutes = 0;
        if (appointment.clinicId && typeof tx.clinic?.findUnique === 'function') {
          const clinicRow = await tx.clinic.findUnique({
            where: { id: appointment.clinicId },
            select: { turnaroundMinutes: true },
          });
          turnaroundMinutes = Math.max(0, clinicRow?.turnaroundMinutes ?? 0);
        }
        const turnaroundMs = turnaroundMinutes * 60_000;
        const roomClash = await tx.appointment.findFirst({
          where: {
            roomId: appointment.roomId,
            id: { not: appointment.id },
            status: {
              in: [
                AppointmentStatus.PENDING,
                AppointmentStatus.CONFIRMED,
                AppointmentStatus.COMPLETED,
              ],
            },
            endsAt: { gt: new Date(newStartsAt.getTime() - turnaroundMs) },
            startsAt: { lt: new Date(newEndsAt.getTime() + turnaroundMs) },
          },
          select: { id: true },
        });
        if (roomClash) {
          throw new SelfServiceError(ROOM_CONFLICT_MESSAGE, 409);
        }
      }

      let updated: any;
      try {
        updated = await tx.appointment.update({
          where: { id: appointment.id },
          data: {
            startsAt: newStartsAt,
            endsAt: newEndsAt,
            presenceConfirmedAt: null,
            reminderSentAt: null,
            googleConflictType: null,
            googleConflictStartsAt: null,
            googleConflictEndsAt: null,
            googleConflictDetectedAt: null,
          },
          include: { patient: true },
        });
      } catch (err) {
        const kind = classifyAppointmentDbConflict(err);
        if (kind) {
          throw new SelfServiceError(getAppointmentConflictMessage(kind), 409);
        }
        throw err;
      }

      // Clear old reminder logs so the appointment receives fresh reminders for its new slot
      if (typeof tx.appointmentReminderLog?.deleteMany === 'function') {
        await tx.appointmentReminderLog.deleteMany({
          where: { appointmentId: appointment.id },
        });
      }
      if (typeof tx.appointmentActionToken?.updateMany === 'function') {
        await tx.appointmentActionToken.updateMany({
          where: { id: record.id },
          data: { expiresAt: newEndsAt, lastUsedAt: now },
        });
      }

      return updated;
    };

    const updatedAppt =
      typeof (this.prisma as any).$transaction === 'function'
        ? await (this.prisma as any).$transaction(runRescheduleTx)
        : await runRescheduleTx(this.prisma);

    if (
      professional.googleCalendarConnected &&
      typeof this.schedulingService.enqueueGoogleSyncForAppointment === 'function'
    ) {
      const action = appointment.googleEventId ? 'google_update' : 'google_create';
      await this.schedulingService
        .enqueueGoogleSyncForAppointment({
          professional,
          appointmentId: appointment.id,
          action,
          googleEventId: appointment.googleEventId,
        })
        .catch(() => undefined);
    }

    if (this.confirmationEmailService) {
      const profEmail = professional.publicEmail?.trim() || professional.email?.trim() || null;
      await this.confirmationEmailService
        .sendPatientSelfRescheduledAlerts({
          professionalId: professional.id,
          appointmentId: appointment.id,
          professionalName: resolveProfessionalDisplayName(professional),
          professionalCrp: professional.crp,
          professionalEmail: profEmail,
          patientName: appointment.patient?.name ?? 'Paciente',
          patientEmail: appointment.patient?.email ?? null,
          previousStartsAt,
          previousEndsAt,
          startsAt: newStartsAt,
          endsAt: newEndsAt,
          timezone: tz,
          modality: appointment.modality,
          clinicAddress: professional.clinicAddress ?? null,
          meetingUrl: appointment.meetingUrl ?? null,
          manageUrl: buildPatientSelfServiceUrl(this.appBaseUrl, rawToken),
          appBaseUrl: this.appBaseUrl,
        })
        .catch(() => undefined);
    }

    return this.buildPublicView(updatedAppt, professional, now);
  }
}
