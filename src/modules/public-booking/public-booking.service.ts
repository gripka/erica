import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  formatDateTimePtBr,
  formatFullDatePtBr,
  formatTimePtBr,
  toDateOnlyIso,
} from '../../lib/date';
import { normalizePhone } from '../../lib/phone';
import { AvailableDay } from '../../providers/calendar/calendar.provider';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { SchedulingService } from '../scheduling/scheduling.service';

export class PublicBookingError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'PublicBookingError';
  }
}

export interface PublicProfessionalResponse {
  name: string;
  slug: string;
  sessionDurationMinutes: number;
  timezone: string;
  isBookingOpen: boolean;
  bookingWindowDays: number;
  bookingOpenUntil: string | null;
  availableWeekdays: number[];
  availableDays: AvailableDay[];
}

export interface PublicSlotsResponse {
  professionalSlug: string;
  date: string;
  timezone: string;
  sessionDurationMinutes: number;
  isBookingOpen: boolean;
  slots: Array<{
    time: string;
    startsAt: string;
    endsAt: string;
  }>;
}

export interface CreatePublicAppointmentInput {
  date: string;
  time: string;
  name: string;
  phone: string;
  email?: string | null;
  lgpdConsent: true;
}

export interface PublicAppointmentResponse {
  appointment: {
    id: string;
    date: string;
    dateLabel: string;
    time: string;
    dateTimeLabel: string;
    startsAt: string;
    endsAt: string;
    durationMinutes: number;
    timezone: string;
    professionalName: string;
    professionalSlug: string;
    patientName: string;
  };
  whatsappUrl: string | null;
  googleCalendarUrl: string;
}

export function buildWhatsAppConfirmationUrl(params: {
  professionalPhone: string | null | undefined;
  professionalName: string;
  patientName: string;
  startsAt: Date;
  timezone: string;
}): string | null {
  const phone = normalizePhone(params.professionalPhone ?? '');
  if (!phone) {
    return null;
  }

  const dateLabel = formatFullDatePtBr(params.startsAt, params.timezone);
  const timeLabel = formatTimePtBr(params.startsAt, params.timezone);
  const text = `Olá, ${params.professionalName}! Acabei de agendar minha consulta pelo site para ${dateLabel} às ${timeLabel}. Meu nome é ${params.patientName.trim()}.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function buildGoogleCalendarUrl(params: {
  professionalName: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
}): string {
  const startUtc = DateTime.fromJSDate(params.startsAt, { zone: 'utc' }).toFormat(
    "yyyyMMdd'T'HHmmss'Z'",
  );
  const endUtc = DateTime.fromJSDate(params.endsAt, { zone: 'utc' }).toFormat(
    "yyyyMMdd'T'HHmmss'Z'",
  );

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Consulta - ${params.professionalName}`,
    dates: `${startUtc}/${endUtc}`,
    details: `Atendimento agendado com ${params.professionalName}.`,
    ctz: params.timezone,
  });

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export class PublicBookingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly schedulingService: SchedulingService,
  ) {}

  async getPublicProfessional(slug: string): Promise<PublicProfessionalResponse> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }

    const [rules, availableDays] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
        select: { dayOfWeek: true },
      }),
      this.schedulingService.getAvailableDays(
        professional,
        Math.max(1, professional.bookingWindowDays || 30),
      ),
    ]);

    const availableWeekdays = Array.from(
      new Set(rules.map((rule) => rule.dayOfWeek)),
    ).sort((a, b) => a - b);

    return {
      name: professional.name,
      slug: professional.slug,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      timezone: professional.timezone,
      isBookingOpen: professional.isBookingOpen,
      bookingWindowDays: professional.bookingWindowDays,
      bookingOpenUntil: professional.bookingOpenUntil
        ? toDateOnlyIso(professional.bookingOpenUntil)
        : null,
      availableWeekdays,
      availableDays,
    };
  }

  async getPublicSlots(slug: string, dateIso: string): Promise<PublicSlotsResponse> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      throw new PublicBookingError(
        'Data inválida. Use o formato YYYY-MM-DD.',
        400,
      );
    }

    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }

    if (!DateTime.fromISO(dateIso, { zone: professional.timezone }).isValid) {
      throw new PublicBookingError('Data inválida.', 400);
    }

    const slots = await this.schedulingService.getAvailableSlots(
      professional,
      dateIso,
    );

    return {
      professionalSlug: professional.slug,
      date: dateIso,
      timezone: professional.timezone,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      isBookingOpen: professional.isBookingOpen,
      slots: slots.map((slot) => ({
        time: slot.label,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      })),
    };
  }

  async createPublicAppointment(
    slug: string,
    input: CreatePublicAppointmentInput,
  ): Promise<PublicAppointmentResponse> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }

    if (!professional.isBookingOpen) {
      throw new PublicBookingError('A agenda está fechada no momento.', 409);
    }

    if (!DateTime.fromISO(input.date, { zone: professional.timezone }).isValid) {
      throw new PublicBookingError('Data inválida.', 400);
    }

    const normalizedPhone = normalizePhone(input.phone);
    if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
      throw new PublicBookingError(
        'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
        400,
      );
    }

    const availableSlots = await this.schedulingService.getAvailableSlots(
      professional,
      input.date,
    );
    const matchingSlot = availableSlots.find((slot) => slot.label === input.time);
    if (!matchingSlot) {
      throw new PublicBookingError(
        'O horário selecionado não está mais disponível.',
        409,
      );
    }

    const trimmedName = input.name.trim();
    const patient = await this.schedulingService.upsertPatientContact(
      professional.id,
      {
        phone: normalizedPhone,
        name: trimmedName,
        email: input.email ?? null,
      },
    );

    const lgpdConsentAt = new Date();
    let created;
    try {
      created = await this.schedulingService.bookAppointment({
        professional,
        patientId: patient.id,
        patientName: trimmedName,
        startsAt: matchingSlot.startsAt,
        endsAt: matchingSlot.endsAt,
        lgpdConsentAt,
      });
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        throw new PublicBookingError(error.message, 409);
      }
      throw error;
    }

    const whatsappUrl = buildWhatsAppConfirmationUrl({
      professionalPhone: professional.phone,
      professionalName: professional.name,
      patientName: trimmedName,
      startsAt: created.startsAt,
      timezone: professional.timezone,
    });

    const googleCalendarUrl = buildGoogleCalendarUrl({
      professionalName: professional.name,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      timezone: professional.timezone,
    });

    return {
      appointment: {
        id: created.appointmentId,
        date: input.date,
        dateLabel: formatFullDatePtBr(created.startsAt, professional.timezone),
        time: matchingSlot.label,
        dateTimeLabel: formatDateTimePtBr(
          created.startsAt,
          professional.timezone,
        ),
        startsAt: created.startsAt.toISOString(),
        endsAt: created.endsAt.toISOString(),
        durationMinutes: professional.sessionDurationMinutes,
        timezone: professional.timezone,
        professionalName: professional.name,
        professionalSlug: professional.slug,
        patientName: trimmedName,
      },
      whatsappUrl,
      googleCalendarUrl,
    };
  }
}
