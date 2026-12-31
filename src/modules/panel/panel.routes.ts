import {
  AgendaItemCategory,
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
  PrismaClient,
} from '@prisma/client';
import { FastifyInstance } from 'fastify';
import { DateTime } from 'luxon';
import { z } from 'zod';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { AppEnv } from '../../config/env';
import {
  PANEL_SUBROUTES,
  resolveAllowedOrigins,
  resolvePublicSiteConfig,
  sanitizePanelReturnPath,
} from '../../config/public-url';
import {
  isSecureCookieRequest,
  parseCookies,
  serializeCookie,
} from '../../lib/cookies';
import {
  IdempotencyConflictError,
  IdempotencyValidationError,
  executeWithIdempotency,
  extractIdempotencyKey,
} from '../../lib/idempotency';
import {
  createCsrfProtectionHook,
  createRequireProfessionalAuth,
  isAccountActive,
  isActiveAdmin,
} from '../auth/auth.middleware';
import { renderAccountStatusPage } from '../auth/account-status.page';
import { AuthError, AuthService, SESSION_COOKIE_NAME } from '../auth/auth.service';
import { DOCUMENT_CATEGORIES } from '../clinical/document-templates';
import { EVOLUTION_TEMPLATE_CATEGORIES } from '../clinical/evolution-templates';
import {
  ClinicalRoutineError,
  ClinicalRoutineService,
} from '../clinical/clinical-routine.service';
import { renderLoginPage } from '../auth/login.page';
import { EntitlementError } from '../entitlements/entitlements';
import { EntitlementsService } from '../entitlements/entitlements.service';
import {
  ClinicError,
  ClinicService,
  ROOM_CONFLICT_MESSAGE,
  isRoomOverlapDbError,
} from '../clinic/clinic.service';
import {
  OperationalContext,
  RbacForbiddenError,
  assertClinicalOwner,
  assertClinicalResourceAccess,
  assertFinanceAccess,
  recordClinicAuditLog,
  resolveOperationalContext,
} from '../clinic/rbac';
import { InsightsService } from '../insights/insights.service';
import {
  renderPanelPage,
  PanelInitialTab,
  PanelSsrShellData,
} from './panel.page';
import { PanelError, PanelService } from './panel.service';

const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Formato esperado HH:mm');

const dateIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD');

const googleReminderOverrideSchema = z.object({
  method: z.enum(['popup', 'email']),
  minutes: z.number().int().min(0).max(40320),
});

const googleCalendarRemindersSchema = z.object({
  useDefault: z.boolean(),
  overrides: z
    .array(googleReminderOverrideSchema)
    .max(5, 'Máximo de 5 lembretes por evento.')
    .default([]),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  displayName: z.string().trim().min(2).max(120).optional(),
  headline: z.string().trim().max(120).nullable().optional(),
  bio: z.string().trim().max(400).nullable().optional(),
  publicEmail: z
    .string()
    .trim()
    .max(160)
    .email('Informe um e-mail profissional válido.')
    .nullable()
    .optional()
    .or(z.literal('')),
  avatarMode: z.enum(['custom', 'google', 'initials']).optional(),
  crp: z.string().trim().max(40).nullable().optional(),
  taxDocument: z.string().trim().max(24).nullable().optional(),
  phone: z.string().trim().max(25).nullable().optional(),
  slug: z.string().trim().min(1).max(80).optional(),
  publicSlug: z.string().trim().min(1).max(80).optional(),
  timeFormat: z.enum(['24h', '12h']).optional(),
  sessionDurationMinutes: z.number().int().min(15).max(180).optional(),
  bufferMinutes: z.number().int().min(0).max(120).optional(),
  minAdvanceHours: z.number().int().min(0).max(168).optional(),
  bookingWindowDays: z.number().int().min(1).max(365).optional(),
  bookingOpenUntil: dateIsoSchema.nullable().optional().or(z.literal('')),
  isBookingOpen: z.boolean().optional(),
  autoCreateGoogleMeet: z.boolean().optional(),
  googleCalendarId: z.string().trim().max(255).nullable().optional(),
  googleCalendarReminders: googleCalendarRemindersSchema.nullable().optional(),
  invitePatientToGoogleEvent: z.boolean().optional(),
  requireBookingApproval: z.boolean().optional(),
  offersOnline: z.boolean().optional(),
  offersInPerson: z.boolean().optional(),
  clinicAddress: z.string().trim().max(255).nullable().optional(),
  defaultSessionPriceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  pixKey: z.string().trim().max(140).nullable().optional(),
  pixKeyType: z.enum(['CPF', 'CNPJ', 'EMAIL', 'PHONE', 'RANDOM']).nullable().optional(),
  pixRecipientName: z.string().trim().max(60).nullable().optional(),
  pixRecipientCity: z.string().trim().max(40).nullable().optional(),
  chargeNoShowByDefault: z.boolean().optional(),
});

const updateAvailabilitySchema = z.object({
  rules: z.array(
    z.object({
      dayOfWeek: z.number().int().min(1).max(7),
      startTime: timeStringSchema,
      endTime: timeStringSchema,
      isActive: z.boolean().optional(),
    }),
  ),
  overrides: z
    .array(
      z.object({
        date: dateIsoSchema,
        type: z.nativeEnum(AvailabilityOverrideType),
        startTime: timeStringSchema.nullable().optional(),
        endTime: timeStringSchema.nullable().optional(),
        reason: z.string().max(120).nullable().optional(),
      }),
    )
    .optional(),
});

const appointmentsQuerySchema = z.object({
  from: dateIsoSchema.optional(),
  to: dateIsoSchema.optional(),
  status: z.nativeEnum(AppointmentStatus).optional(),
});

const appointmentParamsSchema = z.object({
  id: z.string().uuid(),
});

const updateAppointmentStatusSchema = z.object({
  status: z.nativeEnum(AppointmentStatus),
  absenceBillingMode: z.enum(['billed', 'excused']).optional(),
});

const rejectAppointmentSchema = z.object({
  reason: z.string().trim().max(300).nullable().optional(),
});

const createDedicatedGoogleCalendarSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe um nome com pelo menos 2 caracteres.')
    .max(100, 'Nome da agenda muito longo.')
    .optional(),
  backgroundColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Selecione uma cor válida.')
    .optional(),
});

const updateGoogleCalendarColorSchema = z.object({
  calendarId: z.string().trim().min(1).max(320).optional(),
  backgroundColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Selecione uma cor válida.'),
});

const updateAppointmentTranscriptSchema = z.object({
  sessionTranscript: z
    .string()
    .max(120_000, 'A transcrição excede o limite máximo de 120.000 caracteres.')
    .nullable(),
});

const slotsPreviewQuerySchema = z.object({
  date: dateIsoSchema,
});

const holidaysQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

const holidayDateParamsSchema = z.object({
  date: dateIsoSchema,
});

const openHolidayBodySchema = z.object({
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
});

const holidayCatalogCitiesQuerySchema = z.object({
  uf: z.string().trim().min(2).max(2),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(30).optional(),
});

const holidayCatalogPreviewQuerySchema = z.object({
  uf: z.string().trim().min(2).max(2),
  city: z.string().trim().max(120).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

const holidayImportBodySchema = z.object({
  uf: z.string().trim().min(2).max(2),
  cityName: z.string().trim().max(120).nullable().optional(),
  replacePreviousLocation: z.boolean().optional(),
  items: z
    .array(
      z.object({
        scope: z.enum(['state', 'municipal']),
        name: z.string().trim().min(1).max(120),
        monthDay: z
          .string()
          .trim()
          .regex(/^\d{2}-\d{2}$/)
          .nullable()
          .optional(),
        date: dateIsoSchema.nullable().optional(),
        isRecurringAnnual: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(60),
});

const holidayLocationRemoveBodySchema = z.object({
  scope: z.enum(['state', 'municipal']),
  uf: z.string().trim().min(2).max(2),
  cityName: z.string().trim().max(120).nullable().optional(),
});

const holidayCustomBodySchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do feriado.').max(120),
  date: dateIsoSchema,
  isRecurringAnnual: z.boolean().optional(),
  isBlocked: z.boolean().optional(),
});

const holidayIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(80),
});

const holidayToggleBodySchema = z.object({
  isBlocked: z.boolean().optional(),
  isOpen: z.boolean().optional(),
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
});

const recurrenceSchema = z.object({
  frequency: z.enum(['WEEKLY', 'BIWEEKLY']),
  occurrences: z.number().int().min(1).max(52),
  skip_blocked_holidays: z.boolean().optional(),
  skipBlockedHolidays: z.boolean().optional(),
});

const manualAppointmentFieldsShape = {
  patientId: z.string().uuid().optional(),
  newPatient: z
    .object({
      name: z.string().trim().min(2, 'Informe o nome do paciente').max(120),
      phone: z.string().trim().min(8, 'Informe o WhatsApp do paciente').max(25),
      email: z
        .string()
        .trim()
        .email('E-mail inválido')
        .max(160)
        .optional()
        .or(z.literal('')),
    })
    .optional(),
  date: dateIsoSchema,
  time: timeStringSchema,
  endTime: timeStringSchema.optional(),
  modality: z.nativeEnum(AppointmentModality).default(AppointmentModality.ONLINE),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  useSharedRoom: z.boolean().optional(),
  packageId: z.string().uuid().nullable().optional(),
  skip_blocked_holidays: z.boolean().optional(),
  skipBlockedHolidays: z.boolean().optional(),
  removeFromWaitingList: z.boolean().optional(),
};

const createManualAppointmentSchema = z
  .object({
    ...manualAppointmentFieldsShape,
    recurrence: recurrenceSchema.optional(),
  })
  .refine((data) => Boolean(data.patientId) !== Boolean(data.newPatient), {
    message: 'Selecione um paciente cadastrado ou informe os dados do novo paciente.',
  });

const createRecurringAppointmentsSchema = z
  .object({
    ...manualAppointmentFieldsShape,
    recurrence: recurrenceSchema,
  })
  .refine((data) => Boolean(data.patientId) !== Boolean(data.newPatient), {
    message: 'Selecione um paciente cadastrado ou informe os dados do novo paciente.',
  });

const rescheduleAppointmentSchema = z.object({
  date: dateIsoSchema.optional(),
  time: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  modality: z.nativeEnum(AppointmentModality).optional(),
  priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  scope: z.enum(['SINGLE', 'FUTURE', 'single', 'future']).optional(),
  roomId: z.string().uuid().nullable().optional(),
  useSharedRoom: z.boolean().optional(),
});

const googleReconcileActionSchema = z.object({
  action: z.enum(['apply_google', 'keep_local']),
});

const createAppointmentSeriesSchema = z
  .object({
    patientId: z.string().uuid('Paciente inválido.'),
    startDate: dateIsoSchema.optional(),
    date: dateIsoSchema.optional(),
    startTime: timeStringSchema.optional(),
    time: timeStringSchema.optional(),
    durationMinutes: z.number().int().min(15).max(240).optional(),
    frequency: z.enum(['weekly', 'biweekly', 'WEEKLY', 'BIWEEKLY']).default('weekly'),
    modality: z.nativeEnum(AppointmentModality).default(AppointmentModality.ONLINE),
    roomId: z.string().uuid().nullable().optional(),
    useSharedRoom: z.boolean().optional(),
    packageId: z.string().uuid().nullable().optional(),
    skipBlockedHolidays: z.boolean().optional(),
    skip_blocked_holidays: z.boolean().optional(),
    skipConflicts: z.boolean().optional(),
    totalOccurrences: z.number().int().min(1).max(52).nullable().optional(),
    occurrences: z.number().int().min(1).max(52).nullable().optional(),
    untilDate: dateIsoSchema.nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    removeFromWaitingList: z.boolean().optional(),
  })
  .refine((d) => Boolean(d.startDate || d.date), {
    message: 'Informe a data inicial da série.',
  })
  .refine((d) => Boolean(d.startTime || d.time), {
    message: 'Informe o horário inicial da série.',
  });

const cancelAppointmentScopeSchema = z.object({
  scope: z.enum(['single', 'future', 'SINGLE', 'FUTURE']).optional(),
});

const quickDraftBodySchema = z.object({
  text: z.string().max(20000),
});

const promoteQuickDraftBodySchema = z.object({
  title: z.string().trim().max(160).nullable().optional(),
  fallbackText: z.string().max(20000).nullable().optional(),
  nextSessionFocus: z.string().trim().max(500).nullable().optional(),
});

const anamnesisFieldDefSchema = z
  .object({
    key: z.string().trim().min(1).max(60),
    label: z.string().trim().min(1).max(140),
    kind: z.enum(['textarea', 'text', 'select']).optional(),
    type: z.enum(['textarea', 'text', 'select']).optional(),
    placeholder: z.string().trim().max(240).optional(),
    options: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  })
  .transform((f) => ({
    key: f.key,
    label: f.label,
    kind: (f.kind ?? f.type ?? 'textarea') as 'textarea' | 'text' | 'select',
    placeholder: f.placeholder ?? '',
    ...(f.options ? { options: f.options } : {}),
  }));

const createAnamnesisTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo.').max(140),
  category: z.enum(['adult', 'child', 'couple', 'custom']).optional(),
  fields: z.array(anamnesisFieldDefSchema).min(1, 'Adicione ao menos um campo.').max(30),
});

const updateAnamnesisTemplateSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  fields: z.array(anamnesisFieldDefSchema).min(1).max(30).optional(),
  isActive: z.boolean().optional(),
});

const anamnesisAnswerFieldSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(140),
  value: z.string().max(15000).default(''),
});

const createPatientAnamnesisSchema = z.object({
  templateId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2, 'Informe o título da anamnese.').max(160),
  fields: z.array(anamnesisAnswerFieldSchema).min(1).max(40),
});

const updatePatientAnamnesisSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  fields: z.array(anamnesisAnswerFieldSchema).min(1).max(40),
});

const templateParamsSchema = z.object({
  templateId: z.string().uuid(),
});

const patientAnamnesisParamsSchema = z.object({
  id: z.string().uuid(),
  anamnesisId: z.string().uuid(),
});

const blockAvailabilityRangeSchema = z.object({
  startDate: dateIsoSchema,
  endDate: dateIsoSchema,
  reason: z.string().trim().max(120).nullable().optional(),
  confirmWithAppointments: z.boolean().optional(),
});

const availabilityQuerySchema = z.object({
  from: dateIsoSchema.optional(),
  to: dateIsoSchema.optional(),
});

const createAvailabilityOverrideSchema = z.object({
  date: dateIsoSchema,
  type: z.enum(['BLOCK', 'OPEN']).optional(),
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
  reason: z.string().trim().max(120).nullable().optional(),
});

const updateAvailabilityOverrideSchema = z.object({
  date: dateIsoSchema.optional(),
  startTime: timeStringSchema.nullable().optional(),
  endTime: timeStringSchema.nullable().optional(),
  reason: z.string().trim().max(120).nullable().optional(),
});

const annualCalendarQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

const agendaItemsQuerySchema = z.object({
  from: dateIsoSchema.optional(),
  to: dateIsoSchema.optional(),
  category: z.nativeEnum(AgendaItemCategory).optional(),
  completed: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const createAgendaItemSchema = z.object({
  title: z.string().trim().min(1, 'Informe o título.').max(160),
  category: z.nativeEnum(AgendaItemCategory).optional(),
  date: dateIsoSchema.optional(),
  startTime: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  startAt: z.string().trim().min(1).max(64).optional(),
  endAt: z.string().trim().min(1).max(64).optional(),
  allDay: z.boolean().optional(),
  blocksAvailability: z.boolean().optional(),
  completed: z.boolean().optional(),
  patientId: z.string().uuid().nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(10_000).nullable().optional(),
});

const updateAgendaItemSchema = z.object({
  title: z.string().trim().min(1, 'O título não pode ficar em branco.').max(160).optional(),
  category: z.nativeEnum(AgendaItemCategory).optional(),
  date: dateIsoSchema.optional(),
  startTime: timeStringSchema.optional(),
  endTime: timeStringSchema.optional(),
  startAt: z.string().trim().min(1).max(64).optional(),
  endAt: z.string().trim().min(1).max(64).optional(),
  allDay: z.boolean().optional(),
  blocksAvailability: z.boolean().optional(),
  completed: z.boolean().optional(),
  patientId: z.string().uuid().nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(10_000).nullable().optional(),
});

const toggleAgendaItemSchema = z.object({
  completed: z.boolean().optional(),
});

const patientStatusSchema = z.enum(['ACTIVE', 'INACTIVE']);
const patientGroupSchema = z.enum([
  'ADULT',
  'ADOLESCENT',
  'CHILD',
  'COUPLE',
  'ELDERLY',
]);
const billingPlanSchema = z.enum([
  'PER_SESSION',
  'MONTHLY',
  'INSURANCE',
  'SOCIAL',
]);

const monthIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, 'Formato esperado YYYY-MM');

const financeQuerySchema = z.object({
  month: monthIsoSchema.optional(),
  paymentStatus: z.enum(['ALL', 'PENDING', 'PAID', 'EXEMPT']).optional(),
});

const payAppointmentSchema = z.object({
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']),
  paidAt: z.string().trim().max(40).nullable().optional(),
  paymentNotes: z.string().trim().max(300).nullable().optional(),
  sendReceiptEmail: z.boolean().optional(),
  recipientEmail: z.string().trim().email('E-mail do destinatário inválido.').max(160).nullable().optional(),
  cidCode: z.string().trim().max(24).nullable().optional(),
});

const exemptAppointmentSchema = z.object({
  paymentNotes: z.string().trim().max(300).nullable().optional(),
});

const patientsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: patientStatusSchema.optional().or(z.literal('')),
  group: patientGroupSchema.optional().or(z.literal('')),
  waitingList: z.enum(['true', 'false']).optional(),
  needsReview: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

const uuidIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const optionalEmailField = z
  .string()
  .trim()
  .email('E-mail inválido')
  .max(160)
  .nullable()
  .optional()
  .or(z.literal(''));

const expandedPatientFieldsShape = {
  socialName: z.string().trim().max(120).nullable().optional(),
  status: patientStatusSchema.optional(),
  patientGroup: patientGroupSchema.optional(),
  secondaryPhone: z.string().trim().max(25).nullable().optional(),
  rg: z.string().trim().max(30).nullable().optional(),
  gender: z.string().trim().max(40).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  billingPlan: billingPlanSchema.optional(),
  customSessionPriceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  sessionFeeCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  scheduledFeeCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  scheduledFeeEffectiveDate: dateIsoSchema.nullable().optional().or(z.literal('')),
  sendReminders: z.boolean().optional(),
  zipCode: z.string().trim().max(15).nullable().optional(),
  street: z.string().trim().max(160).nullable().optional(),
  addressNumber: z.string().trim().max(30).nullable().optional(),
  addressComplement: z.string().trim().max(100).nullable().optional(),
  neighborhood: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(10).nullable().optional(),
  guardianName: z.string().trim().max(120).nullable().optional(),
  guardianRelationship: z.string().trim().max(60).nullable().optional(),
  guardianPhone: z.string().trim().max(25).nullable().optional(),
  guardianCpf: z.string().trim().max(20).nullable().optional(),
  financialResponsibleCpf: z.string().trim().max(20).nullable().optional(),
  hasFinancialGuardian: z.boolean().optional(),
  financialGuardianName: z.string().trim().max(120).nullable().optional(),
  financialGuardianCpf: z.string().trim().max(20).nullable().optional(),
  financialGuardianRelationship: z.string().trim().max(60).nullable().optional(),
  financialResponsibleEmail: optionalEmailField,
  waitingList: z.boolean().optional(),
  waitingListPreference: z.string().trim().max(200).nullable().optional(),
};

const createPatientSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome completo').max(120),
  phone: z.string().trim().min(8, 'Informe o WhatsApp').max(25),
  email: optionalEmailField,
  cpf: z.string().trim().max(20).nullable().optional(),
  birthDate: dateIsoSchema.nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(2000).nullable().optional(),
  preferredModality: z.nativeEnum(AppointmentModality).nullable().optional(),
  ...expandedPatientFieldsShape,
});

const updatePatientSchema = z.object({
  name: z.string().trim().min(2, 'Nome muito curto').max(120).optional(),
  phone: z.string().trim().min(8, 'WhatsApp inválido').max(25).optional(),
  email: optionalEmailField,
  cpf: z.string().trim().max(20).nullable().optional(),
  birthDate: dateIsoSchema.nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(2000).nullable().optional(),
  preferredModality: z.nativeEnum(AppointmentModality).nullable().optional(),
  needsReview: z.boolean().optional(),
  ...expandedPatientFieldsShape,
});

const documentCategorySchema = z.enum(DOCUMENT_CATEGORIES);

const updateAnamnesisSchema = z.object({
  anamnesisNotes: z.string().trim().max(25000).nullable().optional(),
  clinicalHistory: z.string().trim().max(25000).nullable().optional(),
});

const evolutionParamsSchema = z.object({
  evolutionId: z.string().uuid(),
});

const createEvolutionSchema = z.object({
  sessionDate: dateIsoSchema,
  appointmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  content: z.string().trim().min(1, 'Informe o conteúdo da evolução').max(25000),
  nextSessionFocus: z.string().trim().max(500).nullable().optional(),
});

const updateEvolutionSchema = z.object({
  sessionDate: dateIsoSchema.optional(),
  appointmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  content: z.string().trim().min(1, 'O conteúdo não pode ficar vazio').max(25000).optional(),
  nextSessionFocus: z.string().trim().max(500).nullable().optional(),
});

const createDocumentTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo').max(140),
  category: documentCategorySchema,
  body: z.string().trim().min(1, 'Informe o corpo do modelo').max(30000),
});

const updateDocumentTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo').max(140).optional(),
  category: documentCategorySchema.optional(),
  body: z.string().trim().min(1, 'O corpo do modelo não pode ficar vazio').max(30000).optional(),
});

const documentParamsSchema = z.object({
  docId: z.string().uuid(),
});

const createPatientDocumentSchema = z.object({
  templateId: z.string().uuid().nullable().optional(),
  appointmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(160).optional(),
  category: documentCategorySchema.optional(),
  content: z.string().trim().max(45000).optional(),
});

const evolutionTemplateCategorySchema = z.enum(EVOLUTION_TEMPLATE_CATEGORIES);

const createEvolutionTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo.').max(140),
  category: evolutionTemplateCategorySchema.optional(),
  body: z.string().trim().min(1, 'Informe o texto do modelo.').max(15000),
});

const updateEvolutionTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo.').max(140).optional(),
  category: evolutionTemplateCategorySchema.optional(),
  body: z.string().trim().min(1, 'O texto do modelo não pode ficar vazio.').max(15000).optional(),
});

const packageParamsSchema = z.object({
  packageId: z.string().uuid(),
});

const createPatientPackageSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  totalSessions: z.number().int().min(1).max(50),
  totalPriceCents: z.number().int().min(0).max(100_000_000).optional(),
  priceCents: z.number().int().min(0).max(100_000_000).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID']).optional(),
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']).nullable().optional(),
  validUntil: dateIsoSchema.nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

const updatePatientPackageSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'EXEMPT']).optional(),
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']).nullable().optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']).optional(),
  validUntil: dateIsoSchema.nullable().optional(),
  creditDelta: z.number().int().min(-20).max(20).optional(),
  creditNote: z.string().trim().max(240).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

const monthlyClosingSchema = z.object({
  patientId: z.string().uuid(),
  month: monthIsoSchema.optional(),
  from: dateIsoSchema.optional(),
  to: dateIsoSchema.optional(),
  includeNoShow: z.boolean().optional(),
});

const payMonthlyClosingSchema = z.object({
  appointmentIds: z.array(z.string().uuid()).min(1).max(200),
  paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']),
  paidAt: z.string().trim().max(40).nullable().optional(),
  paymentNotes: z.string().trim().max(300).nullable().optional(),
});

const receitaSaudeQuerySchema = z.object({
  month: monthIsoSchema.optional(),
  format: z.enum(['json', 'csv', 'pdf']).default('json'),
});

const SSR_WEEKDAYS_PT: Record<number, string> = {
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
  7: 'Domingo',
};

const SSR_MONTHS_LOWER_PT: Record<number, string> = {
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

const SSR_MONTHS_TITLE_PT: Record<number, string> = {
  1: 'Janeiro',
  2: 'Fevereiro',
  3: 'Março',
  4: 'Abril',
  5: 'Maio',
  6: 'Junho',
  7: 'Julho',
  8: 'Agosto',
  9: 'Setembro',
  10: 'Outubro',
  11: 'Novembro',
  12: 'Dezembro',
};

export const WORKSPACE_CTX_COOKIE_NAME = 'vernapsi_workspace_ctx';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseWorkspaceContextCookie(
  rawCookie?: string,
): { mode: 'personal' | 'clinic'; clinicId: string | null } | null {
  if (!rawCookie || typeof rawCookie !== 'string') return null;
  const val = rawCookie.trim();
  if (val === 'personal') return { mode: 'personal', clinicId: null };
  if (val === 'clinic') return { mode: 'clinic', clinicId: null };
  if (val.startsWith('clinic:')) {
    const id = val.slice('clinic:'.length).trim();
    if (UUID_RE.test(id)) return { mode: 'clinic', clinicId: id };
  }
  return null;
}

export function resolveEffectiveWorkspaceContext(
  clinicSummary: {
    hasActiveClinic?: boolean;
    clinicId?: string | null;
    role?: string | null;
    memberships?: Array<{ clinicId: string }>;
  } | null | undefined,
  rawCookie?: string,
): { mode: 'personal' | 'clinic'; clinicId: string | null } {
  if (!clinicSummary || !clinicSummary.hasActiveClinic || !clinicSummary.clinicId) {
    return { mode: 'personal', clinicId: null };
  }
  if (clinicSummary.role === 'receptionist') {
    return { mode: 'clinic', clinicId: clinicSummary.clinicId };
  }
  const parsed = parseWorkspaceContextCookie(rawCookie);
  if (parsed?.mode === 'personal') {
    return { mode: 'personal', clinicId: clinicSummary.clinicId };
  }
  if (parsed?.mode === 'clinic' && parsed.clinicId) {
    const match = (clinicSummary.memberships ?? []).find(
      (m) => m.clinicId === parsed.clinicId,
    );
    if (match) {
      return { mode: 'clinic', clinicId: match.clinicId };
    }
  }
  return { mode: 'clinic', clinicId: clinicSummary.clinicId };
}

export async function registerPanelRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    panelService: PanelService;
    clinicalRoutineService?: ClinicalRoutineService;
    insightsService?: InsightsService;
    entitlementsService?: EntitlementsService;
    clinicService?: ClinicService;
    prisma?: PrismaClient;
    env?: Pick<AppEnv, 'APP_BASE_URL' | 'PRIVACY_CONTACT_EMAIL' | 'NODE_ENV'>;
    allowedOrigins?: Iterable<string>;
  },
): Promise<void> {
  const clinicalRoutineService =
    deps.clinicalRoutineService ??
    (deps.prisma ? new ClinicalRoutineService(deps.prisma) : null);
  const entitlementsService =
    deps.entitlementsService ??
    (deps.prisma ? new EntitlementsService(deps.prisma) : null);
  const site = resolvePublicSiteConfig(
    deps.env?.APP_BASE_URL,
    deps.env?.PRIVACY_CONTACT_EMAIL,
  );

  async function buildSsrShellData(
    professional: NonNullable<
      Awaited<ReturnType<AuthService['getAuthenticatedProfessional']>>
    >,
    bootstrapProfile: ReturnType<PanelService['formatPublicProfile']>,
    activeTab: PanelInitialTab,
    rawWorkspaceCookie?: string,
  ): Promise<PanelSsrShellData> {
    const zone = professional.timezone || DEFAULT_TIMEZONE;
    const nowDt = DateTime.now().setZone(zone);
    const displayName = String(
      bootstrapProfile.displayName || bootstrapProfile.name || 'Profissional',
    ).trim();
    const nameTokens = displayName.split(/\s+/).filter(Boolean);
    const titlePrefixRe = /^(?:dr\.?|dra\.?|prof\.?|profa\.?|psic\.?|psi\.?)$/i;
    const greetingName =
      nameTokens.length >= 2 && titlePrefixRe.test(nameTokens[0]!)
        ? `${nameTokens[0]} ${nameTokens[1]}`
        : (nameTokens[0] || '');
    const hour = nowDt.hour;
    const greetingPrefix =
      hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const greeting = greetingName
      ? `${greetingPrefix}, ${greetingName}!`
      : `${greetingPrefix}!`;
    const todayDateLabel = `${SSR_WEEKDAYS_PT[nowDt.weekday] ?? ''}, ${nowDt.day} de ${SSR_MONTHS_LOWER_PT[nowDt.month] ?? ''} de ${nowDt.year}`;
    const todayDateIso = nowDt.toISODate()!;
    const currentMonthIso = nowDt.toFormat('yyyy-MM');
    const currentMonthLabel = `${SSR_MONTHS_TITLE_PT[nowDt.month] ?? ''} de ${nowDt.year}`;
    const publicBookingUrl = `${site.baseUrl}${bootstrapProfile.publicBookingPath || `/agendar/${professional.slug}`}`;
    const topSubPrimary =
      bootstrapProfile.headline ||
      bootstrapProfile.publicEmail ||
      bootstrapProfile.email ||
      '';
    const topSub =
      topSubPrimary +
      (bootstrapProfile.crp
        ? `${topSubPrimary ? ' • ' : ''}CRP ${bootstrapProfile.crp}`
        : '');

    const appointmentDelegate = (
      deps.prisma as unknown as {
        appointment?: {
          count?: (args: {
            where: { professionalId: string; status: AppointmentStatus };
          }) => Promise<number>;
        };
      }
    )?.appointment;

    const [pendingRequestsCount, initialTodayInsight, licenseSnapshot] = await Promise.all([
      appointmentDelegate && typeof appointmentDelegate.count === 'function'
        ? Promise.resolve()
            .then(() =>
              appointmentDelegate.count!({
                where: {
                  professionalId: professional.id,
                  status: AppointmentStatus.PENDING,
                },
              }),
            )
            .catch(() => 0)
        : Promise.resolve(0),
      activeTab === 'overview' && deps.insightsService
        ? Promise.resolve()
            .then(() =>
              deps.insightsService!.getInsight(professional.id, 'today', {
                forceRefresh: false,
                allowExternalAi: false,
              }),
            )
            .catch(() => null)
        : Promise.resolve(null),
      entitlementsService
        ? entitlementsService.getProfessionalLicenseSnapshot(professional.id).catch(() => null)
        : Promise.resolve(null),
    ]);

    const parsedWsCookie = parseWorkspaceContextCookie(rawWorkspaceCookie);
    const preferredClinicId =
      parsedWsCookie?.mode === 'clinic' ? parsedWsCookie.clinicId : null;
    const clinicSummary = deps.clinicService
      ? await deps.clinicService
          .getClinicSummaryForBoot(
            professional.id,
            licenseSnapshot?.entitlements ?? null,
            preferredClinicId,
          )
          .catch(() => null)
      : null;
    const workspaceContext = resolveEffectiveWorkspaceContext(
      clinicSummary,
      rawWorkspaceCookie,
    );
    if (clinicSummary) {
      clinicSummary.workspaceContext = workspaceContext;
    }

    return {
      greeting,
      todayDateLabel,
      todayDateIso,
      timezone: professional.timezone || 'America/Sao_Paulo',
      currentMonthIso,
      currentMonthLabel,
      pendingRequestsCount,
      publicBookingUrl,
      publicSlug: professional.slug,
      email: bootstrapProfile.publicEmail || bootstrapProfile.email || null,
      crp: bootstrapProfile.crp || null,
      displayName,
      topSub,
      avatarUrl: bootstrapProfile.avatarUrl ?? null,
      initials: bootstrapProfile.initials || 'VP',
      googleCalendarConnected: Boolean(bootstrapProfile.googleCalendarConnected),
      initialTodayInsight,
      workspaceContext,
      ...(clinicSummary ? { clinicSummary } : {}),
      ...(licenseSnapshot
        ? {
            planTier: licenseSnapshot.planTier,
            subscriptionStatus: licenseSnapshot.status,
            entitlements: licenseSnapshot.entitlements,
            subscriptionAccess: licenseSnapshot.access,
          }
        : {}),
    };
  }
  app.get('/login', async (request, reply) => {
    const cookies = parseCookies(request.headers.cookie);
    const professional = await deps.authService.getAuthenticatedProfessional(
      cookies[SESSION_COOKIE_NAME],
    );
    const query = (request.query ?? {}) as { next?: unknown };
    if (professional) {
      if (professional.accountStatus === 'pending_approval') {
        return reply.redirect('/aguardando-ativacao');
      }
      const target = sanitizePanelReturnPath(
        typeof query.next === 'string' ? query.next : undefined,
      );
      return reply.redirect(target);
    }

    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(renderLoginPage({ site }));
  });

  app.get('/painel', async (request, reply) => {
    const cookies = parseCookies(request.headers.cookie);
    const professional = await deps.authService.getAuthenticatedProfessional(
      cookies[SESSION_COOKIE_NAME],
    );
    if (!professional) {
      return reply.redirect('/login');
    }

    if (!isAccountActive(professional)) {
      if (professional.accountStatus !== 'suspended') {
        return reply.redirect('/aguardando-ativacao');
      }
      return reply
        .status(403)
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-store')
        .header('x-robots-tag', 'noindex, nofollow')
        .send(
          renderAccountStatusPage({
            status: 'suspended',
            name: professional.name,
            email: professional.email,
            site,
          }),
        );
    }

    const bootstrapProfile = deps.panelService.formatPublicProfile(professional);
    const ssrShell = await buildSsrShellData(
      professional,
      bootstrapProfile,
      'overview',
      cookies[WORKSPACE_CTX_COOKIE_NAME],
    );
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(
        renderPanelPage({
          initialTab: 'overview',
          initialView: 'app',
          site,
          bootstrapProfile,
          ssrShell,
          isAdmin: isActiveAdmin(professional),
        }),
      );
  });

  app.get('/painel/meu-dia', async (_request, reply) => {
    return reply.redirect('/painel');
  });

  const subRouteToTab: Record<string, PanelInitialTab> = {
    '/painel/nova-consulta': 'new-appointment',
    '/painel/agenda': 'agenda',
    '/painel/pedidos': 'requests',
    '/painel/pacientes': 'patients',
    '/painel/financeiro': 'finance',
    '/painel/horarios': 'availability',
    '/painel/sala': 'shared-room',
    '/painel/clinica': 'clinic',
    '/painel/configuracoes': 'settings',
  };

  for (const subRoute of PANEL_SUBROUTES.filter((p) => p !== '/painel')) {
    app.get(subRoute, async (request, reply) => {
      const cookies = parseCookies(request.headers.cookie);
      const professional = await deps.authService.getAuthenticatedProfessional(
        cookies[SESSION_COOKIE_NAME],
      );
      if (!professional) {
        return reply.redirect('/login?next=' + encodeURIComponent(subRoute));
      }

      if (!isAccountActive(professional)) {
        if (professional.accountStatus !== 'suspended') {
          return reply.redirect('/aguardando-ativacao');
        }
        return reply
          .status(403)
          .header('content-type', 'text/html; charset=utf-8')
          .header('cache-control', 'no-store')
          .header('x-robots-tag', 'noindex, nofollow')
          .send(
            renderAccountStatusPage({
              status: 'suspended',
              name: professional.name,
              email: professional.email,
              site,
            }),
          );
      }

      const activeTab = subRouteToTab[subRoute] ?? 'overview';
      const bootstrapProfile = deps.panelService.formatPublicProfile(professional);
      const ssrShell = await buildSsrShellData(
        professional,
        bootstrapProfile,
        activeTab,
        cookies[WORKSPACE_CTX_COOKIE_NAME],
      );
      const ent = ssrShell.entitlements;
      const canShareRooms = ent
        ? Boolean(ent.canShareRooms)
        : Boolean(ssrShell.clinicSummary?.hasActiveClinic);
      const hasFullClinicCaps = ent
        ? Boolean(ent.canUseRoomView || ent.canUseReception || ent.canUseClinicFinance)
        : Boolean(
            ssrShell.clinicSummary?.canUseRoomView ||
              ssrShell.clinicSummary?.canUseReception ||
              ssrShell.clinicSummary?.canUseClinicFinance,
          );
      const canAccessSharedRoomHub = Boolean(canShareRooms && !hasFullClinicCaps);
      if (activeTab === 'clinic' && !hasFullClinicCaps) {
        return reply.redirect(canAccessSharedRoomHub ? '/painel/sala' : '/painel');
      }
      if (activeTab === 'shared-room' && !canAccessSharedRoomHub) {
        return reply.redirect(hasFullClinicCaps ? '/painel/clinica' : '/painel');
      }
      return reply
        .status(200)
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-store')
        .header('x-robots-tag', 'noindex, nofollow')
        .send(
          renderPanelPage({
            initialTab: activeTab,
            initialView: 'app',
            site,
            bootstrapProfile,
            ssrShell,
            isAdmin: isActiveAdmin(professional),
          }),
        );
    });
  }

  app.get('/painel/pacientes/:id', async (request, reply) => {
    const params = uuidIdParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply.status(404).send({ error: 'Página não encontrada.' });
    }
    const cookies = parseCookies(request.headers.cookie);
    const professional = await deps.authService.getAuthenticatedProfessional(
      cookies[SESSION_COOKIE_NAME],
    );
    const rawAba = String((request.query as { aba?: unknown } | undefined)?.aba ?? '').trim().toLowerCase();
    const allowedAbas = new Set([
      'dados',
      'endereco',
      'responsavel',
      'adicionais',
      'sessoes',
      'financeiro',
      'prontuario',
      'anamnese',
      'documentos',
    ]);
    const safeNext =
      `/painel/pacientes/${params.data.id}` +
      (allowedAbas.has(rawAba) ? `?aba=${rawAba}` : '');
    if (!professional) {
      return reply.redirect('/login?next=' + encodeURIComponent(safeNext));
    }

    if (!isAccountActive(professional)) {
      if (professional.accountStatus !== 'suspended') {
        return reply.redirect('/aguardando-ativacao');
      }
      return reply
        .status(403)
        .header('content-type', 'text/html; charset=utf-8')
        .header('cache-control', 'no-store')
        .header('x-robots-tag', 'noindex, nofollow')
        .send(
          renderAccountStatusPage({
            status: 'suspended',
            name: professional.name,
            email: professional.email,
            site,
          }),
        );
    }

    const bootstrapProfile = deps.panelService.formatPublicProfile(professional);
    const ssrShell = await buildSsrShellData(
      professional,
      bootstrapProfile,
      'patient-form',
      cookies[WORKSPACE_CTX_COOKIE_NAME],
    );
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .header('x-robots-tag', 'noindex, nofollow')
      .send(
        renderPanelPage({
          initialTab: 'patient-form',
          initialView: 'app',
          site,
          bootstrapProfile,
          ssrShell,
          isAdmin: isActiveAdmin(professional),
        }),
      );
  });

  app.register(async (panelApp) => {
    const csrfProtect = createCsrfProtectionHook({
      allowedOrigins:
        deps.allowedOrigins ?? resolveAllowedOrigins(deps.env?.APP_BASE_URL),
      requireOriginHeader: deps.env?.NODE_ENV !== 'test',
    });
    const requireAuth = createRequireProfessionalAuth(deps.authService);
    panelApp.addHook('preHandler', csrfProtect);
    panelApp.addHook('preHandler', requireAuth);

    panelApp.setErrorHandler((error, request, reply) => {
      if (error instanceof EntitlementError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: error.code,
        });
      }
      if (error instanceof RbacForbiddenError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: error.code,
        });
      }
      if (error instanceof ClinicError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          ...(error.code ? { code: error.code } : {}),
        });
      }
      if (error instanceof IdempotencyValidationError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof IdempotencyConflictError) {
        return reply.status(error.statusCode).send({
          error: error.message,
          code: 'IDEMPOTENCY_CONFLICT',
        });
      }
      if (isRoomOverlapDbError(error)) {
        return reply.status(409).send({
          error: ROOM_CONFLICT_MESSAGE,
          code: 'ROOM_CONFLICT',
        });
      }
      if (error instanceof PanelError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof ClinicalRoutineError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      if (error instanceof AuthError) {
        return reply.status(error.statusCode).send({ error: error.message });
      }
      const safePath = (request.url.split('?')[0] ?? '/api/panel').slice(0, 120);
      const errName = error instanceof Error ? error.name : 'UnknownError';
      const errCode =
        typeof (error as { code?: unknown }).code === 'string'
          ? (error as { code: string }).code
          : undefined;

      request.log.error(
        {
          method: request.method,
          path: safePath,
          errName,
          ...(errCode ? { errCode } : {}),
        },
        'Erro interno no painel profissional',
      );
      return reply.status(500).send({ error: 'Erro interno do servidor.' });
    });

    panelApp.get('/api/panel/entitlements', async (request, reply) => {
      if (!entitlementsService) {
        return reply.status(503).send({ error: 'Serviço de licenças indisponível.' });
      }
      const snapshot = await entitlementsService.getProfessionalLicenseSnapshot(
        request.professional!.id,
      );
      return reply.status(200).header('cache-control', 'no-store').send(snapshot);
    });

    panelApp.post('/api/panel/workspace-context', async (request, reply) => {
      const schema = z.object({
        mode: z.enum(['personal', 'clinic']),
        clinicId: z.string().uuid().nullable().optional(),
      });
      const body = schema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply.status(400).send({ error: 'Contexto de espaço inválido.' });
      }
      const professionalId = request.professional!.id;
      const entSnap = entitlementsService
        ? await entitlementsService.getProfessionalLicenseSnapshot(professionalId).catch(() => null)
        : null;
      const summary = deps.clinicService
        ? await deps.clinicService
            .getClinicSummaryForBoot(
              professionalId,
              entSnap?.entitlements ?? null,
              body.data.mode === 'clinic' ? (body.data.clinicId ?? null) : null,
            )
            .catch(() => null)
        : null;

      if (summary?.hasActiveClinic && summary.role === 'receptionist' && body.data.mode === 'personal') {
        return reply.status(403).send({
          error: 'Contas de recepção atuam exclusivamente no contexto da clínica.',
          code: 'RECEPTIONIST_CLINIC_ONLY',
        });
      }

      if (body.data.mode === 'clinic') {
        if (!summary || !summary.hasActiveClinic || !summary.clinicId) {
          return reply.status(403).send({
            error: 'Nenhum espaço de clínica ou sala compartilhada ativo para esta conta.',
            code: 'CLINIC_ACCESS_DENIED',
          });
        }
        if (
          body.data.clinicId &&
          !(summary.memberships ?? []).some((m) => m.clinicId === body.data.clinicId) &&
          summary.clinicId !== body.data.clinicId
        ) {
          return reply.status(403).send({
            error: 'Você não possui vínculo ativo com esta clínica.',
            code: 'CLINIC_ACCESS_DENIED',
          });
        }
      }

      const targetClinicId =
        body.data.mode === 'clinic'
          ? (body.data.clinicId ?? summary?.clinicId ?? null)
          : (summary?.clinicId ?? null);
      const cookieValue =
        body.data.mode === 'personal'
          ? 'personal'
          : targetClinicId
            ? `clinic:${targetClinicId}`
            : 'clinic';
      const isSecure = deps.env
        ? isSecureCookieRequest(deps.env, request)
        : request.protocol === 'https';

      reply.header(
        'set-cookie',
        serializeCookie(WORKSPACE_CTX_COOKIE_NAME, cookieValue, {
          httpOnly: true,
          sameSite: 'Lax',
          secure: isSecure,
          path: '/',
          maxAgeSeconds: 60 * 60 * 24 * 180,
        }),
      );

      return reply.status(200).header('cache-control', 'no-store').send({
        ok: true,
        workspaceContext: {
          mode: body.data.mode,
          clinicId: targetClinicId,
        },
      });
    });

    panelApp.get('/api/panel/summary', async (request, reply) => {
      const summary = await deps.panelService.getSummary(
        request.professional!.id,
      );
      return reply.status(200).send(summary);
    });

    panelApp.get('/api/panel/overview', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const includeClinical =
        ctx.clinicRole !== 'receptionist' && !ctx.isActingOnBehalf;
      const includeFinance = ctx.canManageFinance;
      const overview = await deps.panelService.getOverview(
        ctx.actingProfessionalId,
        new Date(),
        { includeClinical, includeFinance },
      );
      return reply.status(200).header('cache-control', 'no-store').send(overview);
    });

    panelApp.get('/api/panel/me', async (request, reply) => {
      const profile = await deps.panelService.getProfile(
        request.professional!.id,
      );
      return reply.status(200).send(profile);
    });

    panelApp.patch('/api/panel/me', async (request, reply) => {
      const body = updateProfileSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const updated = await deps.panelService.updateProfile(
        request.professional!.id,
        {
          ...body.data,
          publicEmail:
            body.data.publicEmail === '' ? null : body.data.publicEmail,
          bookingOpenUntil:
            body.data.bookingOpenUntil === ''
              ? null
              : body.data.bookingOpenUntil,
        },
      );
      return reply.status(200).send(updated);
    });

    panelApp.get('/api/panel/google-calendars', async (request, reply) => {
      const result = await deps.panelService.listGoogleCalendars(
        request.professional!.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post(
      '/api/panel/integrations/google/reconcile',
      async (request, reply) => {
        const ctx = await resolveOpCtx(request);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.reconcileGoogleCalendar(
          ctx.actingProfessionalId,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/appointments/:id/google-reconcile',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = googleReconcileActionSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Parâmetros inválidos para resolver divergência com o Google Calendar.',
          });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.resolveGoogleConflict(
          ctx.actingProfessionalId,
          params.data.id,
          body.data.action,
        );
        if (ctx.isActingOnBehalf) {
          await writeAudit(ctx, 'appointment', params.data.id, 'google_conflict_resolved', {
            action: body.data.action,
            outcome: result.outcome,
          });
        }
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/google-calendar/create-dedicated',
      async (request, reply) => {
        const body = createDedicatedGoogleCalendarSchema.safeParse(
          request.body ?? {},
        );
        if (!body.success) {
          const firstIssue = body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para criação da agenda.',
          });
        }
        const result = await deps.panelService.createDedicatedGoogleCalendar(
          request.professional!.id,
          body.data,
        );
        return reply.status(201).send(result);
      },
    );

    panelApp.patch(
      '/api/panel/google-calendar/color',
      async (request, reply) => {
        const body = updateGoogleCalendarColorSchema.safeParse(
          request.body ?? {},
        );
        if (!body.success) {
          const firstIssue = body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Cor inválida para a agenda.',
          });
        }
        const result = await deps.panelService.updateGoogleCalendarColor(
          request.professional!.id,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get('/api/panel/availability', async (request, reply) => {
      const query = availabilityQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Parâmetros de período inválidos.' });
      }
      const availability = await deps.panelService.getAvailability(
        request.professional!.id,
        query.data,
      );
      return reply.status(200).send(availability);
    });

    panelApp.post('/api/panel/availability/overrides', async (request, reply) => {
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          request.professional!.id,
        );
      }
      const body = createAvailabilityOverrideSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para criar bloqueio.',
        });
      }
      const created = await deps.panelService.createAvailabilityOverride(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(created);
    });

    panelApp.patch(
      '/api/panel/availability/overrides/:id',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = updateAvailabilityOverrideSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para atualizar bloqueio.',
          });
        }
        const updated = await deps.panelService.updateAvailabilityOverride(
          request.professional!.id,
          params.data.id,
          body.data,
        );
        return reply.status(200).send(updated);
      },
    );

    panelApp.delete(
      '/api/panel/availability/overrides/:id',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID de bloqueio inválido.' });
        }
        const deleted = await deps.panelService.deleteAvailabilityOverride(
          request.professional!.id,
          params.data.id,
        );
        return reply.status(200).send(deleted);
      },
    );

    panelApp.put('/api/panel/availability', async (request, reply) => {
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          request.professional!.id,
        );
      }
      const body = updateAvailabilitySchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Grade de disponibilidade inválida.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const updated = await deps.panelService.updateAvailability(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(updated);
    });

    panelApp.post(
      '/api/panel/availability/block-range',
      async (request, reply) => {
        const body = blockAvailabilityRangeSchema.safeParse(request.body ?? {});
        if (!body.success) {
          const firstIssue = body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para bloqueio de período.',
            details: body.error.flatten().fieldErrors,
          });
        }
        const result = await deps.panelService.blockAvailabilityRange(
          request.professional!.id,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get('/api/panel/calendar/annual', async (request, reply) => {
      const query = annualCalendarQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Ano inválido.' });
      }
      const result = await deps.panelService.getAnnualCalendarSummary(
        request.professional!.id,
        query.data.year,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/agenda-items', async (request, reply) => {
      const query = agendaItemsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Filtros inválidos para consulta de tarefas e compromissos.',
        });
      }
      const result = await deps.panelService.listAgendaItems(
        request.professional!.id,
        query.data,
      );
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(result);
    });

    panelApp.post('/api/panel/agenda-items', async (request, reply) => {
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          request.professional!.id,
        );
      }
      const body = createAgendaItemSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para tarefa ou compromisso.',
          details: body.error.flatten().fieldErrors,
        });
      }
      const created = await deps.panelService.createAgendaItem(
        request.professional!.id,
        {
          ...body.data,
          patientId: body.data.patientId === '' ? null : body.data.patientId,
        },
      );
      return reply
        .status(201)
        .header('cache-control', 'no-store')
        .send(created);
    });

    panelApp.patch('/api/panel/agenda-items/:id', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      const body = updateAgendaItemSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success
          ? undefined
          : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Parâmetros ou dados inválidos.',
          details: body.success ? undefined : body.error.flatten().fieldErrors,
        });
      }
      const updated = await deps.panelService.updateAgendaItem(
        request.professional!.id,
        params.data.id,
        {
          ...body.data,
          patientId: body.data.patientId === '' ? null : body.data.patientId,
        },
      );
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(updated);
    });

    panelApp.patch(
      '/api/panel/agenda-items/:id/toggle',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = toggleAgendaItemSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Parâmetros inválidos.' });
        }
        const updated = await deps.panelService.toggleAgendaItemCompleted(
          request.professional!.id,
          params.data.id,
          body.data.completed,
        );
        return reply
          .status(200)
          .header('cache-control', 'no-store')
          .send(updated);
      },
    );

    panelApp.delete('/api/panel/agenda-items/:id', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const deleted = await deps.panelService.deleteAgendaItem(
        request.professional!.id,
        params.data.id,
      );
      return reply.status(200).send(deleted);
    });

    panelApp.get('/api/panel/holidays', async (request, reply) => {
      const query = holidaysQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Ano inválido.' });
      }
      const result = await deps.panelService.listHolidays(
        request.professional!.id,
        query.data.year,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/holidays/catalog/ufs', async (_request, reply) => {
      return reply.status(200).send(deps.panelService.listHolidayCatalogUfs());
    });

    panelApp.get('/api/panel/holidays/catalog/cities', async (request, reply) => {
      const query = holidayCatalogCitiesQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Informe uma UF válida.' });
      }
      const result = deps.panelService.searchHolidayCatalogCities(
        query.data.uf,
        query.data.q,
        query.data.limit,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/holidays/catalog/preview', async (request, reply) => {
      const query = holidayCatalogPreviewQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply
          .status(400)
          .send({ error: 'Informe um estado válido para pré-visualização.' });
      }
      const result = await deps.panelService.previewHolidayCatalog(
        request.professional!.id,
        query.data.uf,
        query.data.city || null,
        query.data.year,
      );
      return reply.status(200).send(result);
    });

    const handleRemoveHolidayLocation = async (
      request: { professional?: { id: string } | null; body: unknown },
      reply: { status: (code: number) => { send: (payload: unknown) => unknown } },
    ) => {
      const body = holidayLocationRemoveBodySchema.safeParse(request.body ?? {});
      if (!body.success) {
        return reply
          .status(400)
          .send({ error: 'Dados inválidos para remover a localidade.' });
      }
      const result = await deps.panelService.removeHolidaysByLocation(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(result);
    };

    panelApp.delete('/api/panel/holidays/location', handleRemoveHolidayLocation);
    panelApp.post('/api/panel/holidays/location/remove', handleRemoveHolidayLocation);

    panelApp.post('/api/panel/holidays/import', async (request, reply) => {
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          request.professional!.id,
        );
      }
      const body = holidayImportBodySchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply
          .status(400)
          .send({ error: firstIssue ?? 'Dados inválidos para importação de feriados.' });
      }
      const result = await deps.panelService.importHolidaysFromCatalog(
        request.professional!.id,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/holidays/custom', async (request, reply) => {
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          request.professional!.id,
        );
      }
      const body = holidayCustomBodySchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply
          .status(400)
          .send({ error: firstIssue ?? 'Dados inválidos para cadastro de feriado.' });
      }
      const result = await deps.panelService.createCustomHoliday(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(result);
    });

    panelApp.patch('/api/panel/holidays/:id/toggle', async (request, reply) => {
      const params = holidayIdParamsSchema.safeParse(request.params);
      const body = holidayToggleBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply
          .status(400)
          .send({ error: 'Parâmetros inválidos para atualizar o feriado.' });
      }
      const result = await deps.panelService.toggleHolidayById(
        request.professional!.id,
        params.data.id,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.delete('/api/panel/holidays/:id', async (request, reply) => {
      const params = holidayIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificador inválido.' });
      }
      const result = await deps.panelService.deleteHolidayById(
        request.professional!.id,
        params.data.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/holidays/:id/restore', async (request, reply) => {
      const params = holidayIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificador inválido.' });
      }
      const result = await deps.panelService.restoreHolidayById(
        request.professional!.id,
        params.data.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/holidays/:date/open', async (request, reply) => {
      const params = holidayDateParamsSchema.safeParse(request.params);
      const body = openHolidayBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success
          ? undefined
          : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Parâmetros inválidos para liberação de feriado.',
        });
      }
      const result = await deps.panelService.openHolidayDate(
        request.professional!.id,
        params.data.date,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.delete('/api/panel/holidays/:date/open', async (request, reply) => {
      const params = holidayDateParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Data inválida.' });
      }
      const result = await deps.panelService.closeHolidayDate(
        request.professional!.id,
        params.data.date,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/pending-summary', async (request, reply) => {
      const professionalId = request.professional!.id;
      const appointmentDelegate = (
        deps.prisma as unknown as {
          appointment?: {
            count?: (args: {
              where: { professionalId: string; status: AppointmentStatus };
            }) => Promise<number>;
            findFirst?: (args: {
              where: { professionalId: string; status: AppointmentStatus };
              orderBy: { createdAt: 'desc' };
              select: { createdAt: true };
            }) => Promise<{ createdAt?: Date | string | null } | null>;
          };
        }
      )?.appointment;

      const wherePending = {
        professionalId,
        status: AppointmentStatus.PENDING,
      };

      const [pendingCount, latestRow] = await Promise.all([
        appointmentDelegate && typeof appointmentDelegate.count === 'function'
          ? appointmentDelegate.count({ where: wherePending })
          : Promise.resolve(0),
        appointmentDelegate && typeof appointmentDelegate.findFirst === 'function'
          ? appointmentDelegate
              .findFirst({
                where: wherePending,
                orderBy: { createdAt: 'desc' },
                select: { createdAt: true },
              })
              .catch(() => null)
          : Promise.resolve(null),
      ]);

      const rawCreatedAt = latestRow?.createdAt;
      const latestCreatedAt =
        rawCreatedAt instanceof Date
          ? rawCreatedAt.toISOString()
          : typeof rawCreatedAt === 'string' && rawCreatedAt
            ? rawCreatedAt
            : null;

      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send({ pendingCount: Number(pendingCount || 0), latestCreatedAt });
    });

    const resolveOpCtx = async (
      request: import('fastify').FastifyRequest,
      explicitTarget?: string | null,
    ): Promise<OperationalContext> =>
      resolveOperationalContext(
        deps.prisma ?? ({} as PrismaClient),
        entitlementsService,
        request,
        explicitTarget,
      );

    const resolveOpCtxForAppointment = async (
      request: import('fastify').FastifyRequest,
      appointmentId: string,
    ): Promise<OperationalContext> => {
      const ctx = await resolveOpCtx(request);
      if (ctx.clinicId && ctx.canManageAllAgendas && !ctx.isActingOnBehalf && deps.prisma?.appointment?.findUnique) {
        const row = await deps.prisma.appointment
          .findUnique({ where: { id: appointmentId }, select: { professionalId: true } })
          .catch(() => null);
        if (row?.professionalId && row.professionalId !== ctx.loggedProfessionalId) {
          return resolveOpCtx(request, row.professionalId);
        }
      }
      return ctx;
    };

    const resolveOpCtxForPatient = async (
      request: import('fastify').FastifyRequest,
      patientId: string,
    ): Promise<OperationalContext> => {
      const ctx = await resolveOpCtx(request);
      if (ctx.clinicId && ctx.canManageAllAgendas && !ctx.isActingOnBehalf && deps.prisma?.patient?.findUnique) {
        const row = await deps.prisma.patient
          .findUnique({ where: { id: patientId }, select: { professionalId: true } })
          .catch(() => null);
        if (row?.professionalId && row.professionalId !== ctx.loggedProfessionalId) {
          return resolveOpCtx(request, row.professionalId);
        }
      }
      return ctx;
    };

    const sanitizePatientRowForReception = (
      p: Record<string, unknown>,
      professionalId: string,
      professionalName?: string | null,
      canManageFinance = false,
    ) => ({
      id: p.id,
      name: p.name ?? 'Paciente',
      phone: p.phone ?? '',
      email: p.email ?? null,
      cpf: p.cpf ?? null,
      status: p.status ?? 'ACTIVE',
      needsReview: Boolean(p.needsReview),
      sessionsCount: typeof p.sessionsCount === 'number' ? p.sessionsCount : 0,
      professionalId,
      professionalName: professionalName ?? null,
      nextAppointment: p.nextAppointment ?? null,
      nextAppointmentAt: p.nextAppointmentAt ?? null,
      nextAppointmentLabel: p.nextAppointmentLabel ?? null,
      nextAppointmentStatus: p.nextAppointmentStatus ?? null,
      ...(canManageFinance
        ? {
            financeSummary: p.financeSummary ?? null,
            activePackage: p.activePackage ?? null,
            billingPlan: p.billingPlan ?? 'PER_SESSION',
          }
        : {
            financeSummary: null,
            activePackage: null,
          }),
    });

    const sanitizePatientDetailForNonOwner = (
      detail: Record<string, unknown>,
      ctx: OperationalContext,
    ) => {
      const patient = (detail.patient ?? {}) as Record<string, unknown>;
      const safePatient = { ...patient };
      delete safePatient.anamnesisNotes;
      delete safePatient.clinicalHistory;
      delete safePatient.notes;
      if (!ctx.canManageFinance) {
        delete safePatient.priceHistory;
      }
      return {
        ...detail,
        patient: safePatient,
        evolutions: [],
        issuedDocuments: [],
        payments: ctx.canManageFinance ? (detail.payments ?? []) : [],
        priceHistory: ctx.canManageFinance ? (detail.priceHistory ?? null) : null,
        issuedReceipts: ctx.canManageFinance ? (detail.issuedReceipts ?? []) : [],
        isReceptionView: true,
      };
    };

    const writeAudit = async (
      ctx: OperationalContext,
      entityType: 'appointment' | 'booking_request' | 'payment' | 'room' | 'member',
      entityId: string,
      action: string,
      metadata?: Record<string, unknown>,
    ) => {
      if (!ctx.clinicId || !deps.prisma) return;
      await recordClinicAuditLog(deps.prisma, {
        clinicId: ctx.clinicId,
        actorUserId: ctx.loggedProfessionalId,
        targetProfessionalId: ctx.actingProfessionalId,
        entityType,
        entityId,
        action,
        metadata,
      });
    };

    panelApp.get('/api/panel/booking-requests', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const rawView = String(
        ((request.query as Record<string, unknown> | undefined)?.view ?? ''),
      )
        .trim()
        .toLowerCase();
      const view: 'pending' | 'history' =
        rawView === 'history' ? 'history' : 'pending';
      const result = await deps.panelService.listBookingRequests(
        ctx.actingProfessionalId,
        view,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/slots-preview', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const query = slotsPreviewQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Informe ?date=YYYY-MM-DD.',
        });
      }
      const result = await deps.panelService.getSlotsPreview(
        ctx.actingProfessionalId,
        query.data.date,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/appointments', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const query = appointmentsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Filtros inválidos.',
          details: query.error.flatten().fieldErrors,
        });
      }

      const result = await deps.panelService.listAppointments(
        ctx.actingProfessionalId,
        query.data,
      );
      return reply.status(200).send(result);
    });

    const mapAppointmentPayload = (
      data: z.infer<typeof createManualAppointmentSchema>,
    ) => ({
      patientId: data.patientId,
      newPatient: data.newPatient
        ? {
            name: data.newPatient.name,
            phone: data.newPatient.phone,
            email: data.newPatient.email || null,
          }
        : undefined,
      date: data.date,
      time: data.time,
      endTime: data.endTime,
      modality: data.modality,
      durationMinutes: data.durationMinutes,
      priceCents: data.priceCents,
      notes: data.notes,
      roomId: data.roomId,
      useSharedRoom: data.useSharedRoom,
      packageId: data.packageId,
      removeFromWaitingList: data.removeFromWaitingList,
    });

    panelApp.post('/api/panel/appointments', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = createManualAppointmentSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para agendamento.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const idempotencyKey = extractIdempotencyKey(request.headers);
      const basePayload = mapAppointmentPayload(body.data);
      const idempRes = await executeWithIdempotency<unknown>({
        prisma: deps.prisma,
        scope: 'panel:appointments:create',
        actorKey: ctx.actingProfessionalId,
        idempotencyKey,
        requestPayload: body.data,
        execute: async () => {
          if (body.data.recurrence) {
            const result = await deps.panelService.createRecurringAppointments(
              ctx.actingProfessionalId,
              {
                ...basePayload,
                recurrence: {
                  frequency: body.data.recurrence.frequency,
                  occurrences: body.data.recurrence.occurrences,
                  skip_blocked_holidays:
                    body.data.recurrence.skip_blocked_holidays ??
                    body.data.skip_blocked_holidays,
                  skipBlockedHolidays:
                    body.data.recurrence.skipBlockedHolidays ??
                    body.data.skipBlockedHolidays,
                },
              },
            );
            if (ctx.isActingOnBehalf && result.appointment?.id) {
              await writeAudit(ctx, 'appointment', result.appointment.id, 'recurring_created', {
                modality: basePayload.modality,
                count: result.createdCount,
              });
            }
            return { statusCode: 201, body: result };
          }

          const result = await deps.panelService.createManualAppointment(
            ctx.actingProfessionalId,
            basePayload,
          );
          if (ctx.isActingOnBehalf || result.appointment?.roomId) {
            await writeAudit(ctx, 'appointment', result.appointment.id, 'appointment_created', {
              startsAt: result.appointment.startsAt,
              endsAt: result.appointment.endsAt,
              roomId: result.appointment.roomId ?? null,
              modality: result.appointment.modality,
            });
          }
          return { statusCode: 201, body: result };
        },
      });
      if (idempRes.replayed) {
        reply.header('idempotency-replayed', 'true');
      }
      return reply.status(idempRes.statusCode).send(idempRes.body);
    });

    panelApp.post('/api/panel/appointments/recurring', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = createRecurringAppointmentsSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para agendamento recorrente.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const idempotencyKey = extractIdempotencyKey(request.headers);
      const basePayload = mapAppointmentPayload(body.data);
      const idempRes = await executeWithIdempotency<unknown>({
        prisma: deps.prisma,
        scope: 'panel:appointments:create',
        actorKey: ctx.actingProfessionalId,
        idempotencyKey,
        requestPayload: body.data,
        execute: async () => {
          const result = await deps.panelService.createRecurringAppointments(
            ctx.actingProfessionalId,
            {
              ...basePayload,
              recurrence: {
                frequency: body.data.recurrence.frequency,
                occurrences: body.data.recurrence.occurrences,
                skip_blocked_holidays:
                  body.data.recurrence.skip_blocked_holidays ??
                  body.data.skip_blocked_holidays,
                skipBlockedHolidays:
                  body.data.recurrence.skipBlockedHolidays ??
                  body.data.skipBlockedHolidays,
              },
            },
          );
          if (ctx.isActingOnBehalf && result.appointment?.id) {
            await writeAudit(ctx, 'appointment', result.appointment.id, 'recurring_created', {
              modality: basePayload.modality,
              count: result.createdCount,
            });
          }
          return { statusCode: 201, body: result };
        },
      });
      if (idempRes.replayed) {
        reply.header('idempotency-replayed', 'true');
      }
      return reply.status(idempRes.statusCode).send(idempRes.body);
    });

    panelApp.get('/api/panel/appointments/:id', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const ctx = await resolveOpCtxForAppointment(request, params.data.id);
      const includeClinical =
        ctx.clinicRole !== 'receptionist' && !ctx.isActingOnBehalf;
      const includeFinance = ctx.canManageFinance;
      const detail = await deps.panelService.getAppointmentDetail(
        ctx.actingProfessionalId,
        params.data.id,
        { includeClinical, includeFinance },
      );
      if (!includeClinical) {
        const prevSummary = (detail.preSessionSummary ?? null) as Record<string, unknown> | null;
        const safeDetail = {
          ...detail,
          sessionTranscript: null,
          hasQuickDraft: false,
          preSessionSummary: prevSummary
            ? {
                continuity: null,
                lastEvolution: null,
                context: {
                  preferredModality:
                    (prevSummary.context as { preferredModality?: unknown } | undefined)
                      ?.preferredModality ?? null,
                  patientGroup:
                    (prevSummary.context as { patientGroup?: unknown } | undefined)
                      ?.patientGroup ?? 'ADULT',
                },
                bond: prevSummary.bond ?? null,
                financial: includeFinance ? (prevSummary.financial ?? null) : null,
              }
            : null,
        };
        return reply
          .status(200)
          .header('cache-control', 'no-store')
          .send(safeDetail);
      }
      return reply
        .status(200)
        .header('cache-control', 'no-store')
        .send(detail);
    });

    panelApp.patch(
      '/api/panel/appointments/:id/transcript',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = updateAppointmentTranscriptSchema.safeParse(
          request.body ?? {},
        );
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error:
              firstIssue ??
              'Parâmetros ou conteúdo inválidos para salvar transcrição.',
          });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'appointment',
          id: params.data.id,
        });
        const result = await deps.panelService.updateAppointmentTranscript(
          ctx.loggedProfessionalId,
          params.data.id,
          body.data.sessionTranscript,
        );
        return reply
          .status(200)
          .header('cache-control', 'no-store')
          .send(result);
      },
    );

    const handleReschedule = async (
      request: import('fastify').FastifyRequest,
      rawParams: unknown,
      rawBody: unknown,
    ) => {
      const params = appointmentParamsSchema.safeParse(rawParams);
      const body = rescheduleAppointmentSchema.safeParse(rawBody ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success
          ? undefined
          : body.error.issues[0]?.message;
        return {
          status: 400 as const,
          payload: {
            error: firstIssue ?? 'Dados inválidos para reagendamento.',
            details: body.success ? undefined : body.error.flatten().fieldErrors,
          },
        };
      }
      const ctx = await resolveOpCtxForAppointment(request, params.data.id);
      const normalizedScope: 'SINGLE' | 'FUTURE' | undefined = body.data.scope
        ? (body.data.scope.toUpperCase() as 'SINGLE' | 'FUTURE')
        : undefined;
      const result = await deps.panelService.rescheduleAppointment(
        ctx.actingProfessionalId,
        params.data.id,
        {
          ...body.data,
          scope: normalizedScope,
        },
      );
      if (ctx.isActingOnBehalf || body.data.roomId !== undefined) {
        await writeAudit(ctx, 'appointment', params.data.id, 'appointment_rescheduled', {
          startsAt: result.appointment?.startsAt ?? null,
          endsAt: result.appointment?.endsAt ?? null,
          roomId: result.appointment?.roomId ?? null,
          modality: result.appointment?.modality ?? null,
        });
      }
      return {
        status: 200 as const,
        payload: result,
      };
    };

    panelApp.patch('/api/panel/appointments/:id', async (request, reply) => {
      const res = await handleReschedule(
        request,
        request.params,
        request.body,
      );
      return reply.status(res.status).send(res.payload);
    });

    panelApp.patch('/api/appointments/:id', async (request, reply) => {
      const res = await handleReschedule(
        request,
        request.params,
        request.body,
      );
      return reply.status(res.status).send(res.payload);
    });

    const handleCreateAppointmentSeries = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = createAppointmentSeriesSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para criar série recorrente.',
          details: body.error.flatten().fieldErrors,
        });
      }
      const idempotencyKey = extractIdempotencyKey(request.headers);
      const rawFreq = body.data.frequency.toLowerCase() as 'weekly' | 'biweekly';
      const idempRes = await executeWithIdempotency({
        prisma: deps.prisma,
        scope: 'panel:appointments:series',
        actorKey: ctx.actingProfessionalId,
        idempotencyKey,
        requestPayload: body.data,
        execute: async () => {
          const result = await deps.panelService.createAppointmentSeries(
            ctx.actingProfessionalId,
            {
              patientId: body.data.patientId,
              startDate: (body.data.startDate ?? body.data.date)!,
              startTime: (body.data.startTime ?? body.data.time)!,
              durationMinutes: body.data.durationMinutes,
              frequency: rawFreq,
              modality: body.data.modality,
              roomId: body.data.roomId,
              useSharedRoom: body.data.useSharedRoom,
              packageId: body.data.packageId,
              skipBlockedHolidays:
                body.data.skipBlockedHolidays ?? body.data.skip_blocked_holidays ?? true,
              skipConflicts: body.data.skipConflicts ?? false,
              totalOccurrences:
                body.data.totalOccurrences ?? body.data.occurrences ?? null,
              untilDate: body.data.untilDate ?? null,
              notes: body.data.notes ?? null,
              removeFromWaitingList: body.data.removeFromWaitingList,
            },
          );
          if (ctx.isActingOnBehalf && result.series?.id) {
            await writeAudit(ctx, 'appointment', result.series.id, 'recurring_created', {
              modality: body.data.modality,
              count: result.createdCount,
            });
          }
          return { statusCode: 201, body: result };
        },
      });
      if (idempRes.replayed) {
        reply.header('idempotency-replayed', 'true');
      }
      return reply.status(idempRes.statusCode).send(idempRes.body);
    };

    panelApp.post('/api/appointments/series', handleCreateAppointmentSeries);
    panelApp.post('/api/panel/appointments/series', handleCreateAppointmentSeries);

    const handleDeleteAppointmentWithScope = async (request: any, reply: any) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const queryParsed = cancelAppointmentScopeSchema.safeParse(request.query ?? {});
      const bodyParsed = cancelAppointmentScopeSchema.safeParse(request.body ?? {});
      const rawScope =
        (queryParsed.success ? queryParsed.data.scope : undefined) ??
        (bodyParsed.success ? bodyParsed.data.scope : undefined) ??
        'single';
      const scope = rawScope.toLowerCase() === 'future' ? 'future' : 'single';

      const ctx = await resolveOpCtxForAppointment(request, params.data.id);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const result = await deps.panelService.cancelAppointmentWithScope(
        ctx.actingProfessionalId,
        params.data.id,
        scope,
      );
      if (ctx.isActingOnBehalf) {
        await writeAudit(ctx, 'appointment', params.data.id, 'appointment_cancelled', {
          status: 'CANCELLED',
          count: result.cancelledCount,
        });
      }
      return reply.status(200).send(result);
    };

    panelApp.delete('/api/appointments/:id', handleDeleteAppointmentWithScope);
    panelApp.delete('/api/panel/appointments/:id', handleDeleteAppointmentWithScope);

    panelApp.patch(
      '/api/panel/appointments/:id/reschedule',
      async (request, reply) => {
        const res = await handleReschedule(
          request,
          request.params,
          request.body,
        );
        return reply.status(res.status).send(res.payload);
      },
    );

    panelApp.post(
      '/api/panel/appointments/:id/approve',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const approveBodySchema = z.object({
          roomId: z.string().uuid().nullable().optional(),
          useSharedRoom: z.boolean().optional(),
          mode: z.enum(['create_patient', 'link_existing']).optional(),
          patientName: z.string().trim().min(2, 'Informe o nome do paciente.').max(120).optional(),
          patientPhone: z.string().trim().min(8, 'Informe um telefone válido.').max(25).optional(),
          patientEmail: optionalEmailField,
          notes: z.string().trim().max(2000).nullable().optional(),
          sendReminders: z.boolean().optional(),
          markReviewed: z.boolean().optional(),
          existingPatientId: z.string().uuid('Paciente selecionado inválido.').optional(),
          updateExistingContact: z.boolean().optional(),
          priceCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
        });
        const approveBody = approveBodySchema.safeParse(request.body ?? {});
        if (!approveBody.success) {
          const firstIssue = approveBody.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos para aprovação do pedido.',
          });
        }
        const approveData = {
          ...approveBody.data,
          patientEmail:
            approveBody.data.patientEmail === ''
              ? null
              : approveBody.data.patientEmail,
          ...(ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf
            ? { notes: undefined }
            : {}),
        };
        const result = await deps.panelService.approveAppointment(
          ctx.actingProfessionalId,
          params.data.id,
          approveData,
        );
        await writeAudit(ctx, 'booking_request', params.data.id, 'request_approved', {
          status: 'CONFIRMED',
          roomId: (result.appointment as { roomId?: string | null })?.roomId ?? null,
        });
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/appointments/:id/reject',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = rejectAppointmentSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos para recusa.' });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        const result = await deps.panelService.rejectAppointment(
          ctx.actingProfessionalId,
          params.data.id,
          body.data.reason ?? null,
        );
        await writeAudit(ctx, 'booking_request', params.data.id, 'request_rejected', {
          status: 'CANCELLED',
        });
        return reply.status(200).send(result);
      },
    );

    panelApp.patch(
      '/api/panel/appointments/:id/status',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = updateAppointmentStatusSchema.safeParse(request.body);
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Parâmetros ou situação inválidos.',
          });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        const updated = await deps.panelService.updateAppointmentStatus(
          ctx.actingProfessionalId,
          params.data.id,
          body.data.status,
          undefined,
          body.data.absenceBillingMode
            ? { absenceBillingMode: body.data.absenceBillingMode }
            : undefined,
        );
        await writeAudit(ctx, 'appointment', params.data.id, 'appointment_status_updated', {
          status: body.data.status,
          ...(body.data.absenceBillingMode
            ? { absenceBillingMode: body.data.absenceBillingMode }
            : {}),
        });
        return reply.status(200).send(updated);
      },
    );

    panelApp.get('/api/panel/waiting-list', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const patients = await deps.panelService.listWaitingListPatients(
        ctx.actingProfessionalId,
      );
      return reply.status(200).send({ patients });
    });

    panelApp.get('/api/panel/patients', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const query = patientsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Busca inválida.' });
      }
      const result = await deps.panelService.listPatients(
        ctx.actingProfessionalId,
        {
          q: query.data.q,
          status: query.data.status || undefined,
          group: query.data.group || undefined,
          waitingList:
            query.data.waitingList === 'true'
              ? true
              : query.data.waitingList === 'false'
                ? false
                : undefined,
          needsReview:
            query.data.needsReview === 'true'
              ? true
              : query.data.needsReview === 'false'
                ? false
                : undefined,
          includeFinance: ctx.canManageFinance,
          page: query.data.page,
          pageSize: query.data.pageSize,
        },
      );
      if (ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf) {
        const targetProf = deps.prisma?.professional?.findUnique
          ? await deps.prisma.professional
              .findUnique({
                where: { id: ctx.actingProfessionalId },
                select: { displayName: true, name: true },
              })
              .catch(() => null)
          : null;
        const profName = targetProf ? (targetProf.displayName || targetProf.name) : null;
        return reply.status(200).send({
          ...result,
          patients: (result.patients ?? []).map((p) =>
            sanitizePatientRowForReception(
              p as unknown as Record<string, unknown>,
              ctx.actingProfessionalId,
              profName,
              ctx.canManageFinance,
            ),
          ),
        });
      }
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/patients', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = createPatientSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados do paciente inválidos.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const payload = {
        ...body.data,
        email: body.data.email || null,
        birthDate: body.data.birthDate || null,
        ...(ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf
          ? { notes: undefined }
          : {}),
      };
      const created = await deps.panelService.createPatient(
        ctx.actingProfessionalId,
        payload,
      );
      if (ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf) {
        return reply.status(201).send(
          sanitizePatientDetailForNonOwner(
            created as unknown as Record<string, unknown>,
            ctx,
          ),
        );
      }
      return reply.status(201).send(created);
    });

    panelApp.get('/api/panel/patients/:id', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtxForPatient(request, params.data.id);
      const detail = await deps.panelService.getPatientDetail(
        ctx.actingProfessionalId,
        params.data.id,
      );
      if (ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf) {
        return reply.status(200).send(
          sanitizePatientDetailForNonOwner(
            detail as unknown as Record<string, unknown>,
            ctx,
          ),
        );
      }
      return reply.status(200).send(detail);
    });

    panelApp.get('/api/panel/patients/:id/export', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });

      const payload = await deps.panelService.exportPatientData(
        ctx.loggedProfessionalId,
        params.data.id,
      );

      const safeSlug = (payload.patient.name || 'paciente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'paciente';
      const datePart = payload.exportedAt.slice(0, 10);

      return reply
        .status(200)
        .header('content-type', 'application/json; charset=utf-8')
        .header(
          'content-disposition',
          `attachment; filename="dados-paciente-${safeSlug}-${datePart}.json"`,
        )
        .send(payload);
    });

    panelApp.patch('/api/panel/patients/:id', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      const body = updatePatientSchema.safeParse(request.body);
      if (!params.success || !body.success) {
        const firstIssue = body.success
          ? undefined
          : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados do paciente inválidos.',
          details: body.success ? undefined : body.error.flatten().fieldErrors,
        });
      }
      const ctx = await resolveOpCtxForPatient(request, params.data.id);
      const updated = await deps.panelService.updatePatient(
        ctx.actingProfessionalId,
        params.data.id,
        {
          ...body.data,
          email: body.data.email === '' ? null : body.data.email,
          birthDate: body.data.birthDate === '' ? null : body.data.birthDate,
          ...(ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf
            ? { notes: undefined }
            : {}),
        },
      );
      if (ctx.clinicRole === 'receptionist' || ctx.isActingOnBehalf) {
        return reply.status(200).send(
          sanitizePatientDetailForNonOwner(
            updated as unknown as Record<string, unknown>,
            ctx,
          ),
        );
      }
      return reply.status(200).send(updated);
    });

    panelApp.get('/api/panel/finance', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const query = financeQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Filtros financeiros inválidos.' });
      }
      const result = await deps.panelService.getFinance(
        ctx.actingProfessionalId,
        query.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/appointments/:id/pix', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const ctx = await resolveOpCtxForAppointment(request, params.data.id);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const result = await deps.panelService.generateAppointmentPix(
        ctx.actingProfessionalId,
        params.data.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post(
      '/api/panel/appointments/:id/send-pix-email',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = z
          .object({
            recipientEmail: z
              .string()
              .trim()
              .email('E-mail do destinatário inválido.')
              .max(160)
              .nullable()
              .optional(),
          })
          .safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        assertFinanceAccess(ctx);
        const result = await deps.panelService.sendAppointmentPixEmail(
          ctx.actingProfessionalId,
          params.data.id,
          body.data.recipientEmail ?? null,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.post('/api/panel/appointments/:id/pay', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      const body = payAppointmentSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success
          ? undefined
          : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados de pagamento inválidos.',
        });
      }
      const ctx = await resolveOpCtxForAppointment(request, params.data.id);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const result = await deps.panelService.markAppointmentPaid(
        ctx.actingProfessionalId,
        params.data.id,
        body.data,
      );
      await writeAudit(ctx, 'payment', params.data.id, 'payment_marked_paid', {
        paymentStatus: 'PAID',
        paymentMethod: body.data.paymentMethod ?? null,
      });
      return reply.status(200).send(result);
    });

    const updateAppointmentPriceSchema = z.object({
      priceCents: z
        .number()
        .int('Informe um valor inteiro em centavos.')
        .min(1, 'Informe um valor maior que zero.')
        .max(10_000_000, 'Valor acima do limite permitido.'),
    });

    panelApp.patch(
      '/api/panel/appointments/:id/price',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = updateAppointmentPriceSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Informe um valor válido maior que zero.',
          });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        assertFinanceAccess(ctx);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.updateAppointmentPrice(
          ctx.actingProfessionalId,
          params.data.id,
          body.data.priceCents,
        );
        await writeAudit(ctx, 'payment', params.data.id, 'payment_price_updated', {
          priceCents: body.data.priceCents,
        });
        return reply.status(200).send(result);
      },
    );

    panelApp.get(
      '/api/panel/appointments/:id/receipt',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const query = z
          .object({
            format: z.enum(['json', 'pdf']).optional(),
            cidCode: z.string().trim().max(24).optional(),
          })
          .safeParse(request.query ?? {});
        if (!params.success || !query.success) {
          return reply.status(400).send({ error: 'Parâmetros inválidos.' });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        assertFinanceAccess(ctx);
        if (query.data.format === 'pdf') {
          const rendered = await deps.panelService.issueAppointmentReceiptPdf(
            ctx.actingProfessionalId,
            params.data.id,
            query.data.cidCode ?? null,
          );
          return reply
            .header('content-type', 'application/pdf')
            .header(
              'content-disposition',
              `attachment; filename="${rendered.filename}"`,
            )
            .header('cache-control', 'no-store')
            .status(200)
            .send(rendered.pdfBuffer);
        }
        const result = await deps.panelService.getAppointmentReceipt(
          ctx.actingProfessionalId,
          params.data.id,
          query.data.cidCode !== undefined ? query.data.cidCode : undefined,
        );
        return reply.status(200).send(result);
      },
    );

    const listReceiptsQuerySchema = z.object({
      patientId: z.string().uuid().optional(),
      appointmentId: z.string().uuid().optional(),
    });

    panelApp.get('/api/panel/receipts', async (request, reply) => {
      const query = listReceiptsQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Filtros inválidos.' });
      }
      const ctx = query.data.patientId
        ? await resolveOpCtxForPatient(request, query.data.patientId)
        : await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const result = await deps.panelService.listIssuedReceipts(
        ctx.actingProfessionalId,
        query.data,
      );
      return reply.status(200).send(result);
    });

    const receiptParamsSchema = z.object({
      receiptId: z.string().uuid('ID de recibo inválido.'),
    });

    panelApp.get('/api/panel/receipts/:receiptId/pdf', async (request, reply) => {
      const params = receiptParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de recibo inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const rendered = await deps.panelService.renderIssuedReceiptPdf(
        ctx.actingProfessionalId,
        params.data.receiptId,
      );
      return reply
        .header('content-type', 'application/pdf')
        .header(
          'content-disposition',
          `attachment; filename="${rendered.filename}"`,
        )
        .header('cache-control', 'no-store')
        .status(200)
        .send(rendered.pdfBuffer);
    });

    const sendReceiptEmailSchema = z.object({
      recipientEmail: z
        .string()
        .trim()
        .email('E-mail do destinatário inválido.')
        .max(160)
        .nullable()
        .optional(),
    });

    panelApp.post('/api/panel/receipts/:receiptId/send-email', async (request, reply) => {
      const params = receiptParamsSchema.safeParse(request.params);
      const body = sendReceiptEmailSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para envio do recibo.' });
      }
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const result = await deps.panelService.sendIssuedReceiptEmail(
        ctx.actingProfessionalId,
        params.data.receiptId,
        body.data,
      );
      return reply.status(200).send(result);
    });

    const batchPixSchema = z.object({
      appointmentIds: z
        .array(z.string().uuid('ID de sessão inválido.'))
        .min(1, 'Selecione ao menos uma sessão.')
        .max(60),
      sendEmail: z.boolean().optional(),
      recipientEmail: z
        .string()
        .trim()
        .email('E-mail do destinatário inválido.')
        .max(160)
        .nullable()
        .optional(),
    });

    const patientIdParamsSchema = z.object({
      patientId: z.string().uuid('ID de paciente inválido.'),
    });

    panelApp.post(
      '/api/panel/finance/patients/:patientId/batch-pix',
      async (request, reply) => {
        const params = patientIdParamsSchema.safeParse(request.params);
        const body = batchPixSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const msg = !body.success
            ? body.error.issues[0]?.message
            : 'Parâmetros inválidos.';
          return reply.status(400).send({ error: msg ?? 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtxForPatient(request, params.data.patientId);
        assertFinanceAccess(ctx);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.generateBatchPatientPix(
          ctx.actingProfessionalId,
          params.data.patientId,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    const batchPaySchema = z.object({
      appointmentIds: z
        .array(z.string().uuid('ID de sessão inválido.'))
        .min(1, 'Selecione ao menos uma sessão.')
        .max(60),
      paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']),
      paidAt: z.string().trim().max(40).nullable().optional(),
      paymentNotes: z.string().trim().max(300).nullable().optional(),
      issueConsolidatedReceipt: z.boolean().optional(),
      sendReceiptEmail: z.boolean().optional(),
      recipientEmail: z
        .string()
        .trim()
        .email('E-mail do destinatário inválido.')
        .max(160)
        .nullable()
        .optional(),
      cidCode: z.string().trim().max(24).nullable().optional(),
    });

    panelApp.post(
      '/api/panel/finance/patients/:patientId/batch-pay',
      async (request, reply) => {
        const params = patientIdParamsSchema.safeParse(request.params);
        const body = batchPaySchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const msg = !body.success
            ? body.error.issues[0]?.message
            : 'Parâmetros inválidos.';
          return reply.status(400).send({ error: msg ?? 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtxForPatient(request, params.data.patientId);
        assertFinanceAccess(ctx);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.payBatchPatientAppointments(
          ctx.actingProfessionalId,
          params.data.patientId,
          body.data,
        );
        await writeAudit(ctx, 'payment', params.data.patientId, 'batch_payment_marked_paid', {
          paidCount: result.paidCount,
          paymentMethod: body.data.paymentMethod,
          receiptNumber: result.receipt?.receiptNumber ?? null,
        });
        return reply.status(200).send(result);
      },
    );

    const packageIdReceiptParamsSchema = z.object({
      packageId: z.string().uuid('ID de pacote inválido.'),
    });

    panelApp.get(
      '/api/panel/packages/:packageId/receipt',
      async (request, reply) => {
        const params = packageIdReceiptParamsSchema.safeParse(request.params);
        const query = z
          .object({
            format: z.enum(['json', 'pdf']).optional(),
            cidCode: z.string().trim().max(24).optional(),
          })
          .safeParse(request.query ?? {});
        if (!params.success || !query.success) {
          return reply.status(400).send({ error: 'Parâmetros inválidos.' });
        }
        const ctx = await resolveOpCtx(request);
        assertFinanceAccess(ctx);
        if (query.data.format === 'pdf') {
          const rendered = await deps.panelService.renderPackageReceiptPdf(
            ctx.actingProfessionalId,
            params.data.packageId,
            { cidCode: query.data.cidCode ?? null },
          );
          return reply
            .header('content-type', 'application/pdf')
            .header(
              'content-disposition',
              `attachment; filename="${rendered.filename}"`,
            )
            .header('cache-control', 'no-store')
            .status(200)
            .send(rendered.pdfBuffer);
        }
        const result = await deps.panelService.getPackageReceipt(
          ctx.actingProfessionalId,
          params.data.packageId,
          { cidCode: query.data.cidCode ?? null },
        );
        return reply.status(200).send(result);
      },
    );

    const sendPackageReceiptSchema = z.object({
      recipientEmail: z
        .string()
        .trim()
        .email('E-mail do destinatário inválido.')
        .max(160)
        .nullable()
        .optional(),
      cidCode: z.string().trim().max(24).nullable().optional(),
    });

    panelApp.post(
      '/api/panel/packages/:packageId/receipt/send',
      async (request, reply) => {
        const params = packageIdReceiptParamsSchema.safeParse(request.params);
        const body = sendPackageReceiptSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtx(request);
        assertFinanceAccess(ctx);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.sendPackageReceiptEmail(
          ctx.actingProfessionalId,
          params.data.packageId,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    const markReceitaSaudeSchema = z.object({
      targetType: z.enum(['appointment', 'package']),
      targetId: z.string().uuid('ID inválido.'),
      reported: z.boolean(),
    });

    panelApp.patch(
      '/api/panel/finance/receita-saude/mark',
      async (request, reply) => {
        const body = markReceitaSaudeSchema.safeParse(request.body ?? {});
        if (!body.success) {
          return reply.status(400).send({ error: 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtx(request);
        assertFinanceAccess(ctx);
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.actingProfessionalId,
          );
        }
        const result = await deps.panelService.markReceitaSaudeReported(
          ctx.actingProfessionalId,
          body.data,
        );
        await writeAudit(ctx, 'payment', body.data.targetId, 'receita_saude_marked', {
          targetType: body.data.targetType,
          reported: body.data.reported,
        });
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/appointments/:id/exempt',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = exemptAppointmentSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos.' });
        }
        const ctx = await resolveOpCtxForAppointment(request, params.data.id);
        assertFinanceAccess(ctx);
        const result = await deps.panelService.markAppointmentExempt(
          ctx.actingProfessionalId,
          params.data.id,
          body.data,
        );
        await writeAudit(ctx, 'payment', params.data.id, 'payment_marked_exempt', {
          paymentStatus: 'EXEMPT',
        });
        return reply.status(200).send(result);
      },
    );

    panelApp.patch(
      '/api/panel/patients/:id/anamnesis',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = updateAnamnesisSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos de anamnese.' });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'patient',
          id: params.data.id,
        });
        const result = await deps.panelService.updatePatientAnamnesis(
          ctx.loggedProfessionalId,
          params.data.id,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get(
      '/api/panel/patients/:id/evolutions',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'patient',
          id: params.data.id,
        });
        const result = await deps.panelService.listPatientEvolutions(
          ctx.loggedProfessionalId,
          params.data.id,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/patients/:id/evolutions',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = createEvolutionSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos de evolução clínica.',
          });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'patient',
          id: params.data.id,
        });
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.loggedProfessionalId,
          );
        }
        const idempotencyKey = extractIdempotencyKey(request.headers);
        const idempRes = await executeWithIdempotency({
          prisma: deps.prisma,
          scope: 'panel:evolutions:create',
          actorKey: `${ctx.loggedProfessionalId}:${params.data.id}`,
          idempotencyKey,
          requestPayload: body.data,
          execute: async () => {
            const result = await deps.panelService.createPatientEvolution(
              ctx.loggedProfessionalId,
              params.data.id,
              body.data,
            );
            return { statusCode: 201, body: result };
          },
        });
        if (idempRes.replayed) {
          reply.header('idempotency-replayed', 'true');
        }
        return reply.status(idempRes.statusCode).send(idempRes.body);
      },
    );

    panelApp.patch(
      '/api/panel/evolutions/:evolutionId',
      async (request, reply) => {
        const params = evolutionParamsSchema.safeParse(request.params);
        const body = updateEvolutionSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos.',
          });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'evolution',
          id: params.data.evolutionId,
        });
        const result = await deps.panelService.updateEvolution(
          ctx.loggedProfessionalId,
          params.data.evolutionId,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.delete(
      '/api/panel/evolutions/:evolutionId',
      async (request, reply) => {
        const params = evolutionParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'evolution',
          id: params.data.evolutionId,
        });
        const result = await deps.panelService.deleteEvolution(
          ctx.loggedProfessionalId,
          params.data.evolutionId,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get('/api/panel/document-templates', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const result = await deps.panelService.listDocumentTemplates(
        ctx.loggedProfessionalId,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/document-templates', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const body = createDocumentTemplateSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos do modelo.',
        });
      }
      const result = await deps.panelService.createDocumentTemplate(
        ctx.loggedProfessionalId,
        body.data,
      );
      return reply.status(201).send(result);
    });

    panelApp.patch(
      '/api/panel/document-templates/:id',
      async (request, reply) => {
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = updateDocumentTemplateSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          const firstIssue = body.success
            ? undefined
            : body.error.issues[0]?.message;
          return reply.status(400).send({
            error: firstIssue ?? 'Dados inválidos.',
          });
        }
        const result = await deps.panelService.updateDocumentTemplate(
          ctx.loggedProfessionalId,
          params.data.id,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.delete(
      '/api/panel/document-templates/:id',
      async (request, reply) => {
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
        const params = uuidIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const result = await deps.panelService.deleteDocumentTemplate(
          ctx.loggedProfessionalId,
          params.data.id,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get(
      '/api/panel/patients/:id/documents',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'patient',
          id: params.data.id,
        });
        const result = await deps.panelService.listPatientDocuments(
          ctx.loggedProfessionalId,
          params.data.id,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.post(
      '/api/panel/patients/:id/documents',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        const body = createPatientDocumentSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({
            error: 'Dados inválidos para emissão de documento.',
          });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'patient',
          id: params.data.id,
        });
        if (entitlementsService) {
          await entitlementsService.assertOperationalAccessForProfessional(
            ctx.loggedProfessionalId,
          );
        }
        const idempotencyKey = extractIdempotencyKey(request.headers);
        const idempRes = await executeWithIdempotency({
          prisma: deps.prisma,
          scope: 'panel:documents:create',
          actorKey: `${ctx.loggedProfessionalId}:${params.data.id}`,
          idempotencyKey,
          requestPayload: body.data,
          execute: async () => {
            const result = await deps.panelService.createPatientDocument(
              ctx.loggedProfessionalId,
              params.data.id,
              body.data,
            );
            return { statusCode: 201, body: result };
          },
        });
        if (idempRes.replayed) {
          reply.header('idempotency-replayed', 'true');
        }
        return reply.status(idempRes.statusCode).send(idempRes.body);
      },
    );

    panelApp.delete(
      '/api/panel/documents/:docId',
      async (request, reply) => {
        const params = documentParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const ctx = await resolveOpCtx(request);
        await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
          kind: 'document',
          id: params.data.docId,
        });
        const result = await deps.panelService.deleteIssuedDocument(
          ctx.loggedProfessionalId,
          params.data.docId,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get('/api/panel/my-day', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      const includeClinical =
        ctx.clinicRole !== 'receptionist' && !ctx.isActingOnBehalf;
      const includeFinance = ctx.canManageFinance;
      const result = await deps.panelService.getMyDay(
        ctx.actingProfessionalId,
        new Date(),
        { includeClinical, includeFinance },
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    });

    panelApp.get('/api/panel/evolution-templates', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const result = await deps.panelService.listEvolutionTemplates(
        ctx.loggedProfessionalId,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/evolution-templates', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const body = createEvolutionTemplateSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos do modelo de evolução.',
        });
      }
      const result = await deps.panelService.createEvolutionTemplate(
        ctx.loggedProfessionalId,
        body.data,
      );
      return reply.status(201).send(result);
    });

    panelApp.patch('/api/panel/evolution-templates/:id', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const params = uuidIdParamsSchema.safeParse(request.params);
      const body = updateEvolutionTemplateSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos.',
        });
      }
      const result = await deps.panelService.updateEvolutionTemplate(
        ctx.loggedProfessionalId,
        params.data.id,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.delete('/api/panel/evolution-templates/:id', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx);
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const result = await deps.panelService.deleteEvolutionTemplate(
        ctx.loggedProfessionalId,
        params.data.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/patients/:id/intake-link', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.loggedProfessionalId,
        );
      }
      const result = await deps.panelService.createPatientIntakeLink(
        ctx.loggedProfessionalId,
        params.data.id,
      );
      return reply.status(201).send(result);
    });

    const handleListPatientPackages = async (request: any, reply: any) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtxForPatient(request, params.data.id);
      assertFinanceAccess(ctx);
      const result = await deps.panelService.listPatientPackages(
        ctx.actingProfessionalId,
        params.data.id,
      );
      return reply.status(200).send(result);
    };

    panelApp.get('/api/panel/patients/:id/packages', handleListPatientPackages);
    panelApp.get('/api/patients/:id/packages', handleListPatientPackages);

    const handleCreatePatientPackage = async (request: any, reply: any) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      const body = createPatientPackageSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos do pacote.',
        });
      }
      const ctx = await resolveOpCtxForPatient(request, params.data.id);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const result = await deps.panelService.createPatientPackage(
        ctx.actingProfessionalId,
        params.data.id,
        body.data,
      );
      return reply.status(201).send(result);
    };

    panelApp.post('/api/panel/patients/:id/packages', handleCreatePatientPackage);
    panelApp.post('/api/patients/:id/packages', handleCreatePatientPackage);

    const handleUpdatePatientPackage = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const params = packageParamsSchema.safeParse(request.params);
      const body = updatePatientPackageSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos.',
        });
      }
      const result = await deps.panelService.updatePatientPackage(
        ctx.actingProfessionalId,
        params.data.packageId,
        body.data,
      );
      return reply.status(200).send(result);
    };

    panelApp.patch('/api/panel/packages/:packageId', handleUpdatePatientPackage);
    panelApp.patch('/api/packages/:packageId', handleUpdatePatientPackage);

    const handleDeletePatientPackage = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const params = packageParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const result = await deps.panelService.deletePatientPackage(
        ctx.actingProfessionalId,
        params.data.packageId,
      );
      return reply.status(200).send(result);
    };

    panelApp.delete('/api/panel/packages/:packageId', handleDeletePatientPackage);
    panelApp.delete('/api/packages/:packageId', handleDeletePatientPackage);

    const renewPackageBodySchema = z.object({
      name: z.string().trim().min(2).max(120).optional(),
      totalSessions: z.number().int().min(1).max(50).optional(),
      totalPriceCents: z.number().int().min(0).max(10_000_000).optional(),
      validUntil: dateIsoSchema.nullable().optional(),
      paymentStatus: z.enum(['PENDING', 'PAID']).optional(),
      paymentMethod: z.enum(['PIX', 'CARD', 'CASH', 'TRANSFER']).nullable().optional(),
      relinkFutureAppointments: z.boolean().optional(),
    });

    const handleRenewPatientPackage = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const params = packageParamsSchema.safeParse(request.params);
      const body = renewPackageBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para renovação do pacote.' });
      }
      const result = await deps.panelService.renewPatientPackage(
        ctx.actingProfessionalId,
        params.data.packageId,
        body.data,
      );
      return reply.status(201).send(result);
    };

    panelApp.post('/api/panel/packages/:packageId/renew', handleRenewPatientPackage);
    panelApp.post('/api/packages/:packageId/renew', handleRenewPatientPackage);

    /* ---------- Stage 24: Rotina Clínica Segura (Firewall CFP/LGPD) ---------- */

    const requireRoutineService = () => {
      if (!clinicalRoutineService) {
        throw new ClinicalRoutineError('Serviço clínico não configurado.', 500);
      }
      return clinicalRoutineService;
    };

    const handleGetQuickDraft = async (request: any, reply: any) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de consulta inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'appointment',
        id: params.data.id,
      });
      const result = await requireRoutineService().getAppointmentQuickDraft(
        ctx.loggedProfessionalId,
        params.data.id,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.get('/api/appointments/:id/quick-draft', handleGetQuickDraft);
    panelApp.get('/api/panel/appointments/:id/quick-draft', handleGetQuickDraft);

    const handlePutQuickDraft = async (request: any, reply: any) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      const body = quickDraftBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Conteúdo inválido para o rascunho.',
        });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'appointment',
        id: params.data.id,
      });
      const result = await requireRoutineService().saveAppointmentQuickDraft(
        ctx.loggedProfessionalId,
        params.data.id,
        body.data.text,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.put('/api/appointments/:id/quick-draft', handlePutQuickDraft);
    panelApp.put('/api/panel/appointments/:id/quick-draft', handlePutQuickDraft);

    const handlePromoteQuickDraft = async (request: any, reply: any) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      const body = promoteQuickDraftBodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        return reply.status(400).send({ error: 'Dados inválidos para promoção do rascunho.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'appointment',
        id: params.data.id,
      });
      const result = await requireRoutineService().promoteAppointmentQuickDraft(
        ctx.loggedProfessionalId,
        params.data.id,
        body.data,
      );
      return reply.status(201).header('cache-control', 'no-store').send(result);
    };

    panelApp.post('/api/appointments/:id/quick-draft/promote', handlePromoteQuickDraft);
    panelApp.post('/api/panel/appointments/:id/quick-draft/promote', handlePromoteQuickDraft);

    const handleListAnamnesisTemplates = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      assertClinicalOwner(ctx.loggedProfessionalId, ctx.actingProfessionalId, ctx.clinicRole);
      const result = await requireRoutineService().listAnamnesisTemplates(
        ctx.loggedProfessionalId,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.get('/api/anamnesis-templates', handleListAnamnesisTemplates);
    panelApp.get('/api/panel/anamnesis-templates', handleListAnamnesisTemplates);

    const handleCreateAnamnesisTemplate = async (request: any, reply: any) => {
      const body = createAnamnesisTemplateSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para o modelo de anamnese.',
        });
      }
      const ctx = await resolveOpCtx(request);
      assertClinicalOwner(ctx.loggedProfessionalId, ctx.actingProfessionalId, ctx.clinicRole);
      const result = await requireRoutineService().createAnamnesisTemplate(
        ctx.loggedProfessionalId,
        body.data,
      );
      return reply.status(201).header('cache-control', 'no-store').send(result);
    };

    panelApp.post('/api/anamnesis-templates', handleCreateAnamnesisTemplate);
    panelApp.post('/api/panel/anamnesis-templates', handleCreateAnamnesisTemplate);

    const handleUpdateAnamnesisTemplate = async (request: any, reply: any) => {
      const params = templateParamsSchema.safeParse(request.params);
      const body = updateAnamnesisTemplateSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para atualizar o modelo.',
        });
      }
      const ctx = await resolveOpCtx(request);
      assertClinicalOwner(ctx.loggedProfessionalId, ctx.actingProfessionalId, ctx.clinicRole);
      const result = await requireRoutineService().updateAnamnesisTemplate(
        ctx.loggedProfessionalId,
        params.data.templateId,
        body.data,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.patch('/api/anamnesis-templates/:templateId', handleUpdateAnamnesisTemplate);
    panelApp.patch('/api/panel/anamnesis-templates/:templateId', handleUpdateAnamnesisTemplate);

    const handleDeleteAnamnesisTemplate = async (request: any, reply: any) => {
      const params = templateParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de modelo inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      assertClinicalOwner(ctx.loggedProfessionalId, ctx.actingProfessionalId, ctx.clinicRole);
      const result = await requireRoutineService().deleteAnamnesisTemplate(
        ctx.loggedProfessionalId,
        params.data.templateId,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.delete('/api/anamnesis-templates/:templateId', handleDeleteAnamnesisTemplate);
    panelApp.delete('/api/panel/anamnesis-templates/:templateId', handleDeleteAnamnesisTemplate);

    const handleListPatientAnamneses = async (request: any, reply: any) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      const result = await requireRoutineService().listPatientAnamneses(
        ctx.loggedProfessionalId,
        params.data.id,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.get('/api/patients/:id/anamneses', handleListPatientAnamneses);
    panelApp.get('/api/panel/patients/:id/anamneses', handleListPatientAnamneses);

    const handleCreatePatientAnamnesis = async (request: any, reply: any) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      const body = createPatientAnamnesisSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para salvar anamnese.',
        });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      const result = await requireRoutineService().createPatientAnamnesis(
        ctx.loggedProfessionalId,
        params.data.id,
        body.data,
      );
      return reply.status(201).header('cache-control', 'no-store').send(result);
    };

    panelApp.post('/api/patients/:id/anamneses', handleCreatePatientAnamnesis);
    panelApp.post('/api/panel/patients/:id/anamneses', handleCreatePatientAnamnesis);

    const handleUpdatePatientAnamnesis = async (request: any, reply: any) => {
      const params = patientAnamnesisParamsSchema.safeParse(request.params);
      const body = updatePatientAnamnesisSchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) {
        const firstIssue = body.success ? undefined : body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para atualizar anamnese.',
        });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      const result = await requireRoutineService().updatePatientAnamnesis(
        ctx.loggedProfessionalId,
        params.data.id,
        params.data.anamnesisId,
        body.data,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.put('/api/patients/:id/anamneses/:anamnesisId', handleUpdatePatientAnamnesis);
    panelApp.put('/api/panel/patients/:id/anamneses/:anamnesisId', handleUpdatePatientAnamnesis);

    const handleDeletePatientAnamnesis = async (request: any, reply: any) => {
      const params = patientAnamnesisParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificadores inválidos.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      const result = await requireRoutineService().deletePatientAnamnesis(
        ctx.loggedProfessionalId,
        params.data.id,
        params.data.anamnesisId,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.delete('/api/patients/:id/anamneses/:anamnesisId', handleDeletePatientAnamnesis);
    panelApp.delete('/api/panel/patients/:id/anamneses/:anamnesisId', handleDeletePatientAnamnesis);

    const handleGetLastEvolutionStructure = async (request: any, reply: any) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }
      const ctx = await resolveOpCtx(request);
      await assertClinicalResourceAccess(deps.prisma ?? ({} as PrismaClient), ctx, {
        kind: 'patient',
        id: params.data.id,
      });
      const result = await requireRoutineService().getLastEvolutionStructure(
        ctx.loggedProfessionalId,
        params.data.id,
      );
      return reply.status(200).header('cache-control', 'no-store').send(result);
    };

    panelApp.get('/api/patients/:id/evolutions/last-structure', handleGetLastEvolutionStructure);
    panelApp.get('/api/panel/patients/:id/evolutions/last-structure', handleGetLastEvolutionStructure);

    panelApp.post('/api/panel/finance/monthly-closing', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = monthlyClosingSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para fechamento mensal.',
        });
      }
      const result = await deps.panelService.generateMonthlyClosing(
        ctx.actingProfessionalId,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/finance/monthly-closing/pay', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const body = payMonthlyClosingSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para baixa do fechamento.',
        });
      }
      const result = await deps.panelService.payMonthlyClosing(
        ctx.actingProfessionalId,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/finance/receita-saude', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const query = receitaSaudeQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Parâmetros inválidos para relatório.' });
      }
      const report = await deps.panelService.getReceitaSaudeReport(
        ctx.actingProfessionalId,
        query.data.month,
      );

      if (query.data.format === 'csv') {
        const csv = deps.panelService.formatReceitaSaudeCsv(report);
        return reply
          .status(200)
          .header('content-type', 'text/csv; charset=utf-8')
          .header(
            'content-disposition',
            `attachment; filename="receita-saude-${report.month}.csv"`,
          )
          .send(csv);
      }

      if (query.data.format === 'pdf') {
        const pdfBuffer = deps.panelService.buildReceitaSaudePdfExport(report);
        return reply
          .status(200)
          .header('content-type', 'application/pdf')
          .header(
            'content-disposition',
            `attachment; filename="receita-saude-${report.month}.pdf"`,
          )
          .send(pdfBuffer);
      }

      return reply.status(200).send(report);
    });

    const annualReceitaSaudeQuerySchema = z.object({
      year: z.coerce.number().int().min(2000).max(2100).optional(),
      format: z.enum(['json', 'csv', 'pdf']).default('json'),
    });

    panelApp.get('/api/panel/finance/receita-saude/annual', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const query = annualReceitaSaudeQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Parâmetros inválidos para relatório anual.' });
      }
      const report = await deps.panelService.getReceitaSaudeAnnualReport(
        ctx.actingProfessionalId,
        query.data.year,
      );
      if (query.data.format === 'csv') {
        const csv = deps.panelService.formatReceitaSaudeAnnualCsv(report);
        return reply
          .status(200)
          .header('content-type', 'text/csv; charset=utf-8')
          .header('content-disposition', `attachment; filename="receita-saude-${report.year}.csv"`)
          .send(csv);
      }
      if (query.data.format === 'pdf') {
        const pdf = deps.panelService.buildAnnualReceitaSaudePdfExport(report);
        return reply
          .status(200)
          .header('content-type', 'application/pdf')
          .header('content-disposition', `attachment; filename="receita-saude-${report.year}.pdf"`)
          .send(pdf);
      }
      return reply.status(200).send(report);
    });

    const annualStatementQuerySchema = z.object({
      patientId: z.string().uuid('Paciente inválido.'),
      year: z.coerce.number().int().min(2000).max(2100).optional(),
      format: z.enum(['json', 'pdf']).default('json'),
    });

    panelApp.get('/api/panel/finance/annual-statement', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const query = annualStatementQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        return reply.status(400).send({ error: 'Parâmetros inválidos para extrato anual IRPF.' });
      }
      const statement = await deps.panelService.getAnnualIrpfStatement(
        ctx.actingProfessionalId,
        { year: query.data.year, patientId: query.data.patientId },
      );
      if (query.data.format === 'pdf') {
        const pdf = deps.panelService.buildAnnualIrpfStatementPdfExport(statement);
        return reply
          .status(200)
          .header('content-type', 'application/pdf')
          .header('content-disposition', `attachment; filename="extrato-irpf-${statement.year}.pdf"`)
          .send(pdf);
      }
      return reply.status(200).send(statement);
    });

    const consolidatedReceiptQuerySchema = z.object({
      patientId: z.string().uuid('Paciente inválido.'),
      month: z.string().regex(/^\d{4}-\d{2}$/, 'Mês inválido. Use YYYY-MM.'),
      includeCid: z.enum(['0', '1', 'true', 'false']).optional(),
      cidCode: z.string().trim().max(20).optional(),
      onlyPaid: z.enum(['0', '1', 'true', 'false']).optional(),
    });

    const handleConsolidatedReceipt = async (request: any, reply: any) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const query = consolidatedReceiptQuerySchema.safeParse(request.query);
      if (!query.success) {
        const firstIssue = query.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Parâmetros inválidos para recibo consolidado.',
        });
      }
      const includeCid =
        query.data.includeCid === '1' || query.data.includeCid === 'true';
      const onlyPaid =
        query.data.onlyPaid === undefined
          ? true
          : query.data.onlyPaid === '1' || query.data.onlyPaid === 'true';
      const receipt = await deps.panelService.getConsolidatedMonthlyReceipt(
        ctx.actingProfessionalId,
        {
          patientId: query.data.patientId,
          month: query.data.month,
          includeCid,
          cidCode: includeCid ? query.data.cidCode : undefined,
          onlyPaid,
        },
      );
      return reply.status(200).send(receipt);
    };

    panelApp.get('/api/finance/consolidated-receipt', handleConsolidatedReceipt);
    panelApp.get('/api/panel/finance/consolidated-receipt', handleConsolidatedReceipt);

    const fixedCostsBreakdownSchema = z
      .object({
        roomRentCents: z.number().int().min(0).max(50_000_000).optional(),
        crpAnnuityCents: z.number().int().min(0).max(5_000_000).optional(),
        supervisionCents: z.number().int().min(0).max(10_000_000).optional(),
        personalTherapyCents: z.number().int().min(0).max(10_000_000).optional(),
        systemsCents: z.number().int().min(0).max(10_000_000).optional(),
        otherCents: z.number().int().min(0).max(50_000_000).optional(),
      })
      .nullable()
      .optional();

    const pricingProfileSchema = z.object({
      fixedCostsCents: z.number().int().min(0).max(100_000_000).optional(),
      fixedCostsBreakdown: fixedCostsBreakdownSchema,
      desiredNetIncomeCents: z.number().int().min(0).max(100_000_000).optional(),
      taxRateBps: z.number().int().min(0).max(5000).optional(),
      weeklyClinicalHours: z.number().int().min(1).max(70).optional(),
      sessionDurationMinutes: z.number().int().min(15).max(180).optional(),
      nonClinicalMinutesPerSession: z.number().int().min(0).max(120).optional(),
      workingMonthsPerYear: z.number().int().min(1).max(12).optional(),
      targetPaidMonthsPerYear: z.number().int().min(1).max(16).optional(),
      customLossRateBps: z.number().int().min(0).max(6000).nullable().optional(),
      regionCode: z.string().trim().max(32).nullable().optional(),
      regionLabel: z.string().trim().max(120).nullable().optional(),
      localAvgSalaryCents: z.number().int().min(50000).max(50_000_000).optional(),
      audienceIncomeMultiplierBps: z.number().int().min(5000).max(60000).optional(),
      therapyIncomeShareBps: z.number().int().min(200).max(3000).optional(),
      socialIncomeShareBps: z.number().int().min(100).max(1500).optional(),
      socialSlotsCount: z.number().int().min(0).max(40).optional(),
      manualOnlineWeightBps: z.number().int().min(0).max(10000).nullable().optional(),
      inflationIndex: z.enum(['IPCA_12M', 'INPC_12M', 'CUSTOM']).optional(),
      customInflationBps: z.number().int().min(0).max(5000).optional(),
      roundingStepCents: z.union([z.literal(100), z.literal(500), z.literal(1000)]).optional(),
      defaultNoticeDays: z.number().int().min(0).max(180).optional(),
    });

    const priceAdjustmentBasisSchema = z.enum([
      'INFLATION',
      'COST_FLOOR',
      'LOCAL_BENCHMARK',
      'SOCIAL_AGREEMENT',
      'MANUAL',
    ]);

    const applyGlobalPriceSchema = z.object({
      newPriceCents: z.number().int().min(100).max(10_000_000),
      basis: priceAdjustmentBasisSchema.default('MANUAL'),
      basisNote: z.string().trim().max(240).nullable().optional(),
      effectiveFrom: dateIsoSchema.optional(),
    });

    const patientAdjustmentsSchema = z.object({
      effectiveFrom: dateIsoSchema,
      basis: priceAdjustmentBasisSchema.default('INFLATION'),
      basisNote: z.string().trim().max(240).nullable().optional(),
      updateFutureUnpaidAppointments: z.boolean().default(true),
      items: z
        .array(
          z.object({
            patientId: z.string().uuid(),
            newPriceCents: z.number().int().min(100).max(10_000_000),
          }),
        )
        .min(1, 'Selecione ao menos um paciente.')
        .max(200),
    });

    const patchAdjustmentLogSchema = z.object({
      action: z.enum(['mark_notified', 'apply_now', 'cancel']),
    });

    const listAdjustmentsQuerySchema = z.object({
      year: z.coerce.number().int().min(2020).max(2100).optional(),
      scope: z.enum(['ALL', 'GLOBAL', 'PATIENT']).optional(),
      patientId: z.string().uuid().optional().or(z.literal('')),
    });

    panelApp.get('/api/panel/finance/pricing-overview', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const data = await deps.panelService.getPricingOverview(ctx.actingProfessionalId);
      return reply.status(200).header('cache-control', 'no-store').send(data);
    });

    panelApp.put('/api/panel/finance/pricing-profile', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const parsed = pricingProfileSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message ?? 'Parâmetros de precificação inválidos.',
        });
      }
      const data = await deps.panelService.upsertPricingProfile(
        ctx.actingProfessionalId,
        parsed.data,
      );
      return reply.status(200).header('cache-control', 'no-store').send(data);
    });

    panelApp.post('/api/panel/finance/pricing/apply-global', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const parsed = applyGlobalPriceSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message ?? 'Dados de valor padrão inválidos.',
        });
      }
      const result = await deps.panelService.applyGlobalSessionPrice(
        ctx.actingProfessionalId,
        parsed.data,
      );
      await writeAudit(ctx, 'payment', result.log.id, 'global_price_updated', {
        newPriceCents: result.newPriceCents,
        basis: parsed.data.basis,
      });
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/finance/pricing/adjustments', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const parsed = patientAdjustmentsSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.status(400).send({
          error: parsed.error.issues[0]?.message ?? 'Dados de reajuste inválidos.',
        });
      }
      const result = await deps.panelService.applyOrSchedulePatientAdjustments(
        ctx.actingProfessionalId,
        parsed.data,
      );
      await writeAudit(ctx, 'payment', ctx.actingProfessionalId, 'patient_price_adjustments_created', {
        count: result.summary.totalPatients,
        status: result.summary.status,
        effectiveFrom: result.summary.effectiveFrom,
      });
      return reply.status(201).send(result);
    });

    panelApp.patch('/api/panel/finance/pricing/adjustments/:logId', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      if (entitlementsService) {
        await entitlementsService.assertOperationalAccessForProfessional(
          ctx.actingProfessionalId,
        );
      }
      const params = z.object({ logId: z.string().uuid() }).safeParse(request.params);
      const parsed = patchAdjustmentLogSchema.safeParse(request.body ?? {});
      if (!params.success || !parsed.success) {
        return reply.status(400).send({ error: 'Solicitação de atualização inválida.' });
      }
      const result = await deps.panelService.updatePriceAdjustmentLog(
        ctx.actingProfessionalId,
        params.data.logId,
        parsed.data.action,
      );
      await writeAudit(ctx, 'payment', params.data.logId, 'price_adjustment_log_updated', {
        action: parsed.data.action,
      });
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/finance/pricing/adjustments', async (request, reply) => {
      const ctx = await resolveOpCtx(request);
      assertFinanceAccess(ctx);
      const parsed = listAdjustmentsQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Filtros de histórico inválidos.' });
      }
      const data = await deps.panelService.listPriceAdjustmentLogs(
        ctx.actingProfessionalId,
        {
          year: parsed.data.year,
          scope: parsed.data.scope,
          patientId: parsed.data.patientId || undefined,
        },
      );
      return reply.status(200).header('cache-control', 'no-store').send(data);
    });

    panelApp.get('/api/panel/sessions', async (request, reply) => {
      const data = await deps.authService.listActiveSessions(
        request.professional!.id,
        request.sessionId ?? null,
      );
      return reply.status(200).send(data);
    });

    panelApp.delete('/api/panel/sessions/others', async (request, reply) => {
      const result = await deps.authService.revokeOtherSessions(
        request.professional!.id,
        request.sessionId ?? null,
      );
      return reply.status(200).send(result);
    });

    panelApp.delete('/api/panel/sessions/:id', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'Identificador de sessão inválido.' });
      }
      const result = await deps.authService.revokeSessionById(
        request.professional!.id,
        params.data.id,
      );
      const revokedCurrent = Boolean(
        request.sessionId && request.sessionId === params.data.id,
      );
      if (revokedCurrent) {
        const secure = deps.env
          ? isSecureCookieRequest(
              {
                NODE_ENV: deps.env.NODE_ENV ?? 'production',
                APP_BASE_URL: deps.env.APP_BASE_URL,
              },
              request,
            )
          : request.protocol === 'https';
        const clearSessionCookie = serializeCookie(SESSION_COOKIE_NAME, '', {
          httpOnly: true,
          secure,
          sameSite: 'Lax',
          path: '/',
          maxAgeSeconds: 0,
        });
        reply.header('set-cookie', clearSessionCookie);
      }
      return reply.status(200).send({ ...result, revokedCurrent });
    });
  });
}
