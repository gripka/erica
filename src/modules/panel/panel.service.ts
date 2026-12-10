import {
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
  Prisma,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import {
  ClinicalEncryptionKeySet,
  decryptClinicalText,
  encryptClinicalText,
} from '../../lib/crypto';
import {
  dateOnlyIsoToUtcDate,
  formatDateTimePtBr,
  formatFullDatePtBr,
  formatTimePtBr,
  parseLocalDateTime,
  timeToMinutes,
  toDateOnlyIso,
} from '../../lib/date';
import {
  normalizeCpf,
  normalizePhone,
  parseValidBrazilianPhone,
} from '../../lib/phone';
import {
  DEFAULT_DEDICATED_CALENDAR_REMINDERS,
  GoogleCalendarRemindersConfig,
  normalizeGoogleCalendarReminders,
} from '../../providers/calendar/calendar.provider';
import {
  GoogleCalendarScopeError,
  isGoogleInsufficientScopeError,
} from '../../providers/calendar/oauth-google-calendar.provider';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { AppointmentConfirmationEmailService } from '../../providers/email/appointment-confirmation-email';
import {
  DEFAULT_CFP_DOCUMENT_TEMPLATES,
  DOCUMENT_CATEGORIES,
  DocumentCategory,
  renderDocumentVariables,
} from '../clinical/document-templates';
import {
  formatBrlCents,
  generatePixBrCode,
  generatePixQrCodeDataUrl,
  PixKeyType,
} from '../finance/pix';
import {
  getRollingHolidayYears,
  HolidaysService,
} from '../../services/holidays.service';
import { SchedulingService } from '../scheduling/scheduling.service';
import { normalizeBufferMinutes } from '../scheduling/slot-calculator';

export type TimeFormatPreference = '24h' | '12h';

function normalizePublicSlug(raw: string): string {
  return raw
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export class PanelError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'PanelError';
  }
}

export interface UpdatePanelProfileInput {
  name?: string;
  crp?: string | null;
  phone?: string | null;
  slug?: string;
  publicSlug?: string;
  timeFormat?: TimeFormatPreference;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  minAdvanceHours?: number;
  bookingWindowDays?: number;
  bookingOpenUntil?: string | null;
  isBookingOpen?: boolean;
  autoCreateGoogleMeet?: boolean;
  googleCalendarId?: string | null;
  googleCalendarReminders?: GoogleCalendarRemindersConfig | null;
  invitePatientToGoogleEvent?: boolean;
  requireBookingApproval?: boolean;
  offersOnline?: boolean;
  offersInPerson?: boolean;
  clinicAddress?: string | null;
  defaultSessionPriceCents?: number | null;
  pixKey?: string | null;
  pixKeyType?: PixKeyType | null;
  pixRecipientName?: string | null;
  pixRecipientCity?: string | null;
}

export interface ExpandedPatientFieldsInput {
  socialName?: string | null;
  status?: 'ACTIVE' | 'INACTIVE';
  patientGroup?: 'ADULT' | 'ADOLESCENT' | 'CHILD' | 'COUPLE' | 'ELDERLY';
  secondaryPhone?: string | null;
  rg?: string | null;
  gender?: string | null;
  tags?: string[];
  billingPlan?: 'PER_SESSION' | 'MONTHLY' | 'INSURANCE' | 'SOCIAL';
  customSessionPriceCents?: number | null;
  sendReminders?: boolean;
  zipCode?: string | null;
  street?: string | null;
  addressNumber?: string | null;
  addressComplement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  guardianName?: string | null;
  guardianRelationship?: string | null;
  guardianPhone?: string | null;
  guardianCpf?: string | null;
  waitingList?: boolean;
  waitingListPreference?: string | null;
}

export interface CreatePanelPatientInput extends ExpandedPatientFieldsInput {
  name: string;
  phone: string;
  email?: string | null;
  cpf?: string | null;
  birthDate?: string | null;
  notes?: string | null;
  preferredModality?: AppointmentModality | null;
}

export interface UpdatePanelPatientInput extends ExpandedPatientFieldsInput {
  name?: string;
  phone?: string;
  email?: string | null;
  cpf?: string | null;
  birthDate?: string | null;
  notes?: string | null;
  preferredModality?: AppointmentModality | null;
}

export interface CreateManualAppointmentInput {
  patientId?: string;
  newPatient?: {
    name: string;
    phone: string;
    email?: string | null;
  };
  date: string;
  time: string;
  endTime?: string;
  modality: AppointmentModality;
  durationMinutes?: number;
  priceCents?: number | null;
  notes?: string | null;
}

export type RecurrenceFrequency = 'WEEKLY' | 'BIWEEKLY';

export interface RecurrenceOptionsInput {
  frequency: RecurrenceFrequency;
  occurrences: number;
  skip_blocked_holidays?: boolean;
  skipBlockedHolidays?: boolean;
}

export interface CreateRecurringAppointmentsInput
  extends CreateManualAppointmentInput {
  recurrence: RecurrenceOptionsInput;
}

export interface WaitingListSuggestion {
  id: string;
  name: string;
  socialName: string | null;
  phone: string;
  preferredModality: AppointmentModality | null;
  waitingListPreference: string | null;
  whatsappUrl: string | null;
}

export interface PanelWeeklyRuleInput {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive?: boolean;
}

export interface PanelOverrideInput {
  date: string;
  type: AvailabilityOverrideType;
  startTime?: string | null;
  endTime?: string | null;
  reason?: string | null;
}

const WEEKDAY_FULL_PT_BR: Record<number, string> = {
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
  7: 'Domingo',
};

const MONTH_FULL_PT_BR: Record<number, string> = {
  1: 'janeiro',
  2: 'fevereiro',
  3: 'março',
  4: 'abril',
  5: 'maio',
  6: 'junho',
  7: 'julho',
  8: 'agosto',
  9: 'setembro',
  10: 'outubro',
  11: 'novembro',
  12: 'dezembro',
};

function formatFullPortugueseDate(dt: DateTime): string {
  const weekday = WEEKDAY_FULL_PT_BR[dt.weekday] ?? '';
  const month = MONTH_FULL_PT_BR[dt.month] ?? '';
  return `${weekday}, ${dt.day} de ${month} de ${dt.year}`;
}

function buildDirectWhatsAppUrl(phone: string | null | undefined): string | null {
  const digits = normalizePhone(phone ?? '');
  return digits ? `https://wa.me/${digits}` : null;
}

function buildPatientWhatsAppUrl(
  phone: string | null | undefined,
  text: string,
): string | null {
  const digits = normalizePhone(phone ?? '');
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
}

function extractLastLinesExcerpt(
  text: string,
  maxLines = 2,
  maxChars = 240,
): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) {
    return '';
  }
  const joined = lines.slice(-maxLines).join('\n');
  if (joined.length <= maxChars) {
    return joined;
  }
  return `…${joined.slice(-(maxChars - 1))}`;
}

export class PanelService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly schedulingService: SchedulingService,
    private readonly confirmationEmailService?: AppointmentConfirmationEmailService,
    private readonly clinicalCrypto?: ClinicalEncryptionKeySet,
    private readonly holidaysService?: HolidaysService,
  ) {}

  private getHolidaysService(): HolidaysService {
    return (
      this.holidaysService ??
      new HolidaysService({ disableExternalFetch: true })
    );
  }

  private encryptClinicalNullable(
    value: string | null | undefined,
    professionalId: string,
  ): string | null | undefined {
    const normalized = this.trimOrNull(value);
    if (normalized === undefined) return undefined;
    if (normalized === null) return null;
    if (!this.clinicalCrypto) return normalized;
    return encryptClinicalText(
      normalized,
      this.clinicalCrypto.primaryKey,
      professionalId,
    );
  }

  private encryptClinicalRequired(value: string, professionalId: string): string {
    const trimmed = value.trim();
    if (!this.clinicalCrypto) return trimmed;
    return encryptClinicalText(
      trimmed,
      this.clinicalCrypto.primaryKey,
      professionalId,
    );
  }

  private decryptClinicalNullable(
    value: string | null | undefined,
    professionalId: string,
  ): string | null {
    if (value === null || value === undefined) return null;
    if (!this.clinicalCrypto) return value;
    return decryptClinicalText(value, this.clinicalCrypto.primaryKey, {
      aad: professionalId,
      fallbackKeys: this.clinicalCrypto.fallbackKeys,
    });
  }

  private decryptClinicalRequired(value: string, professionalId: string): string {
    if (!this.clinicalCrypto) return value;
    return decryptClinicalText(value, this.clinicalCrypto.primaryKey, {
      aad: professionalId,
      fallbackKeys: this.clinicalCrypto.fallbackKeys,
    });
  }

  private async findProfessionalOrThrow(
    professionalId: string,
  ): Promise<Professional> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: professionalId },
    });
    if (!professional || !professional.isActive) {
      throw new PanelError('Profissional não encontrado.', 404);
    }
    return professional;
  }

  private toPublicProfile(professional: Professional) {
    return {
      id: professional.id,
      name: professional.name,
      email: professional.email,
      avatarUrl: professional.avatarUrl,
      crp: professional.crp,
      phone: professional.phone,
      slug: professional.slug,
      publicSlug: professional.slug,
      timezone: professional.timezone,
      timeFormat: professional.timeFormat === '12h' ? '12h' : '24h',
      sessionDurationMinutes: professional.sessionDurationMinutes,
      bufferMinutes: professional.bufferMinutes,
      minAdvanceHours: professional.minAdvanceHours,
      bookingWindowDays: professional.bookingWindowDays,
      bookingOpenUntil: professional.bookingOpenUntil
        ? toDateOnlyIso(professional.bookingOpenUntil)
        : null,
      isBookingOpen: professional.isBookingOpen,
      googleCalendarConnected: professional.googleCalendarConnected,
      googleCalendarId: professional.googleCalendarId?.trim() || 'primary',
      autoCreateGoogleMeet: professional.autoCreateGoogleMeet,
      googleCalendarReminders: normalizeGoogleCalendarReminders(
        professional.googleCalendarReminders,
      ),
      invitePatientToGoogleEvent: professional.invitePatientToGoogleEvent,
      requireBookingApproval: professional.requireBookingApproval,
      offersOnline: professional.offersOnline,
      offersInPerson: professional.offersInPerson,
      clinicAddress: professional.clinicAddress,
      defaultSessionPriceCents: professional.defaultSessionPriceCents ?? null,
      pixKey: professional.pixKey ?? null,
      pixKeyType: professional.pixKeyType ?? null,
      pixRecipientName: professional.pixRecipientName ?? null,
      pixRecipientCity: professional.pixRecipientCity ?? null,
      publicBookingPath: `/agendar/${professional.slug}`,
    };
  }

  async getProfile(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    return this.toPublicProfile(professional);
  }

  async updateProfile(professionalId: string, input: UpdatePanelProfileInput) {
    const current = await this.findProfessionalOrThrow(professionalId);

    let normalizedSlug: string | undefined;
    const rawSlugInput = input.slug !== undefined ? input.slug : input.publicSlug;
    if (rawSlugInput !== undefined) {
      normalizedSlug = normalizePublicSlug(rawSlugInput);
      if (
        normalizedSlug.length < 3 ||
        normalizedSlug.length > 60 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)
      ) {
        throw new PanelError(
          'Endereço do link inválido. Use apenas letras minúsculas, números e hífen, com pelo menos 3 caracteres.',
          400,
        );
      }

      if (normalizedSlug !== current.slug) {
        const conflict = await this.prisma.professional.findFirst({
          where: {
            slug: normalizedSlug,
            id: { not: professionalId },
          },
          select: { id: true },
        });
        if (conflict) {
          throw new PanelError(
            'Este link público já está em uso por outro profissional. Escolha outro endereço.',
            409,
          );
        }
      }
    }

    let normalizedPhone: string | null | undefined;
    if (input.phone !== undefined) {
      if (input.phone === null || input.phone.trim() === '') {
        normalizedPhone = null;
      } else {
        const digits = normalizePhone(input.phone);
        if (digits.length < 10 || digits.length > 15) {
          throw new PanelError(
            'Telefone WhatsApp inválido. Informe DDD e número (ex.: 11999998888).',
            400,
          );
        }
        normalizedPhone = digits;
      }
    }

    let bookingOpenUntilValue: Date | null | undefined;
    if (input.bookingOpenUntil !== undefined) {
      bookingOpenUntilValue =
        input.bookingOpenUntil === null || input.bookingOpenUntil.trim() === ''
          ? null
          : dateOnlyIsoToUtcDate(input.bookingOpenUntil);
    }

    const nextOffersOnline = input.offersOnline ?? current.offersOnline;
    const nextOffersInPerson = input.offersInPerson ?? current.offersInPerson;
    if (!nextOffersOnline && !nextOffersInPerson) {
      throw new PanelError(
        'Mantenha ao menos uma modalidade ativa (Online ou Presencial).',
        400,
      );
    }

    let remindersData: Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined;
    if (input.googleCalendarReminders !== undefined) {
      if (input.googleCalendarReminders === null) {
        remindersData = Prisma.JsonNull;
      } else {
        const normalized = normalizeGoogleCalendarReminders(
          input.googleCalendarReminders,
        );
        remindersData = normalized as unknown as Prisma.InputJsonValue;
      }
    }

    let updated: Professional;
    try {
      updated = await this.prisma.professional.update({
        where: { id: professionalId },
        data: {
          name: input.name?.trim(),
          crp:
            input.crp !== undefined
              ? input.crp && input.crp.trim().length > 0
                ? input.crp.trim()
                : null
              : undefined,
          phone: normalizedPhone,
          slug: normalizedSlug,
          timeFormat: input.timeFormat,
          sessionDurationMinutes: input.sessionDurationMinutes,
          bufferMinutes: input.bufferMinutes,
          minAdvanceHours: input.minAdvanceHours,
          bookingWindowDays: input.bookingWindowDays,
          bookingOpenUntil: bookingOpenUntilValue,
          isBookingOpen: input.isBookingOpen,
          autoCreateGoogleMeet: input.autoCreateGoogleMeet,
          googleCalendarId:
            input.googleCalendarId !== undefined
              ? input.googleCalendarId && input.googleCalendarId.trim().length > 0
                ? input.googleCalendarId.trim()
                : null
              : undefined,
          ...(remindersData !== undefined
            ? { googleCalendarReminders: remindersData }
            : {}),
          invitePatientToGoogleEvent: input.invitePatientToGoogleEvent,
          requireBookingApproval: input.requireBookingApproval,
          offersOnline: input.offersOnline,
          offersInPerson: input.offersInPerson,
          clinicAddress:
            input.clinicAddress !== undefined
              ? input.clinicAddress && input.clinicAddress.trim().length > 0
                ? input.clinicAddress.trim()
                : null
              : undefined,
          defaultSessionPriceCents: input.defaultSessionPriceCents,
          pixKey:
            input.pixKey !== undefined
              ? input.pixKey && input.pixKey.trim().length > 0
                ? input.pixKey.trim()
                : null
              : undefined,
          pixKeyType: input.pixKeyType,
          pixRecipientName:
            input.pixRecipientName !== undefined
              ? input.pixRecipientName && input.pixRecipientName.trim().length > 0
                ? input.pixRecipientName.trim()
                : null
              : undefined,
          pixRecipientCity:
            input.pixRecipientCity !== undefined
              ? input.pixRecipientCity && input.pixRecipientCity.trim().length > 0
                ? input.pixRecipientCity.trim()
                : null
              : undefined,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const metaTarget = Array.isArray(error.meta?.target)
          ? error.meta.target.join(',')
          : String(error.meta?.target ?? '');
        if (!metaTarget || metaTarget.includes('slug') || normalizedSlug !== undefined) {
          throw new PanelError(
            'Este link público já está em uso por outro profissional. Escolha outro endereço.',
            409,
          );
        }
      }
      throw error;
    }

    return this.toPublicProfile(updated);
  }

  async listGoogleCalendars(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const selectedCalendarId = professional.googleCalendarId?.trim() || 'primary';

    if (!professional.googleCalendarConnected) {
      return {
        connected: false,
        selectedCalendarId,
        calendars: [],
      };
    }

    try {
      const calendars = await this.schedulingService.listGoogleCalendars(
        professional,
      );
      return {
        connected: true,
        selectedCalendarId,
        calendars,
      };
    } catch {
      return {
        connected: true,
        selectedCalendarId,
        calendars: [],
        warning:
          'Não foi possível carregar os calendários do Google agora. A seleção salva foi mantida.',
      };
    }
  }

  async createDedicatedGoogleCalendar(
    professionalId: string,
    input: { name?: string; backgroundColor?: string },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    if (!professional.googleCalendarConnected) {
      throw new PanelError(
        'Conecte sua conta Google antes de criar uma agenda exclusiva.',
        400,
      );
    }

    const summary = input.name?.trim() || 'Atendimentos — Consultório';
    const timeZone = professional.timezone || 'America/Sao_Paulo';
    const backgroundColor = input.backgroundColor?.trim() || '#1f6f5b';
    const defaultReminders = DEFAULT_DEDICATED_CALENDAR_REMINDERS;

    let created;
    try {
      created = await this.schedulingService.createDedicatedGoogleCalendar(
        professional,
        {
          summary,
          description:
            'Agenda exclusiva de atendimentos clínicos sincronizada com o painel.',
          timeZone,
          backgroundColor,
          foregroundColor: '#ffffff',
          defaultReminders,
        },
      );
    } catch (error) {
      if (
        error instanceof GoogleCalendarScopeError ||
        isGoogleInsufficientScopeError(error)
      ) {
        throw new PanelError(
          'Sua conta Google conectada ainda não tem permissão para criar agendas. Clique em "Reconectar" para autorizar o acesso completo ao Google Calendar e tente novamente.',
          403,
        );
      }
      throw new PanelError(
        'Não foi possível criar a agenda exclusiva no Google Calendar agora. Tente novamente em instantes.',
        502,
      );
    }

    const currentRem = normalizeGoogleCalendarReminders(
      professional.googleCalendarReminders,
    );
    const shouldSetDefaultReminders =
      !professional.googleCalendarReminders || currentRem.useDefault;
    const nextReminders: GoogleCalendarRemindersConfig | undefined =
      shouldSetDefaultReminders
        ? { useDefault: false, overrides: defaultReminders }
        : undefined;

    const updated = await this.prisma.professional.update({
      where: { id: professionalId },
      data: {
        googleCalendarId: created.id,
        ...(nextReminders
          ? {
              googleCalendarReminders:
                nextReminders as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    return {
      calendar: created,
      selectedCalendarId: created.id,
      profile: this.toPublicProfile(updated),
    };
  }

  async getAvailability(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const todayIso = DateTime.now().setZone(professional.timezone).toISODate()!;
    const todayDateOnly = dateOnlyIsoToUtcDate(todayIso);

    const [rules, overrides] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId,
          date: { gte: todayDateOnly },
        },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      }),
    ]);

    return {
      timezone: professional.timezone,
      rules: rules.map((r) => ({
        id: r.id,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        isActive: r.isActive,
      })),
      overrides: overrides.map((o) => ({
        id: o.id,
        date: toDateOnlyIso(o.date),
        type: o.type,
        startTime: o.startTime,
        endTime: o.endTime,
        reason: o.reason,
      })),
    };
  }

  async updateAvailability(
    professionalId: string,
    input: {
      rules: PanelWeeklyRuleInput[];
      overrides?: PanelOverrideInput[];
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);

    const activeByDay = new Map<number, Array<{ start: number; end: number }>>();
    for (const rule of input.rules) {
      const start = timeToMinutes(rule.startTime);
      const end = timeToMinutes(rule.endTime);
      if (end <= start) {
        throw new PanelError(
          `Intervalo inválido no dia ${rule.dayOfWeek}: ${rule.startTime} - ${rule.endTime}.`,
          400,
        );
      }

      if (rule.isActive ?? true) {
        const existingList = activeByDay.get(rule.dayOfWeek) ?? [];
        for (const existing of existingList) {
          if (start < existing.end && end > existing.start) {
            throw new PanelError(
              `Turnos sobrepostos no dia ${rule.dayOfWeek}: ${rule.startTime} - ${rule.endTime}.`,
              400,
            );
          }
        }
        existingList.push({ start, end });
        activeByDay.set(rule.dayOfWeek, existingList);
      }
    }

    const todayIso = DateTime.now().setZone(professional.timezone).toISODate()!;
    const todayDateOnly = dateOnlyIsoToUtcDate(todayIso);

    if (input.overrides) {
      for (const ov of input.overrides) {
        if (!DateTime.fromISO(ov.date, { zone: professional.timezone }).isValid) {
          throw new PanelError(`Data inválida na exceção: ${ov.date}.`, 400);
        }
        if (ov.date < todayIso) {
          throw new PanelError(
            `Não é possível cadastrar bloqueio ou abertura para uma data passada (${ov.date}).`,
            400,
          );
        }
        const startTime = ov.startTime ?? null;
        const endTime = ov.endTime ?? null;
        if (ov.type === 'OPEN' && (!startTime || !endTime)) {
          const isNationalHoliday = Boolean(
            !startTime &&
              !endTime &&
              (await this.getHolidaysService().getHolidayByDate(ov.date)),
          );
          if (!isNationalHoliday) {
            throw new PanelError(
              'Aberturas extras exigem horário inicial e final.',
              400,
            );
          }
        }
        if ((startTime && !endTime) || (!startTime && endTime)) {
          throw new PanelError(
            'Informe início e fim juntos, ou deixe ambos vazios para bloquear o dia inteiro.',
            400,
          );
        }
        if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
          throw new PanelError(
            `Horário final deve ser maior que o inicial em ${ov.date}.`,
            400,
          );
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.availabilityRule.deleteMany({
        where: { professionalId },
      });

      if (input.rules.length > 0) {
        await tx.availabilityRule.createMany({
          data: input.rules.map((r) => ({
            professionalId,
            dayOfWeek: r.dayOfWeek,
            startTime: r.startTime,
            endTime: r.endTime,
            isActive: r.isActive ?? true,
          })),
        });
      }

      if (input.overrides !== undefined) {
        await tx.availabilityOverride.deleteMany({
          where: {
            professionalId,
            date: { gte: todayDateOnly },
          },
        });

        if (input.overrides.length > 0) {
          await tx.availabilityOverride.createMany({
            data: input.overrides.map((ov) => ({
              professionalId,
              date: dateOnlyIsoToUtcDate(ov.date),
              type: ov.type,
              startTime: ov.startTime ?? null,
              endTime: ov.endTime ?? null,
              reason: ov.reason?.trim() || null,
            })),
          });
        }
      }
    });

    return this.getAvailability(professionalId);
  }

  async listHolidays(professionalId: string, year?: number, now = new Date()) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const nowDt = DateTime.fromJSDate(now, { zone: professional.timezone });
    const todayIso = nowDt.toISODate()!;
    const { currentYear, nextYear } = getRollingHolidayYears(
      now,
      professional.timezone,
    );
    const targetYear = year ?? currentYear;

    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new PanelError('Ano inválido para consulta de feriados.', 400);
    }

    const availableYears = Array.from(
      new Set([currentYear, nextYear, targetYear]),
    ).sort((a, b) => a - b);

    const yearStart = dateOnlyIsoToUtcDate(`${targetYear}-01-01`);
    const yearEnd = dateOnlyIsoToUtcDate(`${targetYear}-12-31`);

    const [holidaysResult, overrides, activeRules] = await Promise.all([
      this.getHolidaysService().getHolidaysForYear(targetYear),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId,
          date: { gte: yearStart, lte: yearEnd },
        },
      }),
      this.prisma.availabilityRule.findMany({
        where: {
          professionalId,
          isActive: true,
        },
        select: { dayOfWeek: true },
      }),
    ]);

    const activeWeekdays = new Set(activeRules.map((r) => r.dayOfWeek));
    const overrideByDate = new Map(
      overrides.map((o) => [toDateOnlyIso(o.date), o] as const),
    );

    const holidays = holidaysResult.holidays.map((h) => {
      const dt = DateTime.fromISO(h.date, { zone: professional.timezone });
      const override = overrideByDate.get(h.date);
      const isOpen = override?.type === AvailabilityOverrideType.OPEN;
      return {
        date: h.date,
        name: h.name,
        weekday: WEEKDAY_FULL_PT_BR[dt.weekday] ?? '',
        hasWeeklyRule: activeWeekdays.has(dt.weekday),
        isOpen,
        customStartTime: isOpen ? (override.startTime ?? null) : null,
        customEndTime: isOpen ? (override.endTime ?? null) : null,
        isPast: h.date < todayIso,
      };
    });

    return {
      year: targetYear,
      currentYear,
      nextYear,
      availableYears,
      source: holidaysResult.source,
      holidays,
    };
  }

  async openHolidayDate(
    professionalId: string,
    dateIso: string,
    input: { startTime?: string | null; endTime?: string | null } = {},
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const dt = DateTime.fromISO(dateIso, { zone: professional.timezone });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !dt.isValid) {
      throw new PanelError('Data de feriado inválida.', 400);
    }

    const todayIso = DateTime.fromJSDate(now, {
      zone: professional.timezone,
    }).toISODate()!;
    if (dateIso < todayIso) {
      throw new PanelError(
        'Não é possível liberar um feriado em data passada.',
        400,
      );
    }

    const holiday = await this.getHolidaysService().getHolidayByDate(dateIso);
    if (!holiday) {
      throw new PanelError(
        'Feriado nacional não encontrado para esta data.',
        404,
      );
    }

    const startTime = input.startTime?.trim() || null;
    const endTime = input.endTime?.trim() || null;
    if ((startTime && !endTime) || (!startTime && endTime)) {
      throw new PanelError(
        'Informe horário inicial e final juntos, ou deixe ambos vazios para seguir a grade normal.',
        400,
      );
    }
    if (
      startTime &&
      endTime &&
      timeToMinutes(endTime) <= timeToMinutes(startTime)
    ) {
      throw new PanelError(
        'Horário final deve ser maior que o horário inicial.',
        400,
      );
    }

    const targetDateOnly = dateOnlyIsoToUtcDate(dateIso);
    await this.prisma.$transaction(async (tx) => {
      await tx.availabilityOverride.deleteMany({
        where: {
          professionalId,
          date: targetDateOnly,
        },
      });
      await tx.availabilityOverride.create({
        data: {
          professionalId,
          date: targetDateOnly,
          type: AvailabilityOverrideType.OPEN,
          startTime,
          endTime,
          reason: `Feriado liberado: ${holiday.name}`,
        },
      });
    });

    return {
      date: dateIso,
      name: holiday.name,
      isOpen: true,
      customStartTime: startTime,
      customEndTime: endTime,
    };
  }

  async closeHolidayDate(professionalId: string, dateIso: string) {
    await this.findProfessionalOrThrow(professionalId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
      throw new PanelError('Data inválida.', 400);
    }

    const targetDateOnly = dateOnlyIsoToUtcDate(dateIso);
    const [holiday] = await Promise.all([
      this.getHolidaysService().getHolidayByDate(dateIso),
      this.prisma.availabilityOverride.deleteMany({
        where: {
          professionalId,
          date: targetDateOnly,
          type: AvailabilityOverrideType.OPEN,
        },
      }),
    ]);

    return {
      date: dateIso,
      name: holiday?.name ?? null,
      isOpen: false,
    };
  }

  private serializeAppointment(
    appt: {
      id: string;
      startsAt: Date;
      endsAt: Date;
      status: AppointmentStatus;
      modality: AppointmentModality;
      googleEventId: string | null;
      meetingUrl: string | null;
      notes?: string | null;
      rejectionReason?: string | null;
      priceCents?: number | null;
      paymentStatus?: string;
      paymentMethod?: string | null;
      paidAt?: Date | null;
      paymentNotes?: string | null;
      sessionTranscript?: string | null;
      lgpdConsentAt: Date | null;
      patient: {
        id: string;
        name: string | null;
        phone: string;
        email: string | null;
        cpf?: string | null;
      };
    },
    professional: Professional,
  ) {
    const startDt = DateTime.fromJSDate(appt.startsAt, {
      zone: professional.timezone,
    });
    return {
      id: appt.id,
      startsAt: appt.startsAt.toISOString(),
      endsAt: appt.endsAt.toISOString(),
      dateIso: startDt.toISODate()!,
      date: formatFullDatePtBr(appt.startsAt, professional.timezone),
      time: formatTimePtBr(appt.startsAt, professional.timezone),
      endTime: formatTimePtBr(appt.endsAt, professional.timezone),
      durationMinutes: Math.max(
        1,
        Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60_000),
      ),
      dateTimeLabel: formatDateTimePtBr(appt.startsAt, professional.timezone),
      status: appt.status,
      modality: appt.modality,
      clinicAddress:
        appt.modality === AppointmentModality.IN_PERSON
          ? (professional.clinicAddress ?? null)
          : null,
      externalEventId: appt.googleEventId,
      meetingUrl: appt.meetingUrl,
      notes: appt.notes ?? null,
      hasTranscript: Boolean(appt.sessionTranscript),
      rejectionReason: appt.rejectionReason ?? null,
      priceCents: appt.priceCents ?? null,
      paymentStatus: appt.paymentStatus ?? 'PENDING',
      paymentMethod: appt.paymentMethod ?? null,
      paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
      paymentNotes: appt.paymentNotes ?? null,
      lgpdConsentAt: appt.lgpdConsentAt?.toISOString() ?? null,
      patient: {
        id: appt.patient.id,
        name: appt.patient.name ?? 'Paciente',
        phone: appt.patient.phone,
        email: appt.patient.email,
        cpf: appt.patient.cpf ?? null,
        whatsappUrl: buildDirectWhatsAppUrl(appt.patient.phone),
      },
    };
  }

  async getSummary(professionalId: string, now = new Date()) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const nowDt = DateTime.fromJSDate(now, { zone: professional.timezone });
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();
    const monthStart = nowDt.startOf('month').toJSDate();
    const monthEnd = nowDt.plus({ months: 1 }).startOf('month').toJSDate();
    const currentMonth = nowDt.month;

    const [
      totalPatients,
      newPatientsThisMonth,
      patientsWithBirthDate,
      monthAppointmentsCount,
      pendingBookingRequestsCount,
      upcomingConfirmedCount,
      todayAppointments,
      unresolvedAppointments,
    ] = await Promise.all([
      this.prisma.patient.count({
        where: { professionalId },
      }),
      this.prisma.patient.count({
        where: {
          professionalId,
          createdAt: { gte: monthStart, lt: monthEnd },
        },
      }),
      this.prisma.patient.findMany({
        where: {
          professionalId,
          birthDate: { not: null },
        },
        select: {
          id: true,
          name: true,
          phone: true,
          birthDate: true,
        },
      }),
      this.prisma.appointment.count({
        where: {
          professionalId,
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { gte: monthStart, lt: monthEnd },
        },
      }),
      this.prisma.appointment.count({
        where: {
          professionalId,
          status: AppointmentStatus.PENDING,
        },
      }),
      this.prisma.appointment.count({
        where: {
          professionalId,
          status: AppointmentStatus.CONFIRMED,
          startsAt: { gte: now },
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          startsAt: { gte: todayStart, lt: todayEnd },
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
          endsAt: { lt: now },
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'desc' },
        take: 50,
      }),
    ]);

    const birthdaysThisMonth = patientsWithBirthDate
      .filter((p) => {
        if (!p.birthDate) return false;
        const iso = toDateOnlyIso(p.birthDate);
        return Number(iso.split('-')[1]) === currentMonth;
      })
      .map((p) => {
        const iso = toDateOnlyIso(p.birthDate!);
        const day = Number(iso.split('-')[2]);
        return {
          id: p.id,
          name: p.name ?? 'Paciente',
          phone: p.phone,
          day,
          birthDateIso: iso,
          whatsappUrl: buildDirectWhatsAppUrl(p.phone),
        };
      })
      .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));

    const todayActiveCount = todayAppointments.filter(
      (a) => a.status !== AppointmentStatus.CANCELLED,
    ).length;

    return {
      timezone: professional.timezone,
      todayDateIso: nowDt.toISODate()!,
      todayFullLabel: formatFullPortugueseDate(nowDt),
      metrics: {
        totalPatients,
        newPatientsThisMonth,
        birthdaysThisMonthCount: birthdaysThisMonth.length,
        monthAppointmentsCount,
        todayAppointmentsCount: todayActiveCount,
        pendingCount: upcomingConfirmedCount,
        pendingBookingRequestsCount,
        unresolvedCount: unresolvedAppointments.length,
      },
      birthdaysThisMonth,
      todayAppointments: todayAppointments.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
      unresolvedAppointments: unresolvedAppointments.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
    };
  }

  async getOverview(professionalId: string, now = new Date()) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();
    const currentMonth = nowDt.toFormat('yyyy-MM');

    const [
      todayAppointmentsRaw,
      pendingApprovalsCount,
      pendingAppointmentsRaw,
      financeData,
    ] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          status: { not: AppointmentStatus.CANCELLED },
          startsAt: { gte: todayStart, lt: todayEnd },
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.appointment.count({
        where: {
          professionalId,
          status: AppointmentStatus.PENDING,
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          status: AppointmentStatus.PENDING,
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
        take: 5,
      }),
      this.getFinance(
        professionalId,
        { month: currentMonth, paymentStatus: 'ALL' },
        now,
      ),
    ]);

    const todayCount = todayAppointmentsRaw.filter(
      (a) =>
        a.status === AppointmentStatus.CONFIRMED ||
        a.status === AppointmentStatus.COMPLETED,
    ).length;

    return {
      todayDateIso: nowDt.toISODate()!,
      todayFullLabel: formatFullDatePtBr(now, zone),
      todayCount,
      pendingApprovalsCount,
      monthSummary: financeData.summary,
      todayAppointments: todayAppointmentsRaw.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
      pendingAppointments: pendingAppointmentsRaw.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
    };
  }

  async listBookingRequests(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const requests = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        status: AppointmentStatus.PENDING,
      },
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
      take: 200,
    });

    return {
      timezone: professional.timezone,
      requests: requests.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
    };
  }

  async approveAppointment(professionalId: string, appointmentId: string) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Pedido de agendamento não encontrado.', 404);
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new PanelError('Este pedido já foi processado.', 409);
    }

    try {
      const updated = await this.prisma.appointment.updateMany({
        where: {
          id: appointment.id,
          professionalId,
          status: AppointmentStatus.PENDING,
        },
        data: {
          status: AppointmentStatus.CONFIRMED,
          cancelledAt: null,
          rejectionReason: null,
        },
      });
      if (updated.count === 0) {
        throw new PanelError('Este pedido já foi processado.', 409);
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PanelError(
          'Já existe outra consulta confirmada neste mesmo horário.',
          409,
        );
      }
      throw error;
    }

    const syncResult = await this.schedulingService.syncApprovedAppointment({
      professional: appointment.professional,
      appointmentId: appointment.id,
      patientName: appointment.patient.name ?? 'Paciente',
      patientEmail: appointment.patient.email,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      modality: appointment.modality,
      notes: appointment.notes,
    });

    const refreshed = await this.prisma.appointment.findFirst({
      where: { id: appointment.id, professionalId },
      include: { patient: true },
    });

    const mergedAppt = refreshed ?? {
      ...appointment,
      status: AppointmentStatus.CONFIRMED,
      googleEventId: syncResult.googleEventId ?? appointment.googleEventId,
      meetingUrl: syncResult.meetingUrl ?? appointment.meetingUrl,
      cancelledAt: null,
      rejectionReason: null,
    };

    const patientName = mergedAppt.patient.name ?? 'Paciente';
    const dateLabel = formatFullDatePtBr(
      mergedAppt.startsAt,
      appointment.professional.timezone,
    );
    const timeLabel = formatTimePtBr(
      mergedAppt.startsAt,
      appointment.professional.timezone,
    );
    const modalityLabel =
      mergedAppt.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online';

    let msg = `Olá, ${patientName}! Sua consulta ${modalityLabel} com ${appointment.professional.name} foi confirmada para ${dateLabel} às ${timeLabel}.`;
    if (mergedAppt.modality === AppointmentModality.ONLINE && mergedAppt.meetingUrl) {
      msg += ` Link do Google Meet: ${mergedAppt.meetingUrl}`;
    } else if (
      mergedAppt.modality === AppointmentModality.IN_PERSON &&
      appointment.professional.clinicAddress
    ) {
      msg += ` Endereço: ${appointment.professional.clinicAddress}.`;
    }

    await this.confirmationEmailService?.sendInitialConfirmation({
      professionalId,
      appointmentId: mergedAppt.id,
      professionalName: appointment.professional.name,
      professionalCrp: appointment.professional.crp,
      professionalEmail: appointment.professional.email,
      clinicAddress: appointment.professional.clinicAddress,
      patientName,
      patientEmail: mergedAppt.patient.email,
      startsAt: mergedAppt.startsAt,
      endsAt: mergedAppt.endsAt,
      timezone: appointment.professional.timezone,
      modality: mergedAppt.modality,
      meetingUrl: mergedAppt.meetingUrl,
    });

    return {
      appointment: this.serializeAppointment(mergedAppt, appointment.professional),
      whatsappUrl: buildPatientWhatsAppUrl(mergedAppt.patient.phone, msg),
    };
  }

  async rejectAppointment(
    professionalId: string,
    appointmentId: string,
    reason?: string | null,
    now = new Date(),
  ) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Pedido de agendamento não encontrado.', 404);
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new PanelError('Este pedido já foi processado.', 409);
    }

    const trimmedReason = reason && reason.trim().length > 0 ? reason.trim() : null;
    await this.prisma.appointment.updateMany({
      where: {
        id: appointment.id,
        professionalId,
        status: AppointmentStatus.PENDING,
      },
      data: {
        status: AppointmentStatus.CANCELLED,
        cancelledAt: new Date(),
        rejectionReason: trimmedReason,
      },
    });

    const refreshed = await this.prisma.appointment.findFirst({
      where: { id: appointment.id, professionalId },
      include: { patient: true },
    });

    const mergedAppt = refreshed ?? {
      ...appointment,
      status: AppointmentStatus.CANCELLED,
      cancelledAt: new Date(),
      rejectionReason: trimmedReason,
    };

    const isFutureSession = appointment.startsAt.getTime() > now.getTime();
    const waitingListSuggestions =
      isFutureSession && typeof this.prisma.patient?.findMany === 'function'
        ? await this.listWaitingListPatients(professionalId)
        : [];

    const patientName = mergedAppt.patient.name ?? 'Paciente';
    const dateLabel = formatFullDatePtBr(
      mergedAppt.startsAt,
      appointment.professional.timezone,
    );
    const timeLabel = formatTimePtBr(
      mergedAppt.startsAt,
      appointment.professional.timezone,
    );
    const reasonSuffix = trimmedReason ? ` Motivo: ${trimmedReason}.` : '';
    const msg = `Olá, ${patientName}! Infelizmente não poderei confirmar o pedido de consulta para ${dateLabel} às ${timeLabel}.${reasonSuffix} Se desejar, você pode escolher outro horário pelo link de agendamento.`;

    return {
      appointment: this.serializeAppointment(mergedAppt, appointment.professional),
      whatsappUrl: buildPatientWhatsAppUrl(mergedAppt.patient.phone, msg),
      waitingListSuggestions,
    };
  }

  async getSlotsPreview(professionalId: string, dateIso: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const dayStartDt = DateTime.fromISO(dateIso, {
      zone: professional.timezone,
    }).startOf('day');
    if (!dayStartDt.isValid) {
      throw new PanelError('Data inválida.', 400);
    }
    const dayEndDt = dayStartDt.plus({ days: 1 });

    const [freeSlots, dayAppointments, holidayInfo] = await Promise.all([
      this.schedulingService.getAvailableSlots(professional, dateIso),
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: dayStartDt.toJSDate() },
          startsAt: { lt: dayEndDt.toJSDate() },
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.getHolidaysService().getHolidayByDate(dateIso),
    ]);

    const holidayOverrides = holidayInfo
      ? await this.prisma.availabilityOverride.findMany({
          where: {
            professionalId,
            date: dateOnlyIsoToUtcDate(dateIso),
          },
        })
      : [];
    const openHolidayOverride = holidayOverrides.find(
      (ov) => ov.type === AvailabilityOverrideType.OPEN,
    );

    const safeBufferMinutes = normalizeBufferMinutes(professional.bufferMinutes);
    const bufferMs = safeBufferMinutes * 60_000;

    return {
      date: dateIso,
      timezone: professional.timezone,
      sessionDurationMinutes: professional.sessionDurationMinutes,
      bufferMinutes: safeBufferMinutes,
      holiday: holidayInfo
        ? {
            date: holidayInfo.date,
            name: holidayInfo.name,
            isOpen: Boolean(openHolidayOverride),
            customStartTime: openHolidayOverride?.startTime ?? null,
            customEndTime: openHolidayOverride?.endTime ?? null,
          }
        : null,
      freeSlots: freeSlots.map((slot) => ({
        time: slot.label,
        endTime: formatTimePtBr(slot.endsAt, professional.timezone),
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      })),
      busyIntervals: dayAppointments.map((appt) => {
        const effectiveEnd = new Date(appt.endsAt.getTime() + bufferMs);
        return {
          id: appt.id,
          startTime: formatTimePtBr(appt.startsAt, professional.timezone),
          endTime: formatTimePtBr(appt.endsAt, professional.timezone),
          effectiveEndTime: formatTimePtBr(effectiveEnd, professional.timezone),
          startsAt: appt.startsAt.toISOString(),
          endsAt: appt.endsAt.toISOString(),
          effectiveEndsAt: effectiveEnd.toISOString(),
          status: appt.status,
          patientName: appt.patient.name ?? 'Paciente',
        };
      }),
    };
  }

  async listAppointments(
    professionalId: string,
    filters: {
      from?: string;
      to?: string;
      status?: AppointmentStatus;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const where: Prisma.AppointmentWhereInput = {
      professionalId,
    };

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.from || filters.to) {
      const startsAtFilter: Prisma.DateTimeFilter = {};
      if (filters.from) {
        const fromDt = DateTime.fromISO(filters.from, {
          zone: professional.timezone,
        }).startOf('day');
        if (!fromDt.isValid) {
          throw new PanelError('Data inicial inválida.', 400);
        }
        startsAtFilter.gte = fromDt.toJSDate();
      }
      if (filters.to) {
        const toDt = DateTime.fromISO(filters.to, {
          zone: professional.timezone,
        })
          .plus({ days: 1 })
          .startOf('day');
        if (!toDt.isValid) {
          throw new PanelError('Data final inválida.', 400);
        }
        startsAtFilter.lt = toDt.toJSDate();
      }
      where.startsAt = startsAtFilter;
    }

    const appointments = await this.prisma.appointment.findMany({
      where,
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
      take: 300,
    });

    return {
      timezone: professional.timezone,
      appointments: appointments.map((appt) =>
        this.serializeAppointment(appt, professional),
      ),
    };
  }

  private resolveManualSessionDuration(
    professional: Professional,
    input: { time: string; endTime?: string; durationMinutes?: number },
  ): number {
    let durationMinutes =
      input.durationMinutes ?? professional.sessionDurationMinutes;
    if (input.endTime) {
      const startMins = timeToMinutes(input.time);
      const endMins = timeToMinutes(input.endTime);
      if (endMins <= startMins) {
        throw new PanelError(
          'Horário de término deve ser maior que o horário de início.',
          400,
        );
      }
      durationMinutes = endMins - startMins;
      if (durationMinutes < 15 || durationMinutes > 240) {
        throw new PanelError(
          'A duração da sessão deve estar entre 15 e 240 minutos.',
          400,
        );
      }
    }
    return durationMinutes;
  }

  private async resolvePatientForManualAppointment(
    professionalId: string,
    input: Pick<CreateManualAppointmentInput, 'patientId' | 'newPatient'>,
  ): Promise<{
    patientId: string;
    patientName: string;
    patientEmail: string | null;
    patientCustomPriceCents: number | null;
  }> {
    if (input.patientId) {
      const existingPatient = await this.prisma.patient.findFirst({
        where: {
          id: input.patientId,
          professionalId,
        },
      });
      if (!existingPatient) {
        throw new PanelError('Paciente não encontrado.', 404);
      }
      return {
        patientId: existingPatient.id,
        patientName: existingPatient.name ?? 'Paciente',
        patientEmail: existingPatient.email ?? null,
        patientCustomPriceCents: existingPatient.customSessionPriceCents ?? null,
      };
    }

    if (input.newPatient) {
      const validPhone = parseValidBrazilianPhone(input.newPatient.phone);
      if (!validPhone) {
        throw new PanelError(
          'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
          400,
        );
      }
      const trimmedName = input.newPatient.name.trim();
      const patient = await this.schedulingService.upsertPatientContact(
        professionalId,
        {
          phone: validPhone,
          name: trimmedName,
          email: input.newPatient.email ?? null,
        },
      );
      return {
        patientId: patient.id,
        patientName: patient.name ?? trimmedName,
        patientEmail: patient.email ?? null,
        patientCustomPriceCents: patient.customSessionPriceCents ?? null,
      };
    }

    throw new PanelError(
      'Selecione um paciente ou informe os dados do novo paciente.',
      400,
    );
  }

  private serializeCreatedManualAppointment(params: {
    professional: Professional;
    created: {
      appointmentId: string;
      googleEventId: string | null;
      startsAt: Date;
      endsAt: Date;
      meetingUrl?: string | null;
    };
    saved: {
      id: string;
      startsAt: Date;
      endsAt: Date;
      status: AppointmentStatus;
      modality: AppointmentModality;
      googleEventId: string | null;
      meetingUrl: string | null;
      notes: string | null;
      rejectionReason: string | null;
      priceCents: number | null;
      paymentStatus: string;
      paymentMethod: string | null;
      paidAt: Date | null;
      paymentNotes: string | null;
      lgpdConsentAt: Date | null;
      patient: {
        id: string;
        name: string | null;
        phone: string;
        email: string | null;
        cpf?: string | null;
      };
    } | null;
    fallback: {
      dateIso: string;
      time: string;
      durationMinutes: number;
      modality: AppointmentModality;
      notes?: string | null;
      priceCents: number | null;
      patientId: string;
      patientName: string;
    };
  }) {
    const { professional, created, saved, fallback } = params;
    if (saved) {
      return this.serializeAppointment(saved, professional);
    }

    return {
      id: created.appointmentId,
      startsAt: created.startsAt.toISOString(),
      endsAt: created.endsAt.toISOString(),
      dateIso: fallback.dateIso,
      date: formatFullDatePtBr(created.startsAt, professional.timezone),
      time: fallback.time,
      endTime: formatTimePtBr(created.endsAt, professional.timezone),
      durationMinutes: fallback.durationMinutes,
      dateTimeLabel: formatDateTimePtBr(created.startsAt, professional.timezone),
      status: AppointmentStatus.CONFIRMED,
      modality: fallback.modality,
      clinicAddress:
        fallback.modality === AppointmentModality.IN_PERSON
          ? (professional.clinicAddress ?? null)
          : null,
      externalEventId: created.googleEventId,
      meetingUrl: created.meetingUrl ?? null,
      notes: fallback.notes?.trim() || null,
      rejectionReason: null,
      priceCents: fallback.priceCents,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      lgpdConsentAt: null,
      patient: {
        id: fallback.patientId,
        name: fallback.patientName,
        phone: '',
        email: null,
        whatsappUrl: null,
      },
    };
  }

  async createManualAppointment(
    professionalId: string,
    input: CreateManualAppointmentInput,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);

    if (!DateTime.fromISO(input.date, { zone: professional.timezone }).isValid) {
      throw new PanelError('Data inválida.', 400);
    }

    const startDt = parseLocalDateTime(
      input.date,
      input.time,
      professional.timezone,
    );
    const durationMinutes = this.resolveManualSessionDuration(
      professional,
      input,
    );

    const startsAt = startDt.toJSDate();
    const endsAt = startDt.plus({ minutes: durationMinutes }).toJSDate();

    const {
      patientId,
      patientName,
      patientEmail,
      patientCustomPriceCents,
    } = await this.resolvePatientForManualAppointment(professionalId, input);

    const resolvedPriceCents =
      input.priceCents !== undefined
        ? input.priceCents
        : (patientCustomPriceCents ?? professional.defaultSessionPriceCents ?? null);

    let created;
    try {
      created = await this.schedulingService.bookAppointment({
        professional,
        patientId,
        patientName,
        patientEmail,
        startsAt,
        endsAt,
        modality: input.modality,
        initialStatus: AppointmentStatus.CONFIRMED,
        priceCents: resolvedPriceCents,
        notes: input.notes ?? null,
        bypassScheduleRules: true,
      });
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        throw new PanelError(error.message, 409);
      }
      throw error;
    }

    const saved = await this.prisma.appointment.findFirst({
      where: {
        id: created.appointmentId,
        professionalId,
      },
      include: {
        patient: true,
      },
    });

    await this.confirmationEmailService?.sendInitialConfirmation({
      professionalId,
      appointmentId: created.appointmentId,
      professionalName: professional.name,
      professionalCrp: professional.crp,
      professionalEmail: professional.email,
      clinicAddress: professional.clinicAddress,
      patientName: saved?.patient.name ?? patientName,
      patientEmail: saved?.patient.email ?? patientEmail,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      timezone: professional.timezone,
      modality: input.modality,
      meetingUrl: saved?.meetingUrl ?? created.meetingUrl ?? null,
    });

    return {
      appointment: this.serializeCreatedManualAppointment({
        professional,
        created,
        saved,
        fallback: {
          dateIso: input.date,
          time: input.time,
          durationMinutes,
          modality: input.modality,
          notes: input.notes,
          priceCents: resolvedPriceCents,
          patientId,
          patientName,
        },
      }),
    };
  }

  async createRecurringAppointments(
    professionalId: string,
    input: CreateRecurringAppointmentsInput,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const baseDt = DateTime.fromISO(input.date, { zone: professional.timezone });
    if (!baseDt.isValid) {
      throw new PanelError('Data inválida.', 400);
    }

    const durationMinutes = this.resolveManualSessionDuration(
      professional,
      input,
    );
    const occurrences = input.recurrence.occurrences;
    if (!Number.isInteger(occurrences) || occurrences < 1 || occurrences > 52) {
      throw new PanelError(
        'A quantidade de sessões recorrentes deve estar entre 1 e 52.',
        400,
      );
    }

    const skipBlockedHolidays =
      input.recurrence.skip_blocked_holidays ??
      input.recurrence.skipBlockedHolidays ??
      true;
    const stepDays = input.recurrence.frequency === 'BIWEEKLY' ? 14 : 7;

    const candidateDates: string[] = [];
    for (let i = 0; i < occurrences; i += 1) {
      candidateDates.push(baseDt.plus({ days: i * stepDays }).toISODate()!);
    }

    const holidayByDate = new Map<string, string>();
    const openOverrideDates = new Set<string>();

    if (skipBlockedHolidays && candidateDates.length > 0) {
      const years = Array.from(
        new Set(candidateDates.map((d) => Number(d.slice(0, 4)))),
      );
      const firstDateUtc = dateOnlyIsoToUtcDate(candidateDates[0]!);
      const lastDateUtc = dateOnlyIsoToUtcDate(
        candidateDates[candidateDates.length - 1]!,
      );

      const [holidayResults, openOverrides] = await Promise.all([
        Promise.all(
          years.map((year) => this.getHolidaysService().getHolidaysForYear(year)),
        ),
        typeof this.prisma.availabilityOverride?.findMany === 'function'
          ? this.prisma.availabilityOverride.findMany({
              where: {
                professionalId,
                type: AvailabilityOverrideType.OPEN,
                date: {
                  gte: firstDateUtc,
                  lte: lastDateUtc,
                },
              },
              select: { date: true, type: true },
            })
          : Promise.resolve([]),
      ]);

      for (const res of holidayResults) {
        for (const h of res.holidays) {
          holidayByDate.set(h.date, h.name);
        }
      }
      for (const ov of openOverrides) {
        if (ov.type === AvailabilityOverrideType.OPEN) {
          openOverrideDates.add(toDateOnlyIso(ov.date));
        }
      }
    }

    const {
      patientId,
      patientName,
      patientEmail,
      patientCustomPriceCents,
    } = await this.resolvePatientForManualAppointment(professionalId, input);

    const resolvedPriceCents =
      input.priceCents !== undefined
        ? input.priceCents
        : (patientCustomPriceCents ?? professional.defaultSessionPriceCents ?? null);

    const createdAppointments: Array<
      ReturnType<PanelService['serializeCreatedManualAppointment']>
    > = [];
    const skippedHolidays: Array<{ date: string; name: string }> = [];
    const skippedConflicts: Array<{ date: string; reason: string }> = [];

    for (const dateIso of candidateDates) {
      if (
        skipBlockedHolidays &&
        holidayByDate.has(dateIso) &&
        !openOverrideDates.has(dateIso)
      ) {
        skippedHolidays.push({
          date: dateIso,
          name: holidayByDate.get(dateIso)!,
        });
        continue;
      }

      const occurrenceStartDt = parseLocalDateTime(
        dateIso,
        input.time,
        professional.timezone,
      );
      const startsAt = occurrenceStartDt.toJSDate();
      const endsAt = occurrenceStartDt
        .plus({ minutes: durationMinutes })
        .toJSDate();

      let created;
      try {
        created = await this.schedulingService.bookAppointment({
          professional,
          patientId,
          patientName,
          patientEmail,
          startsAt,
          endsAt,
          modality: input.modality,
          initialStatus: AppointmentStatus.CONFIRMED,
          priceCents: resolvedPriceCents,
          notes: input.notes ?? null,
          bypassScheduleRules: true,
        });
      } catch (error) {
        if (error instanceof SlotUnavailableError) {
          skippedConflicts.push({ date: dateIso, reason: error.message });
          continue;
        }
        throw error;
      }

      const saved = await this.prisma.appointment.findFirst({
        where: {
          id: created.appointmentId,
          professionalId,
        },
        include: {
          patient: true,
        },
      });

      await this.confirmationEmailService?.sendInitialConfirmation({
        professionalId,
        appointmentId: created.appointmentId,
        professionalName: professional.name,
        professionalCrp: professional.crp,
        professionalEmail: professional.email,
        clinicAddress: professional.clinicAddress,
        patientName: saved?.patient.name ?? patientName,
        patientEmail: saved?.patient.email ?? patientEmail,
        startsAt: created.startsAt,
        endsAt: created.endsAt,
        timezone: professional.timezone,
        modality: input.modality,
        meetingUrl: saved?.meetingUrl ?? created.meetingUrl ?? null,
      });

      createdAppointments.push(
        this.serializeCreatedManualAppointment({
          professional,
          created,
          saved,
          fallback: {
            dateIso,
            time: input.time,
            durationMinutes,
            modality: input.modality,
            notes: input.notes,
            priceCents: resolvedPriceCents,
            patientId,
            patientName,
          },
        }),
      );
    }

    if (
      createdAppointments.length === 0 &&
      skippedConflicts.length > 0 &&
      skippedHolidays.length === 0
    ) {
      throw new PanelError(skippedConflicts[0]!.reason, 409);
    }

    return {
      appointment: createdAppointments[0] ?? null,
      appointments: createdAppointments,
      createdCount: createdAppointments.length,
      skippedHolidays,
      skippedConflicts,
      recurrence: {
        frequency: input.recurrence.frequency,
        occurrences,
        skip_blocked_holidays: skipBlockedHolidays,
      },
    };
  }

  async getAppointmentDetail(professionalId: string, appointmentId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    const latestEvolution =
      typeof this.prisma.clinicalEvolution?.findFirst === 'function'
        ? await this.prisma.clinicalEvolution.findFirst({
            where: {
              professionalId,
              patientId: appointment.patientId,
            },
            orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
          })
        : null;

    const decryptedExcerpt = latestEvolution
      ? extractLastLinesExcerpt(
          this.decryptClinicalRequired(latestEvolution.content, professionalId),
          2,
          240,
        )
      : null;

    const sessionTranscript = this.decryptClinicalNullable(
      (appointment as { sessionTranscript?: string | null }).sessionTranscript,
      professionalId,
    );

    return {
      appointment: this.serializeAppointment(appointment, professional),
      sessionTranscript,
      preSessionSummary: {
        financial: {
          paymentStatus: appointment.paymentStatus ?? 'PENDING',
          priceCents: appointment.priceCents ?? null,
          paymentMethod: appointment.paymentMethod ?? null,
          paidAt: appointment.paidAt ? appointment.paidAt.toISOString() : null,
          paymentNotes: appointment.paymentNotes ?? null,
        },
        lastEvolution: latestEvolution
          ? {
              id: latestEvolution.id,
              sessionDate: toDateOnlyIso(latestEvolution.sessionDate),
              title: this.decryptClinicalNullable(
                latestEvolution.title,
                professionalId,
              ),
              excerpt: decryptedExcerpt,
            }
          : null,
      },
    };
  }

  async updateAppointmentTranscript(
    professionalId: string,
    appointmentId: string,
    sessionTranscript: string | null,
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      select: { id: true },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    const normalized = this.trimOrNull(sessionTranscript) ?? null;
    const encrypted =
      normalized !== null
        ? (this.encryptClinicalNullable(normalized, professionalId) ?? null)
        : null;

    await this.prisma.appointment.updateMany({
      where: {
        id: appointment.id,
        professionalId,
      },
      data: {
        sessionTranscript: encrypted,
      },
    });

    return {
      id: appointment.id,
      hasTranscript: Boolean(encrypted),
      sessionTranscript: normalized,
    };
  }

  async listWaitingListPatients(
    professionalId: string,
  ): Promise<WaitingListSuggestion[]> {
    await this.findProfessionalOrThrow(professionalId);
    const patients = await this.prisma.patient.findMany({
      where: {
        professionalId,
        status: 'ACTIVE',
        waitingList: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    return patients.map((patient) => ({
      id: patient.id,
      name: patient.name ?? 'Sem nome',
      socialName: patient.socialName ?? null,
      phone: patient.phone,
      preferredModality: patient.preferredModality ?? null,
      waitingListPreference: patient.waitingListPreference ?? null,
      whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
    }));
  }

  async updateAppointmentStatus(
    professionalId: string,
    appointmentId: string,
    nextStatus: AppointmentStatus,
    now = new Date(),
  ) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    if (nextStatus === AppointmentStatus.CANCELLED) {
      if (appointment.status === AppointmentStatus.CANCELLED) {
        return {
          id: appointment.id,
          status: appointment.status,
          waitingListSuggestions: [] as WaitingListSuggestion[],
        };
      }

      if (
        appointment.status === AppointmentStatus.CONFIRMED ||
        appointment.status === AppointmentStatus.PENDING
      ) {
        await this.schedulingService.cancelAppointment(
          appointment.professional,
          appointment.id,
        );
      } else {
        await this.prisma.appointment.updateMany({
          where: { id: appointment.id, professionalId },
          data: {
            status: AppointmentStatus.CANCELLED,
            cancelledAt: new Date(),
          },
        });
      }

      const isFutureSession = appointment.startsAt.getTime() > now.getTime();
      const waitingListSuggestions =
        isFutureSession && typeof this.prisma.patient?.findMany === 'function'
          ? await this.listWaitingListPatients(professionalId)
          : [];

      return {
        id: appointment.id,
        status: AppointmentStatus.CANCELLED,
        waitingListSuggestions,
      };
    }

    if (
      nextStatus === AppointmentStatus.CONFIRMED &&
      appointment.status === AppointmentStatus.PENDING
    ) {
      const approved = await this.approveAppointment(
        professionalId,
        appointmentId,
      );
      return {
        id: approved.appointment.id,
        status: approved.appointment.status,
      };
    }

    try {
      await this.prisma.appointment.updateMany({
        where: { id: appointment.id, professionalId },
        data: {
          status: nextStatus,
          ...(nextStatus === AppointmentStatus.CONFIRMED
            ? { cancelledAt: null }
            : {}),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new PanelError(
          'Já existe outra consulta confirmada neste mesmo horário.',
          409,
        );
      }
      throw error;
    }

    return {
      id: appointment.id,
      status: nextStatus,
    };
  }

  async listPatients(
    professionalId: string,
    filters?:
      | string
      | { q?: string; status?: string; group?: string; waitingList?: boolean },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const normalizedFilters =
      typeof filters === 'string' ? { q: filters } : (filters ?? {});
    const trimmed = normalizedFilters.q?.trim();
    const digitsOnly = trimmed ? trimmed.replace(/\D/g, '') : '';

    const where: Prisma.PatientWhereInput = {
      professionalId,
      ...(normalizedFilters.status ? { status: normalizedFilters.status } : {}),
      ...(normalizedFilters.group ? { patientGroup: normalizedFilters.group } : {}),
      ...(normalizedFilters.waitingList !== undefined
        ? { waitingList: normalizedFilters.waitingList }
        : {}),
    };

    if (trimmed) {
      const orFilters: Prisma.PatientWhereInput[] = [
        { name: { contains: trimmed, mode: 'insensitive' } },
        { socialName: { contains: trimmed, mode: 'insensitive' } },
        { email: { contains: trimmed, mode: 'insensitive' } },
      ];
      if (digitsOnly.length > 0) {
        orFilters.push({ phone: { contains: digitsOnly } });
        orFilters.push({ secondaryPhone: { contains: digitsOnly } });
        orFilters.push({ cpf: { contains: digitsOnly } });
      }
      where.OR = orFilters;
    }

    const patients = await this.prisma.patient.findMany({
      where,
      include: {
        appointments: {
          where: { professionalId },
          orderBy: { startsAt: 'desc' },
          select: {
            id: true,
            startsAt: true,
            status: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      patients: patients.map((patient) => {
        const latest = patient.appointments[0];
        const sessionsCount = patient.appointments.filter(
          (a) => a.status !== AppointmentStatus.CANCELLED,
        ).length;
        return {
          id: patient.id,
          name: patient.name ?? 'Sem nome',
          socialName: patient.socialName ?? null,
          status: patient.status ?? 'ACTIVE',
          patientGroup: patient.patientGroup ?? 'ADULT',
          phone: patient.phone,
          secondaryPhone: patient.secondaryPhone ?? null,
          email: patient.email,
          cpf: patient.cpf,
          rg: patient.rg ?? null,
          gender: patient.gender ?? null,
          birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
          tags: Array.isArray(patient.tags) ? patient.tags : [],
          billingPlan: patient.billingPlan ?? 'PER_SESSION',
          customSessionPriceCents: patient.customSessionPriceCents ?? null,
          sendReminders: patient.sendReminders ?? true,
          notes: patient.notes,
          preferredModality: patient.preferredModality,
          waitingList: patient.waitingList ?? false,
          waitingListPreference: patient.waitingListPreference ?? null,
          whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
          sessionsCount,
          appointmentsCount: patient.appointments.length,
          lastAppointmentAt: latest ? latest.startsAt.toISOString() : null,
          lastAppointmentLabel: latest
            ? formatDateTimePtBr(latest.startsAt, professional.timezone)
            : null,
          lastAppointmentStatus: latest?.status ?? null,
        };
      }),
    };
  }

  async getPatientDetail(professionalId: string, patientId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        professionalId,
      },
      include: {
        appointments: {
          where: { professionalId },
          orderBy: { startsAt: 'desc' },
        },
      },
    });

    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    return {
      patient: {
        id: patient.id,
        name: patient.name ?? '',
        socialName: patient.socialName ?? null,
        status: patient.status ?? 'ACTIVE',
        patientGroup: patient.patientGroup ?? 'ADULT',
        phone: patient.phone,
        secondaryPhone: patient.secondaryPhone ?? null,
        email: patient.email,
        cpf: patient.cpf,
        rg: patient.rg ?? null,
        gender: patient.gender ?? null,
        birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
        tags: Array.isArray(patient.tags) ? patient.tags : [],
        billingPlan: patient.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents: patient.customSessionPriceCents ?? null,
        sendReminders: patient.sendReminders ?? true,
        notes: patient.notes,
        preferredModality: patient.preferredModality,
        zipCode: patient.zipCode ?? null,
        street: patient.street ?? null,
        addressNumber: patient.addressNumber ?? null,
        addressComplement: patient.addressComplement ?? null,
        neighborhood: patient.neighborhood ?? null,
        city: patient.city ?? null,
        state: patient.state ?? null,
        guardianName: patient.guardianName ?? null,
        guardianRelationship: patient.guardianRelationship ?? null,
        guardianPhone: patient.guardianPhone ?? null,
        guardianCpf: patient.guardianCpf ?? null,
        anamnesisNotes: this.decryptClinicalNullable(
          patient.anamnesisNotes,
          professionalId,
        ),
        clinicalHistory: this.decryptClinicalNullable(
          patient.clinicalHistory,
          professionalId,
        ),
        waitingList: patient.waitingList ?? false,
        waitingListPreference: patient.waitingListPreference ?? null,
        whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
        createdAt: patient.createdAt.toISOString(),
      },
      appointments: patient.appointments.map((appt) =>
        this.serializeAppointment(
          {
            ...appt,
            patient,
          },
          professional,
        ),
      ),
    };
  }

  private trimOrNull(val: string | null | undefined): string | null | undefined {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private parseOptionalPatientFields(
    input: ExpandedPatientFieldsInput & {
      cpf?: string | null;
      birthDate?: string | null;
      email?: string | null;
      notes?: string | null;
      preferredModality?: AppointmentModality | null;
    },
  ) {
    let cpf: string | null | undefined;
    if (input.cpf !== undefined) {
      const normalized = normalizeCpf(input.cpf);
      if (normalized !== null && normalized.length !== 11) {
        throw new PanelError('CPF inválido. Informe 11 dígitos.', 400);
      }
      cpf = normalized;
    }

    let guardianCpf: string | null | undefined;
    if (input.guardianCpf !== undefined) {
      const normalized = normalizeCpf(input.guardianCpf);
      if (normalized !== null && normalized.length !== 11) {
        throw new PanelError('CPF do responsável inválido. Informe 11 dígitos.', 400);
      }
      guardianCpf = normalized;
    }

    let secondaryPhone: string | null | undefined;
    if (input.secondaryPhone !== undefined) {
      if (input.secondaryPhone === null || input.secondaryPhone.trim() === '') {
        secondaryPhone = null;
      } else {
        const parsed = parseValidBrazilianPhone(input.secondaryPhone);
        if (!parsed) {
          throw new PanelError('Telefone secundário inválido. Informe DDD e número com 10 ou 11 dígitos.', 400);
        }
        secondaryPhone = parsed;
      }
    }

    let guardianPhone: string | null | undefined;
    if (input.guardianPhone !== undefined) {
      if (input.guardianPhone === null || input.guardianPhone.trim() === '') {
        guardianPhone = null;
      } else {
        const parsed = parseValidBrazilianPhone(input.guardianPhone);
        if (!parsed) {
          throw new PanelError('Telefone do responsável inválido. Informe DDD e número com 10 ou 11 dígitos.', 400);
        }
        guardianPhone = parsed;
      }
    }

    let zipCode: string | null | undefined;
    if (input.zipCode !== undefined) {
      if (input.zipCode === null || input.zipCode.trim() === '') {
        zipCode = null;
      } else {
        const digits = input.zipCode.replace(/\D/g, '');
        if (digits.length !== 8) {
          throw new PanelError('CEP inválido. Informe 8 dígitos.', 400);
        }
        zipCode = digits;
      }
    }

    let state: string | null | undefined;
    if (input.state !== undefined) {
      const trimmedState = input.state ? input.state.trim().toUpperCase() : '';
      state = trimmedState ? trimmedState.slice(0, 2) : null;
    }

    let birthDate: Date | null | undefined;
    if (input.birthDate !== undefined) {
      if (input.birthDate === null || input.birthDate.trim() === '') {
        birthDate = null;
      } else {
        if (!DateTime.fromISO(input.birthDate).isValid) {
          throw new PanelError('Data de nascimento inválida.', 400);
        }
        birthDate = dateOnlyIsoToUtcDate(input.birthDate);
      }
    }

    let email: string | null | undefined;
    if (input.email !== undefined) {
      email =
        input.email && input.email.trim().length > 0
          ? input.email.trim().toLowerCase()
          : null;
    }

    let tags: string[] | undefined;
    if (input.tags !== undefined) {
      const seen = new Set<string>();
      const cleaned: string[] = [];
      for (const rawTag of input.tags) {
        const t = rawTag.trim();
        if (!t) continue;
        const key = t.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          cleaned.push(t.slice(0, 40));
        }
        if (cleaned.length >= 20) break;
      }
      tags = cleaned;
    }

    return {
      cpf,
      guardianCpf,
      secondaryPhone,
      guardianPhone,
      zipCode,
      state,
      birthDate,
      email,
      tags,
      notes: this.trimOrNull(input.notes),
      socialName: this.trimOrNull(input.socialName),
      rg: this.trimOrNull(input.rg),
      gender: this.trimOrNull(input.gender),
      street: this.trimOrNull(input.street),
      addressNumber: this.trimOrNull(input.addressNumber),
      addressComplement: this.trimOrNull(input.addressComplement),
      neighborhood: this.trimOrNull(input.neighborhood),
      city: this.trimOrNull(input.city),
      guardianName: this.trimOrNull(input.guardianName),
      guardianRelationship: this.trimOrNull(input.guardianRelationship),
      status: input.status,
      patientGroup: input.patientGroup,
      billingPlan: input.billingPlan,
      customSessionPriceCents: input.customSessionPriceCents,
      sendReminders: input.sendReminders,
      preferredModality: input.preferredModality,
      waitingList: input.waitingList,
      waitingListPreference: this.trimOrNull(input.waitingListPreference),
    };
  }

  async createPatient(professionalId: string, input: CreatePanelPatientInput) {
    await this.findProfessionalOrThrow(professionalId);

    const validPhone = parseValidBrazilianPhone(input.phone);
    if (!validPhone) {
      throw new PanelError(
        'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
        400,
      );
    }

    const existing = await this.prisma.patient.findUnique({
      where: {
        professionalId_phone: {
          professionalId,
          phone: validPhone,
        },
      },
      select: { id: true },
    });

    if (existing) {
      throw new PanelError(
        'Já existe um paciente cadastrado com este telefone.',
        409,
      );
    }

    const extra = this.parseOptionalPatientFields(input);
    const created = await this.prisma.patient.create({
      data: {
        professionalId,
        phone: validPhone,
        name: input.name.trim(),
        socialName: extra.socialName ?? null,
        status: extra.status ?? 'ACTIVE',
        patientGroup: extra.patientGroup ?? 'ADULT',
        secondaryPhone: extra.secondaryPhone ?? null,
        email: extra.email ?? null,
        cpf: extra.cpf ?? null,
        rg: extra.rg ?? null,
        gender: extra.gender ?? null,
        birthDate: extra.birthDate ?? null,
        tags: extra.tags ?? [],
        billingPlan: extra.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents: extra.customSessionPriceCents ?? null,
        sendReminders: extra.sendReminders ?? true,
        notes: extra.notes ?? null,
        preferredModality: extra.preferredModality ?? null,
        zipCode: extra.zipCode ?? null,
        street: extra.street ?? null,
        addressNumber: extra.addressNumber ?? null,
        addressComplement: extra.addressComplement ?? null,
        neighborhood: extra.neighborhood ?? null,
        city: extra.city ?? null,
        state: extra.state ?? null,
        guardianName: extra.guardianName ?? null,
        guardianRelationship: extra.guardianRelationship ?? null,
        guardianPhone: extra.guardianPhone ?? null,
        guardianCpf: extra.guardianCpf ?? null,
        waitingList: extra.waitingList ?? false,
        waitingListPreference: extra.waitingListPreference ?? null,
      },
    });

    return this.getPatientDetail(professionalId, created.id);
  }

  async updatePatient(
    professionalId: string,
    patientId: string,
    input: UpdatePanelPatientInput,
  ) {
    const existing = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        professionalId,
      },
    });

    if (!existing) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    let nextPhone: string | undefined;
    if (input.phone !== undefined) {
      const validPhone = parseValidBrazilianPhone(input.phone);
      if (!validPhone) {
        throw new PanelError(
          'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
          400,
        );
      }
      if (validPhone !== existing.phone) {
        const conflict = await this.prisma.patient.findFirst({
          where: {
            professionalId,
            phone: validPhone,
            id: { not: patientId },
          },
          select: { id: true },
        });
        if (conflict) {
          throw new PanelError(
            'Já existe outro paciente cadastrado com este telefone.',
            409,
          );
        }
      }
      nextPhone = validPhone;
    }

    const extra = this.parseOptionalPatientFields(input);
    await this.prisma.patient.update({
      where: { id: patientId, professionalId },
      data: {
        name: input.name !== undefined ? input.name.trim() : undefined,
        phone: nextPhone,
        socialName: extra.socialName,
        status: extra.status,
        patientGroup: extra.patientGroup,
        secondaryPhone: extra.secondaryPhone,
        email: extra.email,
        cpf: extra.cpf,
        rg: extra.rg,
        gender: extra.gender,
        birthDate: extra.birthDate,
        tags: extra.tags,
        billingPlan: extra.billingPlan,
        customSessionPriceCents: extra.customSessionPriceCents,
        sendReminders: extra.sendReminders,
        notes: extra.notes,
        preferredModality: extra.preferredModality,
        zipCode: extra.zipCode,
        street: extra.street,
        addressNumber: extra.addressNumber,
        addressComplement: extra.addressComplement,
        neighborhood: extra.neighborhood,
        city: extra.city,
        state: extra.state,
        guardianName: extra.guardianName,
        guardianRelationship: extra.guardianRelationship,
        guardianPhone: extra.guardianPhone,
        guardianCpf: extra.guardianCpf,
        waitingList: extra.waitingList,
        waitingListPreference: extra.waitingListPreference,
      },
    });

    return this.getPatientDetail(professionalId, patientId);
  }

  async getFinance(
    professionalId: string,
    filters: {
      month?: string;
      paymentStatus?: 'ALL' | 'PENDING' | 'PAID' | 'EXEMPT';
    } = {},
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const nowDt = DateTime.fromJSDate(now, { zone: professional.timezone });
    const monthIso = filters.month || nowDt.toFormat('yyyy-MM');
    const monthDt = DateTime.fromFormat(monthIso, 'yyyy-MM', {
      zone: professional.timezone,
    }).startOf('month');

    if (!monthDt.isValid) {
      throw new PanelError('Mês inválido. Use o formato YYYY-MM.', 400);
    }

    const monthStart = monthDt.toJSDate();
    const monthEnd = monthDt.plus({ months: 1 }).toJSDate();

    const appointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        status: { not: AppointmentStatus.CANCELLED },
        startsAt: {
          gte: monthStart,
          lt: monthEnd,
        },
      },
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    let receivedCents = 0;
    let pendingCents = 0;
    let overdueCents = 0;

    const allItems = appointments.map((appt) => {
      const effectivePrice =
        appt.priceCents ??
        appt.patient.customSessionPriceCents ??
        professional.defaultSessionPriceCents ??
        0;
      const paymentStatus = appt.paymentStatus || 'PENDING';
      const isOverdue =
        paymentStatus === 'PENDING' &&
        (appt.status === AppointmentStatus.COMPLETED ||
          appt.endsAt.getTime() < now.getTime());

      if (paymentStatus === 'PAID') {
        receivedCents += effectivePrice;
      } else if (paymentStatus === 'PENDING') {
        pendingCents += effectivePrice;
        if (isOverdue) {
          overdueCents += effectivePrice;
        }
      }

      const serialized = this.serializeAppointment(
        {
          ...appt,
          priceCents: appt.priceCents ?? (effectivePrice > 0 ? effectivePrice : null),
        },
        professional,
      );

      return {
        ...serialized,
        isOverdue,
      };
    });

    const filteredItems =
      filters.paymentStatus && filters.paymentStatus !== 'ALL'
        ? allItems.filter((item) => item.paymentStatus === filters.paymentStatus)
        : allItems;

    return {
      month: monthDt.toFormat('yyyy-MM'),
      monthLabel: `${MONTH_FULL_PT_BR[monthDt.month] ?? ''} de ${monthDt.year}`,
      summary: {
        receivedCents,
        pendingCents,
        overdueCents,
      },
      items: filteredItems,
    };
  }

  private async buildAppointmentPixPayload(
    professionalId: string,
    appointmentId: string,
  ) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new PanelError('Não é possível gerar cobrança para uma consulta cancelada.', 400);
    }

    const { professional, patient } = appointment;
    const pixKey = professional.pixKey?.trim();
    if (!pixKey) {
      throw new PanelError(
        'Configure sua chave Pix em Configurações antes de gerar cobranças.',
        400,
      );
    }

    const amountCents =
      appointment.priceCents ??
      patient.customSessionPriceCents ??
      professional.defaultSessionPriceCents ??
      0;

    if (!amountCents || amountCents <= 0) {
      throw new PanelError(
        'Defina um valor maior que zero para esta consulta antes de gerar o Pix.',
        400,
      );
    }

    const recipientName =
      professional.pixRecipientName?.trim() || professional.name;
    const recipientCity = professional.pixRecipientCity?.trim() || 'SAO PAULO';
    const txId = `SESSAO${appointment.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18)}`;

    const brCode = generatePixBrCode({
      pixKey,
      pixKeyType: professional.pixKeyType,
      recipientName,
      recipientCity,
      amountCents,
      txId,
    });

    return {
      appointment,
      professional,
      patient,
      amountCents,
      amountFormatted: formatBrlCents(amountCents),
      brCode,
    };
  }

  async generateAppointmentPix(professionalId: string, appointmentId: string) {
    const ctx = await this.buildAppointmentPixPayload(
      professionalId,
      appointmentId,
    );
    const qrCodeDataUrl = await generatePixQrCodeDataUrl(ctx.brCode);

    const dateLabel = formatFullDatePtBr(
      ctx.appointment.startsAt,
      ctx.professional.timezone,
    );
    const timeLabel = formatTimePtBr(
      ctx.appointment.startsAt,
      ctx.professional.timezone,
    );
    const patientName = ctx.patient.name ?? 'Paciente';
    const waText = `Olá, ${patientName}! Segue a cobrança via Pix referente à sessão de ${dateLabel} às ${timeLabel} no valor de ${ctx.amountFormatted}.\n\nPix Copia e Cola:\n${ctx.brCode}`;

    return {
      brCode: ctx.brCode,
      qrCodeDataUrl,
      amountCents: ctx.amountCents,
      amountFormatted: ctx.amountFormatted,
      whatsappUrl: buildPatientWhatsAppUrl(ctx.patient.phone, waText),
      patientEmail: ctx.patient.email ?? null,
    };
  }

  async sendAppointmentPixEmail(
    professionalId: string,
    appointmentId: string,
  ) {
    const ctx = await this.buildAppointmentPixPayload(
      professionalId,
      appointmentId,
    );
    const patientEmail = ctx.patient.email?.trim();
    if (!patientEmail) {
      throw new PanelError(
        'Este paciente não possui e-mail cadastrado para receber a cobrança.',
        400,
      );
    }
    if (!this.confirmationEmailService) {
      throw new PanelError(
        'Serviço de envio de e-mail não está configurado no servidor.',
        503,
      );
    }

    let result;
    try {
      result = await this.confirmationEmailService.sendPixCharge({
        professionalId,
        appointmentId: ctx.appointment.id,
        professionalName: ctx.professional.name,
        professionalCrp: ctx.professional.crp,
        professionalEmail: ctx.professional.email,
        patientName: ctx.patient.name ?? 'Paciente',
        patientEmail,
        startsAt: ctx.appointment.startsAt,
        endsAt: ctx.appointment.endsAt,
        timezone: ctx.professional.timezone,
        amountCents: ctx.amountCents,
        brCode: ctx.brCode,
      });
    } catch {
      throw new PanelError(
        'Falha temporária ao enviar e-mail da cobrança. Tente novamente em instantes.',
        502,
      );
    }

    if (!result.sent) {
      throw new PanelError(
        'Envio de e-mail está desativado ou sem credenciais configuradas no servidor.',
        503,
      );
    }

    return {
      sent: true,
      to: patientEmail,
      messageId: result.messageId ?? null,
    };
  }

  async markAppointmentPaid(
    professionalId: string,
    appointmentId: string,
    input: {
      paymentMethod: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER';
      paidAt?: string | null;
      paymentNotes?: string | null;
    },
  ) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new PanelError('Não é possível registrar pagamento para consulta cancelada.', 400);
    }

    let paidAtDate = new Date();
    if (input.paidAt && input.paidAt.trim().length > 0) {
      const parsed = DateTime.fromISO(input.paidAt.trim(), {
        zone: appointment.professional.timezone,
      });
      if (!parsed.isValid) {
        throw new PanelError('Data de pagamento inválida.', 400);
      }
      paidAtDate = parsed.toJSDate();
    }

    const effectivePrice =
      appointment.priceCents ??
      appointment.patient.customSessionPriceCents ??
      appointment.professional.defaultSessionPriceCents ??
      null;

    const updated = await this.prisma.appointment.update({
      where: { id: appointment.id, professionalId },
      data: {
        priceCents: effectivePrice,
        paymentStatus: 'PAID',
        paymentMethod: input.paymentMethod,
        paidAt: paidAtDate,
        paymentNotes: this.trimOrNull(input.paymentNotes) ?? null,
      },
      include: {
        patient: true,
      },
    });

    return {
      appointment: this.serializeAppointment(updated, appointment.professional),
    };
  }

  async markAppointmentExempt(
    professionalId: string,
    appointmentId: string,
    input: { paymentNotes?: string | null } = {},
  ) {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        professional: true,
        patient: true,
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }
    if (appointment.status === AppointmentStatus.CANCELLED) {
      throw new PanelError('Não é possível isentar uma consulta cancelada.', 400);
    }

    const updated = await this.prisma.appointment.update({
      where: { id: appointment.id, professionalId },
      data: {
        paymentStatus: 'EXEMPT',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: this.trimOrNull(input.paymentNotes) ?? null,
      },
      include: {
        patient: true,
      },
    });

    return {
      appointment: this.serializeAppointment(updated, appointment.professional),
    };
  }

  private normalizeDocumentCategory(raw: string): DocumentCategory {
    const upper = raw.trim().toUpperCase() as DocumentCategory;
    return DOCUMENT_CATEGORIES.includes(upper) ? upper : 'OUTRO';
  }

  async updatePatientAnamnesis(
    professionalId: string,
    patientId: string,
    input: {
      anamnesisNotes?: string | null;
      clinicalHistory?: string | null;
    },
  ) {
    const existing = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        professionalId,
      },
      select: { id: true },
    });

    if (!existing) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const updated = await this.prisma.patient.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.anamnesisNotes !== undefined
          ? {
              anamnesisNotes: this.encryptClinicalNullable(
                input.anamnesisNotes,
                professionalId,
              ),
            }
          : {}),
        ...(input.clinicalHistory !== undefined
          ? {
              clinicalHistory: this.encryptClinicalNullable(
                input.clinicalHistory,
                professionalId,
              ),
            }
          : {}),
      },
      select: {
        id: true,
        anamnesisNotes: true,
        clinicalHistory: true,
        updatedAt: true,
      },
    });

    return {
      patientId: updated.id,
      anamnesisNotes: this.decryptClinicalNullable(
        updated.anamnesisNotes,
        professionalId,
      ),
      clinicalHistory: this.decryptClinicalNullable(
        updated.clinicalHistory,
        professionalId,
      ),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  private serializeEvolution(
    evo: {
      id: string;
      patientId: string;
      appointmentId: string | null;
      sessionDate: Date;
      title: string | null;
      content: string;
      createdAt: Date;
      updatedAt: Date;
    },
    professionalId: string,
  ) {
    const sessionDateIso = toDateOnlyIso(evo.sessionDate);
    return {
      id: evo.id,
      patientId: evo.patientId,
      appointmentId: evo.appointmentId ?? null,
      sessionDate: sessionDateIso,
      title: evo.title ?? null,
      content: this.decryptClinicalRequired(evo.content, professionalId),
      createdAt: evo.createdAt.toISOString(),
      updatedAt: evo.updatedAt.toISOString(),
    };
  }

  async listPatientEvolutions(professionalId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const evolutions = await this.prisma.clinicalEvolution.findMany({
      where: {
        professionalId,
        patientId: patient.id,
      },
      orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
    });

    return {
      evolutions: evolutions.map((e) =>
        this.serializeEvolution(e, professionalId),
      ),
    };
  }

  async createPatientEvolution(
    professionalId: string,
    patientId: string,
    input: {
      sessionDate: string;
      appointmentId?: string | null;
      title?: string | null;
      content: string;
    },
  ) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const content = input.content.trim();
    if (!content) {
      throw new PanelError('Descreva o conteúdo da evolução clínica.', 400);
    }

    let linkedAppointmentId: string | null = null;
    if (input.appointmentId) {
      const appt = await this.prisma.appointment.findFirst({
        where: {
          id: input.appointmentId,
          professionalId,
          patientId: patient.id,
        },
        select: { id: true },
      });
      if (!appt) {
        throw new PanelError('Sessão vinculada não encontrada para este paciente.', 404);
      }
      linkedAppointmentId = appt.id;
    }

    const created = await this.prisma.clinicalEvolution.create({
      data: {
        professionalId,
        patientId: patient.id,
        appointmentId: linkedAppointmentId,
        sessionDate: dateOnlyIsoToUtcDate(input.sessionDate),
        title: this.trimOrNull(input.title) ?? null,
        content: this.encryptClinicalRequired(content, professionalId),
      },
    });

    return {
      evolution: this.serializeEvolution(created, professionalId),
    };
  }

  async updateEvolution(
    professionalId: string,
    evolutionId: string,
    input: {
      sessionDate?: string;
      appointmentId?: string | null;
      title?: string | null;
      content?: string;
    },
  ) {
    const existing = await this.prisma.clinicalEvolution.findFirst({
      where: { id: evolutionId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Evolução clínica não encontrada.', 404);
    }

    if (input.content !== undefined && input.content.trim().length === 0) {
      throw new PanelError('O conteúdo da evolução não pode ficar em branco.', 400);
    }

    let linkedAppointmentId: string | null | undefined;
    if (input.appointmentId !== undefined) {
      if (input.appointmentId === null || input.appointmentId === '') {
        linkedAppointmentId = null;
      } else {
        const appt = await this.prisma.appointment.findFirst({
          where: {
            id: input.appointmentId,
            professionalId,
            patientId: existing.patientId,
          },
          select: { id: true },
        });
        if (!appt) {
          throw new PanelError('Sessão vinculada não encontrada para este paciente.', 404);
        }
        linkedAppointmentId = appt.id;
      }
    }

    const updated = await this.prisma.clinicalEvolution.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.sessionDate !== undefined
          ? { sessionDate: dateOnlyIsoToUtcDate(input.sessionDate) }
          : {}),
        ...(linkedAppointmentId !== undefined
          ? { appointmentId: linkedAppointmentId }
          : {}),
        ...(input.title !== undefined
          ? { title: this.trimOrNull(input.title) ?? null }
          : {}),
        ...(input.content !== undefined
          ? {
              content: this.encryptClinicalRequired(
                input.content,
                professionalId,
              ),
            }
          : {}),
      },
    });

    return {
      evolution: this.serializeEvolution(updated, professionalId),
    };
  }

  async deleteEvolution(professionalId: string, evolutionId: string) {
    const existing = await this.prisma.clinicalEvolution.findFirst({
      where: { id: evolutionId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Evolução clínica não encontrada.', 404);
    }

    await this.prisma.clinicalEvolution.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  private serializeDocumentTemplate(tpl: {
    id: string;
    title: string;
    category: string;
    isDefault: boolean;
    body: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: tpl.id,
      title: tpl.title,
      category: this.normalizeDocumentCategory(tpl.category),
      isDefault: tpl.isDefault,
      body: tpl.body,
      createdAt: tpl.createdAt.toISOString(),
      updatedAt: tpl.updatedAt.toISOString(),
    };
  }

  async ensureDefaultDocumentTemplates(professionalId: string): Promise<void> {
    const existingCount = await this.prisma.documentTemplate.count({
      where: { professionalId },
    });
    if (existingCount > 0) return;

    await this.prisma.documentTemplate.createMany({
      data: DEFAULT_CFP_DOCUMENT_TEMPLATES.map((tpl) => ({
        professionalId,
        title: tpl.title,
        category: tpl.category,
        isDefault: true,
        body: tpl.body,
      })),
    });
  }

  async listDocumentTemplates(professionalId: string) {
    await this.findProfessionalOrThrow(professionalId);
    await this.ensureDefaultDocumentTemplates(professionalId);

    const templates = await this.prisma.documentTemplate.findMany({
      where: { professionalId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return {
      templates: templates.map((tpl) => this.serializeDocumentTemplate(tpl)),
    };
  }

  async createDocumentTemplate(
    professionalId: string,
    input: {
      title: string;
      category: DocumentCategory;
      body: string;
    },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const title = input.title.trim();
    const body = input.body.trim();
    if (title.length < 2 || !body) {
      throw new PanelError('Informe o título e o texto do modelo.', 400);
    }

    const created = await this.prisma.documentTemplate.create({
      data: {
        professionalId,
        title,
        category: this.normalizeDocumentCategory(input.category),
        isDefault: false,
        body,
      },
    });

    return {
      template: this.serializeDocumentTemplate(created),
    };
  }

  async updateDocumentTemplate(
    professionalId: string,
    templateId: string,
    input: {
      title?: string;
      category?: DocumentCategory;
      body?: string;
    },
  ) {
    const existing = await this.prisma.documentTemplate.findFirst({
      where: { id: templateId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Modelo de documento não encontrado.', 404);
    }

    if (input.title !== undefined && input.title.trim().length < 2) {
      throw new PanelError('Informe um título válido para o modelo.', 400);
    }
    if (input.body !== undefined && input.body.trim().length === 0) {
      throw new PanelError('O corpo do modelo não pode ficar vazio.', 400);
    }

    const updated = await this.prisma.documentTemplate.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.category !== undefined
          ? { category: this.normalizeDocumentCategory(input.category) }
          : {}),
        ...(input.body !== undefined ? { body: input.body.trim() } : {}),
      },
    });

    return {
      template: this.serializeDocumentTemplate(updated),
    };
  }

  async deleteDocumentTemplate(professionalId: string, templateId: string) {
    const existing = await this.prisma.documentTemplate.findFirst({
      where: { id: templateId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Modelo de documento não encontrado.', 404);
    }

    await this.prisma.documentTemplate.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  private serializeIssuedDocument(
    doc: {
      id: string;
      patientId: string;
      templateId: string | null;
      title: string;
      category: string;
      content: string;
      issuedAt: Date;
      createdAt: Date;
    },
    timezone: string,
    professionalId: string,
  ) {
    return {
      id: doc.id,
      patientId: doc.patientId,
      templateId: doc.templateId ?? null,
      title: doc.title,
      category: this.normalizeDocumentCategory(doc.category),
      content: this.decryptClinicalRequired(doc.content, professionalId),
      issuedAt: doc.issuedAt.toISOString(),
      issuedDateBr: DateTime.fromJSDate(doc.issuedAt, { zone: timezone }).toFormat(
        'dd/MM/yyyy',
      ),
      createdAt: doc.createdAt.toISOString(),
    };
  }

  async listPatientDocuments(professionalId: string, patientId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const documents = await this.prisma.issuedDocument.findMany({
      where: {
        professionalId,
        patientId: patient.id,
      },
      orderBy: { issuedAt: 'desc' },
    });

    return {
      documents: documents.map((doc) =>
        this.serializeIssuedDocument(doc, professional.timezone, professionalId),
      ),
    };
  }

  async createPatientDocument(
    professionalId: string,
    patientId: string,
    input: {
      templateId?: string | null;
      title?: string;
      category?: DocumentCategory;
      content?: string;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: {
        id: true,
        name: true,
        cpf: true,
        birthDate: true,
      },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    let templateRecord: {
      id: string;
      title: string;
      category: string;
      body: string;
    } | null = null;
    if (input.templateId) {
      templateRecord = await this.prisma.documentTemplate.findFirst({
        where: { id: input.templateId, professionalId },
        select: { id: true, title: true, category: true, body: true },
      });
      if (!templateRecord) {
        throw new PanelError('Modelo de documento não encontrado.', 404);
      }
    }

    const resolvedTitle =
      input.title?.trim() || templateRecord?.title || 'Documento psicológico';
    const resolvedCategory = this.normalizeDocumentCategory(
      input.category ?? templateRecord?.category ?? 'OUTRO',
    );
    const rawBody = input.content?.trim() || templateRecord?.body?.trim() || '';
    if (!rawBody) {
      throw new PanelError('Informe o conteúdo do documento antes de emitir.', 400);
    }

    const renderedContent = renderDocumentVariables(rawBody, {
      patientName: patient.name ?? 'Paciente',
      patientCpf: patient.cpf,
      patientBirthDate: patient.birthDate,
      professionalName: professional.name,
      professionalCrp: professional.crp,
      timezone: professional.timezone,
    });

    const created = await this.prisma.issuedDocument.create({
      data: {
        professionalId,
        patientId: patient.id,
        templateId: templateRecord?.id ?? null,
        title: resolvedTitle,
        category: resolvedCategory,
        content: this.encryptClinicalRequired(renderedContent, professionalId),
      },
    });

    return {
      document: this.serializeIssuedDocument(
        created,
        professional.timezone,
        professionalId,
      ),
    };
  }

  async deleteIssuedDocument(professionalId: string, docId: string) {
    const existing = await this.prisma.issuedDocument.findFirst({
      where: { id: docId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Documento não encontrado.', 404);
    }

    await this.prisma.issuedDocument.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  async exportPatientData(professionalId: string, patientId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: {
        id: patientId,
        professionalId,
      },
    });

    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const [appointments, evolutions, issuedDocuments] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          patientId: patient.id,
        },
        orderBy: { startsAt: 'desc' },
      }),
      this.prisma.clinicalEvolution.findMany({
        where: {
          professionalId,
          patientId: patient.id,
        },
        orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.issuedDocument.findMany({
        where: {
          professionalId,
          patientId: patient.id,
        },
        orderBy: { issuedAt: 'desc' },
      }),
    ]);

    const serializedAppointments = appointments.map((appt) =>
      this.serializeAppointment(
        {
          ...appt,
          patient,
        },
        professional,
      ),
    );

    const payments = appointments
      .filter((appt) => appt.status !== AppointmentStatus.CANCELLED)
      .map((appt) => {
        const effectivePrice =
          appt.priceCents ??
          patient.customSessionPriceCents ??
          professional.defaultSessionPriceCents ??
          null;
        const startDt = DateTime.fromJSDate(appt.startsAt, {
          zone: professional.timezone,
        });
        const paymentStatus = appt.paymentStatus || 'PENDING';
        return {
          appointmentId: appt.id,
          dateIso: startDt.toISODate()!,
          time: formatTimePtBr(appt.startsAt, professional.timezone),
          amountCents: effectivePrice,
          amountFormatted:
            effectivePrice !== null ? formatBrlCents(effectivePrice) : null,
          paymentStatus,
          paymentMethod: appt.paymentMethod ?? null,
          paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
          paymentNotes: appt.paymentNotes ?? null,
          receiptAvailable: paymentStatus === 'PAID',
        };
      });

    return {
      exportedAt: new Date().toISOString(),
      lgpdNotice:
        'Exportação integral dos dados pessoais, atendimentos, registros financeiros e prontuário clínico vinculados ao profissional responsável, conforme a Lei Geral de Proteção de Dados.',
      professional: {
        name: professional.name,
        crp: professional.crp ?? null,
        email: professional.email ?? null,
        timezone: professional.timezone,
      },
      patient: {
        id: patient.id,
        name: patient.name ?? '',
        socialName: patient.socialName ?? null,
        status: patient.status ?? 'ACTIVE',
        patientGroup: patient.patientGroup ?? 'ADULT',
        phone: patient.phone,
        secondaryPhone: patient.secondaryPhone ?? null,
        email: patient.email,
        cpf: patient.cpf,
        rg: patient.rg ?? null,
        gender: patient.gender ?? null,
        birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
        tags: Array.isArray(patient.tags) ? patient.tags : [],
        billingPlan: patient.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents: patient.customSessionPriceCents ?? null,
        sendReminders: patient.sendReminders ?? true,
        notes: patient.notes,
        preferredModality: patient.preferredModality,
        address: {
          zipCode: patient.zipCode ?? null,
          street: patient.street ?? null,
          number: patient.addressNumber ?? null,
          complement: patient.addressComplement ?? null,
          neighborhood: patient.neighborhood ?? null,
          city: patient.city ?? null,
          state: patient.state ?? null,
        },
        guardian: {
          name: patient.guardianName ?? null,
          relationship: patient.guardianRelationship ?? null,
          phone: patient.guardianPhone ?? null,
          cpf: patient.guardianCpf ?? null,
        },
        createdAt: patient.createdAt.toISOString(),
        updatedAt: patient.updatedAt.toISOString(),
      },
      clinicalRecord: {
        anamnesisNotes: this.decryptClinicalNullable(
          patient.anamnesisNotes,
          professionalId,
        ),
        clinicalHistory: this.decryptClinicalNullable(
          patient.clinicalHistory,
          professionalId,
        ),
        evolutions: evolutions.map((evo) =>
          this.serializeEvolution(evo, professionalId),
        ),
      },
      issuedDocuments: issuedDocuments.map((doc) =>
        this.serializeIssuedDocument(doc, professional.timezone, professionalId),
      ),
      appointments: serializedAppointments,
      payments,
    };
  }
}
