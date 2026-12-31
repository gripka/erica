import {
  AgendaItemCategory,
  Appointment,
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
  Patient,
  Prisma,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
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
  resolveGoogleCalendarForegroundColor,
} from '../../providers/calendar/calendar.provider';
import {
  GoogleCalendarNotFoundError,
  GoogleCalendarScopeError,
  isGoogleInsufficientScopeError,
  isGoogleNotFoundError,
} from '../../providers/calendar/oauth-google-calendar.provider';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import {
  ROOM_CONFLICT_MESSAGE,
  classifyAppointmentDbConflict,
  getAppointmentConflictMessage,
} from '../../lib/db-conflicts';
import {
  ClinicError,
  ClinicService,
} from '../clinic/clinic.service';
import { AppointmentConfirmationEmailService } from '../../providers/email/appointment-confirmation-email';
import {
  extractPlainClinicalText,
  sanitizeClinicalHtml,
  sanitizeClinicalNullable,
} from '../../shared/rich-text';
import {
  DEFAULT_CFP_DOCUMENT_TEMPLATES,
  DOCUMENT_CATEGORIES,
  DocumentCategory,
  renderDocumentVariables,
} from '../clinical/document-templates';
import {
  DEFAULT_EVOLUTION_TEMPLATES,
  EVOLUTION_TEMPLATE_CATEGORIES,
  EvolutionTemplateCategory,
} from '../clinical/evolution-templates';
import {
  formatBrlCents,
  generatePixBrCode,
  generatePixQrCodeDataUrl,
  PixKeyType,
} from '../finance/pix';
import {
  buildAnnualIrpfStatementPdf,
  buildAnnualReceitaSaudePdf,
  buildReceitaSaudePdf,
  ReceitaSaudeEntry,
} from '../finance/receita-saude-pdf';
import {
  AbsenceBillingMode,
  BillingRecipientInfo,
  isFeeAdjustmentDue,
  isValidBrazilianCpf,
  normalizeDateOnlyIso,
  parseValidatedCidCode,
  parseValidatedTaxDocument,
  resolveBillingRecipient,
  resolveEffectiveSessionFeeCents,
  resolvePayerAndBeneficiary,
  resolveProfessionalTaxDocument,
} from '../finance/brazil-finance';
import {
  ReceiptServiceError,
  ReceiptsService,
  type SerializedIssuedReceipt,
} from '../finance/receipts.service';
import {
  computeDeltaBps,
  computeTolerableChurn,
  DEFAULT_PRICING_PROFILE,
  evaluatePortfolioAdjustments,
  evaluatePricingModel,
  INFLATION_INDEX_PRESETS,
  type InflationIndexCode,
  type PortfolioPatientPricingInput,
  type PriceAdjustmentBasis,
  type PriceAdjustmentScope,
  type PriceAdjustmentStatus,
  type PricingProfileInput,
  REGIONAL_SALARY_PRESETS,
  resolveEffectiveSessionPriceCents,
} from '../finance/pricing-engine';
import {
  computeDaysUntilExpiry,
  isPackageExpiredForZone,
  PackagesService,
} from '../packages/packages.service';
import {
  getRollingHolidayYears,
  HolidayScope,
  HolidaysService,
} from '../../services/holidays.service';
import {
  brHolidaysCatalogService,
  normalizeHolidayKeyText,
} from '../../services/br-holidays-catalog.service';
import { SchedulingService } from '../scheduling/scheduling.service';
import { normalizeBufferMinutes } from '../scheduling/slot-calculator';
import {
  ProfessionalAvatarMode,
  resolveProfessionalAvatar,
  resolveProfessionalDisplayName,
  resolveProfessionalPatientReplyTo,
  resolveProfessionalPublicEmail,
} from '../profile/professional-identity';
import { ProcessedAvatarResult } from '../profile/avatar-processor';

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
  displayName?: string;
  headline?: string | null;
  bio?: string | null;
  publicEmail?: string | null;
  avatarMode?: ProfessionalAvatarMode;
  crp?: string | null;
  taxDocument?: string | null;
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
  chargeNoShowByDefault?: boolean;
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
  sessionFeeCents?: number | null;
  scheduledFeeCents?: number | null;
  scheduledFeeEffectiveDate?: string | null;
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
  financialResponsibleCpf?: string | null;
  hasFinancialGuardian?: boolean;
  financialGuardianName?: string | null;
  financialGuardianCpf?: string | null;
  financialGuardianRelationship?: string | null;
  financialResponsibleEmail?: string | null;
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
  needsReview?: boolean;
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
  packageId?: string | null;
  notes?: string | null;
  roomId?: string | null;
  useSharedRoom?: boolean;
  removeFromWaitingList?: boolean;
}

export interface AppointmentSlotWarning {
  code:
    | 'BLOCK_OVERRIDE'
    | 'BUFFER_VIOLATION'
    | 'GOOGLE_SYNC_PENDING'
    | 'GOOGLE_SYNC_FAILED';
  message: string;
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

export interface AgendaItemInput {
  title: string;
  category?: AgendaItemCategory;
  date?: string;
  startTime?: string;
  endTime?: string;
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  blocksAvailability?: boolean;
  completed?: boolean;
  patientId?: string | null;
  notes?: string | null;
}

export interface UpdateAgendaItemInput {
  title?: string;
  category?: AgendaItemCategory;
  date?: string;
  startTime?: string;
  endTime?: string;
  startAt?: string;
  endAt?: string;
  allDay?: boolean;
  blocksAvailability?: boolean;
  completed?: boolean;
  patientId?: string | null;
  notes?: string | null;
}

export type RescheduleScope = 'SINGLE' | 'FUTURE';

export interface RescheduleAppointmentInput {
  date?: string;
  time?: string;
  endTime?: string;
  durationMinutes?: number;
  modality?: AppointmentModality;
  priceCents?: number | null;
  notes?: string | null;
  scope?: RescheduleScope;
  roomId?: string | null;
  useSharedRoom?: boolean;
}

export interface BlockAvailabilityRangeInput {
  startDate: string;
  endDate: string;
  reason?: string | null;
  confirmWithAppointments?: boolean;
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

export function formatCpfDisplay(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11) return raw;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export class PanelService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly schedulingService: SchedulingService,
    private readonly confirmationEmailService?: AppointmentConfirmationEmailService,
    private readonly clinicalCrypto?: ClinicalEncryptionKeySet,
    private readonly holidaysService?: HolidaysService,
    private readonly appBaseUrl = 'https://vernapsi.com.br',
    private readonly clinicService?: ClinicService,
    private readonly receiptsService?: ReceiptsService,
  ) {}

  private getReceiptsService(): ReceiptsService {
    return (
      this.receiptsService ??
      new ReceiptsService(this.prisma, {
        clinicalEncryptionKey: this.clinicalCrypto?.primaryKey,
        clinicalEncryptionPreviousKeys: this.clinicalCrypto?.fallbackKeys,
      })
    );
  }

  private wrapReceiptError(err: unknown): never {
    if (err instanceof ReceiptServiceError) {
      throw new PanelError(err.message, err.statusCode);
    }
    if (err instanceof PanelError) {
      throw err;
    }
    throw err;
  }

  private getHolidaysService(): HolidaysService {
    return (
      this.holidaysService ??
      new HolidaysService({ prisma: this.prisma, disableExternalFetch: true })
    );
  }

  private buildHolidaySourceKey(input: {
    scope: HolidayScope;
    name: string;
    uf?: string | null;
    cityName?: string | null;
    date?: string | null;
    monthDay?: string | null;
    isRecurringAnnual?: boolean;
  }): string {
    const normName = normalizeHolidayKeyText(input.name);
    if (input.scope === 'national') {
      return `national:${input.date ?? ''}`;
    }
    if (input.scope === 'state') {
      const uf = (input.uf ?? '').trim().toUpperCase();
      return `state:${uf}:${input.monthDay ?? (input.date ?? '').slice(5, 10)}:${normName}`;
    }
    if (input.scope === 'municipal') {
      const uf = (input.uf ?? '').trim().toUpperCase();
      const normCity = normalizeHolidayKeyText(input.cityName ?? '');
      return `municipal:${uf}:${normCity}:${input.monthDay ?? (input.date ?? '').slice(5, 10)}:${normName}`;
    }
    if (input.isRecurringAnnual !== false) {
      return `custom:annual:${input.monthDay ?? (input.date ?? '').slice(5, 10)}:${normName}`;
    }
    return `custom:once:${input.date ?? ''}:${normName}`;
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

  private async hasStoredCustomAvatar(professionalId: string): Promise<boolean> {
    const delegate = (
      this.prisma as unknown as {
        professionalAvatar?: {
          findUnique?: (args: {
            where: { professionalId: string };
            select: { professionalId: true };
          }) => Promise<{ professionalId: string } | null>;
        };
      }
    ).professionalAvatar;
    if (!delegate || typeof delegate.findUnique !== 'function') {
      return false;
    }
    const row = await delegate.findUnique({
      where: { professionalId },
      select: { professionalId: true },
    });
    return Boolean(row);
  }

  private toPublicProfile(
    professional: Professional,
    hasCustomAvatar?: boolean,
  ) {
    const missingGoogleCalendarId =
      this.schedulingService.getMissingGoogleCalendarId?.(professional) ?? null;
    const displayName = resolveProfessionalDisplayName(professional);
    const avatar = resolveProfessionalAvatar(professional);
    const resolvedHasCustom =
      hasCustomAvatar !== undefined
        ? hasCustomAvatar
        : avatar.avatarMode === 'custom';
    return {
      id: professional.id,
      name: displayName,
      displayName,
      accountName: professional.name,
      headline: professional.headline ?? null,
      bio: professional.bio ?? null,
      email: professional.email,
      publicEmail: professional.publicEmail ?? null,
      effectiveEmail: resolveProfessionalPublicEmail(professional),
      avatarUrl: avatar.avatarUrl,
      googleAvatarUrl: avatar.googleAvatarUrl,
      avatarMode: avatar.avatarMode,
      avatarVersion: avatar.avatarVersion,
      initials: avatar.initials,
      hasCustomAvatar: resolvedHasCustom,
      profileCustomized: Boolean(professional.profileCustomized),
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
      googleNeedsReconnect: Boolean(
        (professional as { googleNeedsReconnect?: boolean }).googleNeedsReconnect,
      ),
      googleLastSyncError:
        (professional as { googleLastSyncError?: string | null }).googleLastSyncError ?? null,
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
      taxDocument:
        (professional as { taxDocument?: string | null }).taxDocument ?? null,
      taxDocumentFormatted:
        resolveProfessionalTaxDocument(professional)?.labeled ?? null,
      defaultSessionPriceCents: professional.defaultSessionPriceCents ?? null,
      pixKey: professional.pixKey ?? null,
      pixKeyType: professional.pixKeyType ?? null,
      pixRecipientName: professional.pixRecipientName ?? null,
      pixRecipientCity: professional.pixRecipientCity ?? null,
      chargeNoShowByDefault: professional.chargeNoShowByDefault ?? false,
      googleCalendarMissing: Boolean(missingGoogleCalendarId),
      missingGoogleCalendarId,
      publicBookingPath: `/agendar/${professional.slug}`,
    };
  }

  formatPublicProfile(professional: Professional, hasCustomAvatar?: boolean) {
    return this.toPublicProfile(professional, hasCustomAvatar);
  }

  async getProfile(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const hasCustom = await this.hasStoredCustomAvatar(professionalId);
    return this.toPublicProfile(
      professional,
      hasCustom || professional.avatarMode === 'custom',
    );
  }

  async saveCustomAvatar(
    professionalId: string,
    processed: ProcessedAvatarResult,
  ) {
    const current = await this.findProfessionalOrThrow(professionalId);
    const nextVersion = Math.max(0, current.avatarVersion ?? 0) + 1;

    await this.prisma.professionalAvatar.upsert({
      where: { professionalId },
      create: {
        professionalId,
        imageData: new Uint8Array(processed.imageData),
        contentType: processed.contentType,
        etag: processed.etag,
      },
      update: {
        imageData: new Uint8Array(processed.imageData),
        contentType: processed.contentType,
        etag: processed.etag,
      },
    });

    const updated = await this.prisma.professional.update({
      where: { id: professionalId },
      data: {
        avatarMode: 'custom',
        avatarVersion: nextVersion,
        profileCustomized: true,
      },
    });

    return this.toPublicProfile(updated, true);
  }

  async deleteCustomAvatar(
    professionalId: string,
    fallbackMode?: 'google' | 'initials',
  ) {
    const current = await this.findProfessionalOrThrow(professionalId);
    const delegate = (
      this.prisma as unknown as {
        professionalAvatar?: {
          deleteMany?: (args: {
            where: { professionalId: string };
          }) => Promise<unknown>;
        };
      }
    ).professionalAvatar;
    if (delegate && typeof delegate.deleteMany === 'function') {
      await delegate.deleteMany({ where: { professionalId } });
    }

    const hasGoogle = Boolean(current.avatarUrl && current.avatarUrl.trim().length > 0);
    const nextMode: ProfessionalAvatarMode =
      fallbackMode === 'initials'
        ? 'initials'
        : fallbackMode === 'google'
          ? hasGoogle
            ? 'google'
            : 'initials'
          : hasGoogle
            ? 'google'
            : 'initials';
    const nextVersion = Math.max(0, current.avatarVersion ?? 0) + 1;

    const updated = await this.prisma.professional.update({
      where: { id: professionalId },
      data: {
        avatarMode: nextMode,
        avatarVersion: nextVersion,
        profileCustomized: true,
      },
    });

    return this.toPublicProfile(updated, false);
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

    const nextDisplayNameRaw =
      input.displayName !== undefined ? input.displayName : input.name;
    const nextDisplayName =
      nextDisplayNameRaw !== undefined ? nextDisplayNameRaw.trim() : undefined;

    let normalizedPublicEmail: string | null | undefined;
    if (input.publicEmail !== undefined) {
      if (input.publicEmail === null || input.publicEmail.trim() === '') {
        normalizedPublicEmail = null;
      } else {
        normalizedPublicEmail = input.publicEmail.trim().toLowerCase();
      }
    }

    let hasCustomAvatarFlag: boolean | undefined;
    if (input.avatarMode === 'custom') {
      hasCustomAvatarFlag = await this.hasStoredCustomAvatar(professionalId);
      if (!hasCustomAvatarFlag && current.avatarMode !== 'custom') {
        throw new PanelError(
          'Envie uma foto própria antes de selecionar este modo de avatar.',
          400,
        );
      }
    } else if (input.avatarMode === 'google') {
      if (!current.avatarUrl || current.avatarUrl.trim().length === 0) {
        throw new PanelError(
          'Sua conta Google não possui uma foto de perfil disponível.',
          400,
        );
      }
    }

    const touchedIdentity =
      nextDisplayName !== undefined ||
      input.headline !== undefined ||
      input.bio !== undefined ||
      normalizedPublicEmail !== undefined ||
      input.avatarMode !== undefined;

    let updated: Professional;
    try {
      updated = await this.prisma.professional.update({
        where: { id: professionalId },
        data: {
          ...(nextDisplayName !== undefined
            ? {
                name: nextDisplayName,
                displayName: nextDisplayName,
              }
            : {}),
          headline:
            input.headline !== undefined
              ? input.headline && input.headline.trim().length > 0
                ? input.headline.trim()
                : null
              : undefined,
          bio:
            input.bio !== undefined
              ? input.bio && input.bio.trim().length > 0
                ? input.bio.trim()
                : null
              : undefined,
          publicEmail: normalizedPublicEmail,
          avatarMode: input.avatarMode,
          ...(touchedIdentity ? { profileCustomized: true } : {}),
          crp:
            input.crp !== undefined
              ? input.crp && input.crp.trim().length > 0
                ? input.crp.trim()
                : null
              : undefined,
          taxDocument:
            input.taxDocument !== undefined
              ? (() => {
                  try {
                    return parseValidatedTaxDocument(input.taxDocument);
                  } catch (err) {
                    throw new PanelError(
                      err instanceof Error
                        ? err.message
                        : 'CPF ou CNPJ inválido.',
                      400,
                    );
                  }
                })()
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
          chargeNoShowByDefault: input.chargeNoShowByDefault,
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

    if (input.googleCalendarId !== undefined) {
      this.schedulingService.clearMissingGoogleCalendar?.(updated);
    }
    const finalHasCustom =
      hasCustomAvatarFlag !== undefined
        ? hasCustomAvatarFlag
        : await this.hasStoredCustomAvatar(professionalId);
    return this.toPublicProfile(
      updated,
      finalHasCustom || updated.avatarMode === 'custom',
    );
  }

  async listGoogleCalendars(professionalId: string) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const selectedCalendarId = professional.googleCalendarId?.trim() || 'primary';

    if (!professional.googleCalendarConnected) {
      return {
        connected: false,
        selectedCalendarId,
        calendars: [],
        selectedCalendarMissing: false,
        missingCalendarId: null,
        syncPaused: false,
      };
    }

    try {
      const calendars = await this.schedulingService.listGoogleCalendars(
        professional,
      );
      const selectedCalendarMissing =
        selectedCalendarId !== 'primary' &&
        !calendars.some((cal) => cal.id === selectedCalendarId);
      if (selectedCalendarMissing) {
        this.schedulingService.markMissingGoogleCalendar?.(
          professional,
          selectedCalendarId,
        );
      } else {
        this.schedulingService.clearMissingGoogleCalendar?.(professional);
      }
      return {
        connected: true,
        selectedCalendarId,
        calendars: calendars.filter((cal) =>
          selectedCalendarMissing ? cal.id !== selectedCalendarId : true,
        ),
        selectedCalendarMissing,
        missingCalendarId: selectedCalendarMissing ? selectedCalendarId : null,
        syncPaused: selectedCalendarMissing,
      };
    } catch {
      const missingId =
        this.schedulingService.getMissingGoogleCalendarId?.(professional) ?? null;
      return {
        connected: true,
        selectedCalendarId,
        calendars: [],
        selectedCalendarMissing: Boolean(missingId),
        missingCalendarId: missingId,
        syncPaused: Boolean(missingId),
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
    const backgroundColor = input.backgroundColor?.trim() || '#134a31';
    const foregroundColor = resolveGoogleCalendarForegroundColor(backgroundColor);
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
          foregroundColor,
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
    this.schedulingService.clearMissingGoogleCalendar?.(updated);

    return {
      calendar: created,
      selectedCalendarId: created.id,
      profile: this.toPublicProfile(updated),
    };
  }

  async updateGoogleCalendarColor(
    professionalId: string,
    input: { calendarId?: string; backgroundColor: string },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    if (!professional.googleCalendarConnected) {
      throw new PanelError(
        'Conecte sua conta Google antes de alterar a cor da agenda.',
        400,
      );
    }

    const targetCalendarId =
      input.calendarId?.trim() || professional.googleCalendarId?.trim() || 'primary';
    const backgroundColor = input.backgroundColor.trim();
    const foregroundColor = resolveGoogleCalendarForegroundColor(backgroundColor);

    try {
      const calendar = await this.schedulingService.updateGoogleCalendarColor(
        professional,
        {
          calendarId: targetCalendarId,
          backgroundColor,
          foregroundColor,
        },
      );
      return {
        calendar,
        selectedCalendarId: professional.googleCalendarId?.trim() || 'primary',
      };
    } catch (error) {
      if (
        error instanceof GoogleCalendarScopeError ||
        isGoogleInsufficientScopeError(error)
      ) {
        throw new PanelError(
          'Sua conta Google conectada ainda não tem permissão para alterar a cor desta agenda. Reconecte sua conta e tente novamente.',
          403,
        );
      }
      if (
        error instanceof GoogleCalendarNotFoundError ||
        isGoogleNotFoundError(error)
      ) {
        if (targetCalendarId !== 'primary') {
          this.schedulingService.markMissingGoogleCalendar?.(
            professional,
            targetCalendarId,
          );
        }
        throw new PanelError(
          'Esta agenda foi excluída ou não está mais acessível no Google Calendar. Escolha outra agenda ou crie uma nova agenda dedicada.',
          404,
        );
      }
      throw new PanelError(
        'Não foi possível atualizar a cor da agenda no Google Calendar agora. Tente novamente.',
        502,
      );
    }
  }

  async getAvailability(
    professionalId: string,
    options?: { from?: string; to?: string },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const todayIso = DateTime.now().setZone(professional.timezone).toISODate()!;
    const fromIso = options?.from || todayIso;
    const fromDateOnly = dateOnlyIsoToUtcDate(fromIso);
    const toDateOnly = options?.to ? dateOnlyIsoToUtcDate(options.to) : undefined;

    const [rules, overrides] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId,
          date: {
            gte: fromDateOnly,
            ...(toDateOnly ? { lte: toDateOnly } : {}),
          },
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
          const isAnyHoliday = Boolean(
            !startTime &&
              !endTime &&
              (await this.getHolidaysService().getEffectiveHolidayByDate(
                professionalId,
                ov.date,
                this.prisma,
              )),
          );
          if (!isAnyHoliday) {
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

    const [effectiveResult, activeRules] = await Promise.all([
      this.getHolidaysService().getEffectiveHolidaysForRange(
        professionalId,
        `${targetYear}-01-01`,
        `${targetYear}-12-31`,
        this.prisma,
      ),
      this.prisma.availabilityRule.findMany({
        where: {
          professionalId,
          isActive: true,
        },
        select: { dayOfWeek: true },
      }),
    ]);

    const activeWeekdays = new Set(activeRules.map((r) => r.dayOfWeek));

    const holidays = effectiveResult.holidays.map((h) => {
      const dt = DateTime.fromISO(h.date, { zone: professional.timezone });
      return {
        id: h.id,
        date: h.date,
        name: h.name,
        scope: h.scope,
        uf: h.uf,
        cityName: h.cityName,
        isRecurringAnnual: h.isRecurringAnnual,
        isBlocked: h.isBlocked,
        weekday: WEEKDAY_FULL_PT_BR[dt.weekday] ?? '',
        hasWeeklyRule: activeWeekdays.has(dt.weekday),
        isOpen: h.isOpen,
        customStartTime: h.customStartTime,
        customEndTime: h.customEndTime,
        isPast: h.date < todayIso,
        canDelete: h.canDelete,
      };
    });

    return {
      year: targetYear,
      currentYear,
      nextYear,
      availableYears,
      source: effectiveResult.source,
      activeLocation: effectiveResult.activeLocation,
      activeLocations: effectiveResult.activeLocations,
      hiddenHolidays: effectiveResult.hiddenNational,
      holidays,
    };
  }

  listHolidayCatalogUfs() {
    return {
      ufs: brHolidaysCatalogService.listUfs(),
    };
  }

  searchHolidayCatalogCities(uf: string, q?: string, limit = 30) {
    const ufCode = (uf || '').trim().toUpperCase();
    if (!brHolidaysCatalogService.isValidUf(ufCode)) {
      throw new PanelError('UF inválida.', 400);
    }
    return {
      uf: ufCode,
      cities: brHolidaysCatalogService.searchCities(ufCode, q, limit),
    };
  }

  async previewHolidayCatalog(
    professionalId: string,
    uf: string,
    cityNameOrIbge?: string | null,
    year?: number,
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const { currentYear } = getRollingHolidayYears(now, professional.timezone);
    const targetYear = year ?? currentYear;
    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new PanelError('Ano inválido para pré-visualização.', 400);
    }

    const preview = brHolidaysCatalogService.getCatalogPreview(
      uf,
      cityNameOrIbge || null,
      targetYear,
    );
    if (!preview) {
      throw new PanelError(
        cityNameOrIbge
          ? 'Cidade não encontrada para a UF selecionada.'
          : 'UF inválida para pré-visualização.',
        404,
      );
    }

    const holidayDelegate = (
      this.prisma as unknown as {
        professionalHoliday?: {
          findMany?: (args: { where: { professionalId: string } }) => Promise<
            Array<{
              sourceKey: string;
              scope: string;
              uf: string | null;
              cityName: string | null;
              monthDay: string | null;
              date: string | null;
              isHidden: boolean;
            }>
          >;
        };
      }
    )?.professionalHoliday;

    const existingRows =
      typeof holidayDelegate?.findMany === 'function'
        ? await holidayDelegate.findMany({ where: { professionalId } })
        : [];

    const existingKeys = new Set<string>();
    const locationCounts = new Map<
      string,
      { scope: 'state' | 'municipal'; uf: string; cityName: string | null; count: number }
    >();
    let activeMunicipalLoc: { uf: string; cityName: string } | null = null;
    let activeStateLoc: { uf: string; cityName: null } | null = null;

    for (const row of existingRows) {
      if (row.isHidden) continue;
      existingKeys.add(row.sourceKey);
      if (row.scope === 'municipal' && row.uf && row.cityName) {
        const ufUpper = row.uf.toUpperCase();
        const key = `municipal:${ufUpper}:${normalizeHolidayKeyText(row.cityName)}`;
        const prev = locationCounts.get(key);
        if (prev) prev.count += 1;
        else locationCounts.set(key, { scope: 'municipal', uf: ufUpper, cityName: row.cityName, count: 1 });
        activeMunicipalLoc = { uf: ufUpper, cityName: row.cityName };
      } else if (row.scope === 'state' && row.uf) {
        const ufUpper = row.uf.toUpperCase();
        const key = `state:${ufUpper}`;
        const prev = locationCounts.get(key);
        if (prev) prev.count += 1;
        else locationCounts.set(key, { scope: 'state', uf: ufUpper, cityName: null, count: 1 });
        activeStateLoc = { uf: ufUpper, cityName: null };
      }
    }

    const activeLocations = Array.from(locationCounts.values()).sort((a, b) => {
      if (a.scope !== b.scope) return a.scope === 'state' ? -1 : 1;
      const ufCmp = a.uf.localeCompare(b.uf, 'pt-BR');
      if (a.scope === 'state') return ufCmp;
      const cityCmp = (a.cityName ?? '').localeCompare(b.cityName ?? '', 'pt-BR');
      return cityCmp !== 0 ? cityCmp : ufCmp;
    });

    const markImported = (items: typeof preview.stateHolidays) =>
      items.map((item) => {
        const sourceKey = this.buildHolidaySourceKey({
          scope: item.scope,
          name: item.name,
          uf: item.uf,
          cityName: item.cityName,
          monthDay: item.monthDay,
          date: item.date,
          isRecurringAnnual: item.fixedYear === null,
        });
        return {
          ...item,
          sourceKey,
          alreadyImported: existingKeys.has(sourceKey),
        };
      });

    return {
      uf: preview.uf,
      ufName: preview.ufName,
      city: preview.city,
      year: preview.year,
      activeLocation: activeMunicipalLoc ?? activeStateLoc ?? null,
      activeLocations,
      stateHolidays: markImported(preview.stateHolidays),
      municipalHolidays: markImported(preview.municipalHolidays),
    };
  }

  async importHolidaysFromCatalog(
    professionalId: string,
    input: {
      uf: string;
      cityName?: string | null;
      replacePreviousLocation?: boolean;
      items: Array<{
        scope: 'state' | 'municipal';
        name: string;
        monthDay?: string | null;
        date?: string | null;
        isRecurringAnnual?: boolean;
      }>;
    },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const ufCode = input.uf.trim().toUpperCase();
    if (!brHolidaysCatalogService.isValidUf(ufCode)) {
      throw new PanelError('UF inválida.', 400);
    }
    const cityName = (input.cityName ?? '').trim();
    const hasMunicipalItem = Array.isArray(input.items) && input.items.some((i) => i.scope === 'municipal');
    if (hasMunicipalItem && !cityName) {
      throw new PanelError('Informe a cidade para importar feriados municipais.', 400);
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new PanelError('Selecione ao menos um feriado para importar.', 400);
    }

    const normalizedItems = input.items.map((item) => {
      const name = item.name.trim();
      const rawDate = item.date?.trim() || null;
      const rawMonthDay =
        item.monthDay?.trim() || (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate.slice(5, 10) : null);
      if (!name || (!rawMonthDay && !rawDate)) {
        throw new PanelError('Item de feriado inválido para importação.', 400);
      }
      const isRecurringAnnual =
        item.isRecurringAnnual !== undefined
          ? Boolean(item.isRecurringAnnual)
          : Boolean(rawMonthDay);
      const effectiveCity = item.scope === 'municipal' ? cityName : null;
      const sourceKey = this.buildHolidaySourceKey({
        scope: item.scope,
        name,
        uf: ufCode,
        cityName: effectiveCity,
        date: rawDate,
        monthDay: rawMonthDay,
        isRecurringAnnual,
      });
      return {
        scope: item.scope,
        name: name.slice(0, 120),
        uf: ufCode,
        cityName: effectiveCity,
        date: isRecurringAnnual ? null : rawDate,
        monthDay: rawMonthDay,
        isRecurringAnnual,
        sourceKey,
      };
    });

    const result = await this.prisma.$transaction(async (tx) => {
      if (input.replacePreviousLocation) {
        await tx.professionalHoliday.deleteMany({
          where: {
            professionalId,
            scope: { in: ['state', 'municipal'] },
          },
        });
      }

      const existing = await tx.professionalHoliday.findMany({
        where: {
          professionalId,
          sourceKey: { in: normalizedItems.map((i) => i.sourceKey) },
        },
        select: { sourceKey: true },
      });
      const existingSet = new Set(existing.map((e) => e.sourceKey));

      let importedCount = 0;
      let skippedCount = 0;
      for (const item of normalizedItems) {
        if (existingSet.has(item.sourceKey)) {
          skippedCount += 1;
          continue;
        }
        await tx.professionalHoliday.create({
          data: {
            professionalId,
            name: item.name,
            scope: item.scope,
            uf: item.uf,
            cityName: item.cityName,
            date: item.date,
            monthDay: item.monthDay,
            isRecurringAnnual: item.isRecurringAnnual,
            isBlocked: true,
            isHidden: false,
            sourceKey: item.sourceKey,
          },
        });
        existingSet.add(item.sourceKey);
        importedCount += 1;
      }

      return { importedCount, skippedCount };
    });

    const currentYear = new Date().getUTCFullYear();
    const effectiveAfter = await this.getHolidaysService().getEffectiveHolidaysForRange(
      professionalId,
      `${currentYear}-01-01`,
      `${currentYear}-12-31`,
      this.prisma,
    );

    return {
      ...result,
      activeLocation: {
        uf: ufCode,
        cityName: cityName || null,
      },
      activeLocations: effectiveAfter.activeLocations,
    };
  }

  async removeHolidaysByLocation(
    professionalId: string,
    input: {
      scope: 'state' | 'municipal';
      uf: string;
      cityName?: string | null;
    },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const ufCode = (input.uf || '').trim().toUpperCase();
    if (!brHolidaysCatalogService.isValidUf(ufCode)) {
      throw new PanelError('UF inválida.', 400);
    }

    if (input.scope === 'state') {
      const removed = await this.prisma.professionalHoliday.deleteMany({
        where: {
          professionalId,
          scope: 'state',
          uf: ufCode,
        },
      });
      return {
        removedCount: removed.count,
        scope: 'state' as const,
        uf: ufCode,
        cityName: null,
      };
    }

    const cityName = (input.cityName ?? '').trim();
    if (!cityName) {
      throw new PanelError('Informe a cidade para remover.', 400);
    }
    const targetNorm = normalizeHolidayKeyText(cityName);
    const rows = await this.prisma.professionalHoliday.findMany({
      where: {
        professionalId,
        scope: 'municipal',
      },
    });
    const idsToDelete = rows
      .filter(
        (r) =>
          (r.uf ?? '').trim().toUpperCase() === ufCode &&
          normalizeHolidayKeyText(r.cityName ?? '') === targetNorm,
      )
      .map((r) => r.id);

    if (idsToDelete.length === 0) {
      return {
        removedCount: 0,
        scope: 'municipal' as const,
        uf: ufCode,
        cityName,
      };
    }

    const removed = await this.prisma.professionalHoliday.deleteMany({
      where: {
        professionalId,
        id: { in: idsToDelete },
      },
    });
    return {
      removedCount: removed.count,
      scope: 'municipal' as const,
      uf: ufCode,
      cityName,
    };
  }

  async createCustomHoliday(
    professionalId: string,
    input: {
      name: string;
      date: string;
      isRecurringAnnual?: boolean;
      isBlocked?: boolean;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const name = input.name.trim();
    if (name.length < 2 || name.length > 120) {
      throw new PanelError('Informe um nome de feriado entre 2 e 120 caracteres.', 400);
    }
    const dateIso = input.date.trim();
    const dt = DateTime.fromISO(dateIso, { zone: professional.timezone });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !dt.isValid) {
      throw new PanelError('Data inválida para o feriado.', 400);
    }

    const isRecurringAnnual = input.isRecurringAnnual !== false;
    const isBlocked = input.isBlocked !== false;
    const monthDay = dateIso.slice(5, 10);
    const sourceKey = this.buildHolidaySourceKey({
      scope: 'custom',
      name,
      date: dateIso,
      monthDay,
      isRecurringAnnual,
    });

    const duplicate = await this.prisma.professionalHoliday.findFirst({
      where: { professionalId, sourceKey },
    });
    if (duplicate) {
      throw new PanelError('Este feriado já está cadastrado na sua lista.', 409);
    }

    const created = await this.prisma.professionalHoliday.create({
      data: {
        professionalId,
        name,
        scope: 'custom',
        uf: null,
        cityName: null,
        date: isRecurringAnnual ? null : dateIso,
        monthDay: isRecurringAnnual ? monthDay : null,
        isRecurringAnnual,
        isBlocked,
        isHidden: false,
        sourceKey,
      },
    });

    return {
      holiday: {
        id: created.id,
        date: dateIso,
        name: created.name,
        scope: 'custom' as const,
        uf: null,
        cityName: null,
        isRecurringAnnual: created.isRecurringAnnual,
        isBlocked: created.isBlocked,
        isOpen: !created.isBlocked,
        canDelete: true,
      },
    };
  }

  async toggleHolidayById(
    professionalId: string,
    id: string,
    input: {
      isBlocked?: boolean;
      isOpen?: boolean;
      startTime?: string | null;
      endTime?: string | null;
    } = {},
    now = new Date(),
  ) {
    await this.findProfessionalOrThrow(professionalId);

    if (id.startsWith('national:')) {
      const dateIso = id.slice('national:'.length);
      const shouldBlock =
        input.isBlocked !== undefined
          ? Boolean(input.isBlocked)
          : input.isOpen !== undefined
            ? !input.isOpen
            : true;
      if (shouldBlock) {
        const res = await this.closeHolidayDate(professionalId, dateIso);
        return {
          id,
          date: res.date,
          name: res.name,
          scope: 'national' as const,
          isBlocked: true,
          isOpen: false,
        };
      }
      const res = await this.openHolidayDate(
        professionalId,
        dateIso,
        { startTime: input.startTime, endTime: input.endTime },
        now,
      );
      return {
        id,
        date: res.date,
        name: res.name,
        scope: 'national' as const,
        isBlocked: false,
        isOpen: true,
      };
    }

    const record = await this.prisma.professionalHoliday.findFirst({
      where: { id, professionalId },
    });
    if (!record) {
      throw new PanelError('Feriado não encontrado.', 404);
    }

    const nextIsBlocked =
      input.isBlocked !== undefined
        ? Boolean(input.isBlocked)
        : input.isOpen !== undefined
          ? !input.isOpen
          : !record.isBlocked;

    const updated = await this.prisma.professionalHoliday.update({
      where: { id: record.id },
      data: { isBlocked: nextIsBlocked },
    });

    if (updated.date) {
      const targetDateOnly = dateOnlyIsoToUtcDate(updated.date);
      if (nextIsBlocked) {
        await this.prisma.availabilityOverride.deleteMany({
          where: {
            professionalId,
            date: targetDateOnly,
            type: AvailabilityOverrideType.OPEN,
          },
        });
      } else if (input.startTime && input.endTime) {
        await this.prisma.availabilityOverride.deleteMany({
          where: { professionalId, date: targetDateOnly },
        });
        await this.prisma.availabilityOverride.create({
          data: {
            professionalId,
            date: targetDateOnly,
            type: AvailabilityOverrideType.OPEN,
            startTime: input.startTime,
            endTime: input.endTime,
            reason: `Feriado liberado: ${updated.name}`,
          },
        });
      }
    }

    return {
      id: updated.id,
      date: updated.date ?? null,
      monthDay: updated.monthDay ?? null,
      name: updated.name,
      scope: updated.scope,
      isBlocked: updated.isBlocked,
      isOpen: !updated.isBlocked,
    };
  }

  async deleteHolidayById(professionalId: string, id: string) {
    await this.findProfessionalOrThrow(professionalId);

    if (id.startsWith('national:')) {
      const dateIso = id.slice('national:'.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
        throw new PanelError('Identificador de feriado inválido.', 400);
      }
      const national = await this.getHolidaysService().getHolidayByDate(dateIso);
      if (!national) {
        throw new PanelError('Feriado nacional não encontrado para esta data.', 404);
      }
      const saved = await this.prisma.$transaction(async (tx) => {
        await tx.availabilityOverride.deleteMany({
          where: {
            professionalId,
            date: dateOnlyIsoToUtcDate(dateIso),
            type: AvailabilityOverrideType.OPEN,
          },
        });
        return tx.professionalHoliday.upsert({
          where: {
            professionalId_sourceKey: {
              professionalId,
              sourceKey: id,
            },
          },
          create: {
            professionalId,
            name: national.name,
            scope: 'national',
            uf: null,
            cityName: null,
            date: dateIso,
            monthDay: null,
            isRecurringAnnual: false,
            isBlocked: false,
            isHidden: true,
            sourceKey: id,
          },
          update: {
            isHidden: true,
            isBlocked: false,
          },
        });
      });
      return {
        id: saved.id,
        sourceKey: id,
        date: dateIso,
        name: national.name,
        scope: 'national' as const,
        hidden: true,
      };
    }

    const record = await this.prisma.professionalHoliday.findFirst({
      where: { id, professionalId },
    });
    if (!record) {
      throw new PanelError('Feriado não encontrado.', 404);
    }

    if (record.scope === 'national') {
      await this.prisma.professionalHoliday.update({
        where: { id: record.id },
        data: { isHidden: true, isBlocked: false },
      });
      return {
        id: record.id,
        sourceKey: record.sourceKey,
        date: record.date,
        name: record.name,
        scope: 'national' as const,
        hidden: true,
      };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.professionalHoliday.delete({ where: { id: record.id } });
      if (record.date) {
        await tx.availabilityOverride.deleteMany({
          where: {
            professionalId,
            date: dateOnlyIsoToUtcDate(record.date),
            type: AvailabilityOverrideType.OPEN,
            reason: `Feriado liberado: ${record.name}`,
          },
        });
      }
    });

    return {
      id: record.id,
      deleted: true,
      scope: record.scope,
      name: record.name,
    };
  }

  async restoreHolidayById(professionalId: string, id: string) {
    await this.findProfessionalOrThrow(professionalId);

    if (id === 'all') {
      const removed = await this.prisma.professionalHoliday.deleteMany({
        where: {
          professionalId,
          scope: 'national',
          isHidden: true,
        },
      });
      return { restoredCount: removed.count };
    }

    const whereClause = id.startsWith('national:')
      ? { professionalId, sourceKey: id, scope: 'national', isHidden: true }
      : { id, professionalId, scope: 'national', isHidden: true };

    const record = await this.prisma.professionalHoliday.findFirst({
      where: whereClause,
    });
    if (!record) {
      throw new PanelError('Feriado oculto não encontrado.', 404);
    }

    await this.prisma.professionalHoliday.delete({ where: { id: record.id } });
    return {
      id: record.id,
      restored: true,
      date: record.date,
      name: record.name,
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

    const holidaysOnDate = await this.getHolidaysService().getEffectiveHolidaysByDate(
      professionalId,
      dateIso,
      this.prisma,
    );
    const holiday = await this.getHolidaysService().getEffectiveHolidayByDate(
      professionalId,
      dateIso,
      this.prisma,
    );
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
    const recordIdsToOpen = holidaysOnDate
      .filter((h) => h.recordId && h.scope !== 'national')
      .map((h) => h.recordId!);

    await this.prisma.$transaction(async (tx) => {
      const txHoliday = (
        tx as unknown as {
          professionalHoliday?: {
            update?: (args: { where: { id: string }; data: { isBlocked: boolean } }) => Promise<unknown>;
          };
        }
      )?.professionalHoliday;
      if (typeof txHoliday?.update === 'function') {
        for (const recId of recordIdsToOpen) {
          await txHoliday.update({
            where: { id: recId },
            data: { isBlocked: false },
          });
        }
      }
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
    const [holidaysOnDate, holiday] = await Promise.all([
      this.getHolidaysService().getEffectiveHolidaysByDate(
        professionalId,
        dateIso,
        this.prisma,
      ),
      this.getHolidaysService().getEffectiveHolidayByDate(
        professionalId,
        dateIso,
        this.prisma,
      ),
      this.prisma.availabilityOverride.deleteMany({
        where: {
          professionalId,
          date: targetDateOnly,
          type: AvailabilityOverrideType.OPEN,
        },
      }),
    ]);

    const recordIdsToBlock = holidaysOnDate
      .filter((h) => h.recordId && h.scope !== 'national')
      .map((h) => h.recordId!);
    if (
      recordIdsToBlock.length > 0 &&
      typeof (this.prisma as unknown as { professionalHoliday?: { update?: unknown } }).professionalHoliday?.update === 'function'
    ) {
      for (const recId of recordIdsToBlock) {
        await this.prisma.professionalHoliday.update({
          where: { id: recId },
          data: { isBlocked: true },
        });
      }
    }

    return {
      date: dateIso,
      name: holiday?.name ?? null,
      isOpen: false,
    };
  }

  private async resolveAppointmentsWithEvolutionSet(
    professionalId: string,
    appointments: Array<{ id: string; patientId: string | null; startsAt: Date }>,
    timezone: string,
  ): Promise<Set<string>> {
    const result = new Set<string>();
    if (appointments.length === 0) {
      return result;
    }

    const evolutionRepo = (
      this.prisma as unknown as {
        clinicalEvolution?: {
          findMany?: (args: unknown) => Promise<
            Array<{
              appointmentId: string | null;
              patientId: string;
              sessionDate: Date;
            }>
          >;
        };
      }
    ).clinicalEvolution;

    if (typeof evolutionRepo?.findMany !== 'function') {
      return result;
    }

    const appointmentIds = appointments.map((a) => a.id);
    const patientIds = Array.from(
      new Set(
        appointments
          .map((a) => a.patientId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const apptDateIsoById = new Map<string, string>();
    let minDateIso: string | null = null;
    let maxDateIso: string | null = null;

    for (const appt of appointments) {
      const dateIso =
        DateTime.fromJSDate(appt.startsAt, { zone: timezone }).toISODate() ??
        toDateOnlyIso(appt.startsAt);
      apptDateIsoById.set(appt.id, dateIso);
      if (!minDateIso || dateIso < minDateIso) minDateIso = dateIso;
      if (!maxDateIso || dateIso > maxDateIso) maxDateIso = dateIso;
    }

    const evolutions = await evolutionRepo.findMany({
      where: {
        professionalId,
        OR: [
          { appointmentId: { in: appointmentIds } },
          ...(minDateIso && maxDateIso && patientIds.length > 0
            ? [
                {
                  patientId: { in: patientIds },
                  sessionDate: {
                    gte: dateOnlyIsoToUtcDate(minDateIso),
                    lte: dateOnlyIsoToUtcDate(maxDateIso),
                  },
                },
              ]
            : []),
        ],
      },
      select: {
        appointmentId: true,
        patientId: true,
        sessionDate: true,
      },
    });

    const linkedAppointmentIds = new Set<string>();
    const patientDateKeys = new Set<string>();

    for (const ev of evolutions) {
      if (ev.appointmentId) {
        linkedAppointmentIds.add(ev.appointmentId);
      }
      const evDateIso = toDateOnlyIso(ev.sessionDate);
      patientDateKeys.add(`${ev.patientId}:${evDateIso}`);
    }

    for (const appt of appointments) {
      const dateIso = apptDateIsoById.get(appt.id);
      if (
        linkedAppointmentIds.has(appt.id) ||
        (dateIso && appt.patientId
          ? patientDateKeys.has(`${appt.patientId}:${dateIso}`)
          : false)
      ) {
        result.add(appt.id);
      }
    }

    return result;
  }

  private serializeAgendaItem(
    item: {
      id: string;
      professionalId: string;
      title: string;
      category: AgendaItemCategory;
      startAt: Date;
      endAt: Date;
      allDay: boolean;
      blocksAvailability: boolean;
      completed: boolean;
      patientId: string | null;
      notes: string | null;
      createdAt: Date;
      updatedAt: Date;
      patient?: { id: string; name: string | null } | null;
    },
    timezone: string,
    professionalId: string,
  ) {
    const startDt = DateTime.fromJSDate(item.startAt, { zone: timezone });
    const endDt = DateTime.fromJSDate(item.endAt, { zone: timezone });
    return {
      id: item.id,
      professionalId: item.professionalId,
      title: item.title,
      category: item.category,
      startAt: item.startAt.toISOString(),
      endAt: item.endAt.toISOString(),
      dateIso: startDt.toISODate()!,
      endDateIso: item.allDay
        ? endDt.minus({ milliseconds: 1 }).toISODate()!
        : endDt.toISODate()!,
      startTime: formatTimePtBr(item.startAt, timezone),
      endTime: formatTimePtBr(item.endAt, timezone),
      allDay: item.allDay,
      blocksAvailability: item.blocksAvailability,
      completed: item.completed,
      patientId: item.patientId ?? null,
      patient: item.patient
        ? {
            id: item.patient.id,
            name: item.patient.name ?? 'Paciente',
          }
        : null,
      notes: this.decryptClinicalNullable(item.notes, professionalId),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private resolveAppointmentContact(appt: {
    patientId?: string | null;
    patient?: {
      id: string;
      name: string | null;
      phone: string;
      email: string | null;
      needsReview?: boolean | null;
    } | null;
    requesterName?: string | null;
    requesterPhone?: string | null;
    requesterEmail?: string | null;
  }) {
    if (appt.patient) {
      return {
        id: appt.patient.id,
        name: appt.patient.name ?? 'Paciente',
        phone: appt.patient.phone,
        email: appt.patient.email ?? null,
        needsReview: Boolean(appt.patient.needsReview),
        isUnlinked: false,
      };
    }
    return {
      id: null,
      name: appt.requesterName?.trim() || 'Solicitante',
      phone: appt.requesterPhone?.trim() || '',
      email: appt.requesterEmail?.trim() || null,
      needsReview: false,
      isUnlinked: true,
    };
  }

  private maskEmailForMatch(email: string | null | undefined): string | null {
    const clean = (email ?? '').trim();
    const atIdx = clean.indexOf('@');
    if (atIdx <= 0) return null;
    const local = clean.slice(0, atIdx);
    const domain = clean.slice(atIdx + 1);
    if (!domain) return null;
    const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  private async findPossiblePatientMatchesBatch(
    professionalId: string,
    requests: Array<{
      id: string;
      patientId?: string | null;
      requesterPhone?: string | null;
      requesterEmail?: string | null;
    }>,
  ): Promise<
    Map<
      string,
      Array<{
        id: string;
        name: string;
        phone: string;
        email: string | null;
        emailMasked: string | null;
        matchedBy: Array<'phone' | 'email'>;
      }>
    >
  > {
    const result = new Map<
      string,
      Array<{
        id: string;
        name: string;
        phone: string;
        email: string | null;
        emailMasked: string | null;
        matchedBy: Array<'phone' | 'email'>;
      }>
    >();
    const unlinked = requests.filter((r) => !r.patientId);
    if (
      unlinked.length === 0 ||
      typeof this.prisma.patient?.findMany !== 'function'
    ) {
      return result;
    }

    const phones = Array.from(
      new Set(
        unlinked
          .map((r) => parseValidBrazilianPhone(r.requesterPhone ?? '') ?? (r.requesterPhone ?? '').replace(/\D/g, ''))
          .filter((p) => p.length >= 8),
      ),
    );
    const emails = Array.from(
      new Set(
        unlinked
          .map((r) => (r.requesterEmail ?? '').trim().toLowerCase())
          .filter((e) => e.includes('@')),
      ),
    );
    if (phones.length === 0 && emails.length === 0) {
      return result;
    }

    const orClauses: Prisma.PatientWhereInput[] = [];
    if (phones.length > 0) {
      orClauses.push({ phone: { in: phones } });
    }
    for (const email of emails) {
      orClauses.push({ email: { equals: email, mode: 'insensitive' } });
    }

    const candidates = await this.prisma.patient.findMany({
      where: {
        professionalId,
        OR: orClauses,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    for (const req of unlinked) {
      const reqPhone =
        parseValidBrazilianPhone(req.requesterPhone ?? '') ??
        (req.requesterPhone ?? '').replace(/\D/g, '');
      const reqEmail = (req.requesterEmail ?? '').trim().toLowerCase();
      const matches: Array<{
        id: string;
        name: string;
        phone: string;
        email: string | null;
        emailMasked: string | null;
        matchedBy: Array<'phone' | 'email'>;
      }> = [];
      for (const c of candidates) {
        const matchedBy: Array<'phone' | 'email'> = [];
        if (reqPhone && c.phone === reqPhone) {
          matchedBy.push('phone');
        }
        if (reqEmail && (c.email ?? '').trim().toLowerCase() === reqEmail) {
          matchedBy.push('email');
        }
        if (matchedBy.length > 0) {
          matches.push({
            id: c.id,
            name: c.name ?? 'Sem nome',
            phone: c.phone,
            email: c.email ?? null,
            emailMasked: this.maskEmailForMatch(c.email),
            matchedBy,
          });
        }
        if (matches.length >= 3) break;
      }
      if (matches.length > 0) {
        result.set(req.id, matches);
      }
    }

    return result;
  }

  private serializeAppointment(
    appt: {
      id: string;
      patientId?: string | null;
      requesterName?: string | null;
      requesterPhone?: string | null;
      requesterEmail?: string | null;
      requesterNotes?: string | null;
      startsAt: Date;
      endsAt: Date;
      status: AppointmentStatus;
      modality: AppointmentModality;
      googleEventId: string | null;
      meetingUrl: string | null;
      notes?: string | null;
      rejectionReason?: string | null;
      recurrenceGroupId?: string | null;
      seriesId?: string | null;
      seriesIndex?: number | null;
      patientPackageId?: string | null;
      patientPackage?: {
        id: string;
        name: string;
        totalSessions: number;
        usedSessions: number;
        replacementCredits?: number;
      } | null;
      quickDraftUpdatedAt?: Date | null;
      roomId?: string | null;
      clinicId?: string | null;
      room?: { id: string; name: string; colorHex: string } | null;
      priceCents?: number | null;
      paymentStatus?: string;
      paymentMethod?: string | null;
      paidAt?: Date | null;
      paymentNotes?: string | null;
      absenceBillingMode?: string | null;
      checkedInAt?: Date | null;
      presenceConfirmedAt?: Date | null;
      sessionTranscript?: string | null;
      hasEvolution?: boolean;
      lgpdConsentAt: Date | null;
      patient: {
        id: string;
        name: string | null;
        phone: string;
        email: string | null;
        needsReview?: boolean | null;
        cpf?: string | null;
        hasFinancialGuardian?: boolean | null;
        financialGuardianName?: string | null;
        financialGuardianCpf?: string | null;
        financialGuardianRelationship?: string | null;
        financialResponsibleCpf?: string | null;
        financialResponsibleEmail?: string | null;
        guardianName?: string | null;
        guardianCpf?: string | null;
        guardianRelationship?: string | null;
      } | null;
      receitaSaudeReportedAt?: Date | null;
    },
    professional: Professional,
    options?: {
      hasEvolution?: boolean;
      latestReceipt?: SerializedIssuedReceipt | null;
      possiblePatientMatches?: Array<{
        id: string;
        name: string;
        phone: string;
        email: string | null;
        emailMasked: string | null;
        matchedBy: Array<'phone' | 'email'>;
      }>;
    },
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
      googleSyncStatus:
        (appt as { googleSyncStatus?: string }).googleSyncStatus ?? 'NOT_APPLICABLE',
      googleSyncError:
        (appt as { googleSyncError?: string | null }).googleSyncError ?? null,
      googleConflict: (() => {
        const conflictType = (appt as { googleConflictType?: string | null }).googleConflictType ?? null;
        if (!conflictType) return null;
        const cStartsAt = (appt as { googleConflictStartsAt?: Date | null }).googleConflictStartsAt ?? null;
        const cEndsAt = (appt as { googleConflictEndsAt?: Date | null }).googleConflictEndsAt ?? null;
        const cDetectedAt = (appt as { googleConflictDetectedAt?: Date | null }).googleConflictDetectedAt ?? null;
        return {
          type: conflictType as 'EXTERNAL_MOVED' | 'EXTERNAL_CANCELLED',
          startsAt: cStartsAt ? cStartsAt.toISOString() : null,
          endsAt: cEndsAt ? cEndsAt.toISOString() : null,
          detectedAt: cDetectedAt ? cDetectedAt.toISOString() : null,
          dateLabel: cStartsAt ? formatFullDatePtBr(cStartsAt, professional.timezone) : null,
          timeLabel: cStartsAt ? formatTimePtBr(cStartsAt, professional.timezone) : null,
          endTimeLabel: cEndsAt ? formatTimePtBr(cEndsAt, professional.timezone) : null,
        };
      })(),
      meetingUrl: appt.meetingUrl,
      notes: appt.notes ?? null,
      hasTranscript: Boolean(appt.sessionTranscript),
      hasEvolution: options?.hasEvolution ?? appt.hasEvolution ?? false,
      recurrenceGroupId: appt.recurrenceGroupId ?? null,
      seriesId: appt.seriesId ?? null,
      seriesIndex: appt.seriesIndex ?? null,
      patientPackageId: appt.patientPackageId ?? null,
      hasQuickDraft: Boolean(appt.quickDraftUpdatedAt),
      packageSummary: appt.patientPackage
        ? {
            id: appt.patientPackage.id,
            name: appt.patientPackage.name,
            usedSessions: appt.patientPackage.usedSessions,
            totalSessions: appt.patientPackage.totalSessions,
            replacementCredits: appt.patientPackage.replacementCredits ?? 0,
            progressLabel: `${appt.patientPackage.usedSessions}/${appt.patientPackage.totalSessions}`,
          }
        : null,
      roomId: appt.roomId ?? null,
      clinicId: appt.clinicId ?? null,
      roomName: appt.room?.name ?? null,
      roomColor: appt.room?.colorHex ?? null,
      rejectionReason: appt.rejectionReason ?? null,
      priceCents: appt.priceCents ?? null,
      paymentStatus: appt.paymentStatus ?? 'PENDING',
      paymentMethod: appt.paymentMethod ?? null,
      paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
      checkedInAt: appt.checkedInAt ? appt.checkedInAt.toISOString() : null,
      presenceConfirmedAt: appt.presenceConfirmedAt
        ? appt.presenceConfirmedAt.toISOString()
        : null,
      paymentNotes: appt.paymentNotes ?? null,
      receitaSaudeReportedAt: appt.receitaSaudeReportedAt
        ? appt.receitaSaudeReportedAt.toISOString()
        : null,
      ...(options?.latestReceipt !== undefined
        ? { latestReceipt: options.latestReceipt }
        : {}),
      absenceBillingMode:
        appt.absenceBillingMode === 'billed' || appt.absenceBillingMode === 'excused'
          ? appt.absenceBillingMode
          : null,
      lgpdConsentAt: appt.lgpdConsentAt?.toISOString() ?? null,
      patientId: appt.patientId ?? appt.patient?.id ?? null,
      requester:
        appt.requesterName ||
        appt.requesterPhone ||
        appt.requesterEmail ||
        appt.requesterNotes
          ? {
              name: appt.requesterName ?? null,
              phone: appt.requesterPhone ?? null,
              email: appt.requesterEmail ?? null,
              notes: appt.requesterNotes ?? null,
            }
          : null,
      ...(options?.possiblePatientMatches
        ? { possiblePatientMatches: options.possiblePatientMatches }
        : {}),
      patient: (() => {
        if (!appt.patient) {
          const fallbackName = appt.requesterName?.trim() || 'Solicitante';
          const fallbackPhone = appt.requesterPhone?.trim() || '';
          return {
            id: null,
            name: fallbackName,
            phone: fallbackPhone,
            email: appt.requesterEmail ?? null,
            cpf: null,
            hasFinancialGuardian: false,
            financialGuardianName: null,
            financialGuardianCpf: null,
            financialGuardianRelationship: null,
            financialResponsibleEmail: null,
            billingRecipient: resolveBillingRecipient({
              name: fallbackName,
              email: appt.requesterEmail ?? null,
            }),
            needsReview: false,
            isUnlinked: true,
            whatsappUrl: fallbackPhone
              ? buildDirectWhatsAppUrl(fallbackPhone)
              : null,
          };
        }
        const decryptedCpf = this.decryptClinicalNullable(
          appt.patient.cpf ?? null,
          professional.id,
        );
        const decryptedFinGuardianName = this.decryptClinicalNullable(
          appt.patient.financialGuardianName ?? null,
          professional.id,
        );
        const decryptedFinGuardianCpf = this.decryptClinicalNullable(
          appt.patient.financialGuardianCpf ?? null,
          professional.id,
        );
        const decryptedFinGuardianRel = this.decryptClinicalNullable(
          appt.patient.financialGuardianRelationship ?? null,
          professional.id,
        );
        const decryptedLegacyFinCpf = this.decryptClinicalNullable(
          appt.patient.financialResponsibleCpf ?? null,
          professional.id,
        );
        const decryptedGuardianName = this.decryptClinicalNullable(
          appt.patient.guardianName ?? null,
          professional.id,
        );
        const decryptedGuardianCpf = this.decryptClinicalNullable(
          appt.patient.guardianCpf ?? null,
          professional.id,
        );
        const decryptedGuardianRel = this.decryptClinicalNullable(
          appt.patient.guardianRelationship ?? null,
          professional.id,
        );
        const party = resolvePayerAndBeneficiary({
          name: appt.patient.name ?? 'Paciente',
          cpf: decryptedCpf,
          email: appt.patient.email ?? null,
          hasFinancialGuardian: appt.patient.hasFinancialGuardian,
          financialGuardianName: decryptedFinGuardianName,
          financialGuardianCpf: decryptedFinGuardianCpf,
          financialGuardianRelationship: decryptedFinGuardianRel,
          financialResponsibleCpf: decryptedLegacyFinCpf,
          financialResponsibleEmail: appt.patient.financialResponsibleEmail ?? null,
          guardianName: decryptedGuardianName,
          guardianCpf: decryptedGuardianCpf,
          guardianRelationship: decryptedGuardianRel,
        });
        const billingRecipient = resolveBillingRecipient({
          name: appt.patient.name ?? 'Paciente',
          cpf: decryptedCpf,
          email: appt.patient.email ?? null,
          hasFinancialGuardian: appt.patient.hasFinancialGuardian,
          financialGuardianName: decryptedFinGuardianName,
          financialGuardianCpf: decryptedFinGuardianCpf,
          financialGuardianRelationship: decryptedFinGuardianRel,
          financialResponsibleCpf: decryptedLegacyFinCpf,
          financialResponsibleEmail: appt.patient.financialResponsibleEmail ?? null,
          guardianName: decryptedGuardianName,
          guardianCpf: decryptedGuardianCpf,
          guardianRelationship: decryptedGuardianRel,
        });
        return {
          id: appt.patient.id,
          name: appt.patient.name ?? 'Paciente',
          phone: appt.patient.phone,
          email: appt.patient.email,
          cpf: decryptedCpf,
          hasFinancialGuardian: party.hasFinancialGuardian,
          financialGuardianName: party.hasFinancialGuardian ? party.payerName : null,
          financialGuardianCpf: party.hasFinancialGuardian ? party.payerCpf : null,
          financialGuardianRelationship: party.hasFinancialGuardian
            ? party.payerRelationship
            : null,
          financialResponsibleEmail: appt.patient.financialResponsibleEmail ?? null,
          billingRecipient,
          needsReview: Boolean(appt.patient.needsReview),
          isUnlinked: false,
          whatsappUrl: buildDirectWhatsAppUrl(appt.patient.phone),
        };
      })(),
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

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      [...todayAppointments, ...unresolvedAppointments],
      professional.timezone,
    );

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
        this.serializeAppointment(appt, professional, {
          hasEvolution: evolutionSet.has(appt.id),
        }),
      ),
      unresolvedAppointments: unresolvedAppointments.map((appt) =>
        this.serializeAppointment(appt, professional, {
          hasEvolution: evolutionSet.has(appt.id),
        }),
      ),
    };
  }

  async getOverview(
    professionalId: string,
    now = new Date(),
    options?: { includeClinical?: boolean; includeFinance?: boolean },
  ) {
    const includeClinical = options?.includeClinical !== false;
    const includeFinance = options?.includeFinance !== false;
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();
    const upcomingWeekEnd = nowDt.plus({ days: 8 }).startOf('day').toJSDate();
    const currentMonth = nowDt.toFormat('yyyy-MM');

    const [
      todayAppointmentsRaw,
      pendingApprovalsCount,
      pendingAppointmentsRaw,
      upcomingWeekRaw,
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
      this.prisma.appointment
        .findMany({
          where: {
            professionalId,
            status: AppointmentStatus.CONFIRMED,
            startsAt: { gte: todayEnd, lt: upcomingWeekEnd },
          },
          include: {
            patient: true,
          },
          orderBy: { startsAt: 'asc' },
          take: 5,
        })
        .catch(() => []),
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

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      [...todayAppointmentsRaw, ...pendingAppointmentsRaw],
      zone,
    );

    const [birthdays, focusBundle, pendingMatchesMap] = await Promise.all([
      this.computeMonthlyBirthdays(professionalId, zone, nowDt),
      this.buildTodayFocusBundle(
        professional,
        todayAppointmentsRaw,
        evolutionSet,
        nowDt,
        zone,
        now,
        { includeClinical, includeFinance },
      ),
      this.findPossiblePatientMatchesBatch(professionalId, pendingAppointmentsRaw),
    ]);

    return {
      todayDateIso: nowDt.toISODate()!,
      todayFullLabel: formatFullDatePtBr(now, zone),
      todayCount,
      pendingApprovalsCount,
      monthSummary: financeData.summary,
      birthdays,
      todayAppointments: focusBundle.queue,
      featuredAppointment: focusBundle.featuredAppointment,
      queue: focusBundle.queue,
      todayTasks: focusBundle.todayTasks,
      pendingEvolutionsCount: focusBundle.pendingEvolutionsCount,
      upcomingWeekAppointments: (Array.isArray(upcomingWeekRaw) ? upcomingWeekRaw : []).map(
        (appt) => this.serializeAppointment(appt, professional),
      ),
      pendingAppointments: pendingAppointmentsRaw.map((appt) =>
        this.serializeAppointment(appt, professional, {
          hasEvolution: evolutionSet.has(appt.id),
          possiblePatientMatches: pendingMatchesMap.get(appt.id) ?? [],
        }),
      ),
    };
  }

  async listBookingRequests(
    professionalId: string,
    view: 'pending' | 'history' = 'pending',
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    if (view === 'history') {
      const [historyRows, pendingCount] = await Promise.all([
        this.prisma.appointment.findMany({
          where: {
            professionalId,
            status: {
              in: [
                AppointmentStatus.CONFIRMED,
                AppointmentStatus.COMPLETED,
                AppointmentStatus.NO_SHOW,
                AppointmentStatus.CANCELLED,
              ],
            },
            OR: [
              { requesterName: { not: null } },
              { rejectionReason: { not: null } },
            ],
          },
          include: {
            patient: true,
          },
          orderBy: { updatedAt: 'desc' },
          take: 60,
        }),
        typeof this.prisma.appointment.count === 'function'
          ? this.prisma.appointment
              .count({
                where: {
                  professionalId,
                  status: AppointmentStatus.PENDING,
                },
              })
              .catch(() => 0)
          : Promise.resolve(0),
      ]);

      return {
        timezone: professional.timezone,
        view: 'history' as const,
        pendingCount,
        requests: historyRows.map((appt) => {
          const serialized = this.serializeAppointment(appt, professional);
          const processedAtIso =
            appt.updatedAt instanceof Date
              ? appt.updatedAt.toISOString()
              : appt.cancelledAt instanceof Date
                ? appt.cancelledAt.toISOString()
                : appt.startsAt.toISOString();
          return {
            ...serialized,
            decision:
              appt.status === AppointmentStatus.CANCELLED
                ? ('REJECTED' as const)
                : ('APPROVED' as const),
            processedAt: processedAtIso,
          };
        }),
      };
    }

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

    const zone = professional.timezone || 'America/Sao_Paulo';
    let minDayStart: Date | null = null;
    let maxDayEnd: Date | null = null;
    for (const req of requests) {
      const dt = DateTime.fromJSDate(req.startsAt, { zone });
      const dStart = dt.startOf('day').toJSDate();
      const dEnd = dt.plus({ days: 1 }).startOf('day').toJSDate();
      if (!minDayStart || dStart < minDayStart) minDayStart = dStart;
      if (!maxDayEnd || dEnd > maxDayEnd) maxDayEnd = dEnd;
    }

    const [evolutionSet, matchesMap, dayContextRaw] = await Promise.all([
      this.resolveAppointmentsWithEvolutionSet(
        professionalId,
        requests,
        zone,
      ),
      this.findPossiblePatientMatchesBatch(professionalId, requests),
      requests.length > 0 && minDayStart && maxDayEnd
        ? this.prisma.appointment
            .findMany({
              where: {
                professionalId,
                status: {
                  in: [
                    AppointmentStatus.CONFIRMED,
                    AppointmentStatus.COMPLETED,
                    AppointmentStatus.NO_SHOW,
                    AppointmentStatus.PENDING,
                  ],
                },
                startsAt: { lt: maxDayEnd },
                endsAt: { gt: minDayStart },
              },
              include: { patient: true },
              orderBy: { startsAt: 'asc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const dayContextList = Array.isArray(dayContextRaw) ? dayContextRaw : [];
    const byDayIso = new Map<string, typeof dayContextList>();
    for (const appt of dayContextList) {
      const dateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate();
      if (!dateIso) continue;
      const bucket = byDayIso.get(dateIso);
      if (bucket) bucket.push(appt);
      else byDayIso.set(dateIso, [appt]);
    }

    return {
      timezone: professional.timezone,
      view: 'pending' as const,
      pendingCount: requests.length,
      requests: requests.map((appt) => {
        const reqDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate() || '';
        const sameDayRaw = (byDayIso.get(reqDateIso) ?? []).filter(
          (other) => other.id !== appt.id,
        );
        const hasConflict = sameDayRaw.some(
          (other) =>
            other.status === AppointmentStatus.CONFIRMED &&
            other.startsAt.getTime() < appt.endsAt.getTime() &&
            other.endsAt.getTime() > appt.startsAt.getTime(),
        );
        const sameDayAppointments = sameDayRaw.map((other) => ({
          id: other.id,
          time: DateTime.fromJSDate(other.startsAt, { zone }).toFormat('HH:mm'),
          endTime: DateTime.fromJSDate(other.endsAt, { zone }).toFormat('HH:mm'),
          patientName:
            other.patient?.name ||
            other.requesterName ||
            'Paciente',
          modality: other.modality,
          status: other.status,
          overlapsRequest:
            other.startsAt.getTime() < appt.endsAt.getTime() &&
            other.endsAt.getTime() > appt.startsAt.getTime(),
        }));
        return {
          ...this.serializeAppointment(appt, professional, {
            hasEvolution: evolutionSet.has(appt.id),
            possiblePatientMatches: matchesMap.get(appt.id) ?? [],
          }),
          slotAvailability: hasConflict ? ('conflict' as const) : ('free' as const),
          sameDayAppointments,
        };
      }),
    };
  }

  private async resolveAppointmentRoomSafe(params: {
    professionalId: string;
    modality: AppointmentModality;
    startsAt: Date;
    endsAt: Date;
    requestedRoomId?: string | null;
    useSharedRoom?: boolean;
    excludeAppointmentIds?: string[];
  }): Promise<{ clinicId: string | null; roomId: string | null }> {
    if (!this.clinicService) {
      return { clinicId: null, roomId: null };
    }
    try {
      return await this.clinicService.resolveAppointmentRoom(params);
    } catch (error) {
      if (error instanceof ClinicError) {
        throw new PanelError(error.message, error.statusCode);
      }
      throw error;
    }
  }

  private async attachRoomMeta<T extends { roomId?: string | null }>(
    rows: T[],
  ): Promise<Array<T & { room?: { id: string; name: string; colorHex: string } | null }>> {
    const roomIds = Array.from(
      new Set(rows.map((r) => r.roomId).filter((id): id is string => Boolean(id))),
    );
    if (roomIds.length === 0 || typeof this.prisma.clinicRoom?.findMany !== 'function') {
      return rows;
    }
    const rooms = await this.prisma.clinicRoom
      .findMany({
        where: { id: { in: roomIds } },
        select: { id: true, name: true, colorHex: true },
      })
      .catch(() => []);
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    return rows.map((r) => ({
      ...r,
      room: r.roomId ? (roomMap.get(r.roomId) ?? null) : null,
    }));
  }

  async approveAppointment(
    professionalId: string,
    appointmentId: string,
    options?: {
      roomId?: string | null;
      useSharedRoom?: boolean;
      mode?: 'create_patient' | 'link_existing';
      patientName?: string;
      patientPhone?: string;
      patientEmail?: string | null;
      notes?: string | null;
      sendReminders?: boolean;
      markReviewed?: boolean;
      existingPatientId?: string;
      updateExistingContact?: boolean;
      priceCents?: number | null;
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
      throw new PanelError('Pedido de agendamento não encontrado.', 404);
    }
    if (appointment.status !== AppointmentStatus.PENDING) {
      throw new PanelError('Este pedido já foi processado.', 409);
    }

    const existingRoomId = (appointment as { roomId?: string | null }).roomId ?? null;
    const requestedRoomId =
      options?.roomId !== undefined
        ? options.roomId
        : options?.useSharedRoom === false
          ? null
          : existingRoomId ?? undefined;

    const resolvedRoom = await this.resolveAppointmentRoomSafe({
      professionalId,
      modality: appointment.modality,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      requestedRoomId,
      useSharedRoom: options?.useSharedRoom,
      excludeAppointmentIds: [appointment.id],
    });

    let resolvedPatientRecord: any = appointment.patient ?? null;
    let resolvedPatientId: string | null = appointment.patientId ?? null;
    let inheritedPriceCents: number | null | undefined = undefined;

    try {
      const runApprove = async (tx: any) => {
        if (typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw`SELECT id FROM professionals WHERE id = ${professionalId}::uuid FOR UPDATE`;
        }
        if (resolvedRoom.roomId) {
          if (typeof tx.$queryRaw === 'function') {
            await tx.$queryRaw`SELECT id FROM clinic_rooms WHERE id = ${resolvedRoom.roomId}::uuid FOR UPDATE`;
          }
          let turnaroundMinutes = 0;
          if (resolvedRoom.clinicId && typeof tx.clinic?.findUnique === 'function') {
            const clinicRow = await tx.clinic.findUnique({
              where: { id: resolvedRoom.clinicId },
              select: { turnaroundMinutes: true },
            });
            turnaroundMinutes = Math.max(0, clinicRow?.turnaroundMinutes ?? 0);
          }
          const turnaroundMs = turnaroundMinutes * 60_000;
          const roomConflict = await tx.appointment.findFirst({
            where: {
              roomId: resolvedRoom.roomId,
              id: { not: appointment.id },
              status: {
                in: [
                  AppointmentStatus.PENDING,
                  AppointmentStatus.CONFIRMED,
                  AppointmentStatus.COMPLETED,
                ],
              },
              endsAt: { gt: new Date(appointment.startsAt.getTime() - turnaroundMs) },
              startsAt: { lt: new Date(appointment.endsAt.getTime() + turnaroundMs) },
            },
            select: { id: true },
          });
          if (roomConflict) {
            throw new PanelError(ROOM_CONFLICT_MESSAGE, 409);
          }
        }

        if (options?.mode === 'link_existing') {
          if (!options.existingPatientId) {
            throw new PanelError('Selecione um paciente existente para vincular.', 400);
          }
          const targetPatient = await tx.patient.findFirst({
            where: {
              id: options.existingPatientId,
              professionalId,
            },
          });
          if (!targetPatient) {
            throw new PanelError('Paciente selecionado não encontrado.', 404);
          }
          let nextTarget = targetPatient;
          if (options.updateExistingContact === true) {
            const patch: Record<string, unknown> = {};
            const candidatePhone =
              options.patientPhone ?? appointment.requesterPhone ?? undefined;
            if (candidatePhone !== undefined) {
              const validPhone = parseValidBrazilianPhone(candidatePhone);
              if (!validPhone) {
                throw new PanelError(
                  'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
                  400,
                );
              }
              if (validPhone !== targetPatient.phone) {
                const phoneConflict = await tx.patient.findFirst({
                  where: {
                    professionalId,
                    phone: validPhone,
                    id: { not: targetPatient.id },
                  },
                  select: { id: true },
                });
                if (phoneConflict) {
                  throw new PanelError(
                    'Já existe outro paciente cadastrado com este telefone.',
                    409,
                  );
                }
                patch.phone = validPhone;
              }
            }
            const candidateEmail =
              options.patientEmail !== undefined
                ? options.patientEmail
                : appointment.requesterEmail;
            if (candidateEmail !== undefined) {
              patch.email =
                candidateEmail && candidateEmail.trim().length > 0
                  ? candidateEmail.trim().toLowerCase()
                  : null;
            }
            if (Object.keys(patch).length > 0 && typeof tx.patient.update === 'function') {
              nextTarget = await tx.patient.update({
                where: { id: targetPatient.id },
                data: patch,
              });
            }
          }
          resolvedPatientId = nextTarget.id;
          resolvedPatientRecord = nextTarget;
          if (appointment.priceCents === null || appointment.priceCents === undefined) {
            inheritedPriceCents =
              nextTarget.sessionFeeCents ??
              nextTarget.customSessionPriceCents ??
              appointment.professional.defaultSessionPriceCents ??
              null;
          }
        } else if (!appointment.patientId) {
          const finalName =
            options?.patientName?.trim() ||
            appointment.requesterName?.trim() ||
            'Paciente';
          const rawPhone = options?.patientPhone ?? appointment.requesterPhone ?? '';
          const finalPhone = parseValidBrazilianPhone(rawPhone);
          if (!finalPhone) {
            throw new PanelError(
              'WhatsApp inválido. Informe DDD e número com 10 ou 11 dígitos.',
              400,
            );
          }
          const rawEmail =
            options?.patientEmail !== undefined
              ? options.patientEmail
              : appointment.requesterEmail;
          const finalEmail =
            rawEmail && rawEmail.trim().length > 0
              ? rawEmail.trim().toLowerCase()
              : null;
          const needsReviewFlag =
            options?.mode === 'create_patient'
              ? options.markReviewed === false
              : true;

          let existingByPhone: any = null;
          if (typeof tx.patient?.findUnique === 'function') {
            existingByPhone = await tx.patient.findUnique({
              where: {
                professionalId_phone: {
                  professionalId,
                  phone: finalPhone,
                },
              },
            });
          } else if (typeof tx.patient?.findFirst === 'function') {
            existingByPhone = await tx.patient.findFirst({
              where: {
                professionalId,
                phone: finalPhone,
              },
            });
          }

          if (existingByPhone) {
            if (options?.mode === 'create_patient') {
              throw new PanelError(
                'Já existe um paciente cadastrado com este telefone. Escolha "Vincular a paciente existente" para associar o pedido.',
                409,
              );
            }
            resolvedPatientId = existingByPhone.id;
            resolvedPatientRecord = existingByPhone;
            if (appointment.priceCents === null || appointment.priceCents === undefined) {
              inheritedPriceCents =
                existingByPhone.sessionFeeCents ??
                existingByPhone.customSessionPriceCents ??
                appointment.professional.defaultSessionPriceCents ??
                null;
            }
          } else {
            const encryptedNotes =
              options?.notes !== undefined
                ? this.encryptClinicalNullable(
                    this.trimOrNull(options.notes) ?? null,
                    professionalId,
                  )
                : undefined;
            const createData = {
              professionalId,
              phone: finalPhone,
              name: finalName,
              email: finalEmail,
              needsReview: needsReviewFlag,
              ...(encryptedNotes !== undefined ? { notes: encryptedNotes } : {}),
              ...(options?.sendReminders !== undefined
                ? { sendReminders: options.sendReminders }
                : {}),
            };
            const createdPatient =
              typeof tx.patient?.create === 'function'
                ? await tx.patient.create({ data: createData })
                : await tx.patient.upsert({
                    where: {
                      professionalId_phone: {
                        professionalId,
                        phone: finalPhone,
                      },
                    },
                    update: {},
                    create: createData,
                  });
            resolvedPatientId = createdPatient.id;
            resolvedPatientRecord = createdPatient;
            if (appointment.priceCents === null || appointment.priceCents === undefined) {
              inheritedPriceCents =
                createdPatient.sessionFeeCents ??
                createdPatient.customSessionPriceCents ??
                appointment.professional.defaultSessionPriceCents ??
                null;
            }
          }
        }

        const finalApprovePriceCents =
          options?.priceCents !== undefined
            ? options.priceCents
            : inheritedPriceCents;

        const updated = await tx.appointment.updateMany({
          where: {
            id: appointment.id,
            professionalId,
            status: AppointmentStatus.PENDING,
          },
          data: {
            status: AppointmentStatus.CONFIRMED,
            cancelledAt: null,
            rejectionReason: null,
            ...(resolvedPatientId ? { patientId: resolvedPatientId } : {}),
            ...(finalApprovePriceCents !== undefined
              ? { priceCents: finalApprovePriceCents }
              : {}),
            ...(resolvedRoom.roomId !== existingRoomId || resolvedRoom.clinicId !== null
              ? {
                  roomId: resolvedRoom.roomId,
                  clinicId: resolvedRoom.clinicId,
                }
              : {}),
          },
        });
        if (updated.count === 0) {
          throw new PanelError('Este pedido já foi processado.', 409);
        }
      };

      if (typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction === 'function') {
        await (this.prisma as any).$transaction(runApprove);
      } else {
        await runApprove(this.prisma);
      }
    } catch (error) {
      if (error instanceof PanelError) {
        throw error;
      }
      const conflictKind = classifyAppointmentDbConflict(error);
      if (conflictKind) {
        throw new PanelError(getAppointmentConflictMessage(conflictKind), 409);
      }
      throw error;
    }

    const syncPatientName =
      resolvedPatientRecord?.name ??
      appointment.patient?.name ??
      appointment.requesterName ??
      'Paciente';
    const syncPatientEmail =
      resolvedPatientRecord?.email ??
      appointment.patient?.email ??
      appointment.requesterEmail ??
      null;

    const syncResult = appointment.googleEventId
      ? {
          googleEventId: appointment.googleEventId,
          meetingUrl: appointment.meetingUrl ?? null,
        }
      : await this.schedulingService.syncApprovedAppointment({
          professional: appointment.professional,
          appointmentId: appointment.id,
          patientName: syncPatientName,
          patientEmail: syncPatientEmail,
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
      patientId: resolvedPatientId ?? appointment.patientId,
      patient: resolvedPatientRecord ?? appointment.patient,
      status: AppointmentStatus.CONFIRMED,
      googleEventId: syncResult.googleEventId ?? appointment.googleEventId,
      meetingUrl: syncResult.meetingUrl ?? appointment.meetingUrl,
      cancelledAt: null,
      rejectionReason: null,
    };

    const contact = this.resolveAppointmentContact(mergedAppt);
    const patientName = contact.name;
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

    const professionalDisplayName = resolveProfessionalDisplayName(
      appointment.professional,
    );
    const professionalPatientReplyTo = resolveProfessionalPatientReplyTo(
      appointment.professional,
    );

    let msg = `Olá, ${patientName}! Sua consulta ${modalityLabel} com ${professionalDisplayName} foi confirmada para ${dateLabel} às ${timeLabel}.`;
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
      professionalName: professionalDisplayName,
      professionalCrp: appointment.professional.crp,
      professionalEmail: professionalPatientReplyTo,
      clinicAddress: appointment.professional.clinicAddress,
      patientName,
      patientEmail: contact.email,
      startsAt: mergedAppt.startsAt,
      endsAt: mergedAppt.endsAt,
      timezone: appointment.professional.timezone,
      modality: mergedAppt.modality,
      meetingUrl: mergedAppt.meetingUrl,
    });

    const approvalWarnings: AppointmentSlotWarning[] = [];
    if (syncResult.googleSyncStatus === 'PENDING') {
      approvalWarnings.push({
        code: 'GOOGLE_SYNC_PENDING',
        message:
          'Consulta aprovada, mas a sincronização com o Google Calendar ficou pendente — nova tentativa automática em andamento.',
      });
    } else if (syncResult.googleSyncStatus === 'FAILED') {
      approvalWarnings.push({
        code: 'GOOGLE_SYNC_FAILED',
        message:
          syncResult.googleSyncError === 'invalid_grant'
            ? 'Consulta aprovada, mas a conexão com o Google Calendar expirou. Reconecte nas configurações para gerar links do Meet.'
            : 'Consulta aprovada, mas não foi possível sincronizar com o Google Calendar.',
      });
    }

    return {
      appointment: this.serializeAppointment(mergedAppt, appointment.professional),
      whatsappUrl: contact.phone ? buildPatientWhatsAppUrl(contact.phone, msg) : null,
      warnings: approvalWarnings,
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
        ? await this.listWaitingListPatients(professionalId, {
            modality: appointment.modality,
            startsAt: appointment.startsAt,
            timezone: appointment.professional.timezone,
          })
        : [];

    const contact = this.resolveAppointmentContact(mergedAppt);
    const patientName = contact.name;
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
      whatsappUrl: contact.phone ? buildPatientWhatsAppUrl(contact.phone, msg) : null,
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

    const [freeSlots, dayAppointments, externalBusyIntervals, holidayInfo] =
      await Promise.all([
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
        typeof this.schedulingService.getExternalBusyIntervals === 'function'
          ? this.schedulingService.getExternalBusyIntervals(professional, {
              timeMin: dayStartDt.toJSDate(),
              timeMax: dayEndDt.toJSDate(),
            })
          : Promise.resolve([]),
        this.getHolidaysService().getEffectiveHolidayByDate(
          professionalId,
          dateIso,
          this.prisma,
        ),
      ]);

    const dayOverrides =
      typeof this.prisma.availabilityOverride?.findMany === 'function'
        ? await this.prisma.availabilityOverride.findMany({
            where: {
              professionalId,
              date: dateOnlyIsoToUtcDate(dateIso),
            },
            orderBy: { startTime: 'asc' },
          })
        : [];
    const openHolidayOverride = holidayInfo
      ? dayOverrides.find((ov) => ov.type === AvailabilityOverrideType.OPEN)
      : undefined;
    const blockOverrides = dayOverrides
      .filter((ov) => ov.type === AvailabilityOverrideType.BLOCK)
      .map((ov) => ({
        id: ov.id,
        date: dateIso,
        startTime: ov.startTime ?? null,
        endTime: ov.endTime ?? null,
        reason: ov.reason ?? null,
        isFullDay: !ov.startTime && !ov.endTime,
      }));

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
      blockOverrides,
      freeSlots: freeSlots.map((slot) => ({
        time: slot.label,
        endTime: formatTimePtBr(slot.endsAt, professional.timezone),
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
      })),
      externalBusyIntervals: externalBusyIntervals.map((b) => ({
        startTime: formatTimePtBr(b.startsAt, professional.timezone),
        endTime: formatTimePtBr(b.endsAt, professional.timezone),
        startsAt: b.startsAt.toISOString(),
        endsAt: b.endsAt.toISOString(),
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
          patientName: this.resolveAppointmentContact(appt).name,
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

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      appointments,
      professional.timezone,
    );
    const enrichedAppointments = await this.attachRoomMeta(appointments);

    return {
      timezone: professional.timezone,
      appointments: enrichedAppointments.map((appt) =>
        this.serializeAppointment(appt, professional, {
          hasEvolution: evolutionSet.has(appt.id),
        }),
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
    patientFeeData: {
      sessionFeeCents: number | null;
      customSessionPriceCents: number | null;
      scheduledFeeCents: number | null;
      scheduledFeeEffectiveDate: Date | null;
    };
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
        patientCustomPriceCents:
          existingPatient.sessionFeeCents ??
          existingPatient.customSessionPriceCents ??
          null,
        patientFeeData: {
          sessionFeeCents: existingPatient.sessionFeeCents ?? null,
          customSessionPriceCents: existingPatient.customSessionPriceCents ?? null,
          scheduledFeeCents: existingPatient.scheduledFeeCents ?? null,
          scheduledFeeEffectiveDate: existingPatient.scheduledFeeEffectiveDate ?? null,
        },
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
        patientCustomPriceCents:
          patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null,
        patientFeeData: {
          sessionFeeCents: patient.sessionFeeCents ?? null,
          customSessionPriceCents: patient.customSessionPriceCents ?? null,
          scheduledFeeCents: patient.scheduledFeeCents ?? null,
          scheduledFeeEffectiveDate: patient.scheduledFeeEffectiveDate ?? null,
        },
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
      recurrenceGroupId?: string | null;
      priceCents: number | null;
      paymentStatus: string;
      paymentMethod: string | null;
      paidAt: Date | null;
      paymentNotes: string | null;
      sessionTranscript?: string | null;
      lgpdConsentAt: Date | null;
      patient: {
        id: string;
        name: string | null;
        phone: string;
        email: string | null;
        cpf?: string | null;
      } | null;
    } | null;
    fallback: {
      dateIso: string;
      time: string;
      durationMinutes: number;
      modality: AppointmentModality;
      notes?: string | null;
      priceCents: number | null;
      recurrenceGroupId?: string | null;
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
      hasTranscript: false,
      hasEvolution: false,
      recurrenceGroupId: fallback.recurrenceGroupId ?? null,
      roomId: null,
      clinicId: null,
      roomName: null,
      roomColor: null,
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

  private async loadBlockOverridesForRange(
    professionalId: string,
    fromIso: string,
    toIso: string,
  ): Promise<
    Map<
      string,
      Array<{ startTime: string | null; endTime: string | null; reason: string | null }>
    >
  > {
    const byDate = new Map<
      string,
      Array<{ startTime: string | null; endTime: string | null; reason: string | null }>
    >();
    if (typeof this.prisma.availabilityOverride?.findMany !== 'function') {
      return byDate;
    }
    const rows = await this.prisma.availabilityOverride.findMany({
      where: {
        professionalId,
        type: AvailabilityOverrideType.BLOCK,
        date: {
          gte: dateOnlyIsoToUtcDate(fromIso),
          lte: dateOnlyIsoToUtcDate(toIso),
        },
      },
      select: {
        date: true,
        startTime: true,
        endTime: true,
        reason: true,
      },
    });
    for (const row of rows) {
      const iso = toDateOnlyIso(row.date);
      const list = byDate.get(iso) ?? [];
      list.push({
        startTime: row.startTime ?? null,
        endTime: row.endTime ?? null,
        reason: row.reason ?? null,
      });
      byDate.set(iso, list);
    }
    return byDate;
  }

  private findMatchingBlockOverride(
    blocks:
      | Array<{ startTime: string | null; endTime: string | null; reason: string | null }>
      | undefined,
    startTime: string,
    endTime: string,
  ): { reason: string | null } | null {
    if (!blocks || blocks.length === 0) {
      return null;
    }
    const startMins = timeToMinutes(startTime);
    const endMins = timeToMinutes(endTime);
    for (const ov of blocks) {
      if (!ov.startTime && !ov.endTime) {
        return { reason: ov.reason?.trim() || null };
      }
      if (ov.startTime && ov.endTime) {
        const ovStart = timeToMinutes(ov.startTime);
        const ovEnd = timeToMinutes(ov.endTime);
        if (startMins < ovEnd && endMins > ovStart) {
          return { reason: ov.reason?.trim() || null };
        }
      }
    }
    return null;
  }

  private async collectSingleSlotWarnings(
    professional: Professional,
    params: {
      dateIso: string;
      startTime: string;
      endTime: string;
      startsAt: Date;
      endsAt: Date;
      excludeAppointmentIds?: string[];
    },
  ): Promise<AppointmentSlotWarning[]> {
    const warnings: AppointmentSlotWarning[] = [];

    const blocksByDate = await this.loadBlockOverridesForRange(
      professional.id,
      params.dateIso,
      params.dateIso,
    );
    const blockMatch = this.findMatchingBlockOverride(
      blocksByDate.get(params.dateIso),
      params.startTime,
      params.endTime,
    );
    if (blockMatch) {
      warnings.push({
        code: 'BLOCK_OVERRIDE',
        message: blockMatch.reason
          ? `Horário sobrepõe bloqueio cadastrado (${blockMatch.reason}).`
          : 'Horário sobrepõe bloqueio cadastrado.',
      });
    }

    const safeBuffer = normalizeBufferMinutes(professional.bufferMinutes);
    if (safeBuffer > 0 && typeof this.prisma.appointment?.findFirst === 'function') {
      const bufferMs = safeBuffer * 60_000;
      const expandedStart = new Date(params.startsAt.getTime() - bufferMs);
      const expandedEnd = new Date(params.endsAt.getTime() + bufferMs);
      const nearby = await this.prisma.appointment.findFirst({
        where: {
          professionalId: professional.id,
          ...(params.excludeAppointmentIds && params.excludeAppointmentIds.length > 0
            ? { id: { notIn: params.excludeAppointmentIds } }
            : {}),
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: expandedStart },
          startsAt: { lt: expandedEnd },
        },
        select: { id: true },
      });
      if (nearby) {
        warnings.push({
          code: 'BUFFER_VIOLATION',
          message: `Intervalo menor que o buffer configurado de ${safeBuffer} min.`,
        });
      }
    }

    return warnings;
  }

  private formatEndTimeFromDuration(startTime: string, durationMinutes: number): string {
    const endMins = timeToMinutes(startTime) + durationMinutes;
    const clamped = Math.min(23 * 60 + 59, Math.max(0, endMins));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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
    const computedEndTime = formatTimePtBr(endsAt, professional.timezone);

    const {
      patientId,
      patientName,
      patientEmail,
      patientFeeData,
    } = await this.resolvePatientForManualAppointment(professionalId, input);

    const warnings = await this.collectSingleSlotWarnings(professional, {
      dateIso: input.date,
      startTime: input.time,
      endTime: computedEndTime,
      startsAt,
      endsAt,
    });

    const resolvedPriceCents =
      input.priceCents !== undefined
        ? input.priceCents
        : resolveEffectiveSessionFeeCents(
            patientFeeData,
            professional.defaultSessionPriceCents,
            input.date,
          );

    const resolvedRoom = await this.resolveAppointmentRoomSafe({
      professionalId,
      modality: input.modality,
      startsAt,
      endsAt,
      requestedRoomId: input.roomId,
      useSharedRoom: input.useSharedRoom,
    });

    let resolvedPackageId: string | null = null;
    if (input.packageId && typeof this.prisma.patientPackage?.findFirst === 'function') {
      const pkg = await this.prisma.patientPackage.findFirst({
        where: {
          id: input.packageId,
          professionalId,
          patientId,
          status: { in: ['ACTIVE', 'active', 'EXPIRED'] },
        },
        select: { id: true, professionalId: true, status: true, validUntil: true },
      });
      if (!pkg) {
        throw new PanelError('Pacote ativo não encontrado para este paciente.', 404);
      }
      const pkgService = new PackagesService(this.prisma);
      if (
        pkg.status === 'EXPIRED' ||
        (await pkgService.expireIfPastDue(this.prisma, pkg, professional.timezone))
      ) {
        throw new PanelError('Este pacote está vencido e não pode ser vinculado a novas consultas.', 409);
      }
      resolvedPackageId = pkg.id;
    }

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
        roomId: resolvedRoom.roomId,
        clinicId: resolvedRoom.clinicId,
        notes: input.notes ?? null,
        bypassScheduleRules: true,
      });
      if (resolvedPackageId && created.appointmentId) {
        await this.prisma.appointment.updateMany({
          where: { id: created.appointmentId, professionalId },
          data: { patientPackageId: resolvedPackageId },
        });
      }
    } catch (error) {
      const conflictKind = classifyAppointmentDbConflict(error);
      if (conflictKind) {
        throw new PanelError(getAppointmentConflictMessage(conflictKind), 409);
      }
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
      professionalName: resolveProfessionalDisplayName(professional),
      professionalCrp: professional.crp,
      professionalEmail: resolveProfessionalPatientReplyTo(professional),
      clinicAddress: professional.clinicAddress,
      patientName: saved?.patient?.name ?? patientName,
      patientEmail: saved?.patient?.email ?? patientEmail,
      startsAt: created.startsAt,
      endsAt: created.endsAt,
      timezone: professional.timezone,
      modality: input.modality,
      meetingUrl: saved?.meetingUrl ?? created.meetingUrl ?? null,
    });

    if (created.googleSyncStatus === 'PENDING') {
      warnings.push({
        code: 'GOOGLE_SYNC_PENDING',
        message:
          'Consulta salva, mas a sincronização com o Google Calendar ficou pendente — nova tentativa automática em andamento.',
      });
    } else if (created.googleSyncStatus === 'FAILED') {
      warnings.push({
        code: 'GOOGLE_SYNC_FAILED',
        message:
          created.googleSyncError === 'invalid_grant'
            ? 'Consulta salva, mas a conexão com o Google Calendar expirou. Reconecte nas configurações para voltar a sincronizar e gerar links do Meet.'
            : 'Consulta salva, mas não foi possível sincronizar com o Google Calendar.',
      });
    }

    if (input.removeFromWaitingList === true && typeof this.prisma.patient?.updateMany === 'function') {
      await this.prisma.patient.updateMany({
        where: { id: patientId, professionalId },
        data: { waitingList: false },
      });
    }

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
      warnings,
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
      const effectiveRes =
        await this.getHolidaysService().getEffectiveHolidaysForRange(
          professionalId,
          candidateDates[0]!,
          candidateDates[candidateDates.length - 1]!,
          this.prisma,
        );

      for (const h of effectiveRes.holidays) {
        if (h.isBlocked && !holidayByDate.has(h.date)) {
          holidayByDate.set(h.date, h.name);
        }
      }
    }

    const blockOverridesByDate =
      candidateDates.length > 0
        ? await this.loadBlockOverridesForRange(
            professionalId,
            candidateDates[0]!,
            candidateDates[candidateDates.length - 1]!,
          )
        : new Map<string, Array<{ startTime: string | null; endTime: string | null; reason: string | null }>>();
    const occEndTime = this.formatEndTimeFromDuration(input.time, durationMinutes);

    const {
      patientId,
      patientName,
      patientEmail,
      patientFeeData,
    } = await this.resolvePatientForManualAppointment(professionalId, input);

    const resolvedBasePriceCents = input.priceCents;

    const recurrenceGroupId = randomUUID();
    const createdAppointments: Array<
      ReturnType<PanelService['serializeCreatedManualAppointment']>
    > = [];
    const skippedHolidays: Array<{ date: string; name: string }> = [];
    const skippedConflicts: Array<{ date: string; reason: string }> = [];
    const conflicts: Array<{
      date: string;
      type: 'TIME_CONFLICT' | 'HOLIDAY_BLOCKED' | 'BLOCK_OVERRIDE';
      reason: string;
      holidayName?: string;
    }> = [];

    for (const dateIso of candidateDates) {
      if (
        skipBlockedHolidays &&
        holidayByDate.has(dateIso) &&
        !openOverrideDates.has(dateIso)
      ) {
        const holidayName = holidayByDate.get(dateIso)!;
        skippedHolidays.push({
          date: dateIso,
          name: holidayName,
        });
        conflicts.push({
          date: dateIso,
          type: 'HOLIDAY_BLOCKED',
          reason: `Feriado bloqueado: ${holidayName}`,
          holidayName,
        });
        continue;
      }

      const blockMatch = this.findMatchingBlockOverride(
        blockOverridesByDate.get(dateIso),
        input.time,
        occEndTime,
      );
      if (blockMatch) {
        const reason = blockMatch.reason
          ? `Bloqueio na agenda: ${blockMatch.reason}`
          : 'Bloqueio na agenda';
        skippedConflicts.push({ date: dateIso, reason });
        conflicts.push({
          date: dateIso,
          type: 'BLOCK_OVERRIDE',
          reason,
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

      let resolvedRoom: { clinicId: string | null; roomId: string | null } = {
        clinicId: null,
        roomId: null,
      };
      try {
        resolvedRoom = await this.resolveAppointmentRoomSafe({
          professionalId,
          modality: input.modality,
          startsAt,
          endsAt,
          requestedRoomId: input.roomId,
          useSharedRoom: input.useSharedRoom,
        });
      } catch (error) {
        if (error instanceof PanelError && error.statusCode === 409) {
          skippedConflicts.push({ date: dateIso, reason: error.message });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: error.message,
          });
          continue;
        }
        throw error;
      }

      let created;
      const occurrencePriceCents =
        resolvedBasePriceCents !== undefined
          ? resolvedBasePriceCents
          : resolveEffectiveSessionFeeCents(
              patientFeeData,
              professional.defaultSessionPriceCents,
              dateIso,
            );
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
          priceCents: occurrencePriceCents,
          roomId: resolvedRoom.roomId,
          clinicId: resolvedRoom.clinicId,
          recurrenceGroupId,
          notes: input.notes ?? null,
          bypassScheduleRules: true,
        });
      } catch (error) {
        const conflictKind = classifyAppointmentDbConflict(error);
        if (conflictKind) {
          const msg = getAppointmentConflictMessage(conflictKind);
          skippedConflicts.push({ date: dateIso, reason: msg });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: msg,
          });
          continue;
        }
        if (error instanceof SlotUnavailableError) {
          skippedConflicts.push({ date: dateIso, reason: error.message });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: error.message,
          });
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
            priceCents: occurrencePriceCents,
            recurrenceGroupId,
            patientId,
            patientName,
          },
        }),
      );
    }

    if (createdAppointments.length > 0 && this.confirmationEmailService?.sendSeriesConfirmation) {
      await this.confirmationEmailService.sendSeriesConfirmation({
        professionalId,
        seriesGroupId: recurrenceGroupId,
        professionalName: resolveProfessionalDisplayName(professional),
        professionalCrp: professional.crp,
        professionalEmail: resolveProfessionalPatientReplyTo(professional),
        clinicAddress: professional.clinicAddress,
        patientName,
        patientEmail,
        frequency: input.recurrence.frequency,
        startTime: input.time,
        endTime: occEndTime,
        sessionDates: createdAppointments.map((a) => a.dateIso),
        timezone: professional.timezone,
        modality: input.modality,
      });
    }

    if (
      createdAppointments.length === 0 &&
      skippedConflicts.length > 0 &&
      skippedHolidays.length === 0
    ) {
      throw new PanelError(skippedConflicts[0]!.reason, 409);
    }

    if (
      input.removeFromWaitingList === true &&
      createdAppointments.length > 0 &&
      typeof this.prisma.patient?.updateMany === 'function'
    ) {
      await this.prisma.patient.updateMany({
        where: { id: patientId, professionalId },
        data: { waitingList: false },
      });
    }

    return {
      recurrenceGroupId,
      appointment: createdAppointments[0] ?? null,
      appointments: createdAppointments,
      createdCount: createdAppointments.length,
      skippedHolidays,
      skippedConflicts,
      conflicts,
      recurrence: {
        groupId: recurrenceGroupId,
        frequency: input.recurrence.frequency,
        occurrences,
        skip_blocked_holidays: skipBlockedHolidays,
      },
    };
  }

  async createAppointmentSeries(
    professionalId: string,
    input: {
      patientId: string;
      startDate: string;
      startTime: string;
      durationMinutes?: number;
      frequency: 'weekly' | 'biweekly';
      modality: AppointmentModality;
      roomId?: string | null;
      useSharedRoom?: boolean;
      packageId?: string | null;
      skipBlockedHolidays?: boolean;
      skipConflicts?: boolean;
      totalOccurrences?: number | null;
      untilDate?: string | null;
      notes?: string | null;
      removeFromWaitingList?: boolean;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const startDt = DateTime.fromISO(input.startDate, { zone }).startOf('day');
    if (!startDt.isValid) {
      throw new PanelError('Data inicial inválida.', 400);
    }

    const patient = await this.prisma.patient.findFirst({
      where: { id: input.patientId, professionalId },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    let resolvedPackageId: string | null = null;
    if (input.packageId && typeof this.prisma.patientPackage?.findFirst === 'function') {
      const pkg = await this.prisma.patientPackage.findFirst({
        where: {
          id: input.packageId,
          professionalId,
          patientId: patient.id,
          status: { in: ['ACTIVE', 'active', 'EXPIRED'] },
        },
        select: { id: true, professionalId: true, status: true, validUntil: true },
      });
      if (!pkg) {
        throw new PanelError('Pacote ativo não encontrado para este paciente.', 404);
      }
      const pkgService = new PackagesService(this.prisma);
      if (
        pkg.status === 'EXPIRED' ||
        (await pkgService.expireIfPastDue(this.prisma, pkg, professional.timezone))
      ) {
        throw new PanelError('Este pacote está vencido e não pode ser vinculado a novas consultas.', 409);
      }
      resolvedPackageId = pkg.id;
    }

    const stepDays = input.frequency === 'biweekly' ? 14 : 7;
    const maxAllowedDate = startDt.plus({ months: 6 });
    const maxCount = Math.min(24, Math.max(1, input.totalOccurrences ?? 24));
    const untilDt = input.untilDate
      ? DateTime.fromISO(input.untilDate, { zone }).startOf('day')
      : null;

    if (input.untilDate && (!untilDt || !untilDt.isValid || untilDt < startDt)) {
      throw new PanelError('Data final inválida para a série.', 400);
    }

    const durationMinutes =
      input.durationMinutes ?? professional.sessionDurationMinutes ?? 50;
    const skipBlockedHolidays = input.skipBlockedHolidays !== false;
    const skipConflicts = input.skipConflicts !== false;

    const candidateDates: string[] = [];
    let cursor = startDt;
    while (candidateDates.length < maxCount) {
      if (untilDt && cursor > untilDt) break;
      if (cursor > maxAllowedDate) break;
      candidateDates.push(cursor.toISODate()!);
      cursor = cursor.plus({ days: stepDays });
    }
    if (candidateDates.length === 0) {
      throw new PanelError('Nenhuma data gerada para a série.', 400);
    }

    const holidayByDate = new Map<string, string>();
    if (skipBlockedHolidays && candidateDates.length > 0) {
      const effectiveRes =
        await this.getHolidaysService().getEffectiveHolidaysForRange(
          professionalId,
          candidateDates[0]!,
          candidateDates[candidateDates.length - 1]!,
          this.prisma,
        );
      for (const h of effectiveRes.holidays) {
        if (h.isBlocked && !holidayByDate.has(h.date)) {
          holidayByDate.set(h.date, h.name);
        }
      }
    }

    const blockOverridesByDate = await this.loadBlockOverridesForRange(
      professionalId,
      candidateDates[0]!,
      candidateDates[candidateDates.length - 1]!,
    );
    const seriesEndTime = this.formatEndTimeFromDuration(input.startTime, durationMinutes);

    const weekday = startDt.weekday % 7; // 0=Dom .. 6=Sáb
    const recurrenceGroupId = randomUUID();
    const seriesRow =
      typeof (this.prisma as any).appointmentSeries?.create === 'function'
        ? await (this.prisma as any).appointmentSeries.create({
            data: {
              professionalId,
              patientId: patient.id,
              frequency: input.frequency,
              weekday,
              startTime: input.startTime,
              durationMinutes,
              modality:
                input.modality === AppointmentModality.IN_PERSON
                  ? 'in_person'
                  : 'online',
              roomId: input.roomId ?? null,
              skipBlockedHolidays,
              totalOccurrences: candidateDates.length,
              untilDate: untilDt ? dateOnlyIsoToUtcDate(untilDt.toISODate()!) : null,
              isActive: true,
            },
          })
        : { id: recurrenceGroupId };

    const skippedHolidays: Array<{ date: string; name: string }> = [];
    const skippedConflicts: Array<{ date: string; reason: string }> = [];
    const conflicts: Array<{
      date: string;
      type: 'TIME_CONFLICT' | 'HOLIDAY_BLOCKED' | 'BLOCK_OVERRIDE';
      reason: string;
      holidayName?: string;
    }> = [];
    const createdAppointments: any[] = [];
    let seriesIndex = 0;

    for (const dateIso of candidateDates) {
      if (skipBlockedHolidays && holidayByDate.has(dateIso)) {
        const holidayName = holidayByDate.get(dateIso)!;
        skippedHolidays.push({ date: dateIso, name: holidayName });
        conflicts.push({
          date: dateIso,
          type: 'HOLIDAY_BLOCKED',
          reason: `Feriado bloqueado: ${holidayName}`,
          holidayName,
        });
        continue;
      }

      const blockMatch = this.findMatchingBlockOverride(
        blockOverridesByDate.get(dateIso),
        input.startTime,
        seriesEndTime,
      );
      if (blockMatch) {
        const reason = blockMatch.reason
          ? `Bloqueio na agenda: ${blockMatch.reason}`
          : 'Bloqueio na agenda';
        if (!skipConflicts) {
          throw new PanelError(reason, 409);
        }
        skippedConflicts.push({ date: dateIso, reason });
        conflicts.push({
          date: dateIso,
          type: 'BLOCK_OVERRIDE',
          reason,
        });
        continue;
      }

      const occStartDt = parseLocalDateTime(dateIso, input.startTime, zone);
      const startsAt = occStartDt.toJSDate();
      const endsAt = occStartDt.plus({ minutes: durationMinutes }).toJSDate();

      let resolvedRoom: { clinicId: string | null; roomId: string | null } = {
        clinicId: null,
        roomId: null,
      };
      try {
        resolvedRoom = await this.resolveAppointmentRoomSafe({
          professionalId,
          modality: input.modality,
          startsAt,
          endsAt,
          requestedRoomId: input.roomId,
          useSharedRoom: input.useSharedRoom,
        });
      } catch (err) {
        if (err instanceof PanelError && err.statusCode === 409) {
          if (!skipConflicts) throw err;
          skippedConflicts.push({ date: dateIso, reason: err.message });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: err.message,
          });
          continue;
        }
        throw err;
      }

      const feeCents = resolveEffectiveSessionFeeCents(
        patient,
        professional.defaultSessionPriceCents,
        dateIso,
      );

      let booked;
      try {
        booked = await this.schedulingService.bookAppointment({
          professional,
          patientId: patient.id,
          patientName: patient.name ?? 'Paciente',
          patientEmail: patient.email ?? null,
          startsAt,
          endsAt,
          modality: input.modality,
          initialStatus: AppointmentStatus.CONFIRMED,
          priceCents: feeCents,
          roomId: resolvedRoom.roomId,
          clinicId: resolvedRoom.clinicId,
          recurrenceGroupId,
          notes: input.notes ?? null,
          bypassScheduleRules: true,
        });
      } catch (err) {
        const conflictKind = classifyAppointmentDbConflict(err);
        if (conflictKind) {
          const msg = getAppointmentConflictMessage(conflictKind);
          if (!skipConflicts) {
            throw new PanelError(msg, 409);
          }
          skippedConflicts.push({ date: dateIso, reason: msg });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: msg,
          });
          continue;
        }
        if (err instanceof SlotUnavailableError) {
          if (!skipConflicts) {
            throw new PanelError(err.message, 409);
          }
          skippedConflicts.push({ date: dateIso, reason: err.message });
          conflicts.push({
            date: dateIso,
            type: 'TIME_CONFLICT',
            reason: err.message,
          });
          continue;
        }
        throw err;
      }

      seriesIndex += 1;
      await this.prisma.appointment.updateMany({
        where: { id: booked.appointmentId, professionalId },
        data: {
          seriesId: seriesRow.id,
          seriesIndex,
          ...(resolvedPackageId ? { patientPackageId: resolvedPackageId } : {}),
        },
      });

      createdAppointments.push({
        id: booked.appointmentId,
        dateIso,
        time: input.startTime,
        startsAt: booked.startsAt.toISOString(),
        endsAt: booked.endsAt.toISOString(),
        seriesId: seriesRow.id,
        seriesIndex,
        priceCents: feeCents,
        patientPackageId: resolvedPackageId,
      });
    }

    if (
      input.removeFromWaitingList === true &&
      createdAppointments.length > 0 &&
      typeof this.prisma.patient?.updateMany === 'function'
    ) {
      await this.prisma.patient.updateMany({
        where: { id: patient.id, professionalId },
        data: { waitingList: false },
      });
    }

    if (createdAppointments.length > 0 && this.confirmationEmailService?.sendSeriesConfirmation) {
      await this.confirmationEmailService.sendSeriesConfirmation({
        professionalId,
        seriesGroupId: seriesRow.id,
        professionalName: resolveProfessionalDisplayName(professional),
        professionalCrp: professional.crp,
        professionalEmail: resolveProfessionalPatientReplyTo(professional),
        clinicAddress: professional.clinicAddress,
        patientName: patient.name ?? 'Paciente',
        patientEmail: patient.email ?? null,
        frequency: input.frequency,
        startTime: input.startTime,
        endTime: seriesEndTime,
        sessionDates: createdAppointments.map((a) => a.dateIso),
        timezone: zone,
        modality: input.modality,
      });
    }

    return {
      series: {
        id: seriesRow.id,
        frequency: input.frequency,
        startTime: input.startTime,
        durationMinutes,
        modality: input.modality,
        skipBlockedHolidays,
      },
      createdCount: createdAppointments.length,
      appointments: createdAppointments,
      skippedHolidays,
      skippedConflicts,
      conflicts,
    };
  }

  async cancelAppointmentWithScope(
    professionalId: string,
    appointmentId: string,
    scope: 'single' | 'future' = 'single',
    now = new Date(),
  ) {
    const target = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, professionalId },
      include: { professional: true },
    });
    if (!target) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    const normalizedScope =
      scope === 'future' && (target.seriesId || target.recurrenceGroupId)
        ? 'future'
        : 'single';

    if (normalizedScope === 'single') {
      const singleRes = await this.updateAppointmentStatus(
        professionalId,
        appointmentId,
        AppointmentStatus.CANCELLED,
        now,
      );
      return {
        scope: 'single' as const,
        cancelledCount: 1,
        ...singleRes,
      };
    }

    const rows = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        ...(target.seriesId
          ? { seriesId: target.seriesId }
          : { recurrenceGroupId: target.recurrenceGroupId }),
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        startsAt: { gte: target.startsAt },
      },
      orderBy: { startsAt: 'asc' },
    });

    const ids: string[] = [];
    for (const row of rows) {
      await this.updateAppointmentStatus(
        professionalId,
        row.id,
        AppointmentStatus.CANCELLED,
        now,
      );
      ids.push(row.id);
    }
    if (
      target.seriesId &&
      typeof (this.prisma as unknown as {
        appointmentSeries?: { updateMany?: (args: unknown) => Promise<unknown> };
      }).appointmentSeries?.updateMany === 'function'
    ) {
      await (this.prisma as any).appointmentSeries.updateMany({
        where: { id: target.seriesId, professionalId },
        data: { isActive: false },
      });
    }
    const isFutureSession = target.startsAt.getTime() > now.getTime();
    const waitingListSuggestions =
      isFutureSession && typeof this.prisma.patient?.findMany === 'function'
        ? await this.listWaitingListPatients(professionalId, {
            modality: target.modality,
            startsAt: target.startsAt,
            timezone: target.professional.timezone,
          })
        : [];
    return {
      scope: 'future' as const,
      cancelledCount: ids.length,
      cancelledIds: ids,
      waitingListSuggestions,
    };
  }

  async rescheduleAppointment(
    professionalId: string,
    appointmentId: string,
    input: RescheduleAppointmentInput,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const target = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        patient: true,
      },
    });

    if (!target) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    if (
      target.status !== AppointmentStatus.PENDING &&
      target.status !== AppointmentStatus.CONFIRMED
    ) {
      throw new PanelError(
        'Apenas consultas pendentes ou confirmadas podem ser reagendadas.',
        400,
      );
    }

    const targetOrigDt = DateTime.fromJSDate(target.startsAt, {
      zone: professional.timezone,
    });
    const effectiveDate = input.date ?? targetOrigDt.toISODate()!;
    const effectiveTime =
      input.time ?? formatTimePtBr(target.startsAt, professional.timezone);

    const newTargetDayDt = DateTime.fromISO(effectiveDate, {
      zone: professional.timezone,
    }).startOf('day');
    if (!newTargetDayDt.isValid) {
      throw new PanelError('Data inválida para reagendamento.', 400);
    }

    const existingDurationMinutes = Math.max(
      15,
      Math.round((target.endsAt.getTime() - target.startsAt.getTime()) / 60_000),
    );
    const durationMinutes =
      input.endTime || input.durationMinutes !== undefined
        ? this.resolveManualSessionDuration(professional, {
            time: effectiveTime,
            endTime: input.endTime,
            durationMinutes: input.durationMinutes,
          })
        : existingDurationMinutes;

    const targetGroupId =
      (target as { recurrenceGroupId?: string | null }).recurrenceGroupId ?? null;
    const targetSeriesId =
      (target as { seriesId?: string | null }).seriesId ?? null;
    const normalizedScope =
      typeof input.scope === 'string' ? input.scope.toUpperCase() : 'SINGLE';
    const requestedScope: RescheduleScope =
      normalizedScope === 'FUTURE' && (targetSeriesId || targetGroupId)
        ? 'FUTURE'
        : 'SINGLE';

    let targetsToMove = [target];
    if (requestedScope === 'FUTURE' && (targetSeriesId || targetGroupId)) {
      const futureRows = await this.prisma.appointment.findMany({
        where: {
          professionalId,
          ...(targetSeriesId
            ? { seriesId: targetSeriesId }
            : { recurrenceGroupId: targetGroupId }),
          status: {
            in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
          },
          startsAt: { gte: target.startsAt },
        },
        include: {
          patient: true,
        },
        orderBy: { startsAt: 'asc' },
      });
      if (futureRows.length > 0) {
        targetsToMove = futureRows;
      }
    }

    const targetOrigDayDt = targetOrigDt.startOf('day');
    const dayShift = Math.round(
      newTargetDayDt.diff(targetOrigDayDt, 'days').days,
    );
    const originalTimeStr = formatTimePtBr(target.startsAt, professional.timezone);
    const timeChanged =
      dayShift !== 0 ||
      effectiveTime !== originalTimeStr ||
      durationMinutes !== existingDurationMinutes;

    const plannedCandidates = targetsToMove.map((item) => {
      if (!timeChanged) {
        const origDt = DateTime.fromJSDate(item.startsAt, {
          zone: professional.timezone,
        });
        return {
          item,
          dateIso: origDt.toISODate()!,
          startsAt: item.startsAt,
          endsAt: item.endsAt,
        };
      }
      const origDayDt = DateTime.fromJSDate(item.startsAt, {
        zone: professional.timezone,
      }).startOf('day');
      const shiftedDateIso = origDayDt.plus({ days: dayShift }).toISODate()!;
      const startDt = parseLocalDateTime(
        shiftedDateIso,
        effectiveTime,
        professional.timezone,
      );
      const endsAt = startDt.plus({ minutes: durationMinutes }).toJSDate();
      return {
        item,
        dateIso: shiftedDateIso,
        startsAt: startDt.toJSDate(),
        endsAt,
      };
    });

    const minStart = new Date(
      Math.min(...plannedCandidates.map((c) => c.startsAt.getTime())),
    );
    const maxEnd = new Date(
      Math.max(...plannedCandidates.map((c) => c.endsAt.getTime())),
    );
    const movingIds = targetsToMove.map((t) => t.id);

    const holidayByDate = new Map<string, string>();
    const openHolidayDates = new Set<string>();

    const sortedDates = Array.from(
      new Set(plannedCandidates.map((c) => c.dateIso)),
    ).sort();
    const rescheduleEndTime = this.formatEndTimeFromDuration(effectiveTime, durationMinutes);

    const acceptedMoves: Array<typeof plannedCandidates[number]> = [];
    const conflicts: Array<{
      appointmentId: string;
      date: string;
      type: 'TIME_CONFLICT' | 'HOLIDAY_BLOCKED' | 'BLOCK_OVERRIDE';
      reason: string;
      holidayName?: string;
    }> = [];

    if (!timeChanged) {
      acceptedMoves.push(...plannedCandidates);
    } else {
      const blockOverridesByDate =
        requestedScope === 'FUTURE' && sortedDates.length > 0
          ? await this.loadBlockOverridesForRange(
              professionalId,
              sortedDates[0]!,
              sortedDates[sortedDates.length - 1]!,
            )
          : new Map<string, Array<{ startTime: string | null; endTime: string | null; reason: string | null }>>();

      if (requestedScope === 'FUTURE' && sortedDates.length > 0) {
        const effectiveRes =
          await this.getHolidaysService().getEffectiveHolidaysForRange(
            professionalId,
            sortedDates[0]!,
            sortedDates[sortedDates.length - 1]!,
            this.prisma,
          );
        for (const h of effectiveRes.holidays) {
          if (h.isBlocked && !holidayByDate.has(h.date)) {
            holidayByDate.set(h.date, h.name);
          }
        }
      }

      const agendaRepo = (
        this.prisma as unknown as {
          agendaItem?: {
            findMany?: (args: {
              where: {
                professionalId: string;
                blocksAvailability: boolean;
                endAt: { gt: Date };
                startAt: { lt: Date };
              };
              select: { startAt: true; endAt: true };
            }) => Promise<Array<{ startAt: Date; endAt: Date }>>;
          };
        }
      ).agendaItem;

      const [otherAppointments, blockingAgendaItems, externalBusyIntervals] =
        await Promise.all([
          this.prisma.appointment.findMany({
            where: {
              professionalId,
              id: { notIn: movingIds },
              status: {
                in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
              },
              endsAt: { gt: minStart },
              startsAt: { lt: maxEnd },
            },
            select: { id: true, startsAt: true, endsAt: true },
          }),
          typeof agendaRepo?.findMany === 'function'
            ? agendaRepo.findMany({
                where: {
                  professionalId,
                  blocksAvailability: true,
                  endAt: { gt: minStart },
                  startAt: { lt: maxEnd },
                },
                select: { startAt: true, endAt: true },
              })
            : Promise.resolve([]),
          typeof this.schedulingService.getExternalBusyIntervals === 'function'
            ? this.schedulingService.getExternalBusyIntervals(professional, {
                timeMin: minStart,
                timeMax: maxEnd,
              })
            : Promise.resolve([]),
        ]);

      // Filter out Google busy periods matching the original slots of the appointments being moved
      const filteredExternalBusy = externalBusyIntervals.filter(
        (b) =>
          !targetsToMove.some(
            (orig) =>
              orig.googleEventId &&
              Math.abs(b.startsAt.getTime() - orig.startsAt.getTime()) < 1000 &&
              Math.abs(b.endsAt.getTime() - orig.endsAt.getTime()) < 1000,
          ),
      );

      for (const candidate of plannedCandidates) {
        if (
          requestedScope === 'FUTURE' &&
          holidayByDate.has(candidate.dateIso) &&
          !openHolidayDates.has(candidate.dateIso)
        ) {
          const holidayName = holidayByDate.get(candidate.dateIso)!;
          conflicts.push({
            appointmentId: candidate.item.id,
            date: candidate.dateIso,
            type: 'HOLIDAY_BLOCKED',
            reason: `Feriado bloqueado: ${holidayName}`,
            holidayName,
          });
          continue;
        }

        if (requestedScope === 'FUTURE') {
          const blockMatch = this.findMatchingBlockOverride(
            blockOverridesByDate.get(candidate.dateIso),
            effectiveTime,
            rescheduleEndTime,
          );
          if (blockMatch) {
            conflicts.push({
              appointmentId: candidate.item.id,
              date: candidate.dateIso,
              type: 'BLOCK_OVERRIDE',
              reason: blockMatch.reason
                ? `Bloqueio na agenda: ${blockMatch.reason}`
                : 'Bloqueio na agenda',
            });
            continue;
          }
        }

        const startMs = candidate.startsAt.getTime();
        const endMs = candidate.endsAt.getTime();

        const hasApptClash = otherAppointments.some(
          (other) =>
            startMs < other.endsAt.getTime() && endMs > other.startsAt.getTime(),
        );
        const hasSelfSeriesClash = acceptedMoves.some(
          (acc) => startMs < acc.endsAt.getTime() && endMs > acc.startsAt.getTime(),
        );
        const hasAgendaBlockClash = blockingAgendaItems.some(
          (item) => startMs < item.endAt.getTime() && endMs > item.startAt.getTime(),
        );
        const hasExternalClash = filteredExternalBusy.some(
          (ext) => startMs < ext.endsAt.getTime() && endMs > ext.startsAt.getTime(),
        );

        if (hasApptClash || hasSelfSeriesClash) {
          conflicts.push({
            appointmentId: candidate.item.id,
            date: candidate.dateIso,
            type: 'TIME_CONFLICT',
            reason: 'Já existe uma consulta confirmada neste horário.',
          });
          continue;
        }

        if (hasAgendaBlockClash) {
          conflicts.push({
            appointmentId: candidate.item.id,
            date: candidate.dateIso,
            type: 'TIME_CONFLICT',
            reason: 'Existe uma tarefa ou compromisso bloqueando este horário.',
          });
          continue;
        }

        if (hasExternalClash) {
          conflicts.push({
            appointmentId: candidate.item.id,
            date: candidate.dateIso,
            type: 'TIME_CONFLICT',
            reason: 'Horário ocupado no Google Calendar.',
          });
          continue;
        }

        acceptedMoves.push(candidate);
      }
    }

    if (acceptedMoves.length === 0) {
      throw new PanelError(
        conflicts[0]?.reason ?? 'Não foi possível reagendar neste horário.',
        409,
      );
    }

    const plannedMovesWithRooms: Array<{
      move: typeof acceptedMoves[number];
      nextModality: AppointmentModality;
      nextNotes: string | null;
      nextRoomId: string | null;
      nextClinicId: string | null;
      shouldUpdateRoom: boolean;
      shouldUpdatePrice: boolean;
      nextPriceCents: number | null;
      skippedPaidPrice: boolean;
    }> = [];

    let skippedPaidPriceCount = 0;

    for (const move of acceptedMoves) {
      const nextModality = input.modality ?? move.item.modality;
      const nextNotes =
        input.notes !== undefined
          ? (this.trimOrNull(input.notes) ?? null)
          : move.item.notes;

      const isPaid = move.item.paymentStatus === 'PAID';
      let shouldUpdatePrice = false;
      let nextPriceCents: number | null = move.item.priceCents ?? null;
      let skippedPaidPrice = false;
      if (input.priceCents !== undefined) {
        if (isPaid) {
          skippedPaidPrice = true;
          skippedPaidPriceCount += 1;
        } else {
          shouldUpdatePrice = true;
          nextPriceCents = input.priceCents;
        }
      }

      const existingRoomId = (move.item as { roomId?: string | null }).roomId ?? null;
      const existingClinicId = (move.item as { clinicId?: string | null }).clinicId ?? null;
      let nextRoomId: string | null = existingRoomId;
      let nextClinicId: string | null = existingClinicId;
      let shouldUpdateRoom = false;

      if (nextModality !== AppointmentModality.IN_PERSON) {
        if (existingRoomId !== null || existingClinicId !== null) {
          nextRoomId = null;
          nextClinicId = null;
          shouldUpdateRoom = true;
        }
      } else if (
        this.clinicService &&
        (timeChanged || input.roomId !== undefined || input.modality !== undefined || input.useSharedRoom !== undefined)
      ) {
        const requestedRoomId =
          input.roomId !== undefined
            ? input.roomId
            : input.useSharedRoom === false
              ? null
              : existingRoomId ?? undefined;
        try {
          const resolvedRoom = await this.resolveAppointmentRoomSafe({
            professionalId,
            modality: nextModality,
            startsAt: move.startsAt,
            endsAt: move.endsAt,
            requestedRoomId,
            useSharedRoom: input.useSharedRoom,
            excludeAppointmentIds: movingIds,
          });
          nextRoomId = resolvedRoom.roomId;
          nextClinicId = resolvedRoom.clinicId;
          shouldUpdateRoom =
            nextRoomId !== existingRoomId || nextClinicId !== existingClinicId;
        } catch (error) {
          if (error instanceof PanelError && error.statusCode === 409) {
            const conflictDate = formatFullDatePtBr(move.startsAt, professional.timezone);
            throw new PanelError(`${error.message} (${conflictDate})`, 409);
          }
          throw error;
        }
      }

      plannedMovesWithRooms.push({
        move,
        nextModality,
        nextNotes,
        nextRoomId,
        nextClinicId,
        shouldUpdateRoom,
        shouldUpdatePrice,
        nextPriceCents,
        skippedPaidPrice,
      });
    }

    const runRescheduleTx = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM professionals WHERE id = ${professionalId}::uuid FOR UPDATE`;
      }
      const distinctRoomIds = Array.from(
        new Set(
          plannedMovesWithRooms
            .map((p) => p.nextRoomId)
            .filter((id): id is string => Boolean(id)),
        ),
      ).sort();

      // Lock distinct physical rooms in lexicographical order to avoid deadlocks
      if (distinctRoomIds.length > 0 && typeof tx.$queryRaw === 'function') {
        for (const rid of distinctRoomIds) {
          await tx.$queryRaw`SELECT id FROM clinic_rooms WHERE id = ${rid}::uuid FOR UPDATE`;
        }
      }

      // Pre-validate all room slots (including clinic turnaroundMinutes and self-series clashes) before updating any row
      const clinicTurnaroundCache = new Map<string, number>();
      const reservedByRoom: Array<{ roomId: string; startsAt: number; endsAt: number }> = [];

      for (const pm of plannedMovesWithRooms) {
        if (!pm.nextRoomId) continue;

        let turnaroundMinutes = 0;
        if (pm.nextClinicId) {
          if (clinicTurnaroundCache.has(pm.nextClinicId)) {
            turnaroundMinutes = clinicTurnaroundCache.get(pm.nextClinicId)!;
          } else if (typeof tx.clinic?.findUnique === 'function') {
            const clinicRow = await tx.clinic.findUnique({
              where: { id: pm.nextClinicId },
              select: { turnaroundMinutes: true },
            });
            turnaroundMinutes = Math.max(0, clinicRow?.turnaroundMinutes ?? 0);
            clinicTurnaroundCache.set(pm.nextClinicId, turnaroundMinutes);
          }
        }
        const turnaroundMs = turnaroundMinutes * 60_000;
        const expandedStartMs = pm.move.startsAt.getTime() - turnaroundMs;
        const expandedEndMs = pm.move.endsAt.getTime() + turnaroundMs;

        const selfRoomClash = reservedByRoom.some(
          (r) =>
            r.roomId === pm.nextRoomId &&
            expandedStartMs < r.endsAt &&
            expandedEndMs > r.startsAt,
        );
        if (selfRoomClash) {
          const conflictDate = formatFullDatePtBr(pm.move.startsAt, professional.timezone);
          throw new PanelError(`${ROOM_CONFLICT_MESSAGE} (${conflictDate})`, 409);
        }

        const roomConflict = await tx.appointment.findFirst({
          where: {
            roomId: pm.nextRoomId,
            id: { notIn: movingIds },
            status: {
              in: [
                AppointmentStatus.PENDING,
                AppointmentStatus.CONFIRMED,
                AppointmentStatus.COMPLETED,
              ],
            },
            endsAt: { gt: new Date(expandedStartMs) },
            startsAt: { lt: new Date(expandedEndMs) },
          },
          select: { id: true },
        });
        if (roomConflict) {
          const conflictDate = formatFullDatePtBr(pm.move.startsAt, professional.timezone);
          throw new PanelError(`${ROOM_CONFLICT_MESSAGE} (${conflictDate})`, 409);
        }

        reservedByRoom.push({
          roomId: pm.nextRoomId,
          startsAt: pm.move.startsAt.getTime(),
          endsAt: pm.move.endsAt.getTime(),
        });
      }

      const txUpdatedRows: any[] = [];
      for (const pm of plannedMovesWithRooms) {
        try {
          const updatedRow = await tx.appointment.update({
            where: {
              id: pm.move.item.id,
              professionalId,
            },
            data: {
              ...(timeChanged
                ? {
                    startsAt: pm.move.startsAt,
                    endsAt: pm.move.endsAt,
                    reminderSentAt: null,
                  }
                : {}),
              modality: pm.nextModality,
              notes: pm.nextNotes,
              ...(pm.shouldUpdatePrice ? { priceCents: pm.nextPriceCents } : {}),
              ...(pm.shouldUpdateRoom
                ? { roomId: pm.nextRoomId, clinicId: pm.nextClinicId }
                : {}),
              googleConflictType: null,
              googleConflictStartsAt: null,
              googleConflictEndsAt: null,
              googleConflictDetectedAt: null,
            },
            include: {
              patient: true,
            },
          });
          txUpdatedRows.push({ pm, updatedRow });
        } catch (error) {
          const conflictKind = classifyAppointmentDbConflict(error);
          if (conflictKind) {
            throw new PanelError(getAppointmentConflictMessage(conflictKind), 409);
          }
          throw error;
        }
      }

      if (
        requestedScope === 'FUTURE' &&
        targetSeriesId &&
        plannedMovesWithRooms.length > 0 &&
        typeof tx.appointmentSeries?.updateMany === 'function'
      ) {
        const firstPm = plannedMovesWithRooms[0]!;
        await tx.appointmentSeries.updateMany({
          where: { id: targetSeriesId, professionalId },
          data: {
            weekday: newTargetDayDt.weekday % 7,
            startTime: effectiveTime,
            durationMinutes,
            modality:
              firstPm.nextModality === AppointmentModality.IN_PERSON
                ? 'in_person'
                : 'online',
            roomId: firstPm.nextRoomId,
            ...(input.priceCents !== undefined
              ? { priceCents: input.priceCents }
              : {}),
          },
        });
      }

      return txUpdatedRows;
    };

    const txUpdatedRows =
      typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction === 'function'
        ? await (this.prisma as any).$transaction(runRescheduleTx)
        : await runRescheduleTx(this.prisma);

    const updatedAppointments: Array<
      ReturnType<PanelService['serializeAppointment']>
    > = [];

    const googleSyncWarnings: AppointmentSlotWarning[] = [];
    for (const { pm, updatedRow } of txUpdatedRows) {
      const switchedToOnlineWithoutMeet =
        pm.nextModality === AppointmentModality.ONLINE &&
        pm.move.item.modality !== AppointmentModality.ONLINE &&
        !pm.move.item.meetingUrl &&
        Boolean(professional.autoCreateGoogleMeet);

      if (
        requestedScope === 'FUTURE' &&
        professional.googleCalendarConnected &&
        typeof this.schedulingService.enqueueGoogleSyncForAppointment === 'function'
      ) {
        const action = pm.move.item.googleEventId ? 'google_update' : 'google_create';
        const queued = await this.schedulingService.enqueueGoogleSyncForAppointment({
          professional,
          appointmentId: pm.move.item.id,
          action,
          googleEventId: pm.move.item.googleEventId,
        });
        if (!queued && pm.move.item.googleEventId && typeof this.schedulingService.updateAppointmentEvent === 'function') {
          const updRes = await this.schedulingService.updateAppointmentEvent({
            professional,
            appointmentId: pm.move.item.id,
            googleEventId: pm.move.item.googleEventId,
            patientName: this.resolveAppointmentContact(pm.move.item).name,
            patientEmail: this.resolveAppointmentContact(pm.move.item).email,
            startsAt: pm.move.startsAt,
            endsAt: pm.move.endsAt,
            modality: pm.nextModality,
            notes: pm.nextNotes,
            createGoogleMeet: switchedToOnlineWithoutMeet,
          });
          if (updRes?.meetingUrl) {
            updatedRow.meetingUrl = updRes.meetingUrl;
          }
          if (updRes?.googleSyncStatus === 'PENDING' && !googleSyncWarnings.some((w) => w.code === 'GOOGLE_SYNC_PENDING')) {
            googleSyncWarnings.push({
              code: 'GOOGLE_SYNC_PENDING',
              message:
                'Consulta atualizada, mas a sincronização com o Google Calendar ficou pendente — nova tentativa automática em andamento.',
            });
          } else if (updRes?.googleSyncStatus === 'FAILED' && !googleSyncWarnings.some((w) => w.code === 'GOOGLE_SYNC_FAILED')) {
            googleSyncWarnings.push({
              code: 'GOOGLE_SYNC_FAILED',
              message:
                updRes.googleSyncError === 'invalid_grant'
                  ? 'Consulta atualizada, mas a conexão com o Google Calendar expirou. Reconecte nas configurações.'
                  : 'Consulta atualizada, mas não foi possível atualizar o evento no Google Calendar.',
            });
          }
        }
      } else if (
        pm.move.item.googleEventId &&
        typeof this.schedulingService.updateAppointmentEvent === 'function'
      ) {
        const updRes = await this.schedulingService.updateAppointmentEvent({
          professional,
          appointmentId: pm.move.item.id,
          googleEventId: pm.move.item.googleEventId,
          patientName: this.resolveAppointmentContact(pm.move.item).name,
          patientEmail: this.resolveAppointmentContact(pm.move.item).email,
          startsAt: pm.move.startsAt,
          endsAt: pm.move.endsAt,
          modality: pm.nextModality,
          notes: pm.nextNotes,
          createGoogleMeet: switchedToOnlineWithoutMeet,
        });
        if (updRes?.meetingUrl) {
          updatedRow.meetingUrl = updRes.meetingUrl;
        }
        if (updRes?.googleSyncStatus === 'PENDING' && !googleSyncWarnings.some((w) => w.code === 'GOOGLE_SYNC_PENDING')) {
          googleSyncWarnings.push({
            code: 'GOOGLE_SYNC_PENDING',
            message:
              'Consulta reagendada, mas a sincronização com o Google Calendar ficou pendente — nova tentativa automática em andamento.',
          });
        } else if (updRes?.googleSyncStatus === 'FAILED' && !googleSyncWarnings.some((w) => w.code === 'GOOGLE_SYNC_FAILED')) {
          googleSyncWarnings.push({
            code: 'GOOGLE_SYNC_FAILED',
            message:
              updRes.googleSyncError === 'invalid_grant'
                ? 'Consulta reagendada, mas a conexão com o Google Calendar expirou. Reconecte nas configurações.'
                : 'Consulta reagendada, mas não foi possível atualizar o evento no Google Calendar.',
          });
        }
      } else if (
        !pm.move.item.googleEventId &&
        professional.googleCalendarConnected &&
        typeof this.schedulingService.enqueueGoogleSyncForAppointment === 'function'
      ) {
        await this.schedulingService.enqueueGoogleSyncForAppointment({
          professional,
          appointmentId: pm.move.item.id,
          action: 'google_create',
        });
      }

      updatedAppointments.push(
        this.serializeAppointment(updatedRow, professional),
      );
    }

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      acceptedMoves.map((m) => ({
        id: m.item.id,
        patientId: m.item.patientId,
        startsAt: m.startsAt,
      })),
      professional.timezone,
    );

    const finalSerialized = updatedAppointments.map((serialized) => ({
      ...serialized,
      hasEvolution: evolutionSet.has(serialized.id),
    }));

    const singleWarnings =
      requestedScope === 'SINGLE' && acceptedMoves.length === 1 && timeChanged
        ? await this.collectSingleSlotWarnings(professional, {
            dateIso: acceptedMoves[0]!.dateIso,
            startTime: effectiveTime,
            endTime: rescheduleEndTime,
            startsAt: acceptedMoves[0]!.startsAt,
            endsAt: acceptedMoves[0]!.endsAt,
            excludeAppointmentIds: movingIds,
          })
        : [];

    return {
      appointment: finalSerialized[0] ?? null,
      appointments: finalSerialized,
      updatedCount: finalSerialized.length,
      skippedPaidPriceCount,
      scope: requestedScope,
      conflicts,
      warnings: [...singleWarnings, ...googleSyncWarnings],
    };
  }

  async reconcileGoogleCalendar(
    professionalId: string,
    options?: { now?: Date; force?: boolean; cooldownMs?: number },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    return this.schedulingService.reconcileUpcomingGoogleEvents(
      professionalId,
      options,
    );
  }

  async resolveGoogleConflict(
    professionalId: string,
    appointmentId: string,
    action: 'apply_google' | 'keep_local',
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const appointment = await this.prisma.appointment.findFirst({
      where: { id: appointmentId, professionalId },
      include: { patient: true },
    });
    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }
    const conflictType = (appointment as { googleConflictType?: string | null })
      .googleConflictType;
    if (!conflictType) {
      throw new PanelError(
        'Esta consulta não possui divergência pendente com o Google Calendar.',
        400,
      );
    }

    if (action === 'keep_local') {
      const updated = await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          googleConflictType: null,
          googleConflictStartsAt: null,
          googleConflictEndsAt: null,
          googleConflictDetectedAt: null,
          ...(conflictType === 'EXTERNAL_CANCELLED'
            ? { googleEventId: null }
            : {}),
        },
        include: { patient: true },
      });

      const syncAction =
        conflictType === 'EXTERNAL_CANCELLED' || !appointment.googleEventId
          ? 'google_create'
          : 'google_update';
      let queued = false;
      if (typeof this.schedulingService.enqueueGoogleSyncForAppointment === 'function') {
        queued = await this.schedulingService.enqueueGoogleSyncForAppointment({
          professional,
          appointmentId: appointment.id,
          action: syncAction,
          googleEventId:
            syncAction === 'google_update' ? appointment.googleEventId : null,
        });
      }
      if (!queued && syncAction === 'google_update' && appointment.googleEventId && typeof this.schedulingService.updateAppointmentEvent === 'function') {
        await this.schedulingService.updateAppointmentEvent({
          professional,
          appointmentId: appointment.id,
          googleEventId: appointment.googleEventId,
          patientName: appointment.patient?.name ?? 'Paciente',
          patientEmail: appointment.patient?.email ?? null,
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
          modality: appointment.modality,
          notes: appointment.notes,
        });
      }

      return {
        action: 'keep_local' as const,
        outcome: 'queued_sync' as const,
        appointment: this.serializeAppointment(updated, professional),
        waitingListSuggestions: [] as WaitingListSuggestion[],
      };
    }

    // action === 'apply_google'
    if (conflictType === 'EXTERNAL_CANCELLED') {
      const now = new Date();
      const updated = await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: {
          status: AppointmentStatus.CANCELLED,
          cancelledAt: now,
          googleConflictType: null,
          googleConflictStartsAt: null,
          googleConflictEndsAt: null,
          googleConflictDetectedAt: null,
        },
        include: { patient: true },
      });

      const isFutureSession = appointment.startsAt.getTime() > now.getTime();
      const waitingListSuggestions =
        isFutureSession && typeof this.prisma.patient?.findMany === 'function'
          ? await this.listWaitingListPatients(professionalId, {
              modality: appointment.modality,
              startsAt: appointment.startsAt,
              timezone: professional.timezone,
            })
          : [];

      return {
        action: 'apply_google' as const,
        outcome: 'cancelled' as const,
        appointment: this.serializeAppointment(updated, professional),
        waitingListSuggestions,
      };
    }

    // EXTERNAL_MOVED
    const targetStartsAt = (appointment as { googleConflictStartsAt?: Date | null })
      .googleConflictStartsAt;
    const targetEndsAt = (appointment as { googleConflictEndsAt?: Date | null })
      .googleConflictEndsAt;
    if (!targetStartsAt || !targetEndsAt || targetEndsAt.getTime() <= targetStartsAt.getTime()) {
      throw new PanelError(
        'O horário externo do Google Calendar está indisponível ou inválido.',
        400,
      );
    }

    const runApplyMovedTx = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM professionals WHERE id = ${professionalId}::uuid FOR UPDATE`;
      }
      if (appointment.roomId && typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM clinic_rooms WHERE id = ${appointment.roomId}::uuid FOR UPDATE`;
      }

      const profClash = await tx.appointment.findFirst({
        where: {
          professionalId,
          id: { not: appointment.id },
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: targetStartsAt },
          startsAt: { lt: targetEndsAt },
        },
        select: { id: true },
      });
      if (profClash) {
        throw new PanelError(
          'Já existe outra consulta confirmada neste horário no VernaPsi.',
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
            endsAt: { gt: new Date(targetStartsAt.getTime() - turnaroundMs) },
            startsAt: { lt: new Date(targetEndsAt.getTime() + turnaroundMs) },
          },
          select: { id: true },
        });
        if (roomClash) {
          throw new PanelError(ROOM_CONFLICT_MESSAGE, 409);
        }
      }

      try {
        return await tx.appointment.update({
          where: { id: appointment.id },
          data: {
            startsAt: targetStartsAt,
            endsAt: targetEndsAt,
            reminderSentAt: null,
            googleSyncStatus: 'SYNCED',
            googleSyncError: null,
            googleConflictType: null,
            googleConflictStartsAt: null,
            googleConflictEndsAt: null,
            googleConflictDetectedAt: null,
          },
          include: { patient: true },
        });
      } catch (error) {
        const conflictKind = classifyAppointmentDbConflict(error);
        if (conflictKind) {
          throw new PanelError(getAppointmentConflictMessage(conflictKind), 409);
        }
        throw error;
      }
    };

    const movedRow =
      typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction === 'function'
        ? await (this.prisma as any).$transaction(runApplyMovedTx)
        : await runApplyMovedTx(this.prisma);

    return {
      action: 'apply_google' as const,
      outcome: 'moved' as const,
      appointment: this.serializeAppointment(movedRow, professional),
      waitingListSuggestions: [] as WaitingListSuggestion[],
    };
  }

  private extractClinicalHighlightsFromText(raw: string | null | undefined): string[] {
    if (!raw) return [];
    const plain = extractPlainClinicalText(raw);
    if (!plain) return [];
    const keywordRe = /(medica[cç][aã]o|rem[eé]dio|psiquiatr|emerg[eê]ncia|risco|idea[cç][aã]o|suic|alerta|interna[cç]|crise|alergia|diagn[oó]st)/i;
    const lines = plain
      .split(/\r?\n|[.;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6 && keywordRe.test(s));
    return lines.slice(0, 3).map((s) => (s.length > 160 ? `${s.slice(0, 157)}...` : s));
  }

  private async buildPreSessionSummariesForAppointments(
    professional: Professional,
    appointments: Array<Appointment & { patient: Patient | null }>,
    options: { includeClinical: boolean; includeFinance: boolean; now?: Date },
  ) {
    const professionalId = professional.id;
    const zone = professional.timezone || 'America/Sao_Paulo';
    const now = options.now ?? new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const linkedAppointments = appointments.filter(
      (a): a is Appointment & { patientId: string; patient: Patient } =>
        Boolean(a.patientId && a.patient),
    );
    const patientIds = Array.from(new Set(linkedAppointments.map((a) => a.patientId)));

    const resultMap = new Map<string, Record<string, unknown>>();
    if (linkedAppointments.length === 0) return resultMap;

    const completedCountMap = new Map<string, number>();
    const recentNoShowCountMap = new Map<string, number>();
    const lastNoShowDateMap = new Map<string, string>();
    const openApptCentsMap = new Map<string, number>();
    const openApptCountMap = new Map<string, number>();
    const openPkgCentsMap = new Map<string, number>();
    const openPkgCountMap = new Map<string, number>();
    const activePkgMap = new Map<
      string,
      {
        id: string;
        name: string;
        usedSessions: number;
        totalSessions: number;
        remainingSessions: number;
        replacementCredits: number;
        validUntil: string | null;
        daysUntilExpiry: number | null;
        isExpiringSoon: boolean;
        lowBalanceWarning: string | null;
        expiryWarning: string | null;
      }
    >();

    const latestEvoMap = new Map<
      string,
      { id: string; sessionDate: string; title: string | null; excerpt: string; fullContent: string }
    >();
    const latestNextFocusMap = new Map<
      string,
      { text: string; sessionDate: string }
    >();
    const pendingDraftsByPatient = new Map<
      string,
      Array<{ id: string; dateIso: string; startsAt: Date }>
    >();
    const anamnesisHighlightsMap = new Map<string, string[]>();

    // Operational bond & appointment stats
    if (patientIds.length > 0 && typeof this.prisma.appointment?.findMany === 'function') {
      const historyAppts = await this.prisma.appointment.findMany({
        where: {
          professionalId,
          patientId: { in: patientIds },
          status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED, AppointmentStatus.NO_SHOW] },
        },
        select: {
          id: true,
          patientId: true,
          startsAt: true,
          status: true,
          paymentStatus: true,
          priceCents: true,
          absenceBillingMode: true,
          quickDraftCiphertext: true,
        },
        orderBy: { startsAt: 'desc' },
      });

      for (const h of historyAppts) {
        if (!h.patientId) continue;
        if (h.status === AppointmentStatus.COMPLETED) {
          completedCountMap.set(h.patientId, (completedCountMap.get(h.patientId) ?? 0) + 1);
        }
        if (h.status === AppointmentStatus.NO_SHOW) {
          if (!lastNoShowDateMap.has(h.patientId)) {
            lastNoShowDateMap.set(
              h.patientId,
              DateTime.fromJSDate(h.startsAt, { zone }).toISODate()!,
            );
          }
          if (h.startsAt.getTime() >= ninetyDaysAgo.getTime()) {
            recentNoShowCountMap.set(
              h.patientId,
              (recentNoShowCountMap.get(h.patientId) ?? 0) + 1,
            );
          }
        }
        if (options.includeFinance) {
          const isExcusedNoShow =
            h.status === AppointmentStatus.NO_SHOW &&
            (h as { absenceBillingMode?: string | null }).absenceBillingMode === 'excused';
          const pendingAmount = Number(h.priceCents ?? 0);
          if (h.paymentStatus === 'PENDING' && pendingAmount > 0 && !isExcusedNoShow) {
            openApptCentsMap.set(h.patientId, (openApptCentsMap.get(h.patientId) ?? 0) + pendingAmount);
            openApptCountMap.set(h.patientId, (openApptCountMap.get(h.patientId) ?? 0) + 1);
          }
        }
        if (options.includeClinical && (h as { quickDraftCiphertext?: string | null }).quickDraftCiphertext) {
          const list = pendingDraftsByPatient.get(h.patientId) ?? [];
          list.push({
            id: h.id,
            dateIso: DateTime.fromJSDate(h.startsAt, { zone }).toISODate()!,
            startsAt: h.startsAt,
          });
          pendingDraftsByPatient.set(h.patientId, list);
        }
      }
    }

    // Active packages & pending package balances
    if (patientIds.length > 0 && typeof this.prisma.patientPackage?.findMany === 'function') {
      const pkgs = await this.prisma.patientPackage.findMany({
        where: {
          professionalId,
          patientId: { in: patientIds },
          status: 'ACTIVE',
        },
        orderBy: { createdAt: 'asc' },
      });
      for (const pkg of pkgs) {
        const expired = isPackageExpiredForZone(pkg.validUntil, zone, now);
        if (expired) {
          continue;
        }
        if (options.includeFinance && pkg.paymentStatus === 'PENDING' && Number(pkg.totalPriceCents ?? 0) > 0) {
          openPkgCentsMap.set(pkg.patientId, (openPkgCentsMap.get(pkg.patientId) ?? 0) + Number(pkg.totalPriceCents));
          openPkgCountMap.set(pkg.patientId, (openPkgCountMap.get(pkg.patientId) ?? 0) + 1);
        }
        if (pkg.usedSessions < pkg.totalSessions && !activePkgMap.has(pkg.patientId)) {
          const remaining = Math.max(0, pkg.totalSessions - pkg.usedSessions);
          const rep = Number(pkg.replacementCredits ?? 0);
          const validIso = pkg.validUntil ? toDateOnlyIso(pkg.validUntil) : null;
          const daysUntilExpiry = computeDaysUntilExpiry(validIso, zone, now);
          const isExpiringSoon = daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= 14;
          const totalAvailable = remaining + rep;
          activePkgMap.set(pkg.patientId, {
            id: pkg.id,
            name: pkg.name,
            usedSessions: pkg.usedSessions,
            totalSessions: pkg.totalSessions,
            remainingSessions: remaining,
            replacementCredits: rep,
            validUntil: validIso,
            daysUntilExpiry,
            isExpiringSoon,
            lowBalanceWarning:
              totalAvailable === 1
                ? `Resta apenas 1 crédito no pacote "${pkg.name}".`
                : null,
            expiryWarning: isExpiringSoon
              ? daysUntilExpiry === 0
                ? 'Vence hoje.'
                : daysUntilExpiry === 1
                  ? 'Vence amanhã.'
                  : `Vence em ${daysUntilExpiry} dias.`
              : null,
          });
        }
      }
    }

    // Clinical evolutions (latest + latest non-null nextSessionFocus)
    if (options.includeClinical && patientIds.length > 0) {
      let evolutions: Array<Record<string, any>> = [];
      if (typeof this.prisma.clinicalEvolution?.findMany === 'function') {
        evolutions = (await this.prisma.clinicalEvolution.findMany({
          where: {
            professionalId,
            patientId: { in: patientIds },
          },
          orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
        })) as Array<Record<string, any>>;
      } else if (
        linkedAppointments.length === 1 &&
        typeof this.prisma.clinicalEvolution?.findFirst === 'function'
      ) {
        const single = await this.prisma.clinicalEvolution.findFirst({
          where: {
            professionalId,
            patientId: linkedAppointments[0]!.patientId,
          },
          orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
        });
        if (single) evolutions = [single as Record<string, any>];
      }
      for (const evo of evolutions) {
        const sessionDate = toDateOnlyIso(evo.sessionDate);
        if (!latestEvoMap.has(evo.patientId)) {
          const decrypted = this.decryptClinicalRequired(evo.content, professionalId);
          const plain = extractPlainClinicalText(decrypted);
          latestEvoMap.set(evo.patientId, {
            id: evo.id,
            sessionDate,
            title: this.decryptClinicalNullable(evo.title, professionalId),
            excerpt: extractLastLinesExcerpt(plain, 2, 240),
            fullContent: plain,
          });
        }
        const focusCipher = (evo as { nextSessionFocusCiphertext?: string | null })
          .nextSessionFocusCiphertext;
        if (focusCipher && !latestNextFocusMap.has(evo.patientId)) {
          const decFocus = this.decryptClinicalNullable(focusCipher, professionalId)?.trim();
          if (decFocus) {
            latestNextFocusMap.set(evo.patientId, {
              text: decFocus,
              sessionDate,
            });
          }
        }
      }
    }

    // Anamnesis highlights from existing patient fields (never new tables)
    if (options.includeClinical) {
      for (const appt of linkedAppointments) {
        const pid = appt.patientId;
        if (anamnesisHighlightsMap.has(pid)) continue;
        const p = appt.patient;
        const highlights: string[] = [];
        const anamDec = this.decryptClinicalNullable(p.anamnesisNotes, professionalId);
        const histDec = this.decryptClinicalNullable(p.clinicalHistory, professionalId);
        for (const h of this.extractClinicalHighlightsFromText(anamDec)) {
          if (highlights.length < 3 && !highlights.includes(h)) highlights.push(h);
        }
        for (const h of this.extractClinicalHighlightsFromText(histDec)) {
          if (highlights.length < 3 && !highlights.includes(h)) highlights.push(h);
        }
        anamnesisHighlightsMap.set(pid, highlights);
      }
    }

    for (const appt of linkedAppointments) {
      const p = appt.patient;
      const latestEvo = options.includeClinical ? (latestEvoMap.get(p.id) ?? null) : null;
      const latestFocus = options.includeClinical ? (latestNextFocusMap.get(p.id) ?? null) : null;
      const priorDrafts = options.includeClinical
        ? (pendingDraftsByPatient.get(p.id) ?? []).filter((d) => d.id !== appt.id)
        : [];
      const pendingDraft = priorDrafts[0] ?? null;

      let emergencyContact: string | null = null;
      let shortNotes: string | null = null;
      let anamnesisHighlights: string[] = [];
      if (options.includeClinical) {
        const rawNotes = this.decryptClinicalNullable(p.notes, professionalId)?.trim();
        if (rawNotes) {
          shortNotes = rawNotes.length > 220 ? `${rawNotes.slice(0, 217)}...` : rawNotes;
        }
        anamnesisHighlights = anamnesisHighlightsMap.get(p.id) ?? [];
        const gName = this.decryptClinicalNullable(p.guardianName, professionalId)?.trim();
        const gRel = this.decryptClinicalNullable(p.guardianRelationship, professionalId)?.trim();
        const gPhone = this.decryptClinicalNullable(p.guardianPhone, professionalId)?.trim();
        if (gName || gPhone) {
          const parts = [gName || 'Contato', gRel ? `(${gRel})` : '', gPhone ? `· ${gPhone}` : ''].filter(Boolean);
          emergencyContact = parts.join(' ');
        }
      }

      const lastEvoCompact = latestEvo
        ? {
            id: latestEvo.id,
            sessionDate: latestEvo.sessionDate,
            title: latestEvo.title,
            excerpt: latestEvo.excerpt,
          }
        : null;

      const totalOpenCents = options.includeFinance
        ? (openApptCentsMap.get(p.id) ?? 0) + (openPkgCentsMap.get(p.id) ?? 0)
        : 0;
      const openItemsCount = options.includeFinance
        ? (openApptCountMap.get(p.id) ?? 0) + (openPkgCountMap.get(p.id) ?? 0)
        : 0;

      resultMap.set(appt.id, {
        continuity: options.includeClinical
          ? {
              nextSessionFocus: latestFocus?.text ?? null,
              nextSessionFocusDate: latestFocus?.sessionDate ?? null,
              lastEvolution: lastEvoCompact,
              hasPendingQuickDraft: Boolean(pendingDraft),
              pendingQuickDraftAppointmentId: pendingDraft?.id ?? null,
              pendingQuickDraftDate: pendingDraft?.dateIso ?? null,
            }
          : null,
        lastEvolution: lastEvoCompact,
        context: {
          preferredModality: p.preferredModality ?? appt.modality,
          patientGroup: p.patientGroup ?? 'ADULT',
          ...(options.includeClinical
            ? {
                notes: shortNotes,
                anamnesisHighlights,
                emergencyContact,
              }
            : {}),
        },
        bond: {
          completedSessionsCount: completedCountMap.get(p.id) ?? 0,
          recentNoShowsCount: recentNoShowCountMap.get(p.id) ?? 0,
          lastNoShowDate: lastNoShowDateMap.get(p.id) ?? null,
          activePackage: activePkgMap.get(p.id) ?? null,
        },
        financial: options.includeFinance
          ? {
              paymentStatus: appt.paymentStatus ?? 'PENDING',
              priceCents: appt.priceCents ?? null,
              paymentMethod: appt.paymentMethod ?? null,
              paidAt: appt.paidAt ? appt.paidAt.toISOString() : null,
              paymentNotes: appt.paymentNotes ?? null,
              totalOpenCents,
              openItemsCount,
            }
          : null,
      });
    }

    return resultMap;
  }

  async getAppointmentDetail(
    professionalId: string,
    appointmentId: string,
    options?: { includeClinical?: boolean; includeFinance?: boolean; now?: Date },
  ) {
    const includeClinical = options?.includeClinical !== false;
    const includeFinance = options?.includeFinance !== false;
    const professional = await this.findProfessionalOrThrow(professionalId);
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        professionalId,
      },
      include: {
        patient: true,
        patientPackage: {
          select: {
            id: true,
            name: true,
            totalSessions: true,
            usedSessions: true,
            replacementCredits: true,
            status: true,
            paymentStatus: true,
            totalPriceCents: true,
            validUntil: true,
            receitaSaudeReportedAt: true,
          },
        },
      },
    });

    if (!appointment) {
      throw new PanelError('Consulta não encontrada.', 404);
    }

    const sessionTranscript = includeClinical
      ? this.decryptClinicalNullable(
          (appointment as { sessionTranscript?: string | null }).sessionTranscript,
          professionalId,
        )
      : null;

    const reminderLogDelegate = (this.prisma as unknown as {
      appointmentReminderLog?: {
        findMany?: (args: unknown) => Promise<Array<{
          id: string;
          channel: string;
          windowKey: string;
          status: string;
          sentAt: Date | null;
          errorCode: string | null;
          createdAt: Date;
        }>>;
      };
    }).appointmentReminderLog;

    const receiptsDelegate = (this.prisma as unknown as {
      issuedReceipt?: {
        findFirst?: (args: unknown) => Promise<any>;
      };
    }).issuedReceipt;

    const [
      evolutionSet,
      summariesMap,
      reminderLogRows,
      matchesMap,
      latestApptReceiptRow,
      latestPkgReceiptRow,
    ] = await Promise.all([
      this.resolveAppointmentsWithEvolutionSet(
        professionalId,
        [appointment],
        professional.timezone,
      ),
      this.buildPreSessionSummariesForAppointments(
        professional,
        [appointment],
        { includeClinical, includeFinance, now: options?.now },
      ),
      typeof reminderLogDelegate?.findMany === 'function'
        ? reminderLogDelegate.findMany({
            where: { appointmentId: appointment.id, professionalId },
            orderBy: { createdAt: 'asc' },
          })
        : Promise.resolve([]),
      appointment.status === AppointmentStatus.PENDING && !appointment.patientId
        ? this.findPossiblePatientMatchesBatch(professionalId, [appointment])
        : Promise.resolve(new Map()),
      includeFinance && typeof receiptsDelegate?.findFirst === 'function'
        ? receiptsDelegate.findFirst({
            where: {
              professionalId,
              appointmentId: appointment.id,
              status: 'ISSUED',
            },
            orderBy: { issuedAt: 'desc' },
          })
        : Promise.resolve(null),
      includeFinance &&
      appointment.patientPackageId &&
      typeof receiptsDelegate?.findFirst === 'function'
        ? receiptsDelegate.findFirst({
            where: {
              professionalId,
              patientPackageId: appointment.patientPackageId,
              kind: 'PACKAGE',
              status: 'ISSUED',
            },
            orderBy: { issuedAt: 'desc' },
          })
        : Promise.resolve(null),
    ]);

    const latestReceipt = latestApptReceiptRow
      ? this.getReceiptsService().serializeReceipt(
          latestApptReceiptRow,
          professionalId,
        )
      : null;
    const packageReceipt = latestPkgReceiptRow
      ? this.getReceiptsService().serializeReceipt(
          latestPkgReceiptRow,
          professionalId,
        )
      : null;

    const serializedAppointment = this.serializeAppointment(
      appointment,
      professional,
      {
        hasEvolution: evolutionSet.has(appointment.id),
        ...(includeFinance ? { latestReceipt } : {}),
        ...(appointment.status === AppointmentStatus.PENDING && !appointment.patientId
          ? { possiblePatientMatches: matchesMap.get(appointment.id) ?? [] }
          : {}),
      },
    );

    const reminderLogs = reminderLogRows.map((log) => ({
      id: log.id,
      channel: log.channel,
      windowKey: log.windowKey,
      status: log.status,
      sentAt: log.sentAt ? log.sentAt.toISOString() : null,
      errorCode: log.errorCode ?? null,
      createdAt: log.createdAt.toISOString(),
    }));

    const billingRecipient = includeFinance
      ? this.getReceiptsService().resolvePatientBillingRecipient(
          appointment.patient,
          professionalId,
        )
      : null;

    return {
      appointment: serializedAppointment,
      sessionTranscript,
      preSessionSummary: summariesMap.get(appointment.id) ?? null,
      reminderLogs,
      patientSendReminders: appointment.patient
        ? appointment.patient.sendReminders !== false
        : true,
      ...(includeFinance
        ? {
            latestReceipt,
            packageReceipt,
            billingRecipient,
            packageDetail: appointment.patientPackage
              ? {
                  id: appointment.patientPackage.id,
                  name: appointment.patientPackage.name,
                  totalSessions: appointment.patientPackage.totalSessions,
                  usedSessions: appointment.patientPackage.usedSessions,
                  remainingSessions: Math.max(
                    0,
                    appointment.patientPackage.totalSessions -
                      appointment.patientPackage.usedSessions,
                  ),
                  replacementCredits: appointment.patientPackage.replacementCredits,
                  status: appointment.patientPackage.status,
                  paymentStatus: appointment.patientPackage.paymentStatus,
                  totalPriceCents: appointment.patientPackage.totalPriceCents,
                  totalPriceFormatted: formatBrlCents(
                    appointment.patientPackage.totalPriceCents,
                  ),
                  receitaSaudeReportedAt: appointment.patientPackage.receitaSaudeReportedAt
                    ? appointment.patientPackage.receitaSaudeReportedAt.toISOString()
                    : null,
                }
              : null,
          }
        : {}),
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
    matchContext?: {
      modality?: AppointmentModality | null;
      startsAt?: Date | null;
      timezone?: string | null;
    },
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

    const mapped = patients.map((patient, idx) => {
      let score = 0;
      if (matchContext) {
        if (matchContext.modality) {
          if (patient.preferredModality === matchContext.modality) {
            score += 100;
          } else if (!patient.preferredModality) {
            score += 40;
          }
        }
        if (matchContext.startsAt && patient.waitingListPreference) {
          const prefNorm = patient.waitingListPreference
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();
          const dt = DateTime.fromJSDate(matchContext.startsAt, {
            zone: matchContext.timezone || 'America/Sao_Paulo',
          });
          if (dt.isValid) {
            const weekdayTokens: Record<number, string[]> = {
              1: ['seg', 'segunda'],
              2: ['ter', 'terca'],
              3: ['qua', 'quarta'],
              4: ['qui', 'quinta'],
              5: ['sex', 'sexta'],
              6: ['sab', 'sabado'],
              7: ['dom', 'domingo'],
            };
            const dayTokens = weekdayTokens[dt.weekday] ?? [];
            if (dayTokens.some((tok) => prefNorm.includes(tok))) {
              score += 30;
            }
            const hour = dt.hour;
            if (
              (hour < 12 && prefNorm.includes('manha')) ||
              (hour >= 12 && hour < 18 && prefNorm.includes('tarde')) ||
              (hour >= 18 && prefNorm.includes('noite'))
            ) {
              score += 20;
            }
          }
        }
      }
      return {
        idx,
        score,
        suggestion: {
          id: patient.id,
          name: patient.name ?? 'Sem nome',
          socialName: patient.socialName ?? null,
          phone: patient.phone,
          preferredModality: patient.preferredModality ?? null,
          waitingListPreference: patient.waitingListPreference ?? null,
          whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
        },
      };
    });

    if (matchContext) {
      mapped.sort((a, b) => b.score - a.score || a.idx - b.idx);
    }

    return mapped.map((item) => item.suggestion);
  }

  async updateAppointmentStatus(
    professionalId: string,
    appointmentId: string,
    nextStatus: AppointmentStatus,
    now = new Date(),
    options?: { absenceBillingMode?: AbsenceBillingMode },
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
        const cancelTx = async (tx: any) => {
          if (typeof tx.$queryRaw === 'function') {
            await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointment.id}::uuid AND professional_id = ${professionalId}::uuid FOR UPDATE`;
          }
          let extraCancelData: Prisma.AppointmentUncheckedUpdateManyInput = {};
          if (appointment.patientPackageId) {
            const pkgService = new PackagesService(this.prisma);
            const wasConsumed =
              appointment.status === AppointmentStatus.COMPLETED ||
              (appointment.status === AppointmentStatus.NO_SHOW &&
                appointment.absenceBillingMode === 'billed');
            const wasExcused =
              appointment.status === AppointmentStatus.NO_SHOW &&
              appointment.absenceBillingMode === 'excused';
            const rev = await pkgService.revertForAppointment(tx, {
              professionalId,
              appointmentId: appointment.id,
              packageId: appointment.patientPackageId,
              revertConsume: wasConsumed,
              revertGrant: wasExcused,
              timezone: appointment.professional.timezone,
              now,
            });
            if (rev && (rev.refundedSession || rev.refundedCredit)) {
              extraCancelData = {
                paymentStatus: 'EXEMPT',
                paymentMethod: null,
                paidAt: null,
              };
            }
          }
          await tx.appointment.updateMany({
            where: { id: appointment.id, professionalId },
            data: {
              status: AppointmentStatus.CANCELLED,
              cancelledAt: new Date(),
              ...extraCancelData,
            },
          });
        };
        if (typeof (this.prisma as any).$transaction === 'function') {
          await (this.prisma as any).$transaction(cancelTx);
        } else {
          await cancelTx(this.prisma);
        }
      }

      const isFutureSession = appointment.startsAt.getTime() > now.getTime();
      const waitingListSuggestions =
        isFutureSession && typeof this.prisma.patient?.findMany === 'function'
          ? await this.listWaitingListPatients(professionalId, {
              modality: appointment.modality,
              startsAt: appointment.startsAt,
              timezone: appointment.professional.timezone,
            })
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

    let packageCredit: {
      packageId: string;
      name: string;
      usedSessions: number;
      totalSessions: number;
      remainingSessions: number;
      lowBalanceWarning: string | null;
    } | null = null;

    let extraUpdateData: Prisma.AppointmentUncheckedUpdateManyInput = {};
    let resolvedAbsenceMode: AbsenceBillingMode | null = null;
    const pkgService = new PackagesService(this.prisma);

    const runStatusTx = async (tx: any) => {
      if (typeof tx.$queryRaw === 'function') {
        await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${appointment.id}::uuid AND professional_id = ${professionalId}::uuid FOR UPDATE`;
      }

      const prevStatus = appointment.status;
      const prevAbsenceMode = appointment.absenceBillingMode ?? null;
      const prevWasConsumed =
        prevStatus === AppointmentStatus.COMPLETED ||
        (prevStatus === AppointmentStatus.NO_SHOW && prevAbsenceMode === 'billed');
      const prevWasExcused =
        prevStatus === AppointmentStatus.NO_SHOW && prevAbsenceMode === 'excused';

      const targetAbsenceMode =
        nextStatus === AppointmentStatus.NO_SHOW
          ? (options?.absenceBillingMode ??
              (appointment.professional.chargeNoShowByDefault ? 'billed' : 'excused'))
          : null;
      const nextWillConsume =
        nextStatus === AppointmentStatus.COMPLETED ||
        (nextStatus === AppointmentStatus.NO_SHOW && targetAbsenceMode === 'billed');
      const nextWillGrant =
        nextStatus === AppointmentStatus.NO_SHOW && targetAbsenceMode === 'excused';

      let localExtra: Prisma.AppointmentUncheckedUpdateManyInput = {};
      let localPkgCredit: typeof packageCredit = null;

      // Revert prior grant/consume when leaving that state
      if (appointment.patientPackageId) {
        if (prevWasExcused && !nextWillGrant) {
          await pkgService.revertForAppointment(tx, {
            professionalId,
            appointmentId: appointment.id,
            packageId: appointment.patientPackageId,
            revertConsume: false,
            revertGrant: true,
            timezone: appointment.professional.timezone,
            now,
          });
        }
        if (prevWasConsumed && !nextWillConsume) {
          const rev = await pkgService.revertForAppointment(tx, {
            professionalId,
            appointmentId: appointment.id,
            packageId: appointment.patientPackageId,
            revertConsume: true,
            revertGrant: false,
            timezone: appointment.professional.timezone,
            now,
          });
          if (rev && (rev.refundedSession || rev.refundedCredit)) {
            localExtra = {
              ...localExtra,
              paymentStatus: 'PENDING',
              paymentMethod: null,
              paidAt: null,
              paymentNotes: null,
            };
          }
        }
      }

      if (nextStatus === AppointmentStatus.NO_SHOW) {
        resolvedAbsenceMode = targetAbsenceMode;
        localExtra.absenceBillingMode = resolvedAbsenceMode;

        if (resolvedAbsenceMode === 'excused') {
          if (appointment.paymentStatus !== 'PAID' || localExtra.paymentStatus === 'PENDING') {
            localExtra = {
              ...localExtra,
              paymentStatus: 'EXEMPT',
              paymentMethod: null,
              paidAt: null,
              paymentNotes:
                appointment.paymentNotes || 'Falta isenta / reagendada.',
            };
          }
          if (appointment.patientPackageId) {
            await pkgService.grantReplacementCredit(tx, {
              professionalId,
              appointmentId: appointment.id,
              packageId: appointment.patientPackageId,
              note: 'Crédito de reposição por falta isenta / reagendada.',
            });
          }
        } else if (resolvedAbsenceMode === 'billed') {
          if (appointment.paymentStatus === 'EXEMPT') {
            localExtra = {
              ...localExtra,
              paymentStatus: 'PENDING',
              paymentNotes: null,
            };
          }
          if (appointment.priceCents === null || appointment.priceCents === undefined) {
            const apptDateIso = DateTime.fromJSDate(appointment.startsAt, {
              zone: appointment.professional.timezone,
            }).toISODate();
            const resolvedFee = resolveEffectiveSessionFeeCents(
              appointment.patient ?? null,
              appointment.professional.defaultSessionPriceCents,
              apptDateIso,
            );
            if (resolvedFee !== null) {
              localExtra.priceCents = resolvedFee;
            }
          }
          if (
            !prevWasConsumed &&
            appointment.patientId &&
            typeof tx.patientPackage?.findMany === 'function'
          ) {
            let consumed;
            try {
              consumed = await pkgService.consumeForAppointment(tx, {
                professionalId,
                patientId: appointment.patientId,
                appointmentId: appointment.id,
                preferredPackageId: appointment.patientPackageId ?? null,
                note: 'Sessão abatida por falta cobrada',
                timezone: appointment.professional.timezone,
                now,
                throwOnExpiredPreferred: Boolean(appointment.patientPackageId),
              });
            } catch (err: any) {
              if (err?.statusCode === 409) {
                throw new PanelError(err.message, 409);
              }
              throw err;
            }
            if (consumed) {
              localPkgCredit = consumed;
              localExtra = {
                ...localExtra,
                patientPackageId: consumed.packageId,
                ...(appointment.paymentStatus === 'PENDING' || localExtra.paymentStatus === 'PENDING'
                  ? {
                      paymentStatus: 'PAID',
                      paymentMethod: 'PACKAGE',
                      paidAt: now,
                      paymentNotes: `Pacote: ${consumed.name} (${consumed.usedSessions}/${consumed.totalSessions})`,
                    }
                  : {}),
              };
            }
          }
        }
      } else if (prevStatus === AppointmentStatus.NO_SHOW) {
        localExtra.absenceBillingMode = null;
      }

      if (
        nextStatus === AppointmentStatus.COMPLETED &&
        !prevWasConsumed &&
        appointment.patientId &&
        typeof tx.patientPackage?.findMany === 'function'
      ) {
        let consumed;
        try {
          consumed = await pkgService.consumeForAppointment(tx, {
            professionalId,
            patientId: appointment.patientId,
            appointmentId: appointment.id,
            preferredPackageId: appointment.patientPackageId ?? null,
            timezone: appointment.professional.timezone,
            now,
            throwOnExpiredPreferred: Boolean(appointment.patientPackageId),
          });
        } catch (err: any) {
          if (err?.statusCode === 409) {
            throw new PanelError(err.message, 409);
          }
          throw err;
        }
        if (consumed) {
          localExtra = {
            ...localExtra,
            patientPackageId: consumed.packageId,
            ...(appointment.paymentStatus === 'PENDING'
              ? {
                  paymentStatus: 'PAID',
                  paymentMethod: 'PACKAGE',
                  paidAt: now,
                  paymentNotes: `Pacote: ${consumed.name} (${consumed.usedSessions}/${consumed.totalSessions})`,
                }
              : {}),
          };
          localPkgCredit = consumed;
        }
      }

      try {
        await tx.appointment.updateMany({
          where: { id: appointment.id, professionalId },
          data: {
            status: nextStatus,
            ...(nextStatus === AppointmentStatus.CONFIRMED
              ? { cancelledAt: null }
              : {}),
            ...localExtra,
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

      extraUpdateData = localExtra;
      packageCredit = localPkgCredit;
    };

    if (typeof (this.prisma as any).$transaction === 'function') {
      await (this.prisma as any).$transaction(runStatusTx);
    } else {
      await runStatusTx(this.prisma);
    }

    const effectivePaymentStatus =
      typeof extraUpdateData.paymentStatus === 'string'
        ? extraUpdateData.paymentStatus
        : appointment.paymentStatus;

    return {
      id: appointment.id,
      status: nextStatus,
      paymentStatus: effectivePaymentStatus,
      absenceBillingMode:
        nextStatus === AppointmentStatus.NO_SHOW ? resolvedAbsenceMode : null,
      noShowCharged:
        nextStatus === AppointmentStatus.NO_SHOW
          ? resolvedAbsenceMode === 'billed'
          : undefined,
      packageCredit,
    };
  }

  async listPatients(
    professionalId: string,
    filters?:
      | string
      | {
          q?: string;
          status?: string;
          group?: string;
          waitingList?: boolean;
          needsReview?: boolean;
          includeFinance?: boolean;
          page?: number;
          pageSize?: number;
        },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const normalizedFilters =
      typeof filters === 'string' ? { q: filters } : (filters ?? {});
    const includeFinance = normalizedFilters.includeFinance !== false;
    const trimmed = normalizedFilters.q?.trim();
    const digitsOnly = trimmed ? trimmed.replace(/\D/g, '') : '';
    const pageSize = Math.max(
      1,
      Math.min(100, Math.floor(normalizedFilters.pageSize ?? 50)),
    );
    const page = Math.max(1, Math.floor(normalizedFilters.page ?? 1));
    const skip = (page - 1) * pageSize;

    const where: Prisma.PatientWhereInput = {
      professionalId,
      ...(normalizedFilters.status ? { status: normalizedFilters.status } : {}),
      ...(normalizedFilters.group ? { patientGroup: normalizedFilters.group } : {}),
      ...(normalizedFilters.waitingList !== undefined
        ? { waitingList: normalizedFilters.waitingList }
        : {}),
      ...(normalizedFilters.needsReview !== undefined
        ? { needsReview: normalizedFilters.needsReview }
        : {}),
    };

    if (trimmed && digitsOnly.length === 0) {
      where.OR = [
        { name: { contains: trimmed, mode: 'insensitive' } },
        { socialName: { contains: trimmed, mode: 'insensitive' } },
        { email: { contains: trimmed, mode: 'insensitive' } },
      ];
    }

    const includeAppointments = {
      appointments: {
        where: { professionalId },
        orderBy: { startsAt: 'desc' as const },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          status: true,
          paymentStatus: true,
          priceCents: true,
          patientPackageId: true,
        },
      },
    };

    let patients;
    let total: number;

    if (trimmed && digitsOnly.length > 0) {
      const allCandidates = await this.prisma.patient.findMany({
        where,
        include: includeAppointments,
        orderBy: { updatedAt: 'desc' },
      });
      const lowerTrimmed = trimmed.toLowerCase();
      const matched = allCandidates.filter((patient) => {
        const decryptedCpf = this.decryptClinicalNullable(
          patient.cpf,
          professionalId,
        );
        return (
          (patient.name ?? '').toLowerCase().includes(lowerTrimmed) ||
          (patient.socialName ?? '').toLowerCase().includes(lowerTrimmed) ||
          (patient.email ?? '').toLowerCase().includes(lowerTrimmed) ||
          (patient.phone ?? '').includes(digitsOnly) ||
          (patient.secondaryPhone ?? '').includes(digitsOnly) ||
          (decryptedCpf ?? '').includes(digitsOnly)
        );
      });
      total = matched.length;
      patients = matched.slice(skip, skip + pageSize);
    } else if (typeof this.prisma.patient.count === 'function') {
      const [counted, paged] = await Promise.all([
        this.prisma.patient.count({ where }),
        this.prisma.patient.findMany({
          where,
          include: includeAppointments,
          orderBy: { updatedAt: 'desc' },
          skip,
          take: pageSize,
        }),
      ]);
      total = counted;
      patients = paged;
    } else {
      const raw = await this.prisma.patient.findMany({
        where,
        include: includeAppointments,
        orderBy: { updatedAt: 'desc' },
        skip,
        take: pageSize,
      });
      total = raw.length;
      patients = raw.length > pageSize ? raw.slice(skip, skip + pageSize) : raw;
    }

    const activePackagesMap = new Map<
      string,
      {
        id: string;
        name: string;
        usedSessions: number;
        totalSessions: number;
        remainingSessions: number;
        status: string;
      }
    >();
    if (
      patients.length > 0 &&
      typeof this.prisma.patientPackage?.findMany === 'function'
    ) {
      const pkgs = await this.prisma.patientPackage.findMany({
        where: {
          professionalId,
          patientId: { in: patients.map((p) => p.id) },
          status: 'ACTIVE',
        },
        orderBy: { createdAt: 'asc' },
      });
      for (const pkg of pkgs) {
        if (pkg.usedSessions >= pkg.totalSessions) continue;
        if (!activePackagesMap.has(pkg.patientId)) {
          activePackagesMap.set(pkg.patientId, {
            id: pkg.id,
            name: pkg.name,
            usedSessions: pkg.usedSessions,
            totalSessions: pkg.totalSessions,
            remainingSessions: Math.max(0, pkg.totalSessions - pkg.usedSessions),
            status: pkg.status,
          });
        }
      }
    }

    const nowMs = Date.now();
    return {
      patients: patients.map((patient) => {
        const latest = patient.appointments[0];
        const sessionsCount = patient.appointments.filter(
          (a) => a.status !== AppointmentStatus.CANCELLED,
        ).length;
        const completedSessionsCount = patient.appointments.filter(
          (a) => a.status === AppointmentStatus.COMPLETED,
        ).length;
        let nextConfirmed: (typeof patient.appointments)[number] | null = null;
        let nextPending: (typeof patient.appointments)[number] | null = null;
        for (const appt of patient.appointments) {
          const ts = appt.startsAt instanceof Date ? appt.startsAt.getTime() : 0;
          if (ts < nowMs) continue;
          if (appt.status === AppointmentStatus.CONFIRMED) {
            if (!nextConfirmed || ts < nextConfirmed.startsAt.getTime()) {
              nextConfirmed = appt;
            }
          } else if (appt.status === AppointmentStatus.PENDING) {
            if (!nextPending || ts < nextPending.startsAt.getTime()) {
              nextPending = appt;
            }
          }
        }
        const nextAppt = nextConfirmed ?? nextPending;
        const activePkg = activePackagesMap.get(patient.id) ?? null;
        const effectiveFeeCents =
          patient.sessionFeeCents ??
          patient.customSessionPriceCents ??
          professional.defaultSessionPriceCents ??
          null;
        let pendingFinanceCount = 0;
        let pendingFinanceCents = 0;
        if (includeFinance) {
          for (const appt of patient.appointments) {
            if (
              appt.status !== AppointmentStatus.CANCELLED &&
              appt.status !== AppointmentStatus.PENDING &&
              appt.paymentStatus === 'PENDING' &&
              !appt.patientPackageId
            ) {
              pendingFinanceCount += 1;
              pendingFinanceCents += Number(appt.priceCents ?? 0);
            }
          }
        }
        const financeSummary = includeFinance
          ? {
              effectiveFeeCents,
              billingPlan: patient.billingPlan ?? 'PER_SESSION',
              pendingCount: pendingFinanceCount,
              pendingCents: pendingFinanceCents,
              activePackage: activePkg,
            }
          : null;
        return {
          id: patient.id,
          name: patient.name ?? 'Sem nome',
          socialName: patient.socialName ?? null,
          status: patient.status ?? 'ACTIVE',
          patientGroup: patient.patientGroup ?? 'ADULT',
          phone: patient.phone,
          secondaryPhone: patient.secondaryPhone ?? null,
          email: patient.email,
          cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
          financialResponsibleCpf: this.decryptClinicalNullable(
            patient.financialResponsibleCpf,
            professionalId,
          ),
          hasFinancialGuardian: Boolean(patient.hasFinancialGuardian),
          financialGuardianName: this.decryptClinicalNullable(
            patient.financialGuardianName ?? null,
            professionalId,
          ),
          financialGuardianCpf: this.decryptClinicalNullable(
            patient.financialGuardianCpf ?? null,
            professionalId,
          ),
          financialGuardianRelationship: this.decryptClinicalNullable(
            patient.financialGuardianRelationship ?? null,
            professionalId,
          ),
          rg: this.decryptClinicalNullable(patient.rg, professionalId),
          gender: patient.gender ?? null,
          birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
          tags: Array.isArray(patient.tags) ? patient.tags : [],
          billingPlan: patient.billingPlan ?? 'PER_SESSION',
          customSessionPriceCents: includeFinance
            ? (patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null)
            : null,
          sessionFeeCents: includeFinance
            ? (patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null)
            : null,
          feeUpdatedAt: patient.feeUpdatedAt
            ? patient.feeUpdatedAt.toISOString()
            : null,
          scheduledFeeCents: includeFinance ? (patient.scheduledFeeCents ?? null) : null,
          scheduledFeeEffectiveDate: patient.scheduledFeeEffectiveDate
            ? toDateOnlyIso(patient.scheduledFeeEffectiveDate)
            : null,
          feeAdjustmentDue: includeFinance ? isFeeAdjustmentDue(patient) : false,
          sendReminders: patient.sendReminders ?? true,
          notes: this.decryptClinicalNullable(patient.notes, professionalId),
          preferredModality: patient.preferredModality,
          waitingList: patient.waitingList ?? false,
          waitingListPreference: patient.waitingListPreference ?? null,
          needsReview: Boolean(patient.needsReview),
          activePackage: includeFinance ? activePkg : null,
          financeSummary,
          whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
          sessionsCount,
          completedSessionsCount,
          appointmentsCount: patient.appointments.length,
          nextAppointmentAt: nextAppt ? nextAppt.startsAt.toISOString() : null,
          nextAppointmentLabel: nextAppt
            ? formatDateTimePtBr(nextAppt.startsAt, professional.timezone)
            : null,
          nextAppointmentStatus: nextAppt?.status ?? null,
          lastAppointmentAt: latest ? latest.startsAt.toISOString() : null,
          lastAppointmentLabel: latest
            ? formatDateTimePtBr(latest.startsAt, professional.timezone)
            : null,
          lastAppointmentStatus: latest?.status ?? null,
        };
      }),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        hasNextPage: page * pageSize < total,
        hasPrevPage: page > 1,
      },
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

    const packages =
      typeof this.prisma.patientPackage?.findMany === 'function'
        ? await this.prisma.patientPackage.findMany({
            where: { professionalId, patientId: patient.id },
            orderBy: { createdAt: 'desc' },
          })
        : [];
    const serializedPackages = packages.map((pkg) =>
      this.serializePatientPackage(pkg),
    );
    const activePackage =
      serializedPackages.find(
        (pkg) => pkg.status === 'ACTIVE' && pkg.remainingSessions > 0,
      ) ?? null;

    const patientPriceLogs =
      typeof this.prisma.priceAdjustmentLog?.findMany === 'function'
        ? await this.prisma.priceAdjustmentLog
            .findMany({
              where: { professionalId, patientId: patient.id },
              orderBy: { createdAt: 'desc' },
              take: 30,
            })
            .catch(() => [])
        : [];
    const zone = professional.timezone || 'America/Sao_Paulo';
    const todayIso = DateTime.now().setZone(zone).toISODate()!;
    const currentPatientPriceCents =
      patient.sessionFeeCents ??
      patient.customSessionPriceCents ??
      professional.defaultSessionPriceCents ??
      null;
    const latestAppliedLog = patientPriceLogs.find((l) => l.status === 'APPLIED') ?? null;
    const activeScheduledLog =
      patientPriceLogs.find(
        (l) =>
          (l.status === 'SCHEDULED' || l.status === 'NOTIFIED') &&
          l.effectiveFrom > todayIso,
      ) ?? null;
    let lastAdjIso: string | null = latestAppliedLog?.effectiveFrom ?? null;
    let isEstimatedFromHistory = false;
    if (!lastAdjIso) {
      const oldestMatchingAppt = [...patient.appointments]
        .reverse()
        .find(
          (a) =>
            a.status !== AppointmentStatus.CANCELLED &&
            currentPatientPriceCents !== null &&
            a.priceCents === currentPatientPriceCents,
        );
      if (oldestMatchingAppt) {
        lastAdjIso = DateTime.fromJSDate(oldestMatchingAppt.startsAt, { zone }).toISODate();
        isEstimatedFromHistory = true;
      } else if (patient.feeUpdatedAt) {
        lastAdjIso = DateTime.fromJSDate(patient.feeUpdatedAt, { zone }).toISODate();
        isEstimatedFromHistory = true;
      } else if (patient.createdAt) {
        lastAdjIso = DateTime.fromJSDate(patient.createdAt, { zone }).toISODate();
        isEstimatedFromHistory = true;
      }
    }
    const nextSuggestedWindowIso = lastAdjIso
      ? DateTime.fromISO(lastAdjIso, { zone }).plus({ months: 12 }).toISODate()
      : null;

    const priceHistory = {
      currentPriceCents: currentPatientPriceCents,
      lastAdjustmentDateIso: lastAdjIso,
      isEstimatedFromHistory,
      nextSuggestedWindowIso,
      scheduledAdjustment: activeScheduledLog
        ? {
            id: activeScheduledLog.id,
            previousPriceCents: activeScheduledLog.previousPriceCents,
            newPriceCents: activeScheduledLog.newPriceCents,
            deltaBps: activeScheduledLog.deltaBps,
            basis: activeScheduledLog.basis,
            basisNote: activeScheduledLog.basisNote,
            status: activeScheduledLog.status,
            effectiveFrom: activeScheduledLog.effectiveFrom,
            notifiedAt: activeScheduledLog.notifiedAt
              ? activeScheduledLog.notifiedAt.toISOString()
              : null,
          }
        : null,
      logs: patientPriceLogs.map((l) => ({
        id: l.id,
        scope: l.scope,
        previousPriceCents: l.previousPriceCents,
        newPriceCents: l.newPriceCents,
        deltaBps: l.deltaBps,
        basis: l.basis,
        basisNote: l.basisNote,
        status: l.status,
        effectiveFrom: l.effectiveFrom,
        appliedAt: l.appliedAt ? l.appliedAt.toISOString() : null,
        notifiedAt: l.notifiedAt ? l.notifiedAt.toISOString() : null,
        updatedAppointmentsCount: l.updatedAppointmentsCount,
        createdAt: l.createdAt.toISOString(),
      })),
    };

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
        cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
        rg: this.decryptClinicalNullable(patient.rg, professionalId),
        gender: patient.gender ?? null,
        birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
        tags: Array.isArray(patient.tags) ? patient.tags : [],
        billingPlan: patient.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents:
          patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null,
        sessionFeeCents:
          patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null,
        feeUpdatedAt: patient.feeUpdatedAt
          ? patient.feeUpdatedAt.toISOString()
          : null,
        scheduledFeeCents: patient.scheduledFeeCents ?? null,
        scheduledFeeEffectiveDate: patient.scheduledFeeEffectiveDate
          ? toDateOnlyIso(patient.scheduledFeeEffectiveDate)
          : null,
        feeAdjustmentDue: isFeeAdjustmentDue(patient),
        sendReminders: patient.sendReminders ?? true,
        notes: this.decryptClinicalNullable(patient.notes, professionalId),
        preferredModality: patient.preferredModality,
        zipCode: patient.zipCode ?? null,
        street: patient.street ?? null,
        addressNumber: patient.addressNumber ?? null,
        addressComplement: patient.addressComplement ?? null,
        neighborhood: patient.neighborhood ?? null,
        city: patient.city ?? null,
        state: patient.state ?? null,
        guardianName: this.decryptClinicalNullable(
          patient.guardianName,
          professionalId,
        ),
        guardianRelationship: this.decryptClinicalNullable(
          patient.guardianRelationship,
          professionalId,
        ),
        guardianPhone: this.decryptClinicalNullable(
          patient.guardianPhone,
          professionalId,
        ),
        guardianCpf: this.decryptClinicalNullable(
          patient.guardianCpf,
          professionalId,
        ),
        financialResponsibleCpf: this.decryptClinicalNullable(
          patient.financialResponsibleCpf,
          professionalId,
        ),
        hasFinancialGuardian: Boolean(patient.hasFinancialGuardian),
        financialGuardianName: this.decryptClinicalNullable(
          patient.financialGuardianName ?? null,
          professionalId,
        ),
        financialGuardianCpf: this.decryptClinicalNullable(
          patient.financialGuardianCpf ?? null,
          professionalId,
        ),
        financialGuardianRelationship: this.decryptClinicalNullable(
          patient.financialGuardianRelationship ?? null,
          professionalId,
        ),
        financialResponsibleEmail: patient.financialResponsibleEmail ?? null,
        billingRecipient: this.getReceiptsService().resolvePatientBillingRecipient(
          patient,
          professionalId,
        ),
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
        needsReview: Boolean(patient.needsReview),
        activePackage,
        packages: serializedPackages,
        priceHistory,
        whatsappUrl: buildDirectWhatsAppUrl(patient.phone),
        createdAt: patient.createdAt.toISOString(),
      },
      priceHistory,
      issuedReceipts: await this.getReceiptsService()
        .listReceipts(professionalId, { patientId: patient.id })
        .catch(() => []),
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

    let financialResponsibleCpf: string | null | undefined;
    if (input.financialResponsibleCpf !== undefined) {
      const normalized = normalizeCpf(input.financialResponsibleCpf);
      if (normalized !== null && normalized.length !== 11) {
        throw new PanelError(
          'CPF do responsável financeiro inválido. Informe 11 dígitos.',
          400,
        );
      }
      financialResponsibleCpf = normalized;
    }

    let financialGuardianCpf: string | null | undefined;
    if (input.financialGuardianCpf !== undefined) {
      const normalized = normalizeCpf(input.financialGuardianCpf);
      if (normalized !== null && !isValidBrazilianCpf(normalized)) {
        throw new PanelError(
          'CPF do responsável financeiro inválido. Confira os 11 dígitos informados.',
          400,
        );
      }
      financialGuardianCpf = normalized;
    }

    let scheduledFeeEffectiveDate: Date | null | undefined;
    if (input.scheduledFeeEffectiveDate !== undefined) {
      if (
        input.scheduledFeeEffectiveDate === null ||
        input.scheduledFeeEffectiveDate.trim() === ''
      ) {
        scheduledFeeEffectiveDate = null;
      } else {
        if (!DateTime.fromISO(input.scheduledFeeEffectiveDate).isValid) {
          throw new PanelError('Data de vigência do reajuste inválida.', 400);
        }
        scheduledFeeEffectiveDate = dateOnlyIsoToUtcDate(
          input.scheduledFeeEffectiveDate,
        );
      }
    }

    const effectiveFeeInput =
      input.sessionFeeCents !== undefined
        ? input.sessionFeeCents
        : input.customSessionPriceCents;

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

    let financialResponsibleEmail: string | null | undefined;
    if (input.financialResponsibleEmail !== undefined) {
      financialResponsibleEmail =
        input.financialResponsibleEmail &&
        input.financialResponsibleEmail.trim().length > 0
          ? input.financialResponsibleEmail.trim().toLowerCase()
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
      financialResponsibleCpf,
      hasFinancialGuardian: input.hasFinancialGuardian,
      financialGuardianName: this.trimOrNull(input.financialGuardianName),
      financialGuardianCpf,
      financialGuardianRelationship: this.trimOrNull(
        input.financialGuardianRelationship,
      ),
      financialResponsibleEmail,
      sessionFeeCents: effectiveFeeInput,
      scheduledFeeCents: input.scheduledFeeCents,
      scheduledFeeEffectiveDate,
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
    if (extra.hasFinancialGuardian === true) {
      if (!extra.financialGuardianName) {
        throw new PanelError(
          'Informe o nome do responsável financeiro.',
          400,
        );
      }
      if (!extra.financialGuardianCpf || !isValidBrazilianCpf(extra.financialGuardianCpf)) {
        throw new PanelError(
          'Informe um CPF válido para o responsável financeiro.',
          400,
        );
      }
    }
    const now = new Date();
    const initialFeeCents = extra.sessionFeeCents ?? null;
    const syncedFinRespCpf =
      extra.hasFinancialGuardian === true
        ? extra.financialGuardianCpf ?? null
        : extra.financialResponsibleCpf ?? null;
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
        cpf: this.encryptClinicalNullable(extra.cpf, professionalId) ?? null,
        rg: this.encryptClinicalNullable(extra.rg, professionalId) ?? null,
        gender: extra.gender ?? null,
        birthDate: extra.birthDate ?? null,
        tags: extra.tags ?? [],
        billingPlan: extra.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents: initialFeeCents,
        sessionFeeCents: initialFeeCents,
        feeUpdatedAt: initialFeeCents !== null ? now : null,
        scheduledFeeCents: extra.scheduledFeeCents ?? null,
        scheduledFeeEffectiveDate:
          extra.scheduledFeeCents !== null && extra.scheduledFeeCents !== undefined
            ? extra.scheduledFeeEffectiveDate ?? null
            : null,
        sendReminders: extra.sendReminders ?? true,
        notes: this.encryptClinicalNullable(extra.notes, professionalId) ?? null,
        preferredModality: extra.preferredModality ?? null,
        zipCode: extra.zipCode ?? null,
        street: extra.street ?? null,
        addressNumber: extra.addressNumber ?? null,
        addressComplement: extra.addressComplement ?? null,
        neighborhood: extra.neighborhood ?? null,
        city: extra.city ?? null,
        state: extra.state ?? null,
        guardianName:
          this.encryptClinicalNullable(extra.guardianName, professionalId) ??
          null,
        guardianRelationship:
          this.encryptClinicalNullable(
            extra.guardianRelationship,
            professionalId,
          ) ?? null,
        guardianPhone:
          this.encryptClinicalNullable(extra.guardianPhone, professionalId) ??
          null,
        guardianCpf:
          this.encryptClinicalNullable(extra.guardianCpf, professionalId) ??
          null,
        financialResponsibleCpf:
          this.encryptClinicalNullable(syncedFinRespCpf, professionalId) ?? null,
        hasFinancialGuardian: Boolean(extra.hasFinancialGuardian),
        financialGuardianName:
          extra.hasFinancialGuardian === true
            ? this.encryptClinicalNullable(
                extra.financialGuardianName,
                professionalId,
              ) ?? null
            : null,
        financialGuardianCpf:
          extra.hasFinancialGuardian === true
            ? this.encryptClinicalNullable(
                extra.financialGuardianCpf,
                professionalId,
              ) ?? null
            : null,
        financialGuardianRelationship:
          extra.hasFinancialGuardian === true
            ? this.encryptClinicalNullable(
                extra.financialGuardianRelationship,
                professionalId,
              ) ?? null
            : null,
        financialResponsibleEmail:
          extra.hasFinancialGuardian === true
            ? extra.financialResponsibleEmail ?? null
            : null,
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
    const nextHasGuardian =
      extra.hasFinancialGuardian !== undefined
        ? extra.hasFinancialGuardian
        : Boolean(existing.hasFinancialGuardian);
    const mergedFinGuardianName =
      extra.financialGuardianName !== undefined
        ? extra.financialGuardianName
        : this.decryptClinicalNullable(
            existing.financialGuardianName ?? null,
            professionalId,
          );
    const mergedFinGuardianCpf =
      extra.financialGuardianCpf !== undefined
        ? extra.financialGuardianCpf
        : this.decryptClinicalNullable(
            existing.financialGuardianCpf ?? null,
            professionalId,
          );
    if (nextHasGuardian && extra.hasFinancialGuardian !== undefined) {
      if (!mergedFinGuardianName) {
        throw new PanelError(
          'Informe o nome do responsável financeiro.',
          400,
        );
      }
      if (!mergedFinGuardianCpf || !isValidBrazilianCpf(mergedFinGuardianCpf)) {
        throw new PanelError(
          'Informe um CPF válido para o responsável financeiro.',
          400,
        );
      }
    }
    const existingFee =
      existing.sessionFeeCents ?? existing.customSessionPriceCents ?? null;
    const feeUpdateData: {
      customSessionPriceCents?: number | null;
      sessionFeeCents?: number | null;
      feeUpdatedAt?: Date | null;
    } = {};
    if (extra.sessionFeeCents !== undefined) {
      feeUpdateData.customSessionPriceCents = extra.sessionFeeCents;
      feeUpdateData.sessionFeeCents = extra.sessionFeeCents;
      if (extra.sessionFeeCents === null) {
        feeUpdateData.feeUpdatedAt = null;
      } else if (extra.sessionFeeCents !== existingFee || !existing.feeUpdatedAt) {
        feeUpdateData.feeUpdatedAt = new Date();
      }
    }
    const scheduledFeeUpdateData: {
      scheduledFeeCents?: number | null;
      scheduledFeeEffectiveDate?: Date | null;
    } = {};
    if (extra.scheduledFeeCents !== undefined) {
      scheduledFeeUpdateData.scheduledFeeCents = extra.scheduledFeeCents;
      if (extra.scheduledFeeCents === null) {
        scheduledFeeUpdateData.scheduledFeeEffectiveDate = null;
      } else if (extra.scheduledFeeEffectiveDate !== undefined) {
        scheduledFeeUpdateData.scheduledFeeEffectiveDate =
          extra.scheduledFeeEffectiveDate;
      }
    } else if (extra.scheduledFeeEffectiveDate !== undefined) {
      scheduledFeeUpdateData.scheduledFeeEffectiveDate =
        extra.scheduledFeeEffectiveDate;
    }

    const finRespCpfToSave =
      extra.hasFinancialGuardian === false
        ? null
        : extra.financialGuardianCpf !== undefined
          ? extra.financialGuardianCpf
          : extra.financialResponsibleCpf;

    const nextNeedsReview =
      input.needsReview !== undefined
        ? input.needsReview
        : existing.needsReview
          ? false
          : undefined;

    await this.prisma.patient.update({
      where: { id: patientId, professionalId },
      data: {
        name: input.name !== undefined ? input.name.trim() : undefined,
        ...(nextNeedsReview !== undefined ? { needsReview: nextNeedsReview } : {}),
        phone: nextPhone,
        socialName: extra.socialName,
        status: extra.status,
        patientGroup: extra.patientGroup,
        secondaryPhone: extra.secondaryPhone,
        email: extra.email,
        cpf:
          extra.cpf !== undefined
            ? this.encryptClinicalNullable(extra.cpf, professionalId)
            : undefined,
        rg:
          extra.rg !== undefined
            ? this.encryptClinicalNullable(extra.rg, professionalId)
            : undefined,
        gender: extra.gender,
        birthDate: extra.birthDate,
        tags: extra.tags,
        billingPlan: extra.billingPlan,
        ...feeUpdateData,
        ...scheduledFeeUpdateData,
        sendReminders: extra.sendReminders,
        notes:
          extra.notes !== undefined
            ? this.encryptClinicalNullable(extra.notes, professionalId)
            : undefined,
        preferredModality: extra.preferredModality,
        zipCode: extra.zipCode,
        street: extra.street,
        addressNumber: extra.addressNumber,
        addressComplement: extra.addressComplement,
        neighborhood: extra.neighborhood,
        city: extra.city,
        state: extra.state,
        guardianName:
          extra.guardianName !== undefined
            ? this.encryptClinicalNullable(extra.guardianName, professionalId)
            : undefined,
        guardianRelationship:
          extra.guardianRelationship !== undefined
            ? this.encryptClinicalNullable(
                extra.guardianRelationship,
                professionalId,
              )
            : undefined,
        guardianPhone:
          extra.guardianPhone !== undefined
            ? this.encryptClinicalNullable(extra.guardianPhone, professionalId)
            : undefined,
        guardianCpf:
          extra.guardianCpf !== undefined
            ? this.encryptClinicalNullable(extra.guardianCpf, professionalId)
            : undefined,
        financialResponsibleCpf:
          finRespCpfToSave !== undefined
            ? this.encryptClinicalNullable(finRespCpfToSave, professionalId)
            : undefined,
        hasFinancialGuardian: extra.hasFinancialGuardian,
        financialGuardianName:
          extra.hasFinancialGuardian === false
            ? null
            : extra.financialGuardianName !== undefined
              ? this.encryptClinicalNullable(
                  extra.financialGuardianName,
                  professionalId,
                )
              : undefined,
        financialGuardianCpf:
          extra.hasFinancialGuardian === false
            ? null
            : extra.financialGuardianCpf !== undefined
              ? this.encryptClinicalNullable(
                  extra.financialGuardianCpf,
                  professionalId,
                )
              : undefined,
        financialGuardianRelationship:
          extra.hasFinancialGuardian === false
            ? null
            : extra.financialGuardianRelationship !== undefined
              ? this.encryptClinicalNullable(
                  extra.financialGuardianRelationship,
                  professionalId,
                )
              : undefined,
        financialResponsibleEmail:
          extra.hasFinancialGuardian === false
            ? null
            : extra.financialResponsibleEmail,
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
        status: {
          notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.PENDING],
        },
        startsAt: {
          gte: monthStart,
          lt: monthEnd,
        },
      },
      include: {
        patient: true,
        patientPackage: {
          select: {
            id: true,
            name: true,
            totalSessions: true,
            usedSessions: true,
            replacementCredits: true,
          },
        },
      },
      orderBy: { startsAt: 'asc' },
    });

    const monthPackages =
      typeof this.prisma.patientPackage?.findMany === 'function'
        ? await this.prisma.patientPackage.findMany({
            where: {
              professionalId,
              OR: [
                { paidAt: { gte: monthStart, lt: monthEnd } },
                { paidAt: null, createdAt: { gte: monthStart, lt: monthEnd } },
              ],
            },
            include: {
              patient: true,
            },
            orderBy: { createdAt: 'desc' },
          })
        : [];

    const receiptsDelegate = (this.prisma as unknown as {
      issuedReceipt?: {
        findMany?: (args: unknown) => Promise<any[]>;
      };
    }).issuedReceipt;
    const apptIdList = appointments.map((a) => a.id);
    const pkgIdList = monthPackages.map((p) => p.id);
    const relatedReceiptRows =
      typeof receiptsDelegate?.findMany === 'function' &&
      (apptIdList.length > 0 || pkgIdList.length > 0)
        ? await receiptsDelegate
            .findMany({
              where: {
                professionalId,
                status: 'ISSUED',
                OR: [
                  ...(apptIdList.length > 0
                    ? [{ appointmentId: { in: apptIdList } }]
                    : []),
                  ...(pkgIdList.length > 0
                    ? [{ patientPackageId: { in: pkgIdList } }]
                    : []),
                ],
              },
              orderBy: { issuedAt: 'desc' },
            })
            .catch(() => [])
        : [];

    const receiptByApptId = new Map<string, SerializedIssuedReceipt>();
    const receiptByPkgId = new Map<string, SerializedIssuedReceipt>();
    const receiptsSvc = this.getReceiptsService();
    for (const rRow of relatedReceiptRows) {
      const serializedRec = receiptsSvc.serializeReceipt(rRow, professionalId);
      if (rRow.appointmentId && !receiptByApptId.has(rRow.appointmentId)) {
        receiptByApptId.set(rRow.appointmentId, serializedRec);
      }
      if (rRow.patientPackageId && !receiptByPkgId.has(rRow.patientPackageId)) {
        receiptByPkgId.set(rRow.patientPackageId, serializedRec);
      }
    }

    let receivedCents = 0;
    let pendingCents = 0;
    let overdueCents = 0;

    for (const pkg of monthPackages) {
      if (pkg.status === 'CANCELLED') continue;
      if (pkg.paymentStatus === 'PAID') {
        receivedCents += Number(pkg.totalPriceCents ?? 0);
      } else if (pkg.paymentStatus === 'PENDING') {
        pendingCents += Number(pkg.totalPriceCents ?? 0);
      }
    }

    const allItems = appointments.map((appt) => {
      const apptDateIso = DateTime.fromJSDate(appt.startsAt, {
        zone: professional.timezone,
      }).toISODate();
      const isCoveredByPackage = Boolean(
        appt.patientPackageId || appt.paymentMethod === 'PACKAGE',
      );
      const effectivePrice = isCoveredByPackage
        ? 0
        : appt.priceCents ??
          resolveEffectiveSessionFeeCents(
            appt.patient,
            professional.defaultSessionPriceCents,
            apptDateIso,
          ) ??
          0;
      const isExcusedAbsence =
        appt.status === AppointmentStatus.NO_SHOW &&
        appt.absenceBillingMode === 'excused' &&
        appt.paymentStatus !== 'PAID';
      const paymentStatus = isExcusedAbsence
        ? 'EXEMPT'
        : isCoveredByPackage && appt.paymentStatus === 'PENDING'
          ? 'PAID'
          : appt.paymentStatus || 'PENDING';
      const hasDefinedPrice = effectivePrice > 0;
      const isOverdue =
        !isCoveredByPackage &&
        hasDefinedPrice &&
        paymentStatus === 'PENDING' &&
        (appt.status === AppointmentStatus.COMPLETED ||
          appt.endsAt.getTime() < now.getTime());

      if (!isCoveredByPackage) {
        if (paymentStatus === 'PAID') {
          receivedCents += effectivePrice;
        } else if (paymentStatus === 'PENDING') {
          pendingCents += effectivePrice;
          if (isOverdue) {
            overdueCents += effectivePrice;
          }
        }
      }

      const serialized = this.serializeAppointment(
        {
          ...appt,
          paymentStatus,
          priceCents: isCoveredByPackage
            ? appt.priceCents ?? null
            : appt.priceCents ?? (effectivePrice > 0 ? effectivePrice : null),
        },
        professional,
        {
          latestReceipt: receiptByApptId.get(appt.id) ?? null,
        },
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

    const serializedMonthPackages = monthPackages
      .filter((pkg) => pkg.status !== 'CANCELLED')
      .map((pkg: any) => ({
        ...this.serializePatientPackage(pkg),
        patientName: pkg.patient?.name || 'Paciente',
        billingRecipient: receiptsSvc.resolvePatientBillingRecipient(
          pkg.patient,
          professionalId,
        ),
        latestReceipt: receiptByPkgId.get(pkg.id) ?? null,
      }));

    return {
      month: monthDt.toFormat('yyyy-MM'),
      monthLabel: `${MONTH_FULL_PT_BR[monthDt.month] ?? ''} de ${monthDt.year}`,
      summary: {
        receivedCents,
        pendingCents,
        overdueCents,
      },
      items: filteredItems,
      packages: serializedMonthPackages,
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
    if (appointment.status === AppointmentStatus.PENDING) {
      throw new PanelError('Aprove o pedido antes de gerar cobrança via Pix.', 400);
    }
    if (!appointment.patient) {
      throw new PanelError('Aprove o pedido e vincule um paciente antes de gerar cobrança.', 400);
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
      patient.sessionFeeCents ??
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
      professional.pixRecipientName?.trim() ||
      resolveProfessionalDisplayName(professional);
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
    const billingRecipient = this.getReceiptsService().resolvePatientBillingRecipient(
      ctx.patient,
      professionalId,
    );
    const patientName = ctx.patient.name ?? 'Paciente';
    const waText = `Olá, ${billingRecipient.recipientName}! Segue a cobrança via Pix referente à sessão de ${patientName} em ${dateLabel} às ${timeLabel} no valor de ${ctx.amountFormatted}.\n\nPix Copia e Cola:\n${ctx.brCode}`;

    return {
      brCode: ctx.brCode,
      qrCodeDataUrl,
      amountCents: ctx.amountCents,
      amountFormatted: ctx.amountFormatted,
      whatsappUrl: buildPatientWhatsAppUrl(ctx.patient.phone, waText),
      patientEmail: billingRecipient.recipientEmail,
      recipientEmail: billingRecipient.recipientEmail,
      recipientName: billingRecipient.recipientName,
      billingRecipient,
    };
  }

  async sendAppointmentPixEmail(
    professionalId: string,
    appointmentId: string,
    overrideEmail?: string | null,
  ) {
    const ctx = await this.buildAppointmentPixPayload(
      professionalId,
      appointmentId,
    );
    const billingRecipient = this.getReceiptsService().resolvePatientBillingRecipient(
      ctx.patient,
      professionalId,
    );
    const recipientEmail =
      overrideEmail?.trim() || billingRecipient.recipientEmail;
    if (!recipientEmail) {
      throw new PanelError(
        'Este paciente/responsável não possui e-mail cadastrado para receber a cobrança.',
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
        professionalName: resolveProfessionalDisplayName(ctx.professional),
        professionalCrp: ctx.professional.crp,
        professionalEmail: resolveProfessionalPatientReplyTo(ctx.professional),
        patientName: billingRecipient.recipientName,
        patientEmail: recipientEmail,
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
      to: recipientEmail,
      recipientName: billingRecipient.recipientName,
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
      sendReceiptEmail?: boolean;
      recipientEmail?: string | null;
      cidCode?: string | null;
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
    if (appointment.status === AppointmentStatus.PENDING) {
      throw new PanelError('Aprove o pedido antes de registrar o pagamento.', 400);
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
      appointment.patient?.sessionFeeCents ??
      appointment.patient?.customSessionPriceCents ??
      appointment.professional.defaultSessionPriceCents ??
      null;

    if (!effectivePrice || effectivePrice <= 0) {
      throw new PanelError(
        'Defina um valor maior que zero antes de registrar o pagamento.',
        400,
      );
    }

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

    let issuedReceipt: SerializedIssuedReceipt | null = null;
    let receiptEmailResult: {
      queued: boolean;
      sent: boolean;
      to: string;
      receiptNumber: string;
      error?: string;
    } | null = null;

    if (input.sendReceiptEmail) {
      try {
        const issued = await this.getReceiptsService().issueOrReuseAppointmentReceipt(
          professionalId,
          updated.id,
          { cidCode: input.cidCode ?? null },
        );
        issuedReceipt = issued.receipt;
        receiptEmailResult = await this.getReceiptsService().enqueueReceiptPdfEmail(
          professionalId,
          issued.receipt.id,
          { recipientEmail: input.recipientEmail ?? null },
        );
      } catch (err) {
        this.wrapReceiptError(err);
      }
    }

    return {
      appointment: this.serializeAppointment(updated, appointment.professional, {
        ...(issuedReceipt ? { latestReceipt: issuedReceipt } : {}),
      }),
      ...(issuedReceipt ? { receipt: issuedReceipt } : {}),
      ...(receiptEmailResult
        ? {
            receiptEmail: receiptEmailResult,
          }
        : {}),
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

  async updateAppointmentPrice(
    professionalId: string,
    appointmentId: string,
    priceCents: number,
  ) {
    if (!Number.isInteger(priceCents) || priceCents <= 0 || priceCents > 10_000_000) {
      throw new PanelError('Informe um valor válido maior que zero.', 400);
    }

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
      throw new PanelError(
        'Não é possível definir valor para uma consulta cancelada.',
        400,
      );
    }
    if (appointment.status === AppointmentStatus.PENDING) {
      throw new PanelError(
        'Aprove o pedido antes de definir o valor no financeiro.',
        400,
      );
    }
    if (
      appointment.patientPackageId ||
      appointment.paymentMethod === 'PACKAGE'
    ) {
      throw new PanelError(
        'Sessões vinculadas a pacote utilizam o valor do pacote e não podem ter o valor alterado individualmente.',
        409,
      );
    }

    const updated = await this.prisma.appointment.update({
      where: { id: appointment.id, professionalId },
      data: {
        priceCents,
      },
      include: {
        patient: true,
      },
    });

    return {
      appointment: this.serializeAppointment(updated, appointment.professional),
    };
  }

  async getAppointmentReceipt(
    professionalId: string,
    appointmentId: string,
    cidCode?: string | null,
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
    if (
      appointment.status === AppointmentStatus.CANCELLED ||
      appointment.status === AppointmentStatus.PENDING
    ) {
      throw new PanelError(
        'Não é possível emitir recibo para esta consulta.',
        400,
      );
    }
    if (
      appointment.patientPackageId ||
      appointment.paymentMethod === 'PACKAGE'
    ) {
      throw new PanelError(
        'Sessões vinculadas a pacote devem usar o recibo do pacote.',
        409,
      );
    }
    if (appointment.paymentStatus !== 'PAID') {
      throw new PanelError(
        'Registre o pagamento antes de emitir o recibo.',
        409,
      );
    }
    const amountCents = appointment.priceCents ?? 0;
    if (!amountCents || amountCents <= 0) {
      throw new PanelError(
        'Defina um valor maior que zero para esta consulta antes de emitir o recibo.',
        400,
      );
    }

    const hasIssuedReceiptTable =
      typeof (this.prisma as unknown as { issuedReceipt?: { findFirst?: unknown } })
        .issuedReceipt?.findFirst === 'function';
    let receipt: SerializedIssuedReceipt | null = null;
    let billingRecipient: BillingRecipientInfo | null = null;
    if (hasIssuedReceiptTable && appointment.patientId) {
      try {
        const issued = await this.getReceiptsService().issueOrReuseAppointmentReceipt(
          professionalId,
          appointment.id,
          ...(cidCode !== undefined ? [{ cidCode }] : []),
        );
        receipt = issued.receipt;
        billingRecipient = issued.billingRecipient;
      } catch (err) {
        this.wrapReceiptError(err);
      }
    } else {
      billingRecipient = this.getReceiptsService().resolvePatientBillingRecipient(
        appointment.patient,
        professionalId,
      );
    }

    return {
      appointment: this.serializeAppointment(
        appointment,
        appointment.professional,
        { latestReceipt: receipt },
      ),
      amountCents,
      amountFormatted: formatBrlCents(amountCents),
      issuedAt: receipt?.issuedAt ?? new Date().toISOString(),
      receipt,
      billingRecipient,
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
                sanitizeClinicalNullable(input.anamnesisNotes),
                professionalId,
              ),
            }
          : {}),
        ...(input.clinicalHistory !== undefined
          ? {
              clinicalHistory: this.encryptClinicalNullable(
                sanitizeClinicalNullable(input.clinicalHistory),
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
      nextSessionFocusCiphertext?: string | null;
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
      title: this.decryptClinicalNullable(evo.title, professionalId),
      content: this.decryptClinicalRequired(evo.content, professionalId),
      nextSessionFocus: this.decryptClinicalNullable(
        evo.nextSessionFocusCiphertext ?? null,
        professionalId,
      ),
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
      nextSessionFocus?: string | null;
    },
  ) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const content = sanitizeClinicalHtml(input.content);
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

    const nextFocusTrimmed = input.nextSessionFocus?.trim() || '';
    const nextFocusLimited = nextFocusTrimmed ? nextFocusTrimmed.slice(0, 500) : null;

    const created = await this.prisma.clinicalEvolution.create({
      data: {
        professionalId,
        patientId: patient.id,
        appointmentId: linkedAppointmentId,
        sessionDate: dateOnlyIsoToUtcDate(input.sessionDate),
        title: this.encryptClinicalNullable(input.title, professionalId) ?? null,
        content: this.encryptClinicalRequired(content, professionalId),
        nextSessionFocusCiphertext: nextFocusLimited
          ? (this.encryptClinicalNullable(nextFocusLimited, professionalId) ?? null)
          : null,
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
      nextSessionFocus?: string | null;
    },
  ) {
    const existing = await this.prisma.clinicalEvolution.findFirst({
      where: { id: evolutionId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Evolução clínica não encontrada.', 404);
    }

    const sanitizedContent =
      input.content !== undefined
        ? sanitizeClinicalHtml(input.content)
        : undefined;
    if (sanitizedContent !== undefined && sanitizedContent.length === 0) {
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
          ? {
              title: this.encryptClinicalNullable(input.title, professionalId),
            }
          : {}),
        ...(sanitizedContent !== undefined
          ? {
              content: this.encryptClinicalRequired(
                sanitizedContent,
                professionalId,
              ),
            }
          : {}),
        ...(input.nextSessionFocus !== undefined
          ? {
              nextSessionFocusCiphertext: (() => {
                const nf = input.nextSessionFocus?.trim() || '';
                return nf
                  ? (this.encryptClinicalNullable(nf.slice(0, 500), professionalId) ?? null)
                  : null;
              })(),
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
    const existingRows =
      typeof this.prisma.documentTemplate.findMany === 'function'
        ? await this.prisma.documentTemplate.findMany({
            where: { professionalId },
            select: { category: true },
          })
        : [];
    const existingCategories = new Set(existingRows.map((r) => r.category));
    const missing = DEFAULT_CFP_DOCUMENT_TEMPLATES.filter(
      (tpl) => !existingCategories.has(tpl.category),
    );
    if (missing.length === 0) return;

    await this.prisma.documentTemplate.createMany({
      data: missing.map((tpl) => ({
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
    const body = sanitizeClinicalHtml(input.body);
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
    const sanitizedBody =
      input.body !== undefined ? sanitizeClinicalHtml(input.body) : undefined;
    if (sanitizedBody !== undefined && sanitizedBody.length === 0) {
      throw new PanelError('O corpo do modelo não pode ficar vazio.', 400);
    }

    const updated = await this.prisma.documentTemplate.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.category !== undefined
          ? { category: this.normalizeDocumentCategory(input.category) }
          : {}),
        ...(sanitizedBody !== undefined ? { body: sanitizedBody } : {}),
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
      appointmentId?: string | null;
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

    let sessionStartsAt: Date | null = null;
    if (input.appointmentId && typeof this.prisma.appointment?.findFirst === 'function') {
      const refAppt = await this.prisma.appointment.findFirst({
        where: {
          id: input.appointmentId,
          professionalId,
          patientId: patient.id,
        },
        select: { startsAt: true },
      });
      if (refAppt?.startsAt) {
        sessionStartsAt = refAppt.startsAt;
      }
    }

    const renderedContent = sanitizeClinicalHtml(
      renderDocumentVariables(rawBody, {
        patientName: patient.name ?? 'Paciente',
        patientCpf: this.decryptClinicalNullable(patient.cpf, professionalId),
        patientBirthDate: patient.birthDate,
        professionalName: resolveProfessionalDisplayName(professional),
        professionalCrp: professional.crp,
        professionalAddress: professional.clinicAddress ?? null,
        sessionStartsAt,
        timezone: professional.timezone,
      }),
    );
    if (!renderedContent) {
      throw new PanelError('Informe o conteúdo do documento antes de emitir.', 400);
    }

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

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      appointments,
      professional.timezone,
    );

    const serializedAppointments = appointments.map((appt) =>
      this.serializeAppointment(
        {
          ...appt,
          patient,
        },
        professional,
        { hasEvolution: evolutionSet.has(appt.id) },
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
        name: resolveProfessionalDisplayName(professional),
        crp: professional.crp ?? null,
        email: resolveProfessionalPublicEmail(professional),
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
        cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
        financialResponsibleCpf: this.decryptClinicalNullable(
          patient.financialResponsibleCpf,
          professionalId,
        ),
        hasFinancialGuardian: Boolean(patient.hasFinancialGuardian),
        financialGuardianName: this.decryptClinicalNullable(
          patient.financialGuardianName ?? null,
          professionalId,
        ),
        financialGuardianCpf: this.decryptClinicalNullable(
          patient.financialGuardianCpf ?? null,
          professionalId,
        ),
        financialGuardianRelationship: this.decryptClinicalNullable(
          patient.financialGuardianRelationship ?? null,
          professionalId,
        ),
        rg: this.decryptClinicalNullable(patient.rg, professionalId),
        gender: patient.gender ?? null,
        birthDate: patient.birthDate ? toDateOnlyIso(patient.birthDate) : null,
        tags: Array.isArray(patient.tags) ? patient.tags : [],
        billingPlan: patient.billingPlan ?? 'PER_SESSION',
        customSessionPriceCents:
          patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null,
        sessionFeeCents:
          patient.sessionFeeCents ?? patient.customSessionPriceCents ?? null,
        feeUpdatedAt: patient.feeUpdatedAt
          ? patient.feeUpdatedAt.toISOString()
          : null,
        scheduledFeeCents: patient.scheduledFeeCents ?? null,
        scheduledFeeEffectiveDate: patient.scheduledFeeEffectiveDate
          ? toDateOnlyIso(patient.scheduledFeeEffectiveDate)
          : null,
        feeAdjustmentDue: isFeeAdjustmentDue(patient),
        sendReminders: patient.sendReminders ?? true,
        notes: this.decryptClinicalNullable(patient.notes, professionalId),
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
          name: this.decryptClinicalNullable(patient.guardianName, professionalId),
          relationship: this.decryptClinicalNullable(
            patient.guardianRelationship,
            professionalId,
          ),
          phone: this.decryptClinicalNullable(patient.guardianPhone, professionalId),
          cpf: this.decryptClinicalNullable(patient.guardianCpf, professionalId),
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

  private resolveAgendaItemWindow(
    timezone: string,
    input: {
      date?: string;
      startTime?: string;
      endTime?: string;
      startAt?: string;
      endAt?: string;
      allDay?: boolean;
    },
    fallback?: { startAt: Date; endAt: Date; allDay: boolean },
  ): { startAt: Date; endAt: Date; allDay: boolean } {
    const allDay = input.allDay ?? fallback?.allDay ?? false;

    if (allDay) {
      let startDayDt: DateTime | null = null;
      if (input.date) {
        startDayDt = DateTime.fromISO(input.date, { zone: timezone }).startOf('day');
      } else if (input.startAt) {
        startDayDt = DateTime.fromISO(input.startAt, { zone: timezone }).startOf('day');
      } else if (fallback) {
        startDayDt = DateTime.fromJSDate(fallback.startAt, { zone: timezone }).startOf('day');
      }

      if (!startDayDt || !startDayDt.isValid) {
        throw new PanelError('Data inicial inválida para o compromisso.', 400);
      }

      let endExclusiveDt = startDayDt.plus({ days: 1 });
      if (input.endAt) {
        const parsedEnd = DateTime.fromISO(input.endAt, { zone: timezone });
        if (!parsedEnd.isValid) {
          throw new PanelError('Data final inválida para o compromisso.', 400);
        }
        const candidateEnd = parsedEnd.startOf('day').plus({ days: 1 });
        if (candidateEnd > endExclusiveDt) {
          endExclusiveDt = candidateEnd;
        }
      }

      return {
        startAt: startDayDt.toJSDate(),
        endAt: endExclusiveDt.toJSDate(),
        allDay: true,
      };
    }

    let startDt: DateTime | null = null;
    let endDt: DateTime | null = null;

    if (input.startAt) {
      startDt = DateTime.fromISO(input.startAt, { zone: timezone });
    } else if (input.date && input.startTime) {
      startDt = parseLocalDateTime(input.date, input.startTime, timezone);
    } else if (fallback) {
      if (input.startTime) {
        const baseDate =
          input.date ??
          DateTime.fromJSDate(fallback.startAt, { zone: timezone }).toISODate()!;
        startDt = parseLocalDateTime(baseDate, input.startTime, timezone);
      } else if (input.date) {
        const origTime = formatTimePtBr(fallback.startAt, timezone);
        startDt = parseLocalDateTime(input.date, origTime, timezone);
      } else {
        startDt = DateTime.fromJSDate(fallback.startAt, { zone: timezone });
      }
    }

    if (input.endAt) {
      endDt = DateTime.fromISO(input.endAt, { zone: timezone });
    } else if ((input.date || fallback) && input.endTime) {
      const baseDate =
        input.date ??
        DateTime.fromJSDate(fallback!.endAt, { zone: timezone }).toISODate()!;
      endDt = parseLocalDateTime(baseDate, input.endTime, timezone);
    } else if (fallback) {
      const durationMs = fallback.endAt.getTime() - fallback.startAt.getTime();
      endDt = startDt
        ? startDt.plus({ milliseconds: Math.max(60_000, durationMs) })
        : DateTime.fromJSDate(fallback.endAt, { zone: timezone });
    }

    if (!startDt || !startDt.isValid || !endDt || !endDt.isValid) {
      throw new PanelError('Informe data e horários válidos para o compromisso.', 400);
    }

    if (endDt.toMillis() <= startDt.toMillis()) {
      throw new PanelError(
        'O horário de término deve ser maior que o horário de início.',
        400,
      );
    }

    return {
      startAt: startDt.toJSDate(),
      endAt: endDt.toJSDate(),
      allDay: false,
    };
  }

  async listAgendaItems(
    professionalId: string,
    filters: {
      from?: string;
      to?: string;
      category?: AgendaItemCategory;
      completed?: boolean;
    } = {},
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const where: Prisma.AgendaItemWhereInput = {
      professionalId,
    };

    if (filters.category) {
      where.category = filters.category;
    }
    if (typeof filters.completed === 'boolean') {
      where.completed = filters.completed;
    }

    if (filters.from || filters.to) {
      if (filters.from) {
        const fromDt = DateTime.fromISO(filters.from, {
          zone: professional.timezone,
        }).startOf('day');
        if (!fromDt.isValid) {
          throw new PanelError('Data inicial inválida.', 400);
        }
        where.endAt = { gt: fromDt.toJSDate() };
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
        where.startAt = { lt: toDt.toJSDate() };
      }
    }

    const items = await this.prisma.agendaItem.findMany({
      where,
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
      orderBy: [{ startAt: 'asc' }, { createdAt: 'asc' }],
      take: 500,
    });

    return {
      timezone: professional.timezone,
      items: items.map((item) =>
        this.serializeAgendaItem(item, professional.timezone, professionalId),
      ),
    };
  }

  async createAgendaItem(professionalId: string, input: AgendaItemInput) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const title = input.title.trim();
    if (!title) {
      throw new PanelError('Informe o título da tarefa ou compromisso.', 400);
    }

    const { startAt, endAt, allDay } = this.resolveAgendaItemWindow(
      professional.timezone,
      input,
    );

    let linkedPatientId: string | null = null;
    if (input.patientId) {
      const patient = await this.prisma.patient.findFirst({
        where: { id: input.patientId, professionalId },
        select: { id: true },
      });
      if (!patient) {
        throw new PanelError('Paciente vinculado não encontrado.', 404);
      }
      linkedPatientId = patient.id;
    }

    const normalizedNotes = this.trimOrNull(input.notes) ?? null;
    const encryptedNotes =
      normalizedNotes !== null
        ? (this.encryptClinicalNullable(normalizedNotes, professionalId) ?? null)
        : null;

    const created = await this.prisma.agendaItem.create({
      data: {
        professionalId,
        title,
        category: input.category ?? AgendaItemCategory.PERSONAL,
        startAt,
        endAt,
        allDay,
        blocksAvailability: Boolean(input.blocksAvailability),
        completed: Boolean(input.completed),
        patientId: linkedPatientId,
        notes: encryptedNotes,
      },
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
    });

    return {
      item: this.serializeAgendaItem(
        created,
        professional.timezone,
        professionalId,
      ),
    };
  }

  async updateAgendaItem(
    professionalId: string,
    itemId: string,
    input: UpdateAgendaItemInput,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const existing = await this.prisma.agendaItem.findFirst({
      where: { id: itemId, professionalId },
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
    });

    if (!existing) {
      throw new PanelError('Tarefa ou compromisso não encontrado.', 404);
    }

    let nextTitle = existing.title;
    if (input.title !== undefined) {
      const trimmed = input.title.trim();
      if (!trimmed) {
        throw new PanelError('O título não pode ficar em branco.', 400);
      }
      nextTitle = trimmed;
    }

    const hasWindowChange =
      input.date !== undefined ||
      input.startTime !== undefined ||
      input.endTime !== undefined ||
      input.startAt !== undefined ||
      input.endAt !== undefined ||
      input.allDay !== undefined;

    const nextWindow = hasWindowChange
      ? this.resolveAgendaItemWindow(professional.timezone, input, {
          startAt: existing.startAt,
          endAt: existing.endAt,
          allDay: existing.allDay,
        })
      : {
          startAt: existing.startAt,
          endAt: existing.endAt,
          allDay: existing.allDay,
        };

    let nextPatientId: string | null | undefined = undefined;
    if (input.patientId !== undefined) {
      if (input.patientId === null || input.patientId === '') {
        nextPatientId = null;
      } else {
        const patient = await this.prisma.patient.findFirst({
          where: { id: input.patientId, professionalId },
          select: { id: true },
        });
        if (!patient) {
          throw new PanelError('Paciente vinculado não encontrado.', 404);
        }
        nextPatientId = patient.id;
      }
    }

    let nextNotes: string | null | undefined = undefined;
    if (input.notes !== undefined) {
      const trimmedNotes = this.trimOrNull(input.notes) ?? null;
      nextNotes =
        trimmedNotes !== null
          ? (this.encryptClinicalNullable(trimmedNotes, professionalId) ?? null)
          : null;
    }

    const updated = await this.prisma.agendaItem.update({
      where: {
        id: existing.id,
        professionalId,
      },
      data: {
        title: nextTitle,
        ...(input.category !== undefined ? { category: input.category } : {}),
        startAt: nextWindow.startAt,
        endAt: nextWindow.endAt,
        allDay: nextWindow.allDay,
        ...(input.blocksAvailability !== undefined
          ? { blocksAvailability: input.blocksAvailability }
          : {}),
        ...(input.completed !== undefined ? { completed: input.completed } : {}),
        ...(nextPatientId !== undefined ? { patientId: nextPatientId } : {}),
        ...(nextNotes !== undefined ? { notes: nextNotes } : {}),
      },
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
    });

    return {
      item: this.serializeAgendaItem(
        updated,
        professional.timezone,
        professionalId,
      ),
    };
  }

  async toggleAgendaItemCompleted(
    professionalId: string,
    itemId: string,
    completed?: boolean,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const existing = await this.prisma.agendaItem.findFirst({
      where: { id: itemId, professionalId },
    });

    if (!existing) {
      throw new PanelError('Tarefa ou compromisso não encontrado.', 404);
    }

    const updated = await this.prisma.agendaItem.update({
      where: { id: existing.id, professionalId },
      data: {
        completed: completed ?? !existing.completed,
      },
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
    });

    return {
      item: this.serializeAgendaItem(
        updated,
        professional.timezone,
        professionalId,
      ),
    };
  }

  async deleteAgendaItem(professionalId: string, itemId: string) {
    await this.findProfessionalOrThrow(professionalId);
    const existing = await this.prisma.agendaItem.findFirst({
      where: { id: itemId, professionalId },
      select: { id: true },
    });

    if (!existing) {
      throw new PanelError('Tarefa ou compromisso não encontrado.', 404);
    }

    await this.prisma.agendaItem.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  async blockAvailabilityRange(
    professionalId: string,
    input: BlockAvailabilityRangeInput,
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const startDt = DateTime.fromISO(input.startDate, {
      zone: professional.timezone,
    }).startOf('day');
    const endDt = DateTime.fromISO(input.endDate, {
      zone: professional.timezone,
    }).startOf('day');

    if (!startDt.isValid || !endDt.isValid) {
      throw new PanelError('Datas inválidas para bloqueio de período.', 400);
    }

    if (endDt < startDt) {
      throw new PanelError(
        'A data final deve ser igual ou posterior à data inicial.',
        400,
      );
    }

    const totalDays = Math.round(endDt.diff(startDt, 'days').days) + 1;
    if (totalDays > 366) {
      throw new PanelError(
        'O bloqueio de período não pode ultrapassar 366 dias.',
        400,
      );
    }

    const blockedDates: string[] = [];
    for (let i = 0; i < totalDays; i += 1) {
      blockedDates.push(startDt.plus({ days: i }).toISODate()!);
    }

    const rangeStart = startDt.toJSDate();
    const rangeEndExclusive = endDt.plus({ days: 1 }).toJSDate();

    const impactedRaw = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        status: {
          in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
        },
        endsAt: { gt: rangeStart },
        startsAt: { lt: rangeEndExclusive },
      },
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    const impactedAppointments = impactedRaw.map((appt) =>
      this.serializeAppointment(appt, professional),
    );

    if (impactedAppointments.length > 0 && !input.confirmWithAppointments) {
      return {
        applied: false,
        requiresConfirmation: true,
        startDate: input.startDate,
        endDate: input.endDate,
        totalDays,
        impactedCount: impactedAppointments.length,
        impactedAppointments,
        blockedDates: [] as string[],
      };
    }

    const reason = this.trimOrNull(input.reason) ?? null;
    const startDateOnly = dateOnlyIsoToUtcDate(input.startDate);
    const endDateOnly = dateOnlyIsoToUtcDate(input.endDate);

    await this.prisma.$transaction(async (tx) => {
      await tx.availabilityOverride.deleteMany({
        where: {
          professionalId,
          date: {
            gte: startDateOnly,
            lte: endDateOnly,
          },
        },
      });

      await tx.availabilityOverride.createMany({
        data: blockedDates.map((dateIso) => ({
          professionalId,
          date: dateOnlyIsoToUtcDate(dateIso),
          type: AvailabilityOverrideType.BLOCK,
          startTime: null,
          endTime: null,
          reason,
        })),
      });
    });

    return {
      applied: true,
      requiresConfirmation: false,
      startDate: input.startDate,
      endDate: input.endDate,
      blockedDaysCount: blockedDates.length,
      blockedDates,
      impactedCount: impactedAppointments.length,
      impactedAppointments,
    };
  }

  async getAnnualCalendarSummary(
    professionalId: string,
    year?: number,
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const targetYear =
      year ?? DateTime.fromJSDate(now, { zone }).year;

    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new PanelError('Ano inválido para resumo anual.', 400);
    }

    const rangeStartDt = DateTime.fromObject(
      { year: targetYear - 1, month: 11, day: 1 },
      { zone },
    ).startOf('day');
    const rangeEndExclusiveDt = DateTime.fromObject(
      { year: targetYear + 1, month: 2, day: 1 },
      { zone },
    )
      .plus({ months: 1 })
      .startOf('day');
    const rangeEndInclusiveDt = rangeEndExclusiveDt.minus({ days: 1 });

    const startDateIso = rangeStartDt.toISODate()!;
    const endDateIso = rangeEndInclusiveDt.toISODate()!;
    const startDateOnly = dateOnlyIsoToUtcDate(startDateIso);
    const endDateOnly = dateOnlyIsoToUtcDate(endDateIso);

    const agendaRepo = (
      this.prisma as unknown as {
        agendaItem?: {
          findMany?: (args: {
            where: {
              professionalId: string;
              endAt: { gt: Date };
              startAt: { lt: Date };
            };
            select: { startAt: true; endAt: true; allDay: true; completed: true };
          }) => Promise<
            Array<{
              startAt: Date;
              endAt: Date;
              allDay: boolean;
              completed: boolean;
            }>
          >;
        };
      }
    ).agendaItem;

    const [appointments, agendaItems, overrides, holidayYears] =
      await Promise.all([
        this.prisma.appointment.findMany({
          where: {
            professionalId,
            status: { not: AppointmentStatus.CANCELLED },
            startsAt: {
              gte: rangeStartDt.toJSDate(),
              lt: rangeEndExclusiveDt.toJSDate(),
            },
          },
          select: {
            startsAt: true,
            status: true,
          },
        }),
        typeof agendaRepo?.findMany === 'function'
          ? agendaRepo.findMany({
              where: {
                professionalId,
                endAt: { gt: rangeStartDt.toJSDate() },
                startAt: { lt: rangeEndExclusiveDt.toJSDate() },
              },
              select: {
                startAt: true,
                endAt: true,
                allDay: true,
                completed: true,
              },
            })
          : Promise.resolve([]),
        typeof this.prisma.availabilityOverride?.findMany === 'function'
          ? this.prisma.availabilityOverride.findMany({
              where: {
                professionalId,
                date: { gte: startDateOnly, lte: endDateOnly },
              },
              select: {
                date: true,
                type: true,
                startTime: true,
                endTime: true,
                reason: true,
              },
            })
          : Promise.resolve([]),
        this.getHolidaysService().getEffectiveHolidaysForRange(
          professionalId,
          startDateIso,
          endDateIso,
          this.prisma,
        ),
      ]);

    interface AnnualDaySummary {
      date: string;
      month: string;
      appointmentsCount: number;
      confirmedCount: number;
      pendingCount: number;
      completedCount: number;
      noShowCount: number;
      agendaItemsCount: number;
      openOverridesCount: number;
      blockOverridesCount: number;
      hasFullDayBlock: boolean;
      hasPartialBlock: boolean;
      blockReasons: string[];
      holidays: Array<{ date: string; name: string; isOpen: boolean }>;
    }

    const daysRecord: Record<string, AnnualDaySummary> = {};
    const ensureDay = (dateIso: string): AnnualDaySummary => {
      let existing = daysRecord[dateIso];
      if (!existing) {
        existing = {
          date: dateIso,
          month: dateIso.slice(0, 7),
          appointmentsCount: 0,
          confirmedCount: 0,
          pendingCount: 0,
          completedCount: 0,
          noShowCount: 0,
          agendaItemsCount: 0,
          openOverridesCount: 0,
          blockOverridesCount: 0,
          hasFullDayBlock: false,
          hasPartialBlock: false,
          blockReasons: [],
          holidays: [],
        };
        daysRecord[dateIso] = existing;
      }
      return existing;
    };

    for (const appt of appointments) {
      const dateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate()!;
      if (dateIso < startDateIso || dateIso > endDateIso) continue;
      const day = ensureDay(dateIso);
      day.appointmentsCount += 1;
      if (appt.status === AppointmentStatus.CONFIRMED) day.confirmedCount += 1;
      else if (appt.status === AppointmentStatus.PENDING) day.pendingCount += 1;
      else if (appt.status === AppointmentStatus.COMPLETED) day.completedCount += 1;
      else if (appt.status === AppointmentStatus.NO_SHOW) day.noShowCount += 1;
    }

    for (const item of agendaItems) {
      const itemStartDay = DateTime.fromJSDate(item.startAt, { zone }).startOf('day');
      const rawEnd = DateTime.fromJSDate(item.endAt, { zone }).minus({
        milliseconds: 1,
      });
      const itemEndDay = (rawEnd >= itemStartDay ? rawEnd : itemStartDay).startOf('day');

      let cursor = itemStartDay < rangeStartDt ? rangeStartDt : itemStartDay;
      const clampEnd =
        itemEndDay > rangeEndInclusiveDt ? rangeEndInclusiveDt : itemEndDay;

      while (cursor <= clampEnd) {
        const dateIso = cursor.toISODate()!;
        const day = ensureDay(dateIso);
        day.agendaItemsCount += 1;
        cursor = cursor.plus({ days: 1 });
      }
    }

    const openDates = new Set<string>();
    const blockedDates = new Set<string>();
    for (const ov of overrides) {
      const dateIso = toDateOnlyIso(ov.date);
      if (dateIso < startDateIso || dateIso > endDateIso) continue;
      const day = ensureDay(dateIso);
      if (ov.type === AvailabilityOverrideType.OPEN) {
        day.openOverridesCount += 1;
        openDates.add(dateIso);
      } else {
        day.blockOverridesCount += 1;
        blockedDates.add(dateIso);
        const ovExtra = ov as {
          startTime?: string | null;
          endTime?: string | null;
          reason?: string | null;
        };
        if (!ovExtra.startTime && !ovExtra.endTime) {
          day.hasFullDayBlock = true;
        } else {
          day.hasPartialBlock = true;
        }
        const reasonTxt = ovExtra.reason?.trim();
        if (reasonTxt && !day.blockReasons.includes(reasonTxt)) {
          day.blockReasons.push(reasonTxt);
        }
      }
    }

    for (const h of holidayYears.holidays) {
      if (h.date < startDateIso || h.date > endDateIso) continue;
      const day = ensureDay(h.date);
      day.holidays.push({
        date: h.date,
        name: h.name,
        isOpen: h.isOpen,
      });
    }

    const MONTH_SHORT_PT_BR: Record<number, string> = {
      1: 'Jan',
      2: 'Fev',
      3: 'Mar',
      4: 'Abr',
      5: 'Mai',
      6: 'Jun',
      7: 'Jul',
      8: 'Ago',
      9: 'Set',
      10: 'Out',
      11: 'Nov',
      12: 'Dez',
    };

    const months: Array<{
      month: string;
      year: number;
      monthNumber: number;
      label: string;
      isTargetYear: boolean;
      appointmentsCount: number;
      agendaItemsCount: number;
      holidaysCount: number;
      blockedHolidaysCount: number;
      openHolidaysCount: number;
      blockedDaysCount: number;
    }> = [];

    let monthCursor = rangeStartDt.startOf('month');
    while (monthCursor < rangeEndExclusiveDt) {
      const monthIso = monthCursor.toFormat('yyyy-MM');
      const monthLabel = `${MONTH_SHORT_PT_BR[monthCursor.month] ?? ''} ${monthCursor.year}`;
      let appointmentsCount = 0;
      let agendaItemsCount = 0;
      let holidaysCount = 0;
      let blockedHolidaysCount = 0;
      let openHolidaysCount = 0;
      let blockedDaysCount = 0;

      for (const day of Object.values(daysRecord)) {
        if (day.month !== monthIso) continue;
        appointmentsCount += day.appointmentsCount;
        agendaItemsCount += day.agendaItemsCount;
        if (day.blockOverridesCount > 0 && day.openOverridesCount === 0) {
          blockedDaysCount += 1;
        }
        for (const h of day.holidays) {
          holidaysCount += 1;
          if (h.isOpen) openHolidaysCount += 1;
          else blockedHolidaysCount += 1;
        }
      }

      months.push({
        month: monthIso,
        year: monthCursor.year,
        monthNumber: monthCursor.month,
        label: monthLabel,
        isTargetYear: monthCursor.year === targetYear,
        appointmentsCount,
        agendaItemsCount,
        holidaysCount,
        blockedHolidaysCount,
        openHolidaysCount,
        blockedDaysCount,
      });

      monthCursor = monthCursor.plus({ months: 1 });
    }

    return {
      year: targetYear,
      timezone: zone,
      startMonth: months[0]?.month ?? `${targetYear - 1}-11`,
      endMonth: months[months.length - 1]?.month ?? `${targetYear + 1}-02`,
      rangeStart: startDateIso,
      rangeEnd: endDateIso,
      months,
      days: daysRecord,
    };
  }

  private async computeMonthlyBirthdays(
    professionalId: string,
    zone: string,
    nowDt: DateTime,
  ) {
    if (typeof this.prisma.patient?.findMany !== 'function') {
      return { today: [], month: [] };
    }

    const candidates = await this.prisma.patient.findMany({
      where: {
        professionalId,
        status: 'ACTIVE',
        birthDate: { not: null },
      },
      select: {
        id: true,
        name: true,
        socialName: true,
        phone: true,
        birthDate: true,
      },
    });

    const currentMonth = nowDt.month;
    const currentDay = nowDt.day;
    const currentYear = nowDt.year;

    const monthList = candidates
      .filter((p) => p.birthDate instanceof Date)
      .map((p) => {
        const iso = toDateOnlyIso(p.birthDate!);
        const parts = iso.split('-').map(Number);
        const bYear = parts[0] ?? currentYear;
        const bMonth = parts[1] ?? 0;
        const bDay = parts[2] ?? 0;
        return {
          patient: p,
          bYear,
          bMonth,
          bDay,
          iso,
        };
      })
      .filter((item) => item.bMonth === currentMonth && item.bDay >= 1)
      .sort((a, b) => a.bDay - b.bDay)
      .map((item) => {
        const displayName =
          item.patient.socialName?.trim() || item.patient.name?.trim() || 'Paciente';
        const firstName = displayName.split(/\s+/)[0] || displayName;
        const isToday = item.bDay === currentDay;
        const ageTurning = currentYear - item.bYear;
        const message = isToday
          ? `Olá, ${firstName}! Passando para desejar um feliz aniversário e um novo ciclo com muita saúde e serenidade.`
          : `Olá, ${firstName}! Desejo a você um excelente mês de aniversário.`;
        return {
          id: item.patient.id,
          name: displayName,
          phone: item.patient.phone,
          birthDate: item.iso,
          day: item.bDay,
          dayMonthLabel: `${String(item.bDay).padStart(2, '0')}/${String(item.bMonth).padStart(2, '0')}`,
          ageTurning: ageTurning > 0 && ageTurning < 130 ? ageTurning : null,
          isToday,
          whatsappUrl: buildPatientWhatsAppUrl(item.patient.phone, message),
        };
      });

    return {
      today: monthList.filter((item) => item.isToday),
      month: monthList,
    };
  }

  private async buildTodayFocusBundle(
    professional: Professional,
    appointments: Array<Appointment & { patient: Patient | null }>,
    evolutionSet: Set<string>,
    nowDt: DateTime,
    zone: string,
    now = new Date(),
    options?: { includeClinical?: boolean; includeFinance?: boolean },
  ) {
    const includeClinical = options?.includeClinical !== false;
    const includeFinance = options?.includeFinance !== false;
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();

    const todayTasksRaw =
      typeof this.prisma.agendaItem?.findMany === 'function'
        ? await this.prisma.agendaItem.findMany({
            where: {
              professionalId: professional.id,
              startAt: { lt: todayEnd },
              endAt: { gt: todayStart },
            },
            include: {
              patient: { select: { id: true, name: true } },
            },
            orderBy: [{ allDay: 'desc' }, { startAt: 'asc' }],
          })
        : [];

    const preSessionMap = await this.buildPreSessionSummariesForAppointments(
      professional,
      appointments,
      { includeClinical, includeFinance, now },
    );

    const nowMs = now.getTime();
    const serializedQueue = appointments.map((appt) => {
      const base = this.serializeAppointment(appt, professional, {
        hasEvolution: evolutionSet.has(appt.id),
      });
      const startsMs = appt.startsAt.getTime();
      const endsMs = appt.endsAt.getTime();
      const isCurrent =
        appt.status !== AppointmentStatus.COMPLETED &&
        appt.status !== AppointmentStatus.NO_SHOW &&
        startsMs <= nowMs &&
        endsMs >= nowMs;
      const isUpcoming =
        appt.status !== AppointmentStatus.COMPLETED &&
        appt.status !== AppointmentStatus.NO_SHOW &&
        startsMs > nowMs;
      const summary = preSessionMap.get(appt.id) ?? null;
      const bond = (summary as { bond?: { activePackage?: unknown } } | null)?.bond ?? null;
      const lastEvolution = includeClinical
        ? ((summary as { lastEvolution?: unknown } | null)?.lastEvolution ?? null)
        : null;

      return {
        ...base,
        isCurrent,
        isUpcoming,
        activePackage: bond?.activePackage ?? null,
        lastEvolution,
        preSessionSummary: summary,
      };
    });

    const featuredAppointment =
      serializedQueue.find((item) => item.isCurrent) ??
      serializedQueue.find((item) => item.isUpcoming) ??
      serializedQueue.find(
        (item) => item.status === AppointmentStatus.COMPLETED && !item.hasEvolution,
      ) ??
      serializedQueue[0] ??
      null;

    const pendingEvolutionsCount = includeClinical
      ? serializedQueue.filter(
          (item) => item.status === AppointmentStatus.COMPLETED && !item.hasEvolution,
        ).length
      : 0;

    return {
      featuredAppointment,
      queue: serializedQueue,
      todayTasks: todayTasksRaw.map((t) =>
        this.serializeAgendaItem(t, zone, professional.id),
      ),
      pendingEvolutionsCount,
    };
  }

  async getMyDay(
    professionalId: string,
    now = new Date(),
    options?: { includeClinical?: boolean; includeFinance?: boolean },
  ) {
    const includeClinical = options?.includeClinical !== false;
    const includeFinance = options?.includeFinance !== false;
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayStart = nowDt.startOf('day').toJSDate();
    const todayEnd = nowDt.plus({ days: 1 }).startOf('day').toJSDate();

    const appointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        status: { not: AppointmentStatus.CANCELLED },
        startsAt: { gte: todayStart, lt: todayEnd },
      },
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    const evolutionSet = await this.resolveAppointmentsWithEvolutionSet(
      professionalId,
      appointments,
      zone,
    );

    const bundle = await this.buildTodayFocusBundle(
      professional,
      appointments,
      evolutionSet,
      nowDt,
      zone,
      now,
      { includeClinical, includeFinance },
    );

    return {
      todayDateIso: nowDt.toISODate()!,
      todayFullLabel: formatFullDatePtBr(now, zone),
      ...bundle,
    };
  }

  private normalizeEvolutionTemplateCategory(
    raw?: string | null,
  ): EvolutionTemplateCategory {
    const upper = (raw || 'CUSTOM').trim().toUpperCase() as EvolutionTemplateCategory;
    return EVOLUTION_TEMPLATE_CATEGORIES.includes(upper) ? upper : 'CUSTOM';
  }

  private serializeEvolutionTemplate(tpl: {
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
      category: tpl.category,
      isDefault: tpl.isDefault,
      body: tpl.body,
      createdAt: tpl.createdAt.toISOString(),
      updatedAt: tpl.updatedAt.toISOString(),
    };
  }

  async ensureDefaultEvolutionTemplates(professionalId: string): Promise<void> {
    if (typeof this.prisma.evolutionTemplate?.count !== 'function') return;
    const count = await this.prisma.evolutionTemplate.count({
      where: { professionalId },
    });
    if (count > 0) return;

    await this.prisma.evolutionTemplate.createMany({
      data: DEFAULT_EVOLUTION_TEMPLATES.map((tpl) => ({
        professionalId,
        title: tpl.title,
        category: tpl.category,
        isDefault: true,
        body: tpl.body,
      })),
    });
  }

  async listEvolutionTemplates(professionalId: string) {
    await this.findProfessionalOrThrow(professionalId);
    await this.ensureDefaultEvolutionTemplates(professionalId);

    const templates = await this.prisma.evolutionTemplate.findMany({
      where: { professionalId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });

    return {
      templates: templates.map((tpl) => this.serializeEvolutionTemplate(tpl)),
    };
  }

  async createEvolutionTemplate(
    professionalId: string,
    input: { title: string; category?: string; body: string },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const title = input.title.trim();
    const body = input.body.trim();
    if (title.length < 2 || !body) {
      throw new PanelError('Informe o título e o texto do modelo de evolução.', 400);
    }

    const created = await this.prisma.evolutionTemplate.create({
      data: {
        professionalId,
        title,
        category: this.normalizeEvolutionTemplateCategory(input.category),
        isDefault: false,
        body,
      },
    });

    return { template: this.serializeEvolutionTemplate(created) };
  }

  async updateEvolutionTemplate(
    professionalId: string,
    templateId: string,
    input: { title?: string; category?: string; body?: string },
  ) {
    const existing = await this.prisma.evolutionTemplate.findFirst({
      where: { id: templateId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Modelo de evolução não encontrado.', 404);
    }

    const updated = await this.prisma.evolutionTemplate.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.category !== undefined
          ? { category: this.normalizeEvolutionTemplateCategory(input.category) }
          : {}),
        ...(input.body !== undefined ? { body: input.body.trim() } : {}),
      },
    });

    return { template: this.serializeEvolutionTemplate(updated) };
  }

  async deleteEvolutionTemplate(professionalId: string, templateId: string) {
    const existing = await this.prisma.evolutionTemplate.findFirst({
      where: { id: templateId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Modelo de evolução não encontrado.', 404);
    }

    await this.prisma.evolutionTemplate.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  private hashIntakeToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async createPatientIntakeLink(
    professionalId: string,
    patientId: string,
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true, name: true, phone: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashIntakeToken(rawToken);
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const created = await this.prisma.patientIntakeToken.create({
      data: {
        professionalId,
        patientId: patient.id,
        tokenHash,
        expiresAt,
      },
    });

    const base = (this.appBaseUrl || 'https://vernapsi.com.br').replace(/\/+$/, '');
    const pathUrl = `/anamnese/${rawToken}`;
    const url = `${base}${pathUrl}`;
    const firstName = (patient.name || 'Paciente').trim().split(/\s+/)[0] || 'Paciente';
    const message = `Olá, ${firstName}! Segue o link seguro para preencher seu pré-cadastro e anamnese inicial com ${resolveProfessionalDisplayName(professional)} (válido por 7 dias): ${url}`;

    return {
      tokenId: created.id,
      path: pathUrl,
      url,
      expiresAt: created.expiresAt.toISOString(),
      whatsappUrl: buildPatientWhatsAppUrl(patient.phone, message),
    };
  }

  async getPublicIntakeInfo(rawToken: string, now = new Date()) {
    const trimmed = rawToken.trim();
    if (!trimmed || trimmed.length < 16) {
      throw new PanelError('Link de pré-cadastro não encontrado.', 404);
    }

    const tokenHash = this.hashIntakeToken(trimmed);
    const record = await this.prisma.patientIntakeToken.findUnique({
      where: { tokenHash },
      include: {
        professional: {
          select: {
            name: true,
            displayName: true,
            headline: true,
            crp: true,
            slug: true,
            avatarUrl: true,
            avatarMode: true,
            avatarVersion: true,
          },
        },
        patient: { select: { name: true, socialName: true } },
      },
    });

    if (!record) {
      throw new PanelError('Link de pré-cadastro não encontrado.', 404);
    }
    if (record.usedAt) {
      throw new PanelError(
        'Este link de pré-cadastro já foi preenchido e encerrado.',
        410,
      );
    }
    if (record.expiresAt.getTime() <= now.getTime()) {
      throw new PanelError(
        'Este link de pré-cadastro expirou. Solicite um novo link ao seu psicólogo.',
        410,
      );
    }

    const displayName =
      record.patient.socialName?.trim() || record.patient.name?.trim() || 'Paciente';
    const firstName = displayName.split(/\s+/)[0] || 'Paciente';

    const profDisplayName = resolveProfessionalDisplayName(record.professional);
    const profAvatar = resolveProfessionalAvatar(record.professional);

    return {
      valid: true,
      professionalName: profDisplayName,
      professionalCrp: record.professional.crp ?? null,
      professionalHeadline: record.professional.headline?.trim() || null,
      professionalAvatarUrl: profAvatar.avatarUrl,
      professionalAvatarMode: profAvatar.avatarMode,
      professionalInitials: profAvatar.initials,
      patientFirstName: firstName,
      expiresAt: record.expiresAt.toISOString(),
    };
  }

  async submitPublicIntake(
    rawToken: string,
    input: {
      cpf?: string | null;
      birthDate?: string | null;
      zipCode?: string | null;
      street?: string | null;
      addressNumber?: string | null;
      addressComplement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      state?: string | null;
      emergencyContactName?: string | null;
      emergencyContactRelationship?: string | null;
      emergencyContactPhone?: string | null;
      initialAnamnesis?: string | null;
      lgpdConsent: boolean;
    },
    now = new Date(),
  ) {
    if (!input.lgpdConsent) {
      throw new PanelError(
        'É necessário concordar com o tratamento dos dados conforme a LGPD para enviar.',
        400,
      );
    }

    const trimmed = rawToken.trim();
    if (!trimmed || trimmed.length < 16) {
      throw new PanelError('Link de pré-cadastro não encontrado.', 404);
    }
    const tokenHash = this.hashIntakeToken(trimmed);
    const record = await this.prisma.patientIntakeToken.findUnique({
      where: { tokenHash },
      include: {
        patient: { select: { id: true, anamnesisNotes: true } },
      },
    });

    if (!record) {
      throw new PanelError('Link de pré-cadastro não encontrado.', 404);
    }
    if (record.usedAt) {
      throw new PanelError(
        'Este link de pré-cadastro já foi preenchido e encerrado.',
        410,
      );
    }
    if (record.expiresAt.getTime() <= now.getTime()) {
      throw new PanelError(
        'Este link de pré-cadastro expirou. Solicite um novo link ao seu psicólogo.',
        410,
      );
    }

    let cpfDigits: string | null | undefined;
    if (input.cpf !== undefined) {
      const normalized = normalizeCpf(input.cpf);
      if (normalized !== null && normalized.length !== 11) {
        throw new PanelError('CPF inválido. Informe 11 dígitos.', 400);
      }
      cpfDigits = normalized;
    }

    let birthDateValue: Date | null | undefined;
    if (input.birthDate !== undefined) {
      if (input.birthDate === null || input.birthDate.trim() === '') {
        birthDateValue = null;
      } else {
        if (!DateTime.fromISO(input.birthDate).isValid) {
          throw new PanelError('Data de nascimento inválida.', 400);
        }
        birthDateValue = dateOnlyIsoToUtcDate(input.birthDate);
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

    let emergencyPhone: string | null | undefined;
    if (input.emergencyContactPhone !== undefined) {
      if (
        input.emergencyContactPhone === null ||
        input.emergencyContactPhone.trim() === ''
      ) {
        emergencyPhone = null;
      } else {
        const parsed = parseValidBrazilianPhone(input.emergencyContactPhone);
        if (!parsed) {
          throw new PanelError(
            'Telefone do contato de emergência inválido. Informe DDD e número.',
            400,
          );
        }
        emergencyPhone = parsed;
      }
    }

    const stateValue =
      input.state !== undefined
        ? input.state && input.state.trim()
          ? input.state.trim().toUpperCase().slice(0, 2)
          : null
        : undefined;

    const cleanAnamnesis = this.trimOrNull(input.initialAnamnesis);
    let mergedAnamnesis: string | null | undefined;
    if (cleanAnamnesis !== undefined) {
      if (cleanAnamnesis === null) {
        mergedAnamnesis = undefined;
      } else {
        const prevDecrypted = this.decryptClinicalNullable(
          record.patient.anamnesisNotes,
          record.professionalId,
        );
        mergedAnamnesis = prevDecrypted
          ? `${prevDecrypted}\n\n[Pré-cadastro do paciente]\n${cleanAnamnesis}`
          : `[Pré-cadastro do paciente]\n${cleanAnamnesis}`;
      }
    }

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.patientIntakeToken.updateMany({
        where: {
          id: record.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count === 0) {
        throw new PanelError(
          'Este link de pré-cadastro já foi utilizado ou expirou.',
          410,
        );
      }

      await tx.patient.updateMany({
        where: {
          id: record.patientId,
          professionalId: record.professionalId,
        },
        data: {
          ...(cpfDigits !== undefined
            ? {
                cpf: this.encryptClinicalNullable(cpfDigits, record.professionalId),
              }
            : {}),
          ...(birthDateValue !== undefined ? { birthDate: birthDateValue } : {}),
          ...(zipCode !== undefined ? { zipCode } : {}),
          ...(input.street !== undefined
            ? { street: this.trimOrNull(input.street) }
            : {}),
          ...(input.addressNumber !== undefined
            ? { addressNumber: this.trimOrNull(input.addressNumber) }
            : {}),
          ...(input.addressComplement !== undefined
            ? { addressComplement: this.trimOrNull(input.addressComplement) }
            : {}),
          ...(input.neighborhood !== undefined
            ? { neighborhood: this.trimOrNull(input.neighborhood) }
            : {}),
          ...(input.city !== undefined
            ? { city: this.trimOrNull(input.city) }
            : {}),
          ...(stateValue !== undefined ? { state: stateValue } : {}),
          ...(input.emergencyContactName !== undefined
            ? {
                guardianName: this.encryptClinicalNullable(
                  input.emergencyContactName,
                  record.professionalId,
                ),
              }
            : {}),
          ...(input.emergencyContactRelationship !== undefined
            ? {
                guardianRelationship: this.encryptClinicalNullable(
                  input.emergencyContactRelationship,
                  record.professionalId,
                ),
              }
            : {}),
          ...(emergencyPhone !== undefined
            ? {
                guardianPhone: this.encryptClinicalNullable(
                  emergencyPhone,
                  record.professionalId,
                ),
              }
            : {}),
          ...(mergedAnamnesis !== undefined
            ? {
                anamnesisNotes: this.encryptClinicalNullable(
                  mergedAnamnesis,
                  record.professionalId,
                ),
              }
            : {}),
        },
      });
    });

    return {
      submitted: true,
      submittedAt: now.toISOString(),
    };
  }

  private serializePatientPackage(pkg: {
    id: string;
    patientId: string;
    name: string;
    totalSessions: number;
    usedSessions: number;
    replacementCredits?: number;
    validUntil?: Date | null;
    totalPriceCents: number;
    paymentStatus: string;
    paymentMethod: string | null;
    paidAt: Date | null;
    receitaSaudeReportedAt?: Date | null;
    notes: string | null;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    events?: Array<any>;
  }) {
    const remainingSessions = Math.max(0, pkg.totalSessions - pkg.usedSessions);
    const replacementCredits = Math.max(0, Number(pkg.replacementCredits ?? 0));
    return {
      id: pkg.id,
      patientId: pkg.patientId,
      name: pkg.name,
      title: pkg.name,
      totalSessions: pkg.totalSessions,
      usedSessions: pkg.usedSessions,
      remainingSessions,
      replacementCredits,
      validUntil: pkg.validUntil ? toDateOnlyIso(pkg.validUntil) : null,
      progressLabel: `${pkg.usedSessions}/${pkg.totalSessions}`,
      totalPriceCents: pkg.totalPriceCents,
      priceCents: pkg.totalPriceCents,
      totalPriceFormatted: formatBrlCents(pkg.totalPriceCents),
      paymentStatus: pkg.paymentStatus,
      paymentMethod: pkg.paymentMethod,
      paidAt: pkg.paidAt ? pkg.paidAt.toISOString() : null,
      receitaSaudeReportedAt: pkg.receitaSaudeReportedAt
        ? pkg.receitaSaudeReportedAt.toISOString()
        : null,
      notes: pkg.notes,
      status: pkg.status,
      lowBalanceWarning:
        pkg.status === 'ACTIVE' && remainingSessions + replacementCredits === 1
          ? `Resta apenas 1 crédito no pacote "${pkg.name}".`
          : null,
      events: Array.isArray(pkg.events)
        ? pkg.events.map((ev: any) => ({
            id: ev.id,
            appointmentId: ev.appointmentId ?? null,
            eventType: ev.eventType,
            delta: Number(ev.delta ?? 0),
            note: ev.note ?? null,
            createdAt:
              ev.createdAt instanceof Date
                ? ev.createdAt.toISOString()
                : String(ev.createdAt ?? ''),
          }))
        : [],
      createdAt: pkg.createdAt.toISOString(),
      updatedAt: pkg.updatedAt.toISOString(),
    };
  }

  async listPatientPackages(professionalId: string, patientId: string, now = new Date()) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const packages = await this.prisma.patientPackage.findMany({
      where: { professionalId, patientId: patient.id },
      include:
        typeof (this.prisma as any).patientPackageEvent?.findMany === 'function'
          ? { events: { orderBy: { createdAt: 'desc' }, take: 20 } }
          : undefined,
      orderBy: { createdAt: 'desc' },
    });

    const pkgService = new PackagesService(this.prisma);
    const serialized = [];
    for (const pkg of packages) {
      const expiredNow = await pkgService.expireIfPastDue(
        this.prisma,
        pkg,
        professional.timezone,
        now,
      );
      const effectivePkg = expiredNow ? { ...pkg, status: 'EXPIRED' } : pkg;
      serialized.push(
        pkgService.serializePackage(effectivePkg, (pkg as any).events, {
          timezone: professional.timezone,
          now,
        }),
      );
    }

    return { packages: serialized };
  }

  async renewPatientPackage(
    professionalId: string,
    packageId: string,
    input?: {
      name?: string;
      totalSessions?: number;
      totalPriceCents?: number;
      validUntil?: string | null;
      paymentStatus?: 'PENDING' | 'PAID';
      paymentMethod?: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER' | null;
      relinkFutureAppointments?: boolean;
    },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const prev = await this.prisma.patientPackage.findFirst({
      where: { id: packageId, professionalId },
    });
    if (!prev) {
      throw new PanelError('Pacote não encontrado.', 404);
    }

    const pkgService = new PackagesService(this.prisma);
    const totalSessions = input?.totalSessions ?? prev.totalSessions;
    const totalPriceCents = input?.totalPriceCents ?? prev.totalPriceCents;
    let validUntilDate: Date | null = null;
    if (input?.validUntil !== undefined) {
      validUntilDate = input.validUntil ? dateOnlyIsoToUtcDate(input.validUntil) : null;
    } else {
      validUntilDate = pkgService.computeRenewedValidUntil(prev, professional.timezone, now);
    }
    const isPaid = input?.paymentStatus === 'PAID';
    const relinkFuture = input?.relinkFutureAppointments !== false;

    const result = await this.prisma.$transaction(async (tx) => {
      const created = await tx.patientPackage.create({
        data: {
          professionalId,
          patientId: prev.patientId,
          name: input?.name?.trim() || prev.name,
          totalSessions,
          usedSessions: 0,
          replacementCredits: 0,
          validUntil: validUntilDate,
          totalPriceCents,
          paymentStatus: isPaid ? 'PAID' : 'PENDING',
          paymentMethod: isPaid ? input?.paymentMethod || 'PIX' : null,
          paidAt: isPaid ? now : null,
          notes: prev.notes,
          status: 'ACTIVE',
        },
      });

      let relinkedCount = 0;
      if (relinkFuture && typeof tx.appointment?.updateMany === 'function') {
        const relinked = await tx.appointment.updateMany({
          where: {
            professionalId,
            patientId: prev.patientId,
            status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
            startsAt: { gte: now },
            OR: [{ patientPackageId: null }, { patientPackageId: prev.id }],
          },
          data: { patientPackageId: created.id },
        });
        relinkedCount = relinked.count ?? 0;
      }

      return { created, relinkedCount };
    });

    return {
      package: pkgService.serializePackage(result.created, [], {
        timezone: professional.timezone,
        now,
      }),
      relinkedAppointmentsCount: result.relinkedCount,
    };
  }

  async createPatientPackage(
    professionalId: string,
    patientId: string,
    input: {
      name?: string;
      title?: string;
      totalSessions: number;
      totalPriceCents?: number;
      priceCents?: number;
      paymentStatus?: 'PENDING' | 'PAID';
      paymentMethod?: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER' | null;
      validUntil?: string | null;
      notes?: string | null;
    },
    now = new Date(),
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, professionalId },
      select: { id: true },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    if (!Number.isInteger(input.totalSessions) || input.totalSessions < 1 || input.totalSessions > 50) {
      throw new PanelError('Informe entre 1 e 50 sessões no pacote.', 400);
    }
    const totalPriceCents = input.totalPriceCents ?? input.priceCents ?? 0;
    if (!Number.isInteger(totalPriceCents) || totalPriceCents < 0) {
      throw new PanelError('Valor total do pacote inválido.', 400);
    }

    let validUntilDate: Date | null = null;
    if (input.validUntil && input.validUntil.trim()) {
      if (!DateTime.fromISO(input.validUntil).isValid) {
        throw new PanelError('Data de validade inválida.', 400);
      }
      validUntilDate = dateOnlyIsoToUtcDate(input.validUntil);
    }

    const isPaid = input.paymentStatus === 'PAID';
    const created = await this.prisma.patientPackage.create({
      data: {
        professionalId,
        patientId: patient.id,
        name:
          input.title?.trim() ||
          input.name?.trim() ||
          `Pacote mensal (${input.totalSessions} sessões)`,
        totalSessions: input.totalSessions,
        usedSessions: 0,
        replacementCredits: 0,
        validUntil: validUntilDate,
        totalPriceCents,
        paymentStatus: isPaid ? 'PAID' : 'PENDING',
        paymentMethod: isPaid ? input.paymentMethod || 'PIX' : null,
        paidAt: isPaid ? now : null,
        notes: this.trimOrNull(input.notes) ?? null,
        status: 'ACTIVE',
      },
    });

    return {
      package: this.serializePatientPackage(created),
    };
  }

  async updatePatientPackage(
    professionalId: string,
    packageId: string,
    input: {
      name?: string;
      title?: string;
      paymentStatus?: 'PENDING' | 'PAID' | 'EXEMPT';
      paymentMethod?: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER' | null;
      status?: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
      validUntil?: string | null;
      creditDelta?: number;
      creditNote?: string | null;
      notes?: string | null;
    },
    now = new Date(),
  ) {
    const existing = await this.prisma.patientPackage.findFirst({
      where: { id: packageId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Pacote não encontrado.', 404);
    }

    const nextPaymentStatus = input.paymentStatus ?? existing.paymentStatus;
    const paidAtUpdate =
      input.paymentStatus === 'PAID'
        ? existing.paidAt ?? now
        : input.paymentStatus === 'PENDING' || input.paymentStatus === 'EXEMPT'
          ? null
          : undefined;

    const nextPaymentMethod =
      input.paymentMethod !== undefined
        ? input.paymentMethod
        : input.paymentStatus === 'PAID' && !existing.paymentMethod
          ? 'PIX'
          : undefined;

    let nextRepCredits = Math.max(0, Number(existing.replacementCredits ?? 0));
    let creditDeltaApplied = 0;
    if (typeof input.creditDelta === 'number' && input.creditDelta !== 0) {
      nextRepCredits = Math.max(0, nextRepCredits + Math.trunc(input.creditDelta));
      creditDeltaApplied =
        nextRepCredits - Math.max(0, Number(existing.replacementCredits ?? 0));
    }

    let validUntilUpdate: Date | null | undefined;
    if (input.validUntil !== undefined) {
      if (input.validUntil === null || input.validUntil.trim() === '') {
        validUntilUpdate = null;
      } else {
        if (!DateTime.fromISO(input.validUntil).isValid) {
          throw new PanelError('Data de validade inválida.', 400);
        }
        validUntilUpdate = dateOnlyIsoToUtcDate(input.validUntil);
      }
    }

    const updated = await this.prisma.patientPackage.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.title !== undefined || input.name !== undefined
          ? { name: (input.title ?? input.name ?? '').trim() }
          : {}),
        ...(input.paymentStatus !== undefined ? { paymentStatus: nextPaymentStatus } : {}),
        ...(nextPaymentMethod !== undefined ? { paymentMethod: nextPaymentMethod } : {}),
        ...(paidAtUpdate !== undefined ? { paidAt: paidAtUpdate } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(validUntilUpdate !== undefined ? { validUntil: validUntilUpdate } : {}),
        ...(creditDeltaApplied !== 0 ? { replacementCredits: nextRepCredits } : {}),
        ...(input.notes !== undefined ? { notes: this.trimOrNull(input.notes) } : {}),
      },
    });

    if (
      creditDeltaApplied !== 0 &&
      typeof (this.prisma as any).patientPackageEvent?.create === 'function'
    ) {
      await (this.prisma as any).patientPackageEvent.create({
        data: {
          packageId: existing.id,
          eventType: 'manual_adjust',
          delta: creditDeltaApplied,
          note:
            input.creditNote?.trim() ||
            (creditDeltaApplied > 0
              ? `Crédito de reposição adicionado (+${creditDeltaApplied})`
              : `Ajuste de crédito de reposição (${creditDeltaApplied})`),
        },
      });
    }

    return {
      package: this.serializePatientPackage(updated),
    };
  }

  async deletePatientPackage(professionalId: string, packageId: string) {
    const existing = await this.prisma.patientPackage.findFirst({
      where: { id: packageId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Pacote não encontrado.', 404);
    }

    await this.prisma.patientPackage.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  async generateMonthlyClosing(
    professionalId: string,
    input: {
      patientId: string;
      month?: string;
      from?: string;
      to?: string;
      includeNoShow?: boolean;
    },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const patient = await this.prisma.patient.findFirst({
      where: { id: input.patientId, professionalId },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const pixKey = professional.pixKey?.trim();
    if (!pixKey) {
      throw new PanelError(
        'Configure sua chave Pix em Configurações antes de gerar o fechamento.',
        400,
      );
    }

    let rangeStart: Date;
    let rangeEnd: Date;
    let periodLabel: string;
    let periodCompact: string;

    if (input.from && input.to) {
      const fromDt = DateTime.fromISO(input.from, { zone }).startOf('day');
      const toDt = DateTime.fromISO(input.to, { zone }).plus({ days: 1 }).startOf('day');
      if (!fromDt.isValid || !toDt.isValid || toDt <= fromDt) {
        throw new PanelError('Período inválido para fechamento.', 400);
      }
      rangeStart = fromDt.toJSDate();
      rangeEnd = toDt.toJSDate();
      periodLabel = `${fromDt.toFormat('dd/MM/yyyy')} a ${toDt.minus({ days: 1 }).toFormat('dd/MM/yyyy')}`;
      periodCompact = fromDt.toFormat('yyyyMM');
    } else {
      const monthIso =
        input.month || DateTime.fromJSDate(now, { zone }).toFormat('yyyy-MM');
      const monthDt = DateTime.fromFormat(monthIso, 'yyyy-MM', { zone }).startOf(
        'month',
      );
      if (!monthDt.isValid) {
        throw new PanelError('Mês inválido. Use o formato YYYY-MM.', 400);
      }
      rangeStart = monthDt.toJSDate();
      rangeEnd = monthDt.plus({ months: 1 }).toJSDate();
      periodLabel = `${MONTH_FULL_PT_BR[monthDt.month] ?? ''} de ${monthDt.year}`;
      periodCompact = monthDt.toFormat('yyyyMM');
    }

    const includeNoShow =
      input.includeNoShow ?? Boolean(professional.chargeNoShowByDefault);
    const allowedStatuses: AppointmentStatus[] = includeNoShow
      ? [AppointmentStatus.COMPLETED, AppointmentStatus.NO_SHOW]
      : [AppointmentStatus.COMPLETED];

    const appointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        patientId: patient.id,
        paymentStatus: 'PENDING',
        status: { in: allowedStatuses },
        startsAt: { gte: rangeStart, lt: rangeEnd },
      },
      orderBy: { startsAt: 'asc' },
    });

    if (appointments.length === 0) {
      throw new PanelError(
        'Nenhuma sessão realizada ou falta cobrável pendente encontrada neste período.',
        400,
      );
    }

    let totalAmountCents = 0;
    const sessions = appointments.map((appt) => {
      const amountCents =
        appt.priceCents ??
        patient.customSessionPriceCents ??
        professional.defaultSessionPriceCents ??
        0;
      totalAmountCents += amountCents;
      const dt = DateTime.fromJSDate(appt.startsAt, { zone });
      return {
        id: appt.id,
        dateIso: dt.toISODate()!,
        dateLabel: dt.toFormat('dd/MM/yyyy'),
        time: formatTimePtBr(appt.startsAt, zone),
        status: appt.status,
        amountCents,
        amountFormatted: formatBrlCents(amountCents),
      };
    });

    if (totalAmountCents <= 0) {
      throw new PanelError(
        'O valor total do fechamento precisa ser maior que zero para gerar o Pix.',
        400,
      );
    }

    const recipientName =
      professional.pixRecipientName?.trim() ||
      resolveProfessionalDisplayName(professional);
    const recipientCity = professional.pixRecipientCity?.trim() || 'SAO PAULO';
    const txId = `FECH${periodCompact}${patient.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`;

    const brCode = generatePixBrCode({
      pixKey,
      pixKeyType: professional.pixKeyType,
      recipientName,
      recipientCity,
      amountCents: totalAmountCents,
      txId,
    });
    const qrCodeDataUrl = await generatePixQrCodeDataUrl(brCode);

    const firstName = (patient.name || 'Paciente').trim().split(/\s+/)[0] || 'Paciente';
    const totalFormatted = formatBrlCents(totalAmountCents);
    const linesList = sessions
      .map((s) => `- ${s.dateLabel} às ${s.time}${s.status === 'NO_SHOW' ? ' (falta)' : ''}: ${s.amountFormatted}`)
      .join('\n');
    const whatsappMessage = [
      `Olá, ${firstName}! Segue o fechamento referente a ${periodLabel}:`,
      '',
      linesList,
      '',
      `Total (${sessions.length} ${sessions.length === 1 ? 'atendimento' : 'atendimentos'}): ${totalFormatted}`,
      `Chave Pix (${professional.pixKeyType || 'Pix'}): ${pixKey}`,
      '',
      `Pix Copia e Cola:`,
      brCode,
    ].join('\n');

    return {
      patient: {
        id: patient.id,
        name: patient.name ?? 'Paciente',
        phone: patient.phone,
        whatsappUrl: buildPatientWhatsAppUrl(patient.phone, whatsappMessage),
      },
      periodLabel,
      appointmentIds: appointments.map((a) => a.id),
      sessions,
      totalSessions: sessions.length,
      totalAmountCents,
      totalFormatted,
      brCode,
      qrCodeDataUrl,
      pixKey,
      recipientName,
      whatsappMessage,
    };
  }

  async payMonthlyClosing(
    professionalId: string,
    input: {
      appointmentIds: string[];
      paymentMethod: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER';
      paidAt?: string | null;
      paymentNotes?: string | null;
    },
    now = new Date(),
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const uniqueIds = Array.from(new Set(input.appointmentIds));
    if (uniqueIds.length === 0) {
      throw new PanelError('Nenhuma consulta informada para baixa.', 400);
    }

    const existing = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        id: { in: uniqueIds },
        status: { not: AppointmentStatus.CANCELLED },
      },
      select: { id: true },
    });

    if (existing.length !== uniqueIds.length) {
      throw new PanelError(
        'Uma ou mais consultas não foram encontradas para este profissional.',
        404,
      );
    }

    const paidAtDate =
      input.paidAt && input.paidAt.trim()
        ? DateTime.fromISO(input.paidAt).toJSDate()
        : now;

    await this.prisma.appointment.updateMany({
      where: {
        professionalId,
        id: { in: uniqueIds },
      },
      data: {
        paymentStatus: 'PAID',
        paymentMethod: input.paymentMethod,
        paidAt: paidAtDate,
        paymentNotes: this.trimOrNull(input.paymentNotes) ?? 'Fechamento mensal',
      },
    });

    return {
      paidCount: uniqueIds.length,
      appointmentIds: uniqueIds,
    };
  }

  async getReceitaSaudeReport(
    professionalId: string,
    monthIso?: string,
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const targetMonth = monthIso || nowDt.toFormat('yyyy-MM');
    const monthDt = DateTime.fromFormat(targetMonth, 'yyyy-MM', {
      zone,
    }).startOf('month');

    if (!monthDt.isValid) {
      throw new PanelError('Mês inválido. Use o formato YYYY-MM.', 400);
    }

    const monthStart = monthDt.toJSDate();
    const monthEnd = monthDt.plus({ months: 1 }).toJSDate();

    const paidAppointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        paymentStatus: 'PAID',
        status: { not: AppointmentStatus.CANCELLED },
        OR: [
          { paidAt: { gte: monthStart, lt: monthEnd } },
          { paidAt: null, startsAt: { gte: monthStart, lt: monthEnd } },
        ],
      },
      include: {
        patient: true,
      },
      orderBy: { startsAt: 'asc' },
    });

    const paidPackages =
      typeof this.prisma.patientPackage?.findMany === 'function'
        ? await this.prisma.patientPackage.findMany({
            where: {
              professionalId,
              paymentStatus: 'PAID',
              OR: [
                { paidAt: { gte: monthStart, lt: monthEnd } },
                { paidAt: null, createdAt: { gte: monthStart, lt: monthEnd } },
              ],
            },
            include: {
              patient: true,
            },
            orderBy: { createdAt: 'asc' },
          })
        : [];

    const methodLabels: Record<string, string> = {
      PIX: 'Pix',
      CARD: 'Cartão',
      CASH: 'Dinheiro',
      TRANSFER: 'Transferência',
      PACKAGE: 'Pacote',
    };

    const entries: ReceitaSaudeEntry[] = [];

    for (const appt of paidAppointments) {
      if (appt.paymentMethod === 'PACKAGE') continue;
      if (!appt.patient) continue;
      const apptDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate();
      const amountCents =
        appt.priceCents ??
        resolveEffectiveSessionFeeCents(
          appt.patient,
          professional.defaultSessionPriceCents,
          apptDateIso,
        ) ??
        0;
      if (amountCents <= 0) continue;

      const payDate = appt.paidAt ?? appt.startsAt;
      const payDt = DateTime.fromJSDate(payDate, { zone });
      const party = resolvePayerAndBeneficiary({
        name: appt.patient.name ?? 'Paciente',
        cpf: this.decryptClinicalNullable(appt.patient.cpf, professionalId),
        hasFinancialGuardian: appt.patient.hasFinancialGuardian,
        financialGuardianName: this.decryptClinicalNullable(
          appt.patient.financialGuardianName ?? null,
          professionalId,
        ),
        financialGuardianCpf: this.decryptClinicalNullable(
          appt.patient.financialGuardianCpf ?? null,
          professionalId,
        ),
        financialGuardianRelationship: this.decryptClinicalNullable(
          appt.patient.financialGuardianRelationship ?? null,
          professionalId,
        ),
        financialResponsibleCpf: this.decryptClinicalNullable(
          appt.patient.financialResponsibleCpf,
          professionalId,
        ),
        guardianName: this.decryptClinicalNullable(
          appt.patient.guardianName,
          professionalId,
        ),
        guardianCpf: this.decryptClinicalNullable(
          appt.patient.guardianCpf,
          professionalId,
        ),
        guardianRelationship: this.decryptClinicalNullable(
          appt.patient.guardianRelationship,
          professionalId,
        ),
      });

      entries.push({
        paymentDateIso: payDt.toISODate()!,
        paymentDateLabel: payDt.toFormat('dd/MM/yyyy'),
        patientName: party.beneficiaryName,
        patientCpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
        payerCpfFormatted: formatCpfDisplay(party.payerCpf),
        payerLabel: party.payerName,
        payerRelationship: party.payerRelationship,
        hasFinancialGuardian: party.hasFinancialGuardian,
        paymentMethodLabel:
          methodLabels[appt.paymentMethod || 'PIX'] || appt.paymentMethod || 'Outro',
        description: `Sessão em ${DateTime.fromJSDate(appt.startsAt, { zone }).toFormat('dd/MM/yyyy')}${appt.status === AppointmentStatus.NO_SHOW ? ' (Falta cobrada)' : ''}`,
        amountCents,
        amountFormatted: formatBrlCents(amountCents),
      });
    }

    for (const pkg of paidPackages) {
      if (pkg.totalPriceCents <= 0) continue;
      const payDate = pkg.paidAt ?? pkg.createdAt;
      const payDt = DateTime.fromJSDate(payDate, { zone });
      const party = resolvePayerAndBeneficiary({
        name: pkg.patient.name ?? 'Paciente',
        cpf: this.decryptClinicalNullable(pkg.patient.cpf, professionalId),
        hasFinancialGuardian: pkg.patient.hasFinancialGuardian,
        financialGuardianName: this.decryptClinicalNullable(
          pkg.patient.financialGuardianName ?? null,
          professionalId,
        ),
        financialGuardianCpf: this.decryptClinicalNullable(
          pkg.patient.financialGuardianCpf ?? null,
          professionalId,
        ),
        financialGuardianRelationship: this.decryptClinicalNullable(
          pkg.patient.financialGuardianRelationship ?? null,
          professionalId,
        ),
        financialResponsibleCpf: this.decryptClinicalNullable(
          pkg.patient.financialResponsibleCpf,
          professionalId,
        ),
        guardianName: this.decryptClinicalNullable(
          pkg.patient.guardianName,
          professionalId,
        ),
        guardianCpf: this.decryptClinicalNullable(
          pkg.patient.guardianCpf,
          professionalId,
        ),
        guardianRelationship: this.decryptClinicalNullable(
          pkg.patient.guardianRelationship,
          professionalId,
        ),
      });

      entries.push({
        paymentDateIso: payDt.toISODate()!,
        paymentDateLabel: payDt.toFormat('dd/MM/yyyy'),
        patientName: party.beneficiaryName,
        patientCpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
        payerCpfFormatted: formatCpfDisplay(party.payerCpf),
        payerLabel: party.payerName,
        payerRelationship: party.payerRelationship,
        hasFinancialGuardian: party.hasFinancialGuardian,
        paymentMethodLabel:
          methodLabels[pkg.paymentMethod || 'PIX'] || pkg.paymentMethod || 'Outro',
        description: `${pkg.name} (${pkg.totalSessions} sessões)`,
        amountCents: pkg.totalPriceCents,
        amountFormatted: formatBrlCents(pkg.totalPriceCents),
      });
    }

    entries.sort((a, b) => a.paymentDateIso.localeCompare(b.paymentDateIso));

    const totalCents = entries.reduce((sum, item) => sum + item.amountCents, 0);
    const monthLabel = `${MONTH_FULL_PT_BR[monthDt.month] ?? ''} de ${monthDt.year}`;

    return {
      month: monthDt.toFormat('yyyy-MM'),
      monthLabel,
      professionalName: resolveProfessionalDisplayName(professional),
      professionalCrp: professional.crp ?? null,
      generatedAtLabel: nowDt.toFormat('dd/MM/yyyy HH:mm'),
      count: entries.length,
      totalCents,
      totalFormatted: formatBrlCents(totalCents),
      entries,
    };
  }

  formatReceitaSaudeCsv(
    report: Awaited<ReturnType<PanelService['getReceitaSaudeReport']>>,
  ): string {
    const headers = [
      'Data Pagamento',
      'Beneficiario (Paciente)',
      'CPF Beneficiario',
      'Pagador (Responsavel financeiro)',
      'CPF Pagador / Responsavel',
      'Parentesco Pagador',
      'Forma Pagamento',
      'Descricao',
      'Valor (R$)',
    ];
    const lines = [headers.map((h) => escapeCsvCell(h)).join(';')];
    for (const e of report.entries) {
      lines.push(
        [
          e.paymentDateLabel,
          e.patientName,
          e.patientCpfFormatted || '',
          e.payerLabel,
          e.payerCpfFormatted || '',
          e.hasFinancialGuardian ? (e.payerRelationship || '') : 'Proprio',
          e.paymentMethodLabel,
          e.description,
          (e.amountCents / 100).toFixed(2).replace('.', ','),
        ]
          .map((cell) => escapeCsvCell(String(cell)))
          .join(';'),
      );
    }
    lines.push(
      [
        'TOTAL',
        `${report.count} lancamento(s)`,
        '',
        '',
        '',
        '',
        '',
        report.monthLabel,
        (report.totalCents / 100).toFixed(2).replace('.', ','),
      ]
        .map((cell) => escapeCsvCell(String(cell)))
        .join(';'),
    );
    return `\uFEFF${lines.join('\r\n')}`;
  }

  buildReceitaSaudePdfExport(
    report: Awaited<ReturnType<PanelService['getReceitaSaudeReport']>>,
  ): Buffer {
    return buildReceitaSaudePdf(report);
  }

  async getReceitaSaudeAnnualReport(
    professionalId: string,
    year?: number,
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const targetYear = year ?? nowDt.year;
    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new PanelError('Ano inválido para relatório anual.', 400);
    }

    const yearStart = DateTime.fromObject({ year: targetYear, month: 1, day: 1 }, { zone })
      .startOf('day')
      .toJSDate();
    const yearEnd = DateTime.fromObject({ year: targetYear + 1, month: 1, day: 1 }, { zone })
      .startOf('day')
      .toJSDate();

    const paidAppointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        paymentStatus: 'PAID',
        status: { not: AppointmentStatus.CANCELLED },
        OR: [
          { paidAt: { gte: yearStart, lt: yearEnd } },
          { paidAt: null, startsAt: { gte: yearStart, lt: yearEnd } },
        ],
      },
      include: { patient: true },
      orderBy: { startsAt: 'asc' },
    });

    const paidPackages =
      typeof this.prisma.patientPackage?.findMany === 'function'
        ? await this.prisma.patientPackage.findMany({
            where: {
              professionalId,
              paymentStatus: 'PAID',
              OR: [
                { paidAt: { gte: yearStart, lt: yearEnd } },
                { paidAt: null, createdAt: { gte: yearStart, lt: yearEnd } },
              ],
            },
            include: { patient: true },
            orderBy: { createdAt: 'asc' },
          })
        : [];

    const methodLabels: Record<string, string> = {
      PIX: 'Pix',
      CARD: 'Cartão',
      CASH: 'Dinheiro',
      TRANSFER: 'Transferência',
      PACKAGE: 'Pacote',
    };

    const resolvePartyForPatient = (patient: any) =>
      resolvePayerAndBeneficiary({
        name: patient.name ?? 'Paciente',
        cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
        hasFinancialGuardian: patient.hasFinancialGuardian,
        financialGuardianName: this.decryptClinicalNullable(patient.financialGuardianName ?? null, professionalId),
        financialGuardianCpf: this.decryptClinicalNullable(patient.financialGuardianCpf ?? null, professionalId),
        financialGuardianRelationship: this.decryptClinicalNullable(patient.financialGuardianRelationship ?? null, professionalId),
        financialResponsibleCpf: this.decryptClinicalNullable(patient.financialResponsibleCpf, professionalId),
        guardianName: this.decryptClinicalNullable(patient.guardianName, professionalId),
        guardianCpf: this.decryptClinicalNullable(patient.guardianCpf, professionalId),
        guardianRelationship: this.decryptClinicalNullable(patient.guardianRelationship, professionalId),
      });

    const monthlyBuckets = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      monthLabel: MONTH_FULL_PT_BR[idx + 1] ?? `Mês ${idx + 1}`,
      count: 0,
      totalCents: 0,
    }));
    const payerMap = new Map<
      string,
      { payerName: string; payerCpfFormatted: string | null; count: number; totalCents: number }
    >();
    const missingCpfMap = new Map<
      string,
      { patientId: string; patientName: string; reason: string; count: number; totalCents: number; fixUrl: string }
    >();
    const entries: Array<ReceitaSaudeEntry & { patientId: string }> = [];

    const recordEntry = (
      patient: any,
      payDate: Date,
      amountCents: number,
      paymentMethodLabel: string,
      description: string,
    ) => {
      const payDt = DateTime.fromJSDate(payDate, { zone });
      const party = resolvePartyForPatient(patient);
      const patientCpfFmt = formatCpfDisplay(party.beneficiaryCpf);
      const payerCpfFmt = formatCpfDisplay(party.payerCpf);

      const mIdx = Math.max(0, Math.min(11, payDt.month - 1));
      monthlyBuckets[mIdx]!.count += 1;
      monthlyBuckets[mIdx]!.totalCents += amountCents;

      const payerKey = payerCpfFmt || `NO_CPF:${patient.id}:${party.payerName}`;
      const existingPayer = payerMap.get(payerKey);
      if (existingPayer) {
        existingPayer.count += 1;
        existingPayer.totalCents += amountCents;
      } else {
        payerMap.set(payerKey, {
          payerName: party.payerName,
          payerCpfFormatted: payerCpfFmt,
          count: 1,
          totalCents: amountCents,
        });
      }

      if (!party.beneficiaryCpf || !party.payerCpf) {
        const reason =
          party.hasFinancialGuardian && !party.payerCpf
            ? 'CPF do responsável financeiro ausente'
            : 'CPF do paciente ausente';
        const existingMissing = missingCpfMap.get(patient.id);
        if (existingMissing) {
          existingMissing.count += 1;
          existingMissing.totalCents += amountCents;
        } else {
          missingCpfMap.set(patient.id, {
            patientId: patient.id,
            patientName: party.beneficiaryName,
            reason,
            count: 1,
            totalCents: amountCents,
            fixUrl: `/painel/pacientes/${patient.id}?aba=dados`,
          });
        }
      }

      entries.push({
        patientId: patient.id,
        paymentDateIso: payDt.toISODate()!,
        paymentDateLabel: payDt.toFormat('dd/MM/yyyy'),
        patientName: party.beneficiaryName,
        patientCpfFormatted: patientCpfFmt,
        payerCpfFormatted: payerCpfFmt,
        payerLabel: party.payerName,
        payerRelationship: party.payerRelationship,
        hasFinancialGuardian: party.hasFinancialGuardian,
        paymentMethodLabel,
        description,
        amountCents,
        amountFormatted: formatBrlCents(amountCents),
      });
    };

    for (const appt of paidAppointments) {
      if (appt.paymentMethod === 'PACKAGE') continue;
      if (!appt.patient) continue;
      const apptDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate();
      const amountCents =
        appt.priceCents ??
        resolveEffectiveSessionFeeCents(appt.patient, professional.defaultSessionPriceCents, apptDateIso) ??
        0;
      if (amountCents <= 0) continue;
      recordEntry(
        appt.patient,
        appt.paidAt ?? appt.startsAt,
        amountCents,
        methodLabels[appt.paymentMethod || 'PIX'] || appt.paymentMethod || 'Outro',
        `Sessão em ${DateTime.fromJSDate(appt.startsAt, { zone }).toFormat('dd/MM/yyyy')}${appt.status === AppointmentStatus.NO_SHOW ? ' (Falta cobrada)' : ''}`,
      );
    }

    for (const pkg of paidPackages) {
      if (pkg.totalPriceCents <= 0) continue;
      recordEntry(
        pkg.patient,
        pkg.paidAt ?? pkg.createdAt,
        pkg.totalPriceCents,
        methodLabels[pkg.paymentMethod || 'PIX'] || pkg.paymentMethod || 'Outro',
        `${pkg.name} (${pkg.totalSessions} sessões)`,
      );
    }

    entries.sort((a, b) => a.paymentDateIso.localeCompare(b.paymentDateIso));
    const totalCents = entries.reduce((sum, e) => sum + e.amountCents, 0);

    return {
      year: targetYear,
      professionalName: resolveProfessionalDisplayName(professional),
      professionalCrp: professional.crp ?? null,
      generatedAtLabel: nowDt.toFormat('dd/MM/yyyy HH:mm'),
      count: entries.length,
      totalCents,
      totalFormatted: formatBrlCents(totalCents),
      monthlySubtotals: monthlyBuckets.map((m) => ({
        ...m,
        totalFormatted: formatBrlCents(m.totalCents),
      })),
      payerTotals: Array.from(payerMap.values())
        .sort((a, b) => b.totalCents - a.totalCents)
        .map((p) => ({
          ...p,
          totalFormatted: formatBrlCents(p.totalCents),
        })),
      missingCpfWarnings: Array.from(missingCpfMap.values()).map((w) => ({
        ...w,
        totalFormatted: formatBrlCents(w.totalCents),
      })),
      entries,
    };
  }

  formatReceitaSaudeAnnualCsv(
    report: Awaited<ReturnType<PanelService['getReceitaSaudeAnnualReport']>>,
  ): string {
    const headers = [
      'Data Pagamento',
      'Beneficiario (Paciente)',
      'CPF Beneficiario',
      'Pagador (Responsavel financeiro)',
      'CPF Pagador / Responsavel',
      'Parentesco Pagador',
      'Forma Pagamento',
      'Descricao',
      'Valor (R$)',
    ];
    const lines = [headers.map((h) => escapeCsvCell(h)).join(';')];
    for (const e of report.entries) {
      lines.push(
        [
          e.paymentDateLabel,
          e.patientName,
          e.patientCpfFormatted || '',
          e.payerLabel,
          e.payerCpfFormatted || '',
          e.hasFinancialGuardian ? (e.payerRelationship || '') : 'Proprio',
          e.paymentMethodLabel,
          e.description,
          (e.amountCents / 100).toFixed(2).replace('.', ','),
        ]
          .map((cell) => escapeCsvCell(String(cell)))
          .join(';'),
      );
    }
    lines.push(
      [
        'TOTAL ANUAL',
        `${report.count} lancamento(s)`,
        '',
        '',
        '',
        '',
        '',
        String(report.year),
        (report.totalCents / 100).toFixed(2).replace('.', ','),
      ]
        .map((cell) => escapeCsvCell(String(cell)))
        .join(';'),
    );
    return `\uFEFF${lines.join('\r\n')}`;
  }

  buildAnnualReceitaSaudePdfExport(
    report: Awaited<ReturnType<PanelService['getReceitaSaudeAnnualReport']>>,
  ): Buffer {
    return buildAnnualReceitaSaudePdf({
      year: report.year,
      professionalName: report.professionalName,
      professionalCrp: report.professionalCrp,
      generatedAtLabel: report.generatedAtLabel,
      totalCount: report.count,
      totalCents: report.totalCents,
      totalFormatted: report.totalFormatted,
      monthlySubtotals: report.monthlySubtotals,
      payerTotals: report.payerTotals,
      missingCpfCount: report.missingCpfWarnings.length,
    });
  }

  async getAnnualIrpfStatement(
    professionalId: string,
    params: { year?: number; patientId: string },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const targetYear = params.year ?? nowDt.year;
    if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > 2100) {
      throw new PanelError('Ano inválido para extrato anual.', 400);
    }

    const patient = await this.prisma.patient.findFirst({
      where: { id: params.patientId, professionalId },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const yearStart = DateTime.fromObject({ year: targetYear, month: 1, day: 1 }, { zone })
      .startOf('day')
      .toJSDate();
    const yearEnd = DateTime.fromObject({ year: targetYear + 1, month: 1, day: 1 }, { zone })
      .startOf('day')
      .toJSDate();

    const paidAppointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        patientId: patient.id,
        paymentStatus: 'PAID',
        status: { not: AppointmentStatus.CANCELLED },
        OR: [
          { paidAt: { gte: yearStart, lt: yearEnd } },
          { paidAt: null, startsAt: { gte: yearStart, lt: yearEnd } },
        ],
      },
      orderBy: { startsAt: 'asc' },
    });

    const paidPackages =
      typeof this.prisma.patientPackage?.findMany === 'function'
        ? await this.prisma.patientPackage.findMany({
            where: {
              professionalId,
              patientId: patient.id,
              paymentStatus: 'PAID',
              OR: [
                { paidAt: { gte: yearStart, lt: yearEnd } },
                { paidAt: null, createdAt: { gte: yearStart, lt: yearEnd } },
              ],
            },
            orderBy: { createdAt: 'asc' },
          })
        : [];

    const methodLabels: Record<string, string> = {
      PIX: 'Pix',
      CARD: 'Cartão',
      CASH: 'Dinheiro',
      TRANSFER: 'Transferência',
      PACKAGE: 'Pacote',
    };

    const party = resolvePayerAndBeneficiary({
      name: patient.name ?? 'Paciente',
      cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
      hasFinancialGuardian: patient.hasFinancialGuardian,
      financialGuardianName: this.decryptClinicalNullable(patient.financialGuardianName ?? null, professionalId),
      financialGuardianCpf: this.decryptClinicalNullable(patient.financialGuardianCpf ?? null, professionalId),
      financialGuardianRelationship: this.decryptClinicalNullable(patient.financialGuardianRelationship ?? null, professionalId),
      financialResponsibleCpf: this.decryptClinicalNullable(patient.financialResponsibleCpf, professionalId),
      guardianName: this.decryptClinicalNullable(patient.guardianName, professionalId),
      guardianCpf: this.decryptClinicalNullable(patient.guardianCpf, professionalId),
      guardianRelationship: this.decryptClinicalNullable(patient.guardianRelationship, professionalId),
    });

    const monthlyBuckets = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      monthLabel: MONTH_FULL_PT_BR[idx + 1] ?? `Mês ${idx + 1}`,
      count: 0,
      totalCents: 0,
    }));
    const entries: ReceitaSaudeEntry[] = [];

    for (const appt of paidAppointments) {
      if (appt.paymentMethod === 'PACKAGE') continue;
      const apptDateIso = DateTime.fromJSDate(appt.startsAt, { zone }).toISODate();
      const amountCents =
        appt.priceCents ??
        resolveEffectiveSessionFeeCents(patient, professional.defaultSessionPriceCents, apptDateIso) ??
        0;
      if (amountCents <= 0) continue;
      const payDt = DateTime.fromJSDate(appt.paidAt ?? appt.startsAt, { zone });
      const mIdx = Math.max(0, Math.min(11, payDt.month - 1));
      monthlyBuckets[mIdx]!.count += 1;
      monthlyBuckets[mIdx]!.totalCents += amountCents;
      entries.push({
        paymentDateIso: payDt.toISODate()!,
        paymentDateLabel: payDt.toFormat('dd/MM/yyyy'),
        patientName: party.beneficiaryName,
        patientCpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
        payerCpfFormatted: formatCpfDisplay(party.payerCpf),
        payerLabel: party.payerName,
        payerRelationship: party.payerRelationship,
        hasFinancialGuardian: party.hasFinancialGuardian,
        paymentMethodLabel: methodLabels[appt.paymentMethod || 'PIX'] || appt.paymentMethod || 'Outro',
        description: `Sessão em ${DateTime.fromJSDate(appt.startsAt, { zone }).toFormat('dd/MM/yyyy')}${appt.status === AppointmentStatus.NO_SHOW ? ' (Falta cobrada)' : ''}`,
        amountCents,
        amountFormatted: formatBrlCents(amountCents),
      });
    }

    for (const pkg of paidPackages) {
      if (pkg.totalPriceCents <= 0) continue;
      const payDt = DateTime.fromJSDate(pkg.paidAt ?? pkg.createdAt, { zone });
      const mIdx = Math.max(0, Math.min(11, payDt.month - 1));
      monthlyBuckets[mIdx]!.count += 1;
      monthlyBuckets[mIdx]!.totalCents += pkg.totalPriceCents;
      entries.push({
        paymentDateIso: payDt.toISODate()!,
        paymentDateLabel: payDt.toFormat('dd/MM/yyyy'),
        patientName: party.beneficiaryName,
        patientCpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
        payerCpfFormatted: formatCpfDisplay(party.payerCpf),
        payerLabel: party.payerName,
        payerRelationship: party.payerRelationship,
        hasFinancialGuardian: party.hasFinancialGuardian,
        paymentMethodLabel: methodLabels[pkg.paymentMethod || 'PIX'] || pkg.paymentMethod || 'Outro',
        description: `${pkg.name} (${pkg.totalSessions} sessões)`,
        amountCents: pkg.totalPriceCents,
        amountFormatted: formatBrlCents(pkg.totalPriceCents),
      });
    }

    entries.sort((a, b) => a.paymentDateIso.localeCompare(b.paymentDateIso));
    const totalCents = entries.reduce((sum, e) => sum + e.amountCents, 0);

    return {
      year: targetYear,
      professionalName: resolveProfessionalDisplayName(professional),
      professionalCrp: professional.crp ?? null,
      professionalAddress: professional.clinicAddress ?? null,
      generatedAtLabel: nowDt.toFormat('dd/MM/yyyy HH:mm'),
      patientId: patient.id,
      patientName: party.beneficiaryName,
      patientCpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
      payerName: party.payerName,
      payerCpfFormatted: formatCpfDisplay(party.payerCpf),
      hasFinancialGuardian: party.hasFinancialGuardian,
      payerRelationship: party.payerRelationship,
      totalCount: entries.length,
      totalCents,
      totalFormatted: formatBrlCents(totalCents),
      monthlySubtotals: monthlyBuckets.map((m) => ({
        ...m,
        totalFormatted: formatBrlCents(m.totalCents),
      })),
      entries,
    };
  }

  buildAnnualIrpfStatementPdfExport(
    statement: Awaited<ReturnType<PanelService['getAnnualIrpfStatement']>>,
  ): Buffer {
    return buildAnnualIrpfStatementPdf(statement);
  }

  async getConsolidatedMonthlyReceipt(
    professionalId: string,
    params: {
      patientId: string;
      month: string;
      includeCid?: boolean;
      cidCode?: string | null;
      onlyPaid?: boolean;
    },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const monthDt = DateTime.fromFormat(params.month, 'yyyy-MM', {
      zone,
    }).startOf('month');

    if (!monthDt.isValid) {
      throw new PanelError('Mês inválido. Use o formato YYYY-MM.', 400);
    }

    let validatedCid: string | null = null;
    if (params.includeCid && params.cidCode && params.cidCode.trim().length > 0) {
      try {
        validatedCid = parseValidatedCidCode(params.cidCode);
      } catch (err) {
        throw new PanelError(
          err instanceof Error ? err.message : 'Código CID inválido.',
          400,
        );
      }
    }

    const patient = await this.prisma.patient.findFirst({
      where: {
        id: params.patientId,
        professionalId,
      },
    });
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }

    const monthStart = monthDt.toJSDate();
    const monthEnd = monthDt.plus({ months: 1 }).toJSDate();
    const onlyPaid = params.onlyPaid !== false;

    const appointments = await this.prisma.appointment.findMany({
      where: {
        professionalId,
        patientId: patient.id,
        status: { not: AppointmentStatus.CANCELLED },
        startsAt: { gte: monthStart, lt: monthEnd },
        ...(onlyPaid
          ? { paymentStatus: 'PAID' }
          : { paymentStatus: { not: 'EXEMPT' } }),
      },
      orderBy: { startsAt: 'asc' },
    });

    const eligible = appointments.filter((appt) => {
      if (appt.status === AppointmentStatus.CANCELLED) return false;
      if (
        appt.status === AppointmentStatus.NO_SHOW &&
        appt.absenceBillingMode === 'excused' &&
        appt.paymentStatus !== 'PAID'
      ) {
        return false;
      }
      if (appt.paymentStatus === 'EXEMPT') return false;
      if (onlyPaid && appt.paymentStatus !== 'PAID') return false;
      return true;
    });

    const methodLabels: Record<string, string> = {
      PIX: 'Pix',
      CARD: 'Cartão',
      CASH: 'Dinheiro',
      TRANSFER: 'Transferência',
      PACKAGE: 'Pacote',
    };

    const sessions = eligible.map((appt) => {
      const startDt = DateTime.fromJSDate(appt.startsAt, { zone });
      const dateIso = startDt.toISODate()!;
      const amountCents =
        appt.priceCents ??
        resolveEffectiveSessionFeeCents(
          patient,
          professional.defaultSessionPriceCents,
          dateIso,
        ) ??
        0;
      return {
        id: appt.id,
        dateIso,
        dateLabel: startDt.toFormat('dd/MM/yyyy'),
        timeLabel: startDt.toFormat('HH:mm'),
        modality: appt.modality,
        modalityLabel: appt.modality === AppointmentModality.IN_PERSON ? 'Presencial' : 'Online',
        status: appt.status,
        absenceBillingMode:
          appt.absenceBillingMode === 'billed' || appt.absenceBillingMode === 'excused'
            ? appt.absenceBillingMode
            : null,
        description:
          appt.status === AppointmentStatus.NO_SHOW
            ? 'Sessão de psicoterapia (falta cobrada)'
            : 'Sessão de psicoterapia',
        paymentStatus: appt.paymentStatus || 'PENDING',
        paymentMethodLabel: appt.paymentMethod
          ? methodLabels[appt.paymentMethod] || appt.paymentMethod
          : null,
        paidAtLabel: appt.paidAt
          ? DateTime.fromJSDate(appt.paidAt, { zone }).toFormat('dd/MM/yyyy')
          : null,
        amountCents,
        amountFormatted: formatBrlCents(amountCents),
      };
    });

    const totalCents = sessions.reduce((sum, s) => sum + s.amountCents, 0);
    const party = resolvePayerAndBeneficiary({
      name: patient.name ?? 'Paciente',
      cpf: this.decryptClinicalNullable(patient.cpf, professionalId),
      hasFinancialGuardian: patient.hasFinancialGuardian,
      financialGuardianName: this.decryptClinicalNullable(
        patient.financialGuardianName ?? null,
        professionalId,
      ),
      financialGuardianCpf: this.decryptClinicalNullable(
        patient.financialGuardianCpf ?? null,
        professionalId,
      ),
      financialGuardianRelationship: this.decryptClinicalNullable(
        patient.financialGuardianRelationship ?? null,
        professionalId,
      ),
      financialResponsibleCpf: this.decryptClinicalNullable(
        patient.financialResponsibleCpf,
        professionalId,
      ),
      guardianName: this.decryptClinicalNullable(patient.guardianName, professionalId),
      guardianCpf: this.decryptClinicalNullable(patient.guardianCpf, professionalId),
      guardianRelationship: this.decryptClinicalNullable(
        patient.guardianRelationship,
        professionalId,
      ),
    });

    const nowDt = DateTime.fromJSDate(now, { zone });
    return {
      month: monthDt.toFormat('yyyy-MM'),
      monthLabel: `${MONTH_FULL_PT_BR[monthDt.month] ?? ''} de ${monthDt.year}`,
      issuedAtIso: nowDt.toISODate()!,
      issuedAtLabel: nowDt.toFormat('dd/MM/yyyy'),
      onlyPaid,
      professional: {
        name: resolveProfessionalDisplayName(professional),
        crp: professional.crp ?? null,
        clinicAddress: professional.clinicAddress ?? null,
      },
      beneficiary: {
        name: party.beneficiaryName,
        cpf: party.beneficiaryCpf,
        cpfFormatted: formatCpfDisplay(party.beneficiaryCpf),
      },
      payer: {
        hasFinancialGuardian: party.hasFinancialGuardian,
        name: party.payerName,
        cpf: party.payerCpf,
        cpfFormatted: formatCpfDisplay(party.payerCpf),
        relationship: party.payerRelationship,
      },
      cidCode: validatedCid,
      sessions,
      sessionsCount: sessions.length,
      totalCents,
      totalFormatted: formatBrlCents(totalCents),
    };
  }

  async createAvailabilityOverride(
    professionalId: string,
    input: {
      date: string;
      type?: 'BLOCK' | 'OPEN';
      startTime?: string | null;
      endTime?: string | null;
      reason?: string | null;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    if (!DateTime.fromISO(input.date, { zone: professional.timezone }).isValid) {
      throw new PanelError('Data inválida.', 400);
    }

    const type =
      input.type === 'OPEN'
        ? AvailabilityOverrideType.OPEN
        : AvailabilityOverrideType.BLOCK;
    const startTime = input.startTime?.trim() || null;
    const endTime = input.endTime?.trim() || null;

    if ((startTime && !endTime) || (!startTime && endTime)) {
      throw new PanelError(
        'Informe horário de início e término ou deixe ambos em branco para o dia inteiro.',
        400,
      );
    }
    if (startTime && endTime && timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      throw new PanelError(
        'O horário inicial deve ser menor que o horário final.',
        400,
      );
    }

    if (type === AvailabilityOverrideType.OPEN && (!startTime || !endTime)) {
      const holiday = await this.getHolidaysService().getEffectiveHolidayByDate(
        professionalId,
        input.date,
        this.prisma,
      );
      if (!holiday) {
        throw new PanelError(
          'Aberturas extras exigem horário inicial e final.',
          400,
        );
      }
    }

    const created = await this.prisma.availabilityOverride.create({
      data: {
        professionalId,
        date: dateOnlyIsoToUtcDate(input.date),
        type,
        startTime,
        endTime,
        reason: this.trimOrNull(input.reason) ?? null,
      },
    });

    return {
      override: {
        id: created.id,
        date: toDateOnlyIso(created.date),
        type: created.type,
        startTime: created.startTime ?? null,
        endTime: created.endTime ?? null,
        reason: created.reason ?? null,
      },
    };
  }

  async updateAvailabilityOverride(
    professionalId: string,
    overrideId: string,
    input: {
      date?: string;
      startTime?: string | null;
      endTime?: string | null;
      reason?: string | null;
    },
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const existing = await this.prisma.availabilityOverride.findFirst({
      where: { id: overrideId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Bloqueio ou exceção não encontrados.', 404);
    }

    const nextDateIso = input.date ?? toDateOnlyIso(existing.date);
    if (!DateTime.fromISO(nextDateIso, { zone: professional.timezone }).isValid) {
      throw new PanelError('Data inválida.', 400);
    }

    const nextStart =
      input.startTime !== undefined ? input.startTime : existing.startTime;
    const nextEnd =
      input.endTime !== undefined ? input.endTime : existing.endTime;

    if ((nextStart && !nextEnd) || (!nextStart && nextEnd)) {
      throw new PanelError(
        'Informe horário de início e término ou deixe ambos em branco para o dia inteiro.',
        400,
      );
    }
    if (nextStart && nextEnd && timeToMinutes(nextStart) >= timeToMinutes(nextEnd)) {
      throw new PanelError(
        'O horário inicial deve ser menor que o horário final.',
        400,
      );
    }

    const updated = await this.prisma.availabilityOverride.update({
      where: { id: existing.id, professionalId },
      data: {
        ...(input.date !== undefined
          ? { date: dateOnlyIsoToUtcDate(nextDateIso) }
          : {}),
        ...(input.startTime !== undefined || input.endTime !== undefined
          ? {
              startTime: nextStart ?? null,
              endTime: nextEnd ?? null,
            }
          : {}),
        ...(input.reason !== undefined
          ? { reason: this.trimOrNull(input.reason) ?? null }
          : {}),
      },
    });

    return {
      override: {
        id: updated.id,
        date: toDateOnlyIso(updated.date),
        type: updated.type,
        startTime: updated.startTime ?? null,
        endTime: updated.endTime ?? null,
        reason: updated.reason ?? null,
      },
    };
  }

  async deleteAvailabilityOverride(professionalId: string, overrideId: string) {
    await this.findProfessionalOrThrow(professionalId);
    const existing = await this.prisma.availabilityOverride.findFirst({
      where: { id: overrideId, professionalId },
      select: { id: true },
    });
    if (!existing) {
      throw new PanelError('Bloqueio ou exceção não encontrados.', 404);
    }

    await this.prisma.availabilityOverride.delete({
      where: { id: existing.id, professionalId },
    });

    return { deleted: true, id: existing.id };
  }

  /* =========================================================================
   * Precificação, Simulador Regional e Governança de Reajustes
   * ========================================================================= */

  private mapPricingProfileRow(
    row: {
      fixedCostsCents: number;
      fixedCostsBreakdown: unknown;
      desiredNetIncomeCents: number;
      taxRateBps: number;
      weeklyClinicalHours: number;
      sessionDurationMinutes: number;
      nonClinicalMinutesPerSession: number;
      workingMonthsPerYear: number;
      targetPaidMonthsPerYear: number;
      customLossRateBps: number | null;
      regionCode: string | null;
      regionLabel: string | null;
      localAvgSalaryCents: number;
      audienceIncomeMultiplierBps: number;
      therapyIncomeShareBps: number;
      socialIncomeShareBps: number;
      socialSlotsCount: number;
      manualOnlineWeightBps: number | null;
      inflationIndex: string;
      customInflationBps: number;
      roundingStepCents: number;
      defaultNoticeDays: number;
    } | null,
    professional: { sessionDurationMinutes: number },
  ): PricingProfileInput {
    if (!row) {
      return {
        ...DEFAULT_PRICING_PROFILE,
        sessionDurationMinutes:
          professional.sessionDurationMinutes ||
          DEFAULT_PRICING_PROFILE.sessionDurationMinutes,
      };
    }
    const idx =
      row.inflationIndex === 'INPC_12M' || row.inflationIndex === 'CUSTOM'
        ? (row.inflationIndex as InflationIndexCode)
        : 'IPCA_12M';
    return {
      fixedCostsCents: row.fixedCostsCents,
      fixedCostsBreakdown:
        row.fixedCostsBreakdown && typeof row.fixedCostsBreakdown === 'object'
          ? (row.fixedCostsBreakdown as PricingProfileInput['fixedCostsBreakdown'])
          : null,
      desiredNetIncomeCents: row.desiredNetIncomeCents,
      taxRateBps: row.taxRateBps,
      weeklyClinicalHours: row.weeklyClinicalHours,
      sessionDurationMinutes: row.sessionDurationMinutes,
      nonClinicalMinutesPerSession: row.nonClinicalMinutesPerSession,
      workingMonthsPerYear: row.workingMonthsPerYear,
      targetPaidMonthsPerYear: row.targetPaidMonthsPerYear,
      customLossRateBps: row.customLossRateBps ?? null,
      regionCode: row.regionCode ?? 'BR_AVG',
      regionLabel: row.regionLabel ?? 'Média Nacional (PNAD Contínua)',
      localAvgSalaryCents: row.localAvgSalaryCents,
      audienceIncomeMultiplierBps: row.audienceIncomeMultiplierBps,
      therapyIncomeShareBps: row.therapyIncomeShareBps,
      socialIncomeShareBps: row.socialIncomeShareBps,
      socialSlotsCount: row.socialSlotsCount,
      manualOnlineWeightBps: row.manualOnlineWeightBps ?? null,
      inflationIndex: idx,
      customInflationBps: row.customInflationBps,
      roundingStepCents: row.roundingStepCents,
      defaultNoticeDays: row.defaultNoticeDays,
    };
  }

  async getPricingOverview(professionalId: string, now = new Date()) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const nowDt = DateTime.fromJSDate(now, { zone });
    const todayIso = nowDt.toISODate()!;
    const cutoff90d = nowDt.minus({ days: 90 }).startOf('day').toJSDate();
    const cutoff60d = nowDt.minus({ days: 60 }).startOf('day').toJSDate();
    const tomorrowEnd = nowDt.plus({ days: 1 }).endOf('day').toJSDate();

    const [
      profileRow,
      activeRules,
      appts90d,
      waitingListCount,
      activePatients,
      allLogs,
    ] = await Promise.all([
      typeof this.prisma.professionalPricingProfile?.findUnique === 'function'
        ? this.prisma.professionalPricingProfile
            .findUnique({ where: { professionalId } })
            .catch(() => null)
        : Promise.resolve(null),
      typeof this.prisma.availabilityRule?.findMany === 'function'
        ? this.prisma.availabilityRule
            .findMany({ where: { professionalId, isActive: true } })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.appointment
        .findMany({
          where: {
            professionalId,
            startsAt: { gte: cutoff90d, lte: tomorrowEnd },
          },
          select: {
            id: true,
            patientId: true,
            startsAt: true,
            endsAt: true,
            status: true,
            modality: true,
            priceCents: true,
            paymentStatus: true,
            patientPackageId: true,
          },
        })
        .catch(() => []),
      typeof this.prisma.patient?.count === 'function'
        ? this.prisma.patient
            .count({ where: { professionalId, waitingList: true } })
            .catch(() => 0)
        : Promise.resolve(0),
      this.prisma.patient
        .findMany({
          where: { professionalId, status: 'ACTIVE' },
          orderBy: { name: 'asc' },
          include: {
            packages: {
              where: { status: 'ACTIVE' },
              orderBy: { createdAt: 'desc' },
              take: 3,
            },
            appointments: {
              where: {
                professionalId,
                status: {
                  in: [
                    AppointmentStatus.COMPLETED,
                    AppointmentStatus.CONFIRMED,
                    AppointmentStatus.NO_SHOW,
                  ],
                },
              },
              orderBy: { startsAt: 'asc' },
              select: {
                startsAt: true,
                priceCents: true,
                paymentStatus: true,
              },
            },
          },
        })
        .catch(() => []),
      typeof this.prisma.priceAdjustmentLog?.findMany === 'function'
        ? this.prisma.priceAdjustmentLog
            .findMany({
              where: { professionalId },
              orderBy: { createdAt: 'desc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const profile = this.mapPricingProfileRow(profileRow, professional);

    // Telemetry calculation (zero N+1)
    let weeklyRuleMinutes = 0;
    for (const rule of activeRules) {
      const diff = timeToMinutes(rule.endTime) - timeToMinutes(rule.startTime);
      if (diff > 0) weeklyRuleMinutes += diff;
    }
    const effectiveWeeklyMins =
      weeklyRuleMinutes > 0
        ? weeklyRuleMinutes
        : Math.max(60, profile.weeklyClinicalHours * 60);
    const sessionDur = Math.max(15, profile.sessionDurationMinutes || 50);
    const capacity60dSessions = (effectiveWeeklyMins / sessionDur) * (60 / 7);

    const appts60dActive = appts90d.filter(
      (a) =>
        a.startsAt >= cutoff60d &&
        a.startsAt <= now &&
        (a.status === AppointmentStatus.CONFIRMED ||
          a.status === AppointmentStatus.COMPLETED),
    );
    const occupancy60dPct =
      capacity60dSessions > 0
        ? Number(
            Math.min(130, (appts60dActive.length / capacity60dSessions) * 100).toFixed(1),
          )
        : 0;

    const past90d = appts90d.filter((a) => a.startsAt <= now);
    const lost90d = past90d.filter(
      (a) =>
        a.status === AppointmentStatus.NO_SHOW ||
        a.status === AppointmentStatus.CANCELLED,
    );
    const realLossRate90dBps =
      past90d.length >= 5
        ? Math.round((lost90d.length / past90d.length) * 10000)
        : 1000;

    const nonCancelled90d = appts90d.filter(
      (a) => a.status !== AppointmentStatus.CANCELLED,
    );
    const online90d = nonCancelled90d.filter(
      (a) => a.modality === AppointmentModality.ONLINE,
    );
    const realOnlineRatio90dBps =
      nonCancelled90d.length > 0
        ? Math.round((online90d.length / nonCancelled90d.length) * 10000)
        : professional.offersOnline && !professional.offersInPerson
          ? 10000
          : !professional.offersOnline && professional.offersInPerson
            ? 0
            : 5000;

    const priced90d = nonCancelled90d.filter(
      (a) =>
        (a.status === AppointmentStatus.COMPLETED ||
          a.status === AppointmentStatus.CONFIRMED) &&
        typeof a.priceCents === 'number' &&
        a.priceCents > 0,
    );
    const currentAvgTicketCents =
      priced90d.length > 0
        ? Math.round(
            priced90d.reduce((acc, a) => acc + Number(a.priceCents || 0), 0) /
              priced90d.length,
          )
        : professional.defaultSessionPriceCents ?? null;

    const telemetry = {
      occupancy60dPct,
      realLossRate90dBps,
      realOnlineRatio90dBps,
      waitingListCount,
      currentAvgTicketCents,
      currentDefaultPriceCents: professional.defaultSessionPriceCents ?? null,
      sampleSessions90d: nonCancelled90d.length,
    };

    const evaluation = evaluatePricingModel(profile, telemetry);

    // Map adjustment logs per patient & global
    const lastGlobalLog =
      allLogs.find((l) => l.scope === 'GLOBAL' && l.status === 'APPLIED') ?? null;
    const latestAppliedByPatient = new Map<string, (typeof allLogs)[number]>();
    const scheduledByPatient = new Map<string, (typeof allLogs)[number]>();
    for (const log of allLogs) {
      if (log.scope !== 'PATIENT' || !log.patientId) continue;
      if (log.status === 'APPLIED' && !latestAppliedByPatient.has(log.patientId)) {
        latestAppliedByPatient.set(log.patientId, log);
      }
      if (
        (log.status === 'SCHEDULED' || log.status === 'NOTIFIED') &&
        log.effectiveFrom > todayIso &&
        !scheduledByPatient.has(log.patientId)
      ) {
        scheduledByPatient.set(log.patientId, log);
      }
    }

    const portfolioInputs: PortfolioPatientPricingInput[] = activePatients.map((p) => {
      const currentPriceCents =
        p.sessionFeeCents ??
        p.customSessionPriceCents ??
        professional.defaultSessionPriceCents ??
        0;
      const appliedLog = latestAppliedByPatient.get(p.id) ?? null;
      const schedLog = scheduledByPatient.get(p.id) ?? null;

      let lastAdjIso: string | null = appliedLog?.effectiveFrom ?? null;
      let isEstimatedFromHistory = false;
      if (!lastAdjIso) {
        const matchingAppt = (p.appointments ?? []).find(
          (a) =>
            currentPriceCents > 0 &&
            a.priceCents === currentPriceCents &&
            (a.paymentStatus === 'PAID' || a.startsAt <= now),
        );
        const firstAppt = (p.appointments ?? [])[0] ?? null;
        if (matchingAppt) {
          lastAdjIso = DateTime.fromJSDate(matchingAppt.startsAt, { zone }).toISODate();
          isEstimatedFromHistory = true;
        } else if (firstAppt) {
          lastAdjIso = DateTime.fromJSDate(firstAppt.startsAt, { zone }).toISODate();
          isEstimatedFromHistory = true;
        } else if (p.feeUpdatedAt) {
          lastAdjIso = DateTime.fromJSDate(p.feeUpdatedAt, { zone }).toISODate();
          isEstimatedFromHistory = true;
        } else if (p.createdAt) {
          lastAdjIso = DateTime.fromJSDate(p.createdAt, { zone }).toISODate();
          isEstimatedFromHistory = true;
        }
      }

      const activePkg = (p.packages ?? []).find(
        (pk) => pk.status === 'ACTIVE' && pk.usedSessions < pk.totalSessions,
      );

      return {
        patientId: p.id,
        patientName: p.name ?? 'Paciente',
        billingPlan: p.billingPlan ?? 'PER_SESSION',
        currentPriceCents,
        hasActivePackage: Boolean(activePkg),
        activePackageName: activePkg?.name ?? null,
        lastAdjustmentDateIso: lastAdjIso,
        isEstimatedFromHistory,
        scheduledAdjustment: schedLog
          ? {
              logId: schedLog.id,
              newPriceCents: schedLog.newPriceCents,
              effectiveFrom: schedLog.effectiveFrom,
              status: schedLog.status as PriceAdjustmentStatus,
              notifiedAt: schedLog.notifiedAt
                ? schedLog.notifiedAt.toISOString()
                : null,
            }
          : null,
        sessionsPerMonthEstimate: 4,
      };
    });

    const portfolio = evaluatePortfolioAdjustments(
      portfolioInputs,
      evaluation,
      todayIso,
    );
    const eligibleCount = portfolio.filter((p) => p.classification === 'ELIGIBLE').length;
    const scheduledCount = allLogs.filter(
      (l) =>
        (l.status === 'SCHEDULED' || l.status === 'NOTIFIED') &&
        l.effectiveFrom > todayIso,
    ).length;

    const defaultSelectedItems = portfolio
      .filter((p) => p.defaultSelected)
      .map((p) => ({
        currentPriceCents: p.currentPriceCents,
        newPriceCents: p.suggestedNewPriceCents,
        sessionsPerMonth: p.sessionsPerMonthEstimate,
      }));
    const defaultChurnSummary = computeTolerableChurn(defaultSelectedItems);

    return {
      todayIso,
      timezone: zone,
      defaultEffectiveFrom: nowDt
        .plus({ days: Math.max(1, profile.defaultNoticeDays || 30) })
        .toISODate()!,
      profile,
      presets: {
        regions: REGIONAL_SALARY_PRESETS,
        inflationIndices: INFLATION_INDEX_PRESETS,
      },
      telemetry,
      evaluation,
      governance: {
        lastGlobalAdjustment: lastGlobalLog
          ? {
              id: lastGlobalLog.id,
              previousPriceCents: lastGlobalLog.previousPriceCents,
              newPriceCents: lastGlobalLog.newPriceCents,
              deltaBps: lastGlobalLog.deltaBps,
              effectiveFrom: lastGlobalLog.effectiveFrom,
              appliedAt: lastGlobalLog.appliedAt
                ? lastGlobalLog.appliedAt.toISOString()
                : lastGlobalLog.createdAt.toISOString(),
            }
          : null,
        eligibleCount,
        scheduledCount,
        occupancy60dPct,
      },
      portfolio,
      defaultChurnSummary,
    };
  }

  async upsertPricingProfile(
    professionalId: string,
    input: Partial<PricingProfileInput>,
    now = new Date(),
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const data = {
      ...(input.fixedCostsCents !== undefined
        ? { fixedCostsCents: Math.max(0, Math.round(input.fixedCostsCents)) }
        : {}),
      ...(input.fixedCostsBreakdown !== undefined
        ? {
            fixedCostsBreakdown:
              input.fixedCostsBreakdown === null
                ? Prisma.JsonNull
                : (input.fixedCostsBreakdown as Prisma.InputJsonValue),
          }
        : {}),
      ...(input.desiredNetIncomeCents !== undefined
        ? { desiredNetIncomeCents: Math.max(0, Math.round(input.desiredNetIncomeCents)) }
        : {}),
      ...(input.taxRateBps !== undefined
        ? { taxRateBps: Math.max(0, Math.min(5000, Math.round(input.taxRateBps))) }
        : {}),
      ...(input.weeklyClinicalHours !== undefined
        ? { weeklyClinicalHours: Math.max(1, Math.min(70, Math.round(input.weeklyClinicalHours))) }
        : {}),
      ...(input.sessionDurationMinutes !== undefined
        ? {
            sessionDurationMinutes: Math.max(
              15,
              Math.min(180, Math.round(input.sessionDurationMinutes)),
            ),
          }
        : {}),
      ...(input.nonClinicalMinutesPerSession !== undefined
        ? {
            nonClinicalMinutesPerSession: Math.max(
              0,
              Math.min(120, Math.round(input.nonClinicalMinutesPerSession)),
            ),
          }
        : {}),
      ...(input.workingMonthsPerYear !== undefined
        ? {
            workingMonthsPerYear: Math.max(
              1,
              Math.min(12, Math.round(input.workingMonthsPerYear)),
            ),
          }
        : {}),
      ...(input.targetPaidMonthsPerYear !== undefined
        ? {
            targetPaidMonthsPerYear: Math.max(
              1,
              Math.min(16, Math.round(input.targetPaidMonthsPerYear)),
            ),
          }
        : {}),
      ...(input.customLossRateBps !== undefined
        ? {
            customLossRateBps:
              input.customLossRateBps === null
                ? null
                : Math.max(0, Math.min(6000, Math.round(input.customLossRateBps))),
          }
        : {}),
      ...(input.regionCode !== undefined ? { regionCode: input.regionCode } : {}),
      ...(input.regionLabel !== undefined ? { regionLabel: input.regionLabel } : {}),
      ...(input.localAvgSalaryCents !== undefined
        ? { localAvgSalaryCents: Math.max(50000, Math.round(input.localAvgSalaryCents)) }
        : {}),
      ...(input.audienceIncomeMultiplierBps !== undefined
        ? {
            audienceIncomeMultiplierBps: Math.max(
              5000,
              Math.min(60000, Math.round(input.audienceIncomeMultiplierBps)),
            ),
          }
        : {}),
      ...(input.therapyIncomeShareBps !== undefined
        ? {
            therapyIncomeShareBps: Math.max(
              200,
              Math.min(3000, Math.round(input.therapyIncomeShareBps)),
            ),
          }
        : {}),
      ...(input.socialIncomeShareBps !== undefined
        ? {
            socialIncomeShareBps: Math.max(
              100,
              Math.min(1500, Math.round(input.socialIncomeShareBps)),
            ),
          }
        : {}),
      ...(input.socialSlotsCount !== undefined
        ? { socialSlotsCount: Math.max(0, Math.min(40, Math.round(input.socialSlotsCount))) }
        : {}),
      ...(input.manualOnlineWeightBps !== undefined
        ? {
            manualOnlineWeightBps:
              input.manualOnlineWeightBps === null
                ? null
                : Math.max(0, Math.min(10000, Math.round(input.manualOnlineWeightBps))),
          }
        : {}),
      ...(input.inflationIndex !== undefined
        ? { inflationIndex: input.inflationIndex }
        : {}),
      ...(input.customInflationBps !== undefined
        ? {
            customInflationBps: Math.max(
              0,
              Math.min(5000, Math.round(input.customInflationBps)),
            ),
          }
        : {}),
      ...(input.roundingStepCents !== undefined
        ? {
            roundingStepCents:
              input.roundingStepCents === 100 ||
              input.roundingStepCents === 500 ||
              input.roundingStepCents === 1000
                ? input.roundingStepCents
                : 500,
          }
        : {}),
      ...(input.defaultNoticeDays !== undefined
        ? { defaultNoticeDays: Math.max(0, Math.min(180, Math.round(input.defaultNoticeDays))) }
        : {}),
    };

    await this.prisma.professionalPricingProfile.upsert({
      where: { professionalId },
      create: {
        professionalId,
        ...data,
      },
      update: data,
    });

    return this.getPricingOverview(professionalId, now);
  }

  async applyGlobalSessionPrice(
    professionalId: string,
    input: {
      newPriceCents: number;
      basis: PriceAdjustmentBasis;
      basisNote?: string | null;
      effectiveFrom?: string;
    },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const todayIso = DateTime.fromJSDate(now, { zone }).toISODate()!;
    const effectiveFrom = input.effectiveFrom || todayIso;
    const previousPriceCents = professional.defaultSessionPriceCents ?? null;
    const deltaBps = computeDeltaBps(previousPriceCents, input.newPriceCents);

    const log = await this.prisma.$transaction(async (tx) => {
      await tx.professional.update({
        where: { id: professionalId },
        data: { defaultSessionPriceCents: input.newPriceCents },
      });

      return tx.priceAdjustmentLog.create({
        data: {
          professionalId,
          scope: 'GLOBAL',
          patientId: null,
          previousPriceCents,
          newPriceCents: input.newPriceCents,
          deltaBps,
          basis: input.basis,
          basisNote: this.trimOrNull(input.basisNote) ?? null,
          status: 'APPLIED',
          effectiveFrom,
          appliedAt: now,
          notifiedAt: null,
          updatedAppointmentsCount: 0,
        },
      });
    });

    return {
      previousPriceCents,
      newPriceCents: input.newPriceCents,
      log: {
        id: log.id,
        scope: log.scope,
        previousPriceCents: log.previousPriceCents,
        newPriceCents: log.newPriceCents,
        deltaBps: log.deltaBps,
        basis: log.basis,
        basisNote: log.basisNote,
        status: log.status,
        effectiveFrom: log.effectiveFrom,
        appliedAt: log.appliedAt ? log.appliedAt.toISOString() : null,
        createdAt: log.createdAt.toISOString(),
      },
    };
  }

  async applyOrSchedulePatientAdjustments(
    professionalId: string,
    input: {
      effectiveFrom: string;
      basis: PriceAdjustmentBasis;
      basisNote?: string | null;
      updateFutureUnpaidAppointments: boolean;
      items: Array<{ patientId: string; newPriceCents: number }>;
    },
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const effDt = DateTime.fromISO(input.effectiveFrom, { zone });
    if (!effDt.isValid) {
      throw new PanelError('Data de vigência inválida.', 400);
    }
    const todayIso = DateTime.fromJSDate(now, { zone }).toISODate()!;
    const isImmediate = input.effectiveFrom <= todayIso;
    const effectiveStartUtc = effDt.startOf('day').toJSDate();

    const uniqueIds = Array.from(new Set(input.items.map((i) => i.patientId)));
    if (uniqueIds.length === 0) {
      throw new PanelError('Selecione ao menos um paciente para reajuste.', 400);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const ownedPatients = await tx.patient.findMany({
        where: {
          professionalId,
          id: { in: uniqueIds },
        },
        select: {
          id: true,
          name: true,
          sessionFeeCents: true,
          customSessionPriceCents: true,
        },
      });
      if (ownedPatients.length !== uniqueIds.length) {
        throw new PanelError(
          'Um ou mais pacientes não pertencem à sua conta.',
          404,
        );
      }
      const patientById = new Map(ownedPatients.map((p) => [p.id, p]));

      let totalUpdatedAppointments = 0;
      let totalSkippedPaid = 0;
      let totalSkippedPackage = 0;
      const createdLogs = [];

      for (const item of input.items) {
        const pat = patientById.get(item.patientId)!;
        const previousPriceCents =
          pat.sessionFeeCents ??
          pat.customSessionPriceCents ??
          professional.defaultSessionPriceCents ??
          null;
        const deltaBps = computeDeltaBps(previousPriceCents, item.newPriceCents);

        // Supersede any existing future SCHEDULED/NOTIFIED logs for this patient
        await tx.priceAdjustmentLog.updateMany({
          where: {
            professionalId,
            patientId: pat.id,
            scope: 'PATIENT',
            status: { in: ['SCHEDULED', 'NOTIFIED'] },
          },
          data: { status: 'CANCELLED' },
        });

        if (isImmediate) {
          await tx.patient.update({
            where: { id: pat.id },
            data: {
              customSessionPriceCents: item.newPriceCents,
              sessionFeeCents: item.newPriceCents,
              feeUpdatedAt: now,
              scheduledFeeCents: null,
              scheduledFeeEffectiveDate: null,
            },
          });
        } else {
          await tx.patient.update({
            where: { id: pat.id },
            data: {
              scheduledFeeCents: item.newPriceCents,
              scheduledFeeEffectiveDate: dateOnlyIsoToUtcDate(input.effectiveFrom),
            },
          });
        }

        let updatedForPatient = 0;
        if (input.updateFutureUnpaidAppointments) {
          const futureCandidates = await tx.appointment.findMany({
            where: {
              professionalId,
              patientId: pat.id,
              startsAt: { gte: effectiveStartUtc },
              status: {
                in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED],
              },
            },
            select: {
              id: true,
              paymentStatus: true,
              patientPackageId: true,
            },
          });

          const eligibleIds: string[] = [];
          for (const appt of futureCandidates) {
            if (appt.paymentStatus === 'PAID') {
              totalSkippedPaid += 1;
              continue;
            }
            if (appt.patientPackageId) {
              totalSkippedPackage += 1;
              continue;
            }
            eligibleIds.push(appt.id);
          }

          if (eligibleIds.length > 0) {
            const upd = await tx.appointment.updateMany({
              where: {
                professionalId,
                id: { in: eligibleIds },
                paymentStatus: { not: 'PAID' },
                patientPackageId: null,
              },
              data: { priceCents: item.newPriceCents },
            });
            updatedForPatient = upd.count;
            totalUpdatedAppointments += upd.count;
          }
        }

        const log = await tx.priceAdjustmentLog.create({
          data: {
            professionalId,
            scope: 'PATIENT',
            patientId: pat.id,
            previousPriceCents,
            newPriceCents: item.newPriceCents,
            deltaBps,
            basis: input.basis,
            basisNote: this.trimOrNull(input.basisNote) ?? null,
            status: isImmediate ? 'APPLIED' : 'SCHEDULED',
            effectiveFrom: input.effectiveFrom,
            appliedAt: isImmediate ? now : null,
            notifiedAt: null,
            updatedAppointmentsCount: updatedForPatient,
          },
        });
        createdLogs.push({
          id: log.id,
          patientId: pat.id,
          patientName: pat.name ?? 'Paciente',
          previousPriceCents: log.previousPriceCents,
          newPriceCents: log.newPriceCents,
          deltaBps: log.deltaBps,
          status: log.status,
          effectiveFrom: log.effectiveFrom,
          updatedAppointmentsCount: log.updatedAppointmentsCount,
        });
      }

      return {
        logs: createdLogs,
        summary: {
          totalPatients: createdLogs.length,
          status: isImmediate ? ('APPLIED' as const) : ('SCHEDULED' as const),
          effectiveFrom: input.effectiveFrom,
          updatedAppointmentsCount: totalUpdatedAppointments,
          skippedPaidCount: totalSkippedPaid,
          skippedPackageCount: totalSkippedPackage,
        },
      };
    });

    return result;
  }

  async updatePriceAdjustmentLog(
    professionalId: string,
    logId: string,
    action: 'mark_notified' | 'apply_now' | 'cancel',
    now = new Date(),
  ) {
    const professional = await this.findProfessionalOrThrow(professionalId);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const todayIso = DateTime.fromJSDate(now, { zone }).toISODate()!;

    const existing = await this.prisma.priceAdjustmentLog.findFirst({
      where: { id: logId, professionalId },
    });
    if (!existing) {
      throw new PanelError('Registro de reajuste não encontrado.', 404);
    }

    if (action === 'mark_notified') {
      if (existing.status === 'CANCELLED') {
        throw new PanelError('Não é possível marcar aviso em reajuste cancelado.', 409);
      }
      const nextStatus =
        existing.status === 'SCHEDULED' ? 'NOTIFIED' : existing.status;
      const updated = await this.prisma.priceAdjustmentLog.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          notifiedAt: now,
        },
      });
      return {
        log: {
          id: updated.id,
          status: updated.status,
          notifiedAt: updated.notifiedAt ? updated.notifiedAt.toISOString() : null,
          appliedAt: updated.appliedAt ? updated.appliedAt.toISOString() : null,
          effectiveFrom: updated.effectiveFrom,
        },
      };
    }

    if (action === 'cancel') {
      if (existing.status !== 'SCHEDULED' && existing.status !== 'NOTIFIED') {
        throw new PanelError(
          'Somente reajustes agendados podem ser cancelados.',
          409,
        );
      }
      const updated = await this.prisma.$transaction(async (tx) => {
        const cancelled = await tx.priceAdjustmentLog.update({
          where: { id: existing.id },
          data: { status: 'CANCELLED' },
        });
        if (existing.scope === 'PATIENT' && existing.patientId) {
          await tx.patient.updateMany({
            where: {
              id: existing.patientId,
              professionalId,
              scheduledFeeCents: existing.newPriceCents,
            },
            data: {
              scheduledFeeCents: null,
              scheduledFeeEffectiveDate: null,
            },
          });
        }
        return cancelled;
      });
      return {
        log: {
          id: updated.id,
          status: updated.status,
          notifiedAt: updated.notifiedAt ? updated.notifiedAt.toISOString() : null,
          appliedAt: updated.appliedAt ? updated.appliedAt.toISOString() : null,
          effectiveFrom: updated.effectiveFrom,
        },
      };
    }

    // apply_now
    if (existing.status !== 'SCHEDULED' && existing.status !== 'NOTIFIED') {
      throw new PanelError(
        'Este reajuste já foi aplicado ou cancelado.',
        409,
      );
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.scope === 'PATIENT' && existing.patientId) {
        await tx.patient.updateMany({
          where: { id: existing.patientId, professionalId },
          data: {
            customSessionPriceCents: existing.newPriceCents,
            sessionFeeCents: existing.newPriceCents,
            feeUpdatedAt: now,
            scheduledFeeCents: null,
            scheduledFeeEffectiveDate: null,
          },
        });
      } else if (existing.scope === 'GLOBAL') {
        await tx.professional.update({
          where: { id: professionalId },
          data: { defaultSessionPriceCents: existing.newPriceCents },
        });
      }
      return tx.priceAdjustmentLog.update({
        where: { id: existing.id },
        data: {
          status: 'APPLIED',
          appliedAt: now,
          effectiveFrom: todayIso,
        },
      });
    });

    return {
      log: {
        id: updated.id,
        status: updated.status,
        notifiedAt: updated.notifiedAt ? updated.notifiedAt.toISOString() : null,
        appliedAt: updated.appliedAt ? updated.appliedAt.toISOString() : null,
        effectiveFrom: updated.effectiveFrom,
      },
    };
  }

  async listPriceAdjustmentLogs(
    professionalId: string,
    filters?: {
      year?: number;
      scope?: 'ALL' | PriceAdjustmentScope;
      patientId?: string;
    },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const where: Prisma.PriceAdjustmentLogWhereInput = {
      professionalId,
      ...(filters?.scope && filters.scope !== 'ALL'
        ? { scope: filters.scope }
        : {}),
      ...(filters?.patientId ? { patientId: filters.patientId } : {}),
    };

    const rows = await this.prisma.priceAdjustmentLog.findMany({
      where,
      include: {
        patient: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });

    const filtered = filters?.year
      ? rows.filter((r) => {
          const effYear = Number(String(r.effectiveFrom || '').slice(0, 4));
          const createdYear = r.createdAt.getUTCFullYear();
          return effYear === filters.year || createdYear === filters.year;
        })
      : rows;

    return {
      logs: filtered.map((r) => ({
        id: r.id,
        scope: r.scope as PriceAdjustmentScope,
        patientId: r.patientId,
        patientName: r.patient?.name ?? null,
        previousPriceCents: r.previousPriceCents,
        newPriceCents: r.newPriceCents,
        deltaBps: r.deltaBps,
        basis: r.basis as PriceAdjustmentBasis,
        basisNote: r.basisNote,
        status: r.status as PriceAdjustmentStatus,
        effectiveFrom: r.effectiveFrom,
        appliedAt: r.appliedAt ? r.appliedAt.toISOString() : null,
        notifiedAt: r.notifiedAt ? r.notifiedAt.toISOString() : null,
        updatedAppointmentsCount: r.updatedAppointmentsCount,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Resolves effective price for a patient on a specific target date combining
   * scheduled/notified logs from price_adjustment_logs with patient & global fee fallback.
   */
  async resolveEffectiveSessionPriceForDate(
    professionalId: string,
    patient: {
      id?: string;
      sessionFeeCents?: number | null;
      customSessionPriceCents?: number | null;
      scheduledFeeCents?: number | null;
      scheduledFeeEffectiveDate?: Date | string | null;
    } | null,
    targetDateIso: string,
    globalDefaultFeeCents: number | null,
  ): Promise<number | null> {
    if (!patient?.id || typeof this.prisma.priceAdjustmentLog?.findMany !== 'function') {
      return resolveEffectiveSessionPriceCents(
        patient,
        targetDateIso,
        null,
        globalDefaultFeeCents,
      );
    }
    const scheduled = await this.prisma.priceAdjustmentLog
      .findMany({
        where: {
          professionalId,
          patientId: patient.id,
          scope: 'PATIENT',
          status: { in: ['SCHEDULED', 'NOTIFIED'] },
        },
        select: { newPriceCents: true, effectiveFrom: true, status: true },
      })
      .catch(() => []);
    return resolveEffectiveSessionPriceCents(
      patient,
      targetDateIso,
      scheduled,
      globalDefaultFeeCents,
    );
  }

  /* ============================================================
   * Integração Financeiro × Sessão × Recibos + Receita Saúde
   * ============================================================ */

  async listIssuedReceipts(
    professionalId: string,
    filters: { patientId?: string; appointmentId?: string } = {},
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      const receipts = await this.getReceiptsService().listReceipts(
        professionalId,
        filters,
      );
      return { receipts };
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async renderIssuedReceiptPdf(professionalId: string, receiptId: string) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      return await this.getReceiptsService().renderReceiptPdfById(
        professionalId,
        receiptId,
      );
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async sendIssuedReceiptEmail(
    professionalId: string,
    receiptId: string,
    input: { recipientEmail?: string | null } = {},
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      return await this.getReceiptsService().enqueueReceiptPdfEmail(
        professionalId,
        receiptId,
        { recipientEmail: input.recipientEmail ?? null },
      );
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async issueAppointmentReceiptPdf(
    professionalId: string,
    appointmentId: string,
    cidCode?: string | null,
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      const issued = await this.getReceiptsService().issueOrReuseAppointmentReceipt(
        professionalId,
        appointmentId,
        { cidCode: cidCode ?? undefined },
      );
      return await this.getReceiptsService().renderReceiptPdfById(
        professionalId,
        issued.receipt.id,
      );
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async getPackageReceipt(
    professionalId: string,
    packageId: string,
    opts: { cidCode?: string | null } = {},
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      return await this.getReceiptsService().issueOrReusePackageReceipt(
        professionalId,
        packageId,
        { cidCode: opts.cidCode ?? undefined },
      );
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async renderPackageReceiptPdf(
    professionalId: string,
    packageId: string,
    opts: { cidCode?: string | null } = {},
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      const issued = await this.getReceiptsService().issueOrReusePackageReceipt(
        professionalId,
        packageId,
        { cidCode: opts.cidCode ?? undefined },
      );
      return await this.getReceiptsService().renderReceiptPdfById(
        professionalId,
        issued.receipt.id,
      );
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  async sendPackageReceiptEmail(
    professionalId: string,
    packageId: string,
    input: { recipientEmail?: string | null; cidCode?: string | null } = {},
  ) {
    await this.findProfessionalOrThrow(professionalId);
    try {
      const issued = await this.getReceiptsService().issueOrReusePackageReceipt(
        professionalId,
        packageId,
        { cidCode: input.cidCode ?? undefined },
      );
      const emailResult = await this.getReceiptsService().enqueueReceiptPdfEmail(
        professionalId,
        issued.receipt.id,
        { recipientEmail: input.recipientEmail ?? null },
      );
      return {
        receipt: issued.receipt,
        ...emailResult,
      };
    } catch (err) {
      this.wrapReceiptError(err);
    }
  }

  private async validateBatchPatientAppointments(
    tx: any,
    professionalId: string,
    patientId: string,
    appointmentIds: string[],
  ) {
    const uniqueIds = [...new Set(appointmentIds)];
    if (uniqueIds.length === 0) {
      throw new PanelError('Selecione ao menos uma sessão elegível.', 400);
    }

    const [professional, patient, appointments] = await Promise.all([
      tx.professional.findUnique({ where: { id: professionalId } }),
      tx.patient.findFirst({ where: { id: patientId, professionalId } }),
      tx.appointment.findMany({
        where: {
          id: { in: uniqueIds },
          professionalId,
          patientId,
        },
        orderBy: { startsAt: 'asc' },
      }),
    ]);

    if (!professional) {
      throw new PanelError('Profissional não encontrado.', 404);
    }
    if (!patient) {
      throw new PanelError('Paciente não encontrado.', 404);
    }
    if (appointments.length !== uniqueIds.length) {
      throw new PanelError(
        'Uma ou mais sessões selecionadas não foram encontradas para este paciente.',
        404,
      );
    }

    let totalCents = 0;
    for (const appt of appointments) {
      if (
        appt.status === AppointmentStatus.PENDING ||
        appt.status === AppointmentStatus.CANCELLED
      ) {
        throw new PanelError(
          'Não é possível cobrar ou quitar em lote sessões pendentes de aprovação ou canceladas.',
          400,
        );
      }
      if (appt.paymentStatus === 'PAID') {
        throw new PanelError(
          'Uma ou mais sessões selecionadas já estão marcadas como pagas.',
          409,
        );
      }
      if (appt.patientPackageId || appt.paymentMethod === 'PACKAGE') {
        throw new PanelError(
          'Sessões vinculadas a pacote não entram em cobrança ou quitação avulsa em lote.',
          409,
        );
      }
      const price = Number(appt.priceCents ?? 0);
      if (!Number.isFinite(price) || price <= 0) {
        throw new PanelError(
          'Todas as sessões selecionadas precisam ter um valor maior que zero.',
          400,
        );
      }
      totalCents += price;
    }

    return { professional, patient, appointments, totalCents };
  }

  async generateBatchPatientPix(
    professionalId: string,
    patientId: string,
    input: {
      appointmentIds: string[];
      sendEmail?: boolean;
      recipientEmail?: string | null;
    },
  ) {
    const { professional, patient, appointments, totalCents } =
      await this.validateBatchPatientAppointments(
        this.prisma,
        professionalId,
        patientId,
        input.appointmentIds,
      );

    const pixKey = professional.pixKey?.trim();
    if (!pixKey) {
      throw new PanelError(
        'Configure sua chave Pix em Configurações antes de gerar cobranças.',
        400,
      );
    }

    const recipientName =
      professional.pixRecipientName?.trim() ||
      resolveProfessionalDisplayName(professional);
    const recipientCity = professional.pixRecipientCity?.trim() || 'SAO PAULO';
    const txId = `LOTE${patient.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18)}`;

    const brCode = generatePixBrCode({
      pixKey,
      pixKeyType: professional.pixKeyType,
      recipientName,
      recipientCity,
      amountCents: totalCents,
      txId,
    });
    const qrCodeDataUrl = await generatePixQrCodeDataUrl(brCode);
    const zone = professional.timezone || 'America/Sao_Paulo';
    const sessionDateLabels = appointments.map(
      (a: any) =>
        `${formatFullDatePtBr(a.startsAt, zone)} às ${formatTimePtBr(a.startsAt, zone)} (${formatBrlCents(Number(a.priceCents ?? 0))})`,
    );

    const billingRecipient = this.getReceiptsService().resolvePatientBillingRecipient(
      patient,
      professionalId,
    );
    const amountFormatted = formatBrlCents(totalCents);
    const waText = `Olá, ${billingRecipient.recipientName}! Segue a cobrança consolidada via Pix referente às sessões de ${billingRecipient.beneficiaryName}:\n${sessionDateLabels.map((d: string) => `- ${d}`).join('\n')}\n\nTotal: ${amountFormatted}\n\nPix Copia e Cola:\n${brCode}`;

    let emailSent = false;
    let sentToEmail: string | null = null;
    if (input.sendEmail) {
      const toEmail =
        input.recipientEmail?.trim() || billingRecipient.recipientEmail;
      if (!toEmail) {
        throw new PanelError(
          'Cadastre um e-mail para o paciente ou responsável financeiro antes de enviar a cobrança.',
          400,
        );
      }
      if (!this.confirmationEmailService) {
        throw new PanelError(
          'Serviço de envio de e-mail não está configurado no servidor.',
          503,
        );
      }
      const res = await this.confirmationEmailService.sendBatchPixCharge({
        professionalId,
        patientId: patient.id,
        professionalName: resolveProfessionalDisplayName(professional),
        professionalCrp: professional.crp,
        professionalEmail: resolveProfessionalPatientReplyTo(professional),
        recipientName: billingRecipient.recipientName,
        recipientEmail: toEmail,
        beneficiaryName: billingRecipient.beneficiaryName,
        amountCents: totalCents,
        sessionDateLabels,
        brCode,
      });
      if (!res.sent && res.skippedReason !== 'queued_for_retry') {
        throw new PanelError(
          'Não foi possível enviar o e-mail de cobrança consolidada.',
          502,
        );
      }
      emailSent = true;
      sentToEmail = toEmail;
    }

    return {
      brCode,
      qrCodeDataUrl,
      amountCents: totalCents,
      amountFormatted,
      sessionCount: appointments.length,
      sessionDateLabels,
      appointmentIds: appointments.map((a: any) => a.id),
      billingRecipient,
      whatsappUrl: buildPatientWhatsAppUrl(patient.phone, waText),
      emailSent,
      sentToEmail,
    };
  }

  async payBatchPatientAppointments(
    professionalId: string,
    patientId: string,
    input: {
      appointmentIds: string[];
      paymentMethod: 'PIX' | 'CARD' | 'CASH' | 'TRANSFER';
      paidAt?: string | null;
      paymentNotes?: string | null;
      issueConsolidatedReceipt?: boolean;
      sendReceiptEmail?: boolean;
      recipientEmail?: string | null;
      cidCode?: string | null;
    },
  ) {
    const now = new Date();
    const shouldIssueReceipt = Boolean(
      input.issueConsolidatedReceipt || input.sendReceiptEmail,
    );

    const runBatch = async (tx: any) => {
      const { professional, appointments, totalCents } =
        await this.validateBatchPatientAppointments(
          tx,
          professionalId,
          patientId,
          input.appointmentIds,
        );

      let paidAtDate = now;
      if (input.paidAt && input.paidAt.trim().length > 0) {
        const parsed = DateTime.fromISO(input.paidAt.trim(), {
          zone: professional.timezone,
        });
        if (!parsed.isValid) {
          throw new PanelError('Data de pagamento inválida.', 400);
        }
        paidAtDate = parsed.toJSDate();
      }

      const ids = appointments.map((a: any) => a.id);
      await tx.appointment.updateMany({
        where: {
          id: { in: ids },
          professionalId,
          patientId,
        },
        data: {
          paymentStatus: 'PAID',
          paymentMethod: input.paymentMethod,
          paidAt: paidAtDate,
          paymentNotes: this.trimOrNull(input.paymentNotes) ?? null,
        },
      });

      let receipt: SerializedIssuedReceipt | null = null;
      if (shouldIssueReceipt) {
        const zone = professional.timezone || 'America/Sao_Paulo';
        const refMonth = DateTime.fromJSDate(appointments[0]!.startsAt, {
          zone,
        }).toFormat('yyyy-MM');
        try {
          const issued =
            await this.getReceiptsService().issueConsolidatedMonthlyReceipt(
              professionalId,
              patientId,
              ids,
              {
                cidCode: input.cidCode ?? null,
                referenceMonth: refMonth,
                tx,
                now,
              },
            );
          receipt = issued.receipt;
        } catch (err) {
          this.wrapReceiptError(err);
        }
      }

      return {
        paidCount: ids.length,
        appointmentIds: ids,
        totalCents,
        totalFormatted: formatBrlCents(totalCents),
        paymentMethod: input.paymentMethod,
        paidAt: paidAtDate.toISOString(),
        receipt,
      };
    };

    const result =
      typeof (this.prisma as any).$transaction === 'function'
        ? await (this.prisma as any).$transaction(runBatch)
        : await runBatch(this.prisma);

    let receiptEmail: {
      queued: boolean;
      sent: boolean;
      to: string;
      receiptNumber: string;
      error?: string;
    } | null = null;

    if (input.sendReceiptEmail && result.receipt) {
      try {
        receiptEmail = await this.getReceiptsService().enqueueReceiptPdfEmail(
          professionalId,
          result.receipt.id,
          { recipientEmail: input.recipientEmail ?? null },
        );
      } catch (err) {
        this.wrapReceiptError(err);
      }
    }

    return {
      ...result,
      ...(receiptEmail ? { receiptEmail } : {}),
    };
  }

  async markReceitaSaudeReported(
    professionalId: string,
    input: {
      targetType: 'appointment' | 'package';
      targetId: string;
      reported: boolean;
    },
  ) {
    await this.findProfessionalOrThrow(professionalId);
    const reportedAt = input.reported ? new Date() : null;

    if (input.targetType === 'appointment') {
      const appt = await this.prisma.appointment.findFirst({
        where: { id: input.targetId, professionalId },
      });
      if (!appt) {
        throw new PanelError('Consulta não encontrada.', 404);
      }
      if (appt.patientPackageId || appt.paymentMethod === 'PACKAGE') {
        throw new PanelError(
          'Esta sessão faz parte de um pacote. Marque o lançamento no Receita Saúde diretamente no pagamento do pacote para evitar dupla contagem.',
          409,
        );
      }
      if (appt.paymentStatus !== 'PAID') {
        throw new PanelError(
          'Apenas sessões já pagas podem ser marcadas como lançadas no Receita Saúde.',
          409,
        );
      }
      const updated = await this.prisma.appointment.update({
        where: { id: appt.id },
        data: { receitaSaudeReportedAt: reportedAt },
        select: { id: true, receitaSaudeReportedAt: true },
      });
      return {
        targetType: 'appointment' as const,
        targetId: updated.id,
        reported: Boolean(updated.receitaSaudeReportedAt),
        receitaSaudeReportedAt: updated.receitaSaudeReportedAt
          ? updated.receitaSaudeReportedAt.toISOString()
          : null,
      };
    }

    const pkg = await this.prisma.patientPackage.findFirst({
      where: { id: input.targetId, professionalId },
    });
    if (!pkg) {
      throw new PanelError('Pacote não encontrado.', 404);
    }
    if (pkg.paymentStatus !== 'PAID') {
      throw new PanelError(
        'Apenas pacotes já pagos podem ser marcados como lançados no Receita Saúde.',
        409,
      );
    }
    const updated = await this.prisma.patientPackage.update({
      where: { id: pkg.id },
      data: { receitaSaudeReportedAt: reportedAt },
      select: { id: true, receitaSaudeReportedAt: true },
    });
    return {
      targetType: 'package' as const,
      targetId: updated.id,
      reported: Boolean(updated.receitaSaudeReportedAt),
      receitaSaudeReportedAt: updated.receitaSaudeReportedAt
        ? updated.receitaSaudeReportedAt.toISOString()
        : null,
    };
  }
}
