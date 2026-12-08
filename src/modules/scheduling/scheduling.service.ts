import { CalendarProviderType, Patient, PrismaClient, Professional } from '@prisma/client';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { normalizePhone } from '../../lib/phone';
import { CalendarProviderFactory } from '../../providers/calendar/calendar.factory';
import {
  AvailableDay,
  CreatedCalendarEvent,
  TimeSlot,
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
    return this.prisma.professional.findFirst({
      where: { slug, isActive: true },
    });
  }

  async getProfessionalByInstance(instance?: string): Promise<Professional | null> {
    if (instance && instance.trim().length > 0) {
      const byInstance = await this.prisma.professional.findFirst({
        where: { whatsappInstance: instance.trim(), isActive: true },
      });
      if (byInstance) {
        return byInstance;
      }
    }

    // Fallback when only 1 active professional is configured (single-tenant MVP)
    const activeProfessionals = await this.prisma.professional.findMany({
      where: { isActive: true },
      take: 2,
      orderBy: { createdAt: 'asc' },
    });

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
    const requestedType =
      professional.calendarProvider === CalendarProviderType.GOOGLE ||
      Boolean(professional.googleCalendarId)
        ? CalendarProviderType.GOOGLE
        : CalendarProviderType.LOCAL;
    return this.calendarFactory.getProvider(requestedType);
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

  async bookAppointment(params: {
    professional: Professional;
    patientId: string;
    patientName: string;
    startsAt: Date;
    endsAt: Date;
    lgpdConsentAt?: Date;
  }): Promise<CreatedCalendarEvent> {
    const provider = this.getCalendarProvider(params.professional);
    return provider.createEvent({
      professionalId: params.professional.id,
      patientId: params.patientId,
      patientName: params.patientName,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      lgpdConsentAt: params.lgpdConsentAt,
    });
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
