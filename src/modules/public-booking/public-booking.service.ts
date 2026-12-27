import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import {
  formatDateTimePtBr,
  formatFullDatePtBr,
  formatTimePtBr,
  toDateOnlyIso,
} from '../../lib/date';
import {
  normalizePhone,
  parseValidBrazilianPhone,
} from '../../lib/phone';
import { AvailableDay } from '../../providers/calendar/calendar.provider';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { AppointmentConfirmationEmailService } from '../../providers/email/appointment-confirmation-email';
import {
  ProfessionalAvatarMode,
  resolveProfessionalAvatar,
  resolveProfessionalDisplayName,
  resolveProfessionalNotificationEmail,
  resolveProfessionalPatientReplyTo,
} from '../profile/professional-identity';
import {
  classifyAppointmentDbConflict,
  getAppointmentConflictMessage,
} from '../../lib/db-conflicts';
import {
  ClinicError,
  ClinicService,
} from '../clinic/clinic.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { SchedulingService } from '../scheduling/scheduling.service';
import { computeOgVersionHash } from './booking-og-image';

export interface PublicProfessionalOgMeta {
  slug: string;
  name: string;
  crp: string | null;
  headline: string | null;
  offersOnline: boolean;
  offersInPerson: boolean;
  avatarMode: ProfessionalAvatarMode;
  avatarVersion: number;
  avatarUrl: string | null;
  initials: string;
  ogVersion: string;
}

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
  displayName: string;
  headline: string | null;
  bio: string | null;
  slug: string;
  avatarUrl: string | null;
  avatarMode: ProfessionalAvatarMode;
  initials: string;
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
    inPersonAvailable?: boolean;
  }>;
  hasSharedRoomConstraint?: boolean;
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
    private readonly clinicService?: ClinicService,
    private readonly entitlementsService?: EntitlementsService,
  ) {}

  private async isProfessionalSubscriptionOperational(
    professionalId: string,
  ): Promise<boolean> {
    if (!this.entitlementsService) {
      return true;
    }
    const snapshot =
      await this.entitlementsService.getProfessionalLicenseSnapshot(
        professionalId,
      );
    return snapshot.access.isOperationalActive;
  }

  private buildProfessionalOgMeta(
    professional: Awaited<ReturnType<SchedulingService['getProfessionalBySlug']>> & {},
  ): PublicProfessionalOgMeta {
    const name = resolveProfessionalDisplayName(professional);
    const avatar = resolveProfessionalAvatar(professional);
    const crp = professional.crp?.trim() || null;
    const headline = professional.headline?.trim() || null;
    const offersOnline = Boolean(professional.offersOnline);
    const offersInPerson = Boolean(professional.offersInPerson);
    const ogVersion = computeOgVersionHash([
      professional.slug,
      name,
      crp,
      headline,
      offersOnline,
      offersInPerson,
      avatar.avatarMode,
      avatar.avatarVersion,
      avatar.avatarUrl,
    ]);
    return {
      slug: professional.slug,
      name,
      crp,
      headline,
      offersOnline,
      offersInPerson,
      avatarMode: avatar.avatarMode,
      avatarVersion: avatar.avatarVersion,
      avatarUrl: avatar.avatarUrl,
      initials: avatar.initials,
      ogVersion,
    };
  }

  async getPublicProfessionalHeader(
    slug: string,
  ): Promise<PublicProfessionalOgMeta> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }
    return this.buildProfessionalOgMeta(professional);
  }

  async getPublicProfessionalOgImageData(slug: string): Promise<{
    meta: PublicProfessionalOgMeta;
    customAvatarBuffer: Buffer | null;
  } | null> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      return null;
    }
    const meta = this.buildProfessionalOgMeta(professional);
    let customAvatarBuffer: Buffer | null = null;
    if (meta.avatarMode === 'custom') {
      try {
        const avatarDelegate = (
          this.prisma as unknown as {
            professionalAvatar?: {
              findUnique?: (args: {
                where: { professionalId: string };
                select: { imageData: boolean };
              }) => Promise<{ imageData?: Uint8Array | Buffer | null } | null>;
            };
          }
        )?.professionalAvatar;
        if (avatarDelegate && typeof avatarDelegate.findUnique === 'function') {
          const row = await avatarDelegate.findUnique({
            where: { professionalId: professional.id },
            select: { imageData: true },
          });
          if (row?.imageData) {
            customAvatarBuffer = Buffer.from(row.imageData);
          }
        }
      } catch {
        customAvatarBuffer = null;
      }
    }
    return { meta, customAvatarBuffer };
  }

  async getPublicProfessional(
    slug: string,
    modality?: AppointmentModality,
  ): Promise<PublicProfessionalResponse> {
    const professional = await this.schedulingService.getProfessionalBySlug(slug);
    if (!professional) {
      throw new PublicBookingError('Profissional não encontrado.', 404);
    }

    const isOperational = await this.isProfessionalSubscriptionOperational(
      professional.id,
    );

    const [rules, rawAvailableDays] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
        select: { dayOfWeek: true },
      }),
      isOperational
        ? this.schedulingService.getAvailableDays(
            professional,
            Math.max(1, professional.bookingWindowDays || 30),
          )
        : Promise.resolve([]),
    ]);

    let availableDays = rawAvailableDays;
    const mustFilterInPerson =
      (!professional.offersOnline && professional.offersInPerson) ||
      modality === AppointmentModality.IN_PERSON;
    if (
      isOperational &&
      mustFilterInPerson &&
      this.clinicService &&
      rawAvailableDays.length > 0
    ) {
      const perDaySlots = await Promise.all(
        rawAvailableDays.map((day) =>
          this.schedulingService.getAvailableSlots(professional, day.dateIso),
        ),
      );
      const flatSlots = perDaySlots.flat();
      if (flatSlots.length > 0) {
        const roomEval =
          await this.clinicService.evaluatePublicSlotsRoomAvailability(
            professional.id,
            flatSlots,
          );
        if (roomEval.hasSharedRoomConstraint) {
          let cursor = 0;
          availableDays = rawAvailableDays
            .map((day, idx) => {
              const daySlots = perDaySlots[idx] ?? [];
              let freeCount = 0;
              for (let i = 0; i < daySlots.length; i += 1) {
                if (roomEval.availableFlags[cursor + i]) {
                  freeCount += 1;
                }
              }
              cursor += daySlots.length;
              return { ...day, slotsCount: freeCount };
            })
            .filter((day) => day.slotsCount > 0);
        }
      }
    }

    const availableWeekdays = Array.from(
      new Set(rules.map((rule) => rule.dayOfWeek)),
    ).sort((a, b) => a - b);

    const displayName = resolveProfessionalDisplayName(professional);
    const avatar = resolveProfessionalAvatar(professional);

    return {
      name: displayName,
      displayName,
      headline: professional.headline?.trim() || null,
      bio: professional.bio?.trim() || null,
      slug: professional.slug,
      avatarUrl: avatar.avatarUrl,
      avatarMode: avatar.avatarMode,
      initials: avatar.initials,
      crp: professional.crp ?? null,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      timezone: professional.timezone,
      isBookingOpen: isOperational ? professional.isBookingOpen : false,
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

  async getPublicSlots(
    slug: string,
    dateIso: string,
    modality?: AppointmentModality,
  ): Promise<PublicSlotsResponse> {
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

    const isOperational = await this.isProfessionalSubscriptionOperational(
      professional.id,
    );
    if (!isOperational) {
      return {
        professionalSlug: professional.slug,
        date: dateIso,
        timezone: professional.timezone,
        sessionDurationMinutes: professional.sessionDurationMinutes,
        isBookingOpen: false,
        slots: [],
      };
    }

    const rawSlots = await this.schedulingService.getAvailableSlots(
      professional,
      dateIso,
    );

    const effectiveModality =
      modality ??
      (!professional.offersOnline && professional.offersInPerson
        ? AppointmentModality.IN_PERSON
        : undefined);

    const roomEval =
      this.clinicService && effectiveModality !== AppointmentModality.ONLINE
        ? await this.clinicService.evaluatePublicSlotsRoomAvailability(
            professional.id,
            rawSlots,
          )
        : {
            hasSharedRoomConstraint: false,
            availableFlags: rawSlots.map(() => true),
          };

    const slotsWithAvailability = rawSlots.map((slot, idx) => ({
      slot,
      inPersonAvailable: roomEval.availableFlags[idx] ?? true,
    }));

    const filteredSlots =
      effectiveModality === AppointmentModality.IN_PERSON
        ? slotsWithAvailability.filter((item) => item.inPersonAvailable)
        : slotsWithAvailability;

    return {
      professionalSlug: professional.slug,
      date: dateIso,
      timezone: professional.timezone,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      isBookingOpen: professional.isBookingOpen,
      hasSharedRoomConstraint: roomEval.hasSharedRoomConstraint,
      slots: filteredSlots.map(({ slot, inPersonAvailable }) => ({
        time: slot.label,
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        inPersonAvailable,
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

    const isOperational = await this.isProfessionalSubscriptionOperational(
      professional.id,
    );
    if (!isOperational) {
      throw new PublicBookingError(
        'A agenda deste profissional está temporariamente indisponível.',
        403,
      );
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
    const trimmedEmail =
      input.email && input.email.trim().length > 0
        ? input.email.trim().toLowerCase()
        : null;
    const requiresApproval = professional.requireBookingApproval;
    const initialStatus = requiresApproval
      ? AppointmentStatus.PENDING
      : AppointmentStatus.CONFIRMED;

    let linkedPatientId: string | null = null;
    let resolvedEmailForAppt: string | null = trimmedEmail;
    let resolvedPriceCents: number | null =
      professional.defaultSessionPriceCents ?? null;

    if (!requiresApproval) {
      // Auto-confirmed mode: never overwrite existing patient fields from public route.
      // Lookup existing patient read-only by normalized phone or case-insensitive email.
      let existingPatient: any = null;
      if (typeof this.prisma.patient?.findUnique === 'function') {
        existingPatient = await this.prisma.patient.findUnique({
          where: {
            professionalId_phone: {
              professionalId: professional.id,
              phone: normalizedPhone,
            },
          },
        });
      } else if (typeof this.prisma.patient?.findFirst === 'function') {
        existingPatient = await this.prisma.patient.findFirst({
          where: {
            professionalId: professional.id,
            phone: normalizedPhone,
          },
        });
      }

      if (
        !existingPatient &&
        trimmedEmail &&
        typeof this.prisma.patient?.findFirst === 'function'
      ) {
        existingPatient = await this.prisma.patient.findFirst({
          where: {
            professionalId: professional.id,
            email: { equals: trimmedEmail, mode: 'insensitive' },
          },
        });
      }

      if (existingPatient) {
        const existingNameNorm = (existingPatient.name ?? '').trim().toLowerCase();
        const submittedNameNorm = trimmedName.toLowerCase();
        if (
          existingNameNorm &&
          submittedNameNorm &&
          existingNameNorm !== submittedNameNorm &&
          !existingPatient.needsReview &&
          typeof this.prisma.patient?.update === 'function'
        ) {
          await this.prisma.patient.update({
            where: { id: existingPatient.id },
            data: { needsReview: true },
          });
        }
        linkedPatientId = existingPatient.id;
        resolvedEmailForAppt = existingPatient.email ?? trimmedEmail ?? null;
        resolvedPriceCents =
          existingPatient.sessionFeeCents ??
          existingPatient.customSessionPriceCents ??
          professional.defaultSessionPriceCents ??
          null;
      } else {
        const createdPatient = await this.prisma.patient.upsert({
          where: {
            professionalId_phone: {
              professionalId: professional.id,
              phone: normalizedPhone,
            },
          },
          update: {},
          create: {
            professionalId: professional.id,
            phone: normalizedPhone,
            name: trimmedName,
            email: trimmedEmail,
            needsReview: true,
          },
        });
        linkedPatientId = createdPatient.id;
        resolvedEmailForAppt = createdPatient.email ?? trimmedEmail ?? null;
        resolvedPriceCents =
          createdPatient.sessionFeeCents ??
          createdPatient.customSessionPriceCents ??
          professional.defaultSessionPriceCents ??
          null;
      }
    }

    const resolvedRoom =
      modality === AppointmentModality.IN_PERSON && this.clinicService
        ? await this.clinicService
            .findFreeRoomForPublicInPerson(
              professional.id,
              matchingSlot.startsAt,
              matchingSlot.endsAt,
            )
            .catch((err) => {
              if (err instanceof ClinicError) {
                throw new PublicBookingError(err.message, err.statusCode);
              }
              throw err;
            })
        : { clinicId: null, roomId: null };

    const lgpdConsentAt = new Date();
    let created;
    try {
      created = await this.schedulingService.bookAppointment({
        professional,
        patientId: linkedPatientId,
        patientName: trimmedName,
        patientEmail: resolvedEmailForAppt,
        requesterName: trimmedName,
        requesterPhone: normalizedPhone,
        requesterEmail: trimmedEmail,
        startsAt: matchingSlot.startsAt,
        endsAt: matchingSlot.endsAt,
        modality,
        initialStatus,
        priceCents: resolvedPriceCents,
        roomId: resolvedRoom.roomId,
        clinicId: resolvedRoom.clinicId,
        lgpdConsentAt,
      });
    } catch (error) {
      const conflictKind = classifyAppointmentDbConflict(error);
      if (conflictKind) {
        throw new PublicBookingError(
          getAppointmentConflictMessage(conflictKind),
          409,
        );
      }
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

    const professionalDisplayName = resolveProfessionalDisplayName(professional);
    const professionalNotificationEmail =
      resolveProfessionalNotificationEmail(professional);
    const professionalPatientReplyTo =
      resolveProfessionalPatientReplyTo(professional);

    if (initialStatus === AppointmentStatus.CONFIRMED) {
      await Promise.all([
        this.confirmationEmailService?.sendInitialConfirmation({
          professionalId: professional.id,
          appointmentId: created.appointmentId,
          professionalName: professionalDisplayName,
          professionalCrp: professional.crp,
          professionalEmail: professionalPatientReplyTo,
          clinicAddress,
          patientName: trimmedName,
          patientEmail: resolvedEmailForAppt,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
          timezone: professional.timezone,
          modality,
          meetingUrl,
        }),
        this.confirmationEmailService?.sendConfirmedBookingAlertToProfessional({
          professionalId: professional.id,
          appointmentId: created.appointmentId,
          professionalName: professionalDisplayName,
          professionalEmail: professionalNotificationEmail,
          patientName: trimmedName,
          patientPhone: normalizedPhone,
          patientEmail: resolvedEmailForAppt,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
          timezone: professional.timezone,
          modality,
          clinicAddress,
          meetingUrl,
        }),
      ]);
    } else if (initialStatus === AppointmentStatus.PENDING) {
      await Promise.all([
        this.confirmationEmailService?.sendNewBookingRequestToProfessional({
          professionalId: professional.id,
          appointmentId: created.appointmentId,
          professionalName: professionalDisplayName,
          professionalEmail: professionalNotificationEmail,
          patientName: trimmedName,
          patientPhone: normalizedPhone,
          patientEmail: trimmedEmail,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
          timezone: professional.timezone,
          modality,
          clinicAddress,
        }),
        this.confirmationEmailService?.sendBookingRequestReceivedToPatient({
          professionalId: professional.id,
          appointmentId: created.appointmentId,
          professionalName: professionalDisplayName,
          professionalCrp: professional.crp,
          professionalEmail: professionalPatientReplyTo,
          clinicAddress,
          patientName: trimmedName,
          patientEmail: trimmedEmail,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
          timezone: professional.timezone,
          modality,
        }),
      ]);
    }

    const whatsappUrl = buildWhatsAppConfirmationUrl({
      professionalPhone: professional.phone,
      professionalName: professionalDisplayName,
      patientName: trimmedName,
      startsAt: created.startsAt,
      timezone: professional.timezone,
      modality,
      clinicAddress,
      requiresApproval,
    });

    const googleCalendarUrl = buildGoogleCalendarUrl({
      professionalName: professionalDisplayName,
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
        professionalName: professionalDisplayName,
        professionalSlug: professional.slug,
        patientName: trimmedName,
        meetingUrl,
      },
      whatsappUrl,
      googleCalendarUrl,
    };
  }
}
