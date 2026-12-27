import { AppointmentModality, AppointmentStatus, Patient, PrismaClient, Professional } from '@prisma/client';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { normalizePhone } from '../../lib/phone';
import { CalendarProviderFactory } from '../../providers/calendar/calendar.factory';
import { isAccountActive } from '../auth/auth.middleware';
import {
  AvailableDay,
  CreatedCalendarEvent,
  CreateDedicatedGoogleCalendarInput,
  GoogleCalendarListItem,
  GoogleReconcileResult,
  GoogleSyncStatus,
  TimeSlot,
  UpdateGoogleCalendarColorInput,
} from '../../providers/calendar/calendar.provider';

export interface UpcomingAppointmentSummary {
  id: string;
  startsAt: Date;
  endsAt: Date;
}

export class SchedulingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly calendarFactory: CalendarProviderFactory,
  ) {}

  async getProfessionalBySlug(slug: string): Promise<Professional | null> {
    const professional = await this.prisma.professional.findFirst({
      where: { slug, isActive: true },
    });
    if (!professional || !isAccountActive(professional)) {
      return null;
    }
    return professional;
  }

  async getProfessionalByInstance(instance?: string): Promise<Professional | null> {
    if (instance && instance.trim().length > 0) {
      const byInstance = await this.prisma.professional.findFirst({
        where: { whatsappInstance: instance.trim(), isActive: true },
      });
      if (byInstance && isAccountActive(byInstance)) {
        return byInstance;
      }
    }

    // Fallback when only 1 active professional is configured (single-tenant MVP)
    const activeProfessionals = (
      await this.prisma.professional.findMany({
        where: { isActive: true },
        take: 10,
        orderBy: { createdAt: 'asc' },
      })
    ).filter((p) => isAccountActive(p));

    if (activeProfessionals.length === 1) {
      return activeProfessionals[0] ?? null;
    }

    return null;
  }

  async findOrCreatePatient(
    professionalId: string,
    rawPhone: string,
  ): Promise<Patient> {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      throw new Error('Telefone do paciente inválido.');
    }

    return this.prisma.patient.upsert({
      where: {
        professionalId_phone: {
          professionalId,
          phone,
        },
      },
      update: {},
      create: {
        professionalId,
        phone,
      },
    });
  }

  async updatePatientName(patientId: string, name: string): Promise<Patient> {
    return this.prisma.patient.update({
      where: { id: patientId },
      data: { name: name.trim() },
    });
  }

  async upsertPatientContact(
    professionalId: string,
    params: {
      phone: string;
      name: string;
      email?: string | null;
    },
    options?: {
      preserveExisting?: boolean;
      needsReview?: boolean;
    },
  ): Promise<Patient> {
    const phone = normalizePhone(params.phone);
    if (!phone) {
      throw new Error('Telefone do paciente inválido.');
    }

    const trimmedName = params.name.trim();
    const trimmedEmail =
      params.email && params.email.trim().length > 0
        ? params.email.trim().toLowerCase()
        : undefined;

    if (options?.preserveExisting) {
      const existing =
        typeof this.prisma.patient.findUnique === 'function'
          ? await this.prisma.patient.findUnique({
              where: {
                professionalId_phone: {
                  professionalId,
                  phone,
                },
              },
            })
          : null;

      if (existing) {
        const patch: { name?: string; email?: string } = {};
        if (!existing.name?.trim() && trimmedName) {
          patch.name = trimmedName;
        }
        if (!existing.email?.trim() && trimmedEmail !== undefined) {
          patch.email = trimmedEmail;
        }
        if (Object.keys(patch).length === 0) {
          return existing;
        }
        return this.prisma.patient.update({
          where: {
            professionalId_phone: {
              professionalId,
              phone,
            },
          },
          data: patch,
        });
      }

      return this.prisma.patient.upsert({
        where: {
          professionalId_phone: {
            professionalId,
            phone,
          },
        },
        update: {},
        create: {
          professionalId,
          phone,
          name: trimmedName,
          email: trimmedEmail ?? null,
          ...(options.needsReview !== undefined ? { needsReview: options.needsReview } : {}),
        },
      });
    }

    return this.prisma.patient.upsert({
      where: {
        professionalId_phone: {
          professionalId,
          phone,
        },
      },
      update: {
        name: trimmedName,
        ...(trimmedEmail !== undefined ? { email: trimmedEmail } : {}),
      },
      create: {
        professionalId,
        phone,
        name: trimmedName,
        email: trimmedEmail ?? null,
      },
    });
  }

  async listUpcomingPatientAppointments(
    professionalId: string,
    patientId: string,
    now = new Date(),
  ): Promise<UpcomingAppointmentSummary[]> {
    return this.prisma.appointment.findMany({
      where: {
        professionalId,
        patientId,
        status: 'CONFIRMED',
        startsAt: { gte: now },
      },
      orderBy: { startsAt: 'asc' },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
      },
    });
  }

  private getCalendarProvider(professional: Professional) {
    return this.calendarFactory.getProviderForProfessional(professional);
  }

  async getAvailableDays(
    professional: Professional,
    maxDays = MAX_OFFERED_DAYS,
    now = new Date(),
  ): Promise<AvailableDay[]> {
    const provider = this.getCalendarProvider(professional);
    return provider.getAvailableDays(professional, maxDays, now);
  }

  async getAvailableSlots(
    professional: Professional,
    dateIso: string,
    now = new Date(),
  ): Promise<TimeSlot[]> {
    const provider = this.getCalendarProvider(professional);
    return provider.getAvailableSlots(professional, dateIso, now);
  }

  async getExternalBusyIntervals(
    professional: Professional,
    range: { timeMin: Date; timeMax: Date },
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>> {
    const provider = this.getCalendarProvider(professional);
    if (!provider.getExternalBusyIntervals) {
      return [];
    }
    return provider.getExternalBusyIntervals(professional, range);
  }

  async bookAppointment(params: {
    professional: Professional;
    patientId: string | null;
    patientName: string;
    patientEmail?: string | null;
    requesterName?: string | null;
    requesterPhone?: string | null;
    requesterEmail?: string | null;
    requesterNotes?: string | null;
    startsAt: Date;
    endsAt: Date;
    modality?: AppointmentModality;
    initialStatus?: AppointmentStatus;
    notes?: string | null;
    priceCents?: number | null;
    recurrenceGroupId?: string | null;
    roomId?: string | null;
    clinicId?: string | null;
    bypassScheduleRules?: boolean;
    lgpdConsentAt?: Date;
  }): Promise<CreatedCalendarEvent> {
    const provider = this.getCalendarProvider(params.professional);
    return provider.createEvent({
      professionalId: params.professional.id,
      patientId: params.patientId,
      patientName: params.patientName,
      patientEmail: params.patientEmail,
      requesterName: params.requesterName,
      requesterPhone: params.requesterPhone,
      requesterEmail: params.requesterEmail,
      requesterNotes: params.requesterNotes,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      modality: params.modality,
      initialStatus: params.initialStatus,
      notes: params.notes,
      priceCents: params.priceCents,
      recurrenceGroupId: params.recurrenceGroupId,
      roomId: params.roomId,
      clinicId: params.clinicId,
      bypassScheduleRules: params.bypassScheduleRules,
      lgpdConsentAt: params.lgpdConsentAt,
    });
  }

  async updateAppointmentEvent(params: {
    professional: Professional;
    appointmentId: string;
    googleEventId?: string | null;
    patientName: string;
    patientEmail?: string | null;
    startsAt: Date;
    endsAt: Date;
    modality?: AppointmentModality;
    notes?: string | null;
    createGoogleMeet?: boolean;
  }): Promise<{
    googleEventId: string | null;
    meetingUrl?: string | null;
    googleSyncStatus?: GoogleSyncStatus;
    googleSyncError?: string | null;
  }> {
    const provider = this.getCalendarProvider(params.professional);
    if (!provider.updateEvent) {
      return { googleEventId: params.googleEventId ?? null };
    }
    return provider.updateEvent({
      professionalId: params.professional.id,
      appointmentId: params.appointmentId,
      googleEventId: params.googleEventId,
      patientName: params.patientName,
      patientEmail: params.patientEmail,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      modality: params.modality,
      notes: params.notes,
      createGoogleMeet: params.createGoogleMeet,
    });
  }

  async enqueueGoogleSyncForAppointment(params: {
    professional: Professional;
    appointmentId: string;
    action: 'google_create' | 'google_update' | 'google_delete';
    googleEventId?: string | null;
  }): Promise<boolean> {
    const provider = this.getCalendarProvider(params.professional);
    if (!provider.enqueueGoogleSync) {
      return false;
    }
    return provider.enqueueGoogleSync(params);
  }

  async reconcileUpcomingGoogleEvents(
    professionalId: string,
    options?: { now?: Date; force?: boolean; cooldownMs?: number },
  ): Promise<GoogleReconcileResult> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: professionalId },
    });
    if (!professional || !professional.googleCalendarConnected) {
      return {
        connected: false,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: false,
      };
    }
    const provider = this.getCalendarProvider(professional);
    if (!provider.reconcileUpcomingEvents) {
      return {
        connected: true,
        checked: 0,
        conflictsFound: 0,
        cleared: 0,
        skippedCooldown: false,
        needsReconnect: false,
      };
    }
    return provider.reconcileUpcomingEvents(professionalId, options);
  }

  async syncApprovedAppointment(params: {
    professional: Professional;
    appointmentId: string;
    patientName: string;
    patientEmail?: string | null;
    startsAt: Date;
    endsAt: Date;
    modality?: AppointmentModality;
    notes?: string | null;
  }): Promise<{
    googleEventId: string | null;
    meetingUrl: string | null;
    googleSyncStatus?: GoogleSyncStatus;
    googleSyncError?: string | null;
  }> {
    const provider = this.getCalendarProvider(params.professional);
    if (!provider.syncApprovedEvent) {
      return { googleEventId: null, meetingUrl: null };
    }
    return provider.syncApprovedEvent({
      professionalId: params.professional.id,
      appointmentId: params.appointmentId,
      patientName: params.patientName,
      patientEmail: params.patientEmail,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      modality: params.modality,
      notes: params.notes,
    });
  }

  async listGoogleCalendars(
    professional: Professional,
  ): Promise<GoogleCalendarListItem[]> {
    const provider = this.getCalendarProvider(professional);
    if (!provider.listCalendars) {
      return [];
    }
    return provider.listCalendars(professional);
  }

  async createDedicatedGoogleCalendar(
    professional: Professional,
    input: CreateDedicatedGoogleCalendarInput,
  ): Promise<GoogleCalendarListItem> {
    const provider = this.getCalendarProvider(professional);
    if (!provider.createDedicatedCalendar) {
      throw new Error('Criação de agenda dedicada disponível apenas com Google Calendar conectado.');
    }
    return provider.createDedicatedCalendar(professional, input);
  }

  async updateGoogleCalendarColor(
    professional: Professional,
    input: UpdateGoogleCalendarColorInput,
  ): Promise<GoogleCalendarListItem> {
    const provider = this.getCalendarProvider(professional);
    if (!provider.updateCalendarColor) {
      throw new Error('Alteração de cor disponível apenas com Google Calendar conectado.');
    }
    return provider.updateCalendarColor(professional, input);
  }

  getMissingGoogleCalendarId(professional: Professional): string | null {
    const provider = this.getCalendarProvider(professional);
    const missingId = provider.getMissingCalendarId?.(professional.id) ?? null;
    if (!missingId) return null;
    const savedId = professional.googleCalendarId?.trim() || 'primary';
    return savedId !== 'primary' && missingId === savedId ? missingId : null;
  }

  clearMissingGoogleCalendar(professional: Professional): void {
    const provider = this.getCalendarProvider(professional);
    provider.clearMissingCalendar?.(professional.id);
  }

  markMissingGoogleCalendar(professional: Professional, calendarId: string): void {
    const provider = this.getCalendarProvider(professional);
    provider.markMissingCalendar?.(professional.id, calendarId);
  }

  async cancelAppointment(
    professional: Professional,
    appointmentId: string,
  ): Promise<void> {
    const provider = this.getCalendarProvider(professional);
    await provider.cancelEvent({
      professionalId: professional.id,
      appointmentId,
    });
  }

  async confirmAppointmentPresence(
    professionalId: string,
    appointmentId: string,
    now = new Date(),
  ): Promise<void> {
    await this.prisma.appointment.updateMany({
      where: {
        id: appointmentId,
        professionalId,
        status: 'CONFIRMED',
      },
      data: {
        presenceConfirmedAt: now,
      },
    });
  }
}
