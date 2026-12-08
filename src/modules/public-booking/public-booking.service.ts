import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  formatDateTimePtBr,
  formatFullDatePtBr,
  formatTimePtBr,
  toDateOnlyIso,
} from '../../lib/date';
import {
  maskEmail,
  normalizePhone,
  parseValidBrazilianPhone,
} from '../../lib/phone';
import { AvailableDay } from '../../providers/calendar/calendar.provider';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { AppointmentConfirmationEmailService } from '../../providers/email/appointment-confirmation-email';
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
  avatarUrl: string | null;
  crp: string | null;
  sessionDurationMinutes: number;
  timezone: string;
  isBookingOpen: boolean;
  bookingWindowDays: number;
  bookingOpenUntil: string | null;
  offersOnline: boolean;
  offersInPerson: boolean;
  clinicAddress: string | null;
  requireBookingApproval: boolean;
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
  modality?: AppointmentModality;
  lgpdConsent: true;
}

export interface PublicAppointmentResponse {
  requiresApproval: boolean;
  appointment: {
    id: string;
    status: AppointmentStatus;
    date: string;
    dateLabel: string;
    time: string;
    dateTimeLabel: string;
    startsAt: string;
    endsAt: string;
    durationMinutes: number;
    timezone: string;
    modality: AppointmentModality;
    clinicAddress: string | null;
    professionalName: string;
    professionalSlug: string;
    patientName: string;
    meetingUrl: string | null;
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
  modality?: AppointmentModality;
  clinicAddress?: string | null;
  requiresApproval?: boolean;
}): string | null {
  const phone = normalizePhone(params.professionalPhone ?? '');
  if (!phone) {
    return null;
  }

  const dateLabel = formatFullDatePtBr(params.startsAt, params.timezone);
  const timeLabel = formatTimePtBr(params.startsAt, params.timezone);
  const modality = params.modality ?? AppointmentModality.ONLINE;
  const modalityText =
    modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const addressSuffix =
    modality === AppointmentModality.IN_PERSON && params.clinicAddress
      ? ` (Endereço: ${params.clinicAddress})`
      : '';

  const text = params.requiresApproval
    ? `Olá, ${params.professionalName}! Enviei um pedido de agendamento ${modalityText} pelo site para ${dateLabel} às ${timeLabel}${addressSuffix}. Meu nome é ${params.patientName.trim()}. Aguardo sua confirmação!`
    : `Olá, ${params.professionalName}! Acabei de agendar minha consulta ${modalityText} pelo site para ${dateLabel} às ${timeLabel}${addressSuffix}. Meu nome é ${params.patientName.trim()}.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function buildGoogleCalendarUrl(params: {
  professionalName: string;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  modality?: AppointmentModality;
  clinicAddress?: string | null;
  meetingUrl?: string | null;
}): string {
  const startUtc = DateTime.fromJSDate(params.startsAt, { zone: 'utc' }).toFormat(
    "yyyyMMdd'T'HHmmss'Z'",
  );
  const endUtc = DateTime.fromJSDate(params.endsAt, { zone: 'utc' }).toFormat(
    "yyyyMMdd'T'HHmmss'Z'",
  );

  const modality = params.modality ?? AppointmentModality.ONLINE;
  const modalityLabel =
    modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';
  const detailsParts = [
    `Atendimento (${modalityLabel}) agendado com ${params.professionalName}.`,
  ];
  if (modality === AppointmentModality.ONLINE && params.meetingUrl) {
    detailsParts.push(`Link da sala (Google Meet): ${params.meetingUrl}`);
  }
  if (modality === AppointmentModality.IN_PERSON && params.clinicAddress) {
    detailsParts.push(`Endereço: ${params.clinicAddress}`);
  }

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Consulta (${modalityLabel}) - ${params.professionalName}`,
    dates: `${startUtc}/${endUtc}`,
    details: detailsParts.join('\n'),
    ctz: params.timezone,
  });

  if (modality === AppointmentModality.IN_PERSON && params.clinicAddress) {
    query.set('location', params.clinicAddress);
  }

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}

export class PublicBookingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly schedulingService: SchedulingService,
    private readonly confirmationEmailService?: AppointmentConfirmationEmailService,
  ) {}

  async getPublicProfessionalHeader(
    slug: string,
  ): Promise<{ slug: string; name: string }> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }
    return { slug: professional.slug, name: professional.name };
  }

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
      avatarUrl: professional.avatarUrl ?? null,
      crp: professional.crp ?? null,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      timezone: professional.timezone,
      isBookingOpen: professional.isBookingOpen,
      bookingWindowDays: professional.bookingWindowDays,
      bookingOpenUntil: professional.bookingOpenUntil
        ? toDateOnlyIso(professional.bookingOpenUntil)
        : null,
      offersOnline: professional.offersOnline,
      offersInPerson: professional.offersInPerson,
      clinicAddress: professional.offersInPerson
        ? (professional.clinicAddress ?? null)
        : null,
      requireBookingApproval: professional.requireBookingApproval,
      availableWeekdays,
      availableDays,
    };
  }

  async getPatientHint(
    slug: string,
    rawPhone: string,
  ): Promise<{ exists: boolean; maskedEmail?: string }> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }

    const phone = parseValidBrazilianPhone(rawPhone);
    if (!phone) {
      throw new PublicBookingError(
        'Telefone inválido. Informe DDD e número com 10 ou 11 dígitos.',
        400,
      );
    }

    const patient = await this.prisma.patient.findUnique({
      where: {
        professionalId_phone: {
          professionalId: professional.id,
          phone,
        },
      },
      select: {
        email: true,
      },
    });

    if (!patient) {
      return { exists: false };
    }

    return {
      exists: true,
      ...(patient.email ? { maskedEmail: maskEmail(patient.email) } : {}),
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

    const normalizedPhone = parseValidBrazilianPhone(input.phone);
    if (!normalizedPhone) {
      throw new PublicBookingError(
        'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
        400,
      );
    }

    let modality: AppointmentModality;
    if (input.modality !== undefined) {
      if (
        input.modality === AppointmentModality.ONLINE &&
        !professional.offersOnline
      ) {
        throw new PublicBookingError(
          'Este profissional não realiza atendimentos Online no momento.',
          400,
        );
      }
      if (
        input.modality === AppointmentModality.IN_PERSON &&
        !professional.offersInPerson
      ) {
        throw new PublicBookingError(
          'Este profissional não realiza atendimentos Presenciais no momento.',
          400,
        );
      }
      modality = input.modality;
    } else if (professional.offersOnline) {
      modality = AppointmentModality.ONLINE;
    } else if (professional.offersInPerson) {
      modality = AppointmentModality.IN_PERSON;
    } else {
      throw new PublicBookingError(
        'Nenhuma modalidade de atendimento está ativa no momento.',
        409,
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

    const requiresApproval = professional.requireBookingApproval;
    const initialStatus = requiresApproval
      ? AppointmentStatus.PENDING
      : AppointmentStatus.CONFIRMED;

    const lgpdConsentAt = new Date();
    const resolvedPriceCents =
      patient.customSessionPriceCents ?? professional.defaultSessionPriceCents ?? null;
    let created;
    try {
      created = await this.schedulingService.bookAppointment({
        professional,
        patientId: patient.id,
        patientName: trimmedName,
        patientEmail: patient.email ?? null,
        startsAt: matchingSlot.startsAt,
        endsAt: matchingSlot.endsAt,
        modality,
        initialStatus,
        priceCents: resolvedPriceCents,
        lgpdConsentAt,
      });
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        throw new PublicBookingError(error.message, 409);
      }
      throw error;
    }

    const clinicAddress =
      modality === AppointmentModality.IN_PERSON
        ? (professional.clinicAddress ?? null)
        : null;
    const meetingUrl =
      !requiresApproval && modality === AppointmentModality.ONLINE
        ? (created.meetingUrl ?? null)
        : null;

    if (initialStatus === AppointmentStatus.CONFIRMED) {
      await this.confirmationEmailService?.sendInitialConfirmation({
        professionalId: professional.id,
        appointmentId: created.appointmentId,
        professionalName: professional.name,
        professionalCrp: professional.crp,
        professionalEmail: professional.email,
        clinicAddress,
        patientName: trimmedName,
        patientEmail: patient.email ?? null,
        startsAt: created.startsAt,
        endsAt: created.endsAt,
        timezone: professional.timezone,
        modality,
        meetingUrl,
      });
    }

    const whatsappUrl = buildWhatsAppConfirmationUrl({
      professionalPhone: professional.phone,
      professionalName: professional.name,
      patientName: trimmedName,
      startsAt: created.startsAt,
      timezone: professional.timezone,
      modality,
      clinicAddress,
      requiresApproval,
    });

    const googleCalendarUrl = buildGoogleCalendarUrl({
      professionalName: professional.name,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      timezone: professional.timezone,
      modality,
      clinicAddress,
      meetingUrl,
    });

    return {
      requiresApproval,
      appointment: {
        id: created.appointmentId,
        status: initialStatus,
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
        modality,
        clinicAddress,
        professionalName: professional.name,
        professionalSlug: professional.slug,
        patientName: trimmedName,
        meetingUrl,
      },
      whatsappUrl,
      googleCalendarUrl,
    };
  }
}
