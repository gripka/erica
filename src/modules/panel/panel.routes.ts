import {
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
} from '@prisma/client';
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createRequireProfessionalAuth } from '../auth/auth.middleware';
import { AuthService } from '../auth/auth.service';
import { DOCUMENT_CATEGORIES } from '../clinical/document-templates';
import { renderPanelPage } from './panel.page';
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
  crp: z.string().trim().max(40).nullable().optional(),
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
  skip_blocked_holidays: z.boolean().optional(),
  skipBlockedHolidays: z.boolean().optional(),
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
});

const exemptAppointmentSchema = z.object({
  paymentNotes: z.string().trim().max(300).nullable().optional(),
});

const patientsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: patientStatusSchema.optional().or(z.literal('')),
  group: patientGroupSchema.optional().or(z.literal('')),
  waitingList: z.enum(['true', 'false']).optional(),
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
  ...expandedPatientFieldsShape,
});

const documentCategorySchema = z.enum(DOCUMENT_CATEGORIES);

const updateAnamnesisSchema = z.object({
  anamnesisNotes: z.string().trim().max(10000).nullable().optional(),
  clinicalHistory: z.string().trim().max(10000).nullable().optional(),
});

const evolutionParamsSchema = z.object({
  evolutionId: z.string().uuid(),
});

const createEvolutionSchema = z.object({
  sessionDate: dateIsoSchema,
  appointmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  content: z.string().trim().min(1, 'Informe o conteúdo da evolução').max(10000),
});

const updateEvolutionSchema = z.object({
  sessionDate: dateIsoSchema.optional(),
  appointmentId: z.string().uuid().nullable().optional(),
  title: z.string().trim().max(160).nullable().optional(),
  content: z.string().trim().min(1, 'O conteúdo não pode ficar vazio').max(10000).optional(),
});

const createDocumentTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo').max(140),
  category: documentCategorySchema,
  body: z.string().trim().min(1, 'Informe o corpo do modelo').max(20000),
});

const updateDocumentTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do modelo').max(140).optional(),
  category: documentCategorySchema.optional(),
  body: z.string().trim().min(1, 'O corpo do modelo não pode ficar vazio').max(20000).optional(),
});

const documentParamsSchema = z.object({
  docId: z.string().uuid(),
});

const createPatientDocumentSchema = z.object({
  templateId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(160).optional(),
  category: documentCategorySchema.optional(),
  content: z.string().trim().max(25000).optional(),
});

export async function registerPanelRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    panelService: PanelService;
  },
): Promise<void> {
  app.get('/painel', async (_request, reply) => {
    return reply
      .status(200)
      .header('content-type', 'text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(renderPanelPage());
  });

  app.register(async (panelApp) => {
    const requireAuth = createRequireProfessionalAuth(deps.authService);
    panelApp.addHook('preHandler', requireAuth);

    panelApp.setErrorHandler((error, request, reply) => {
      if (error instanceof PanelError) {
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

    panelApp.get('/api/panel/summary', async (request, reply) => {
      const summary = await deps.panelService.getSummary(
        request.professional!.id,
      );
      return reply.status(200).send(summary);
    });

    panelApp.get('/api/panel/overview', async (request, reply) => {
      const overview = await deps.panelService.getOverview(
        request.professional!.id,
      );
      return reply.status(200).send(overview);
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

    panelApp.get('/api/panel/availability', async (request, reply) => {
      const availability = await deps.panelService.getAvailability(
        request.professional!.id,
      );
      return reply.status(200).send(availability);
    });

    panelApp.put('/api/panel/availability', async (request, reply) => {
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

    panelApp.get('/api/panel/booking-requests', async (request, reply) => {
      const result = await deps.panelService.listBookingRequests(
        request.professional!.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/slots-preview', async (request, reply) => {
      const query = slotsPreviewQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Informe ?date=YYYY-MM-DD.',
        });
      }
      const result = await deps.panelService.getSlotsPreview(
        request.professional!.id,
        query.data.date,
      );
      return reply.status(200).send(result);
    });

    panelApp.get('/api/panel/appointments', async (request, reply) => {
      const query = appointmentsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({
          error: 'Filtros inválidos.',
          details: query.error.flatten().fieldErrors,
        });
      }

      const result = await deps.panelService.listAppointments(
        request.professional!.id,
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
    });

    panelApp.post('/api/panel/appointments', async (request, reply) => {
      const body = createManualAppointmentSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para agendamento.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const basePayload = mapAppointmentPayload(body.data);
      if (body.data.recurrence) {
        const result = await deps.panelService.createRecurringAppointments(
          request.professional!.id,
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
        return reply.status(201).send(result);
      }

      const result = await deps.panelService.createManualAppointment(
        request.professional!.id,
        basePayload,
      );
      return reply.status(201).send(result);
    });

    panelApp.post('/api/panel/appointments/recurring', async (request, reply) => {
      const body = createRecurringAppointmentsSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos para agendamento recorrente.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const basePayload = mapAppointmentPayload(body.data);
      const result = await deps.panelService.createRecurringAppointments(
        request.professional!.id,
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
      return reply.status(201).send(result);
    });

    panelApp.get('/api/panel/appointments/:id', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const detail = await deps.panelService.getAppointmentDetail(
        request.professional!.id,
        params.data.id,
      );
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
        const result = await deps.panelService.updateAppointmentTranscript(
          request.professional!.id,
          params.data.id,
          body.data.sessionTranscript,
        );
        return reply
          .status(200)
          .header('cache-control', 'no-store')
          .send(result);
      },
    );

    panelApp.post(
      '/api/panel/appointments/:id/approve',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const result = await deps.panelService.approveAppointment(
          request.professional!.id,
          params.data.id,
        );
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
        const result = await deps.panelService.rejectAppointment(
          request.professional!.id,
          params.data.id,
          body.data.reason ?? null,
        );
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

        const updated = await deps.panelService.updateAppointmentStatus(
          request.professional!.id,
          params.data.id,
          body.data.status,
        );
        return reply.status(200).send(updated);
      },
    );

    panelApp.get('/api/panel/waiting-list', async (request, reply) => {
      const patients = await deps.panelService.listWaitingListPatients(
        request.professional!.id,
      );
      return reply.status(200).send({ patients });
    });

    panelApp.get('/api/panel/patients', async (request, reply) => {
      const query = patientsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Busca inválida.' });
      }
      const result = await deps.panelService.listPatients(
        request.professional!.id,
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
        },
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/patients', async (request, reply) => {
      const body = createPatientSchema.safeParse(request.body);
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados do paciente inválidos.',
          details: body.error.flatten().fieldErrors,
        });
      }

      const created = await deps.panelService.createPatient(
        request.professional!.id,
        {
          ...body.data,
          email: body.data.email || null,
          birthDate: body.data.birthDate || null,
        },
      );
      return reply.status(201).send(created);
    });

    panelApp.get('/api/panel/patients/:id', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }

      const detail = await deps.panelService.getPatientDetail(
        request.professional!.id,
        params.data.id,
      );
      return reply.status(200).send(detail);
    });

    panelApp.get('/api/panel/patients/:id/export', async (request, reply) => {
      const params = uuidIdParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID de paciente inválido.' });
      }

      const payload = await deps.panelService.exportPatientData(
        request.professional!.id,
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

      const updated = await deps.panelService.updatePatient(
        request.professional!.id,
        params.data.id,
        {
          ...body.data,
          email: body.data.email === '' ? null : body.data.email,
          birthDate: body.data.birthDate === '' ? null : body.data.birthDate,
        },
      );
      return reply.status(200).send(updated);
    });

    panelApp.get('/api/panel/finance', async (request, reply) => {
      const query = financeQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.status(400).send({ error: 'Filtros financeiros inválidos.' });
      }
      const result = await deps.panelService.getFinance(
        request.professional!.id,
        query.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/appointments/:id/pix', async (request, reply) => {
      const params = appointmentParamsSchema.safeParse(request.params);
      if (!params.success) {
        return reply.status(400).send({ error: 'ID inválido.' });
      }
      const result = await deps.panelService.generateAppointmentPix(
        request.professional!.id,
        params.data.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post(
      '/api/panel/appointments/:id/send-pix-email',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const result = await deps.panelService.sendAppointmentPixEmail(
          request.professional!.id,
          params.data.id,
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
      const result = await deps.panelService.markAppointmentPaid(
        request.professional!.id,
        params.data.id,
        body.data,
      );
      return reply.status(200).send(result);
    });

    panelApp.post(
      '/api/panel/appointments/:id/exempt',
      async (request, reply) => {
        const params = appointmentParamsSchema.safeParse(request.params);
        const body = exemptAppointmentSchema.safeParse(request.body ?? {});
        if (!params.success || !body.success) {
          return reply.status(400).send({ error: 'Dados inválidos.' });
        }
        const result = await deps.panelService.markAppointmentExempt(
          request.professional!.id,
          params.data.id,
          body.data,
        );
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
        const result = await deps.panelService.updatePatientAnamnesis(
          request.professional!.id,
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
        const result = await deps.panelService.listPatientEvolutions(
          request.professional!.id,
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
        const result = await deps.panelService.createPatientEvolution(
          request.professional!.id,
          params.data.id,
          body.data,
        );
        return reply.status(201).send(result);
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
        const result = await deps.panelService.updateEvolution(
          request.professional!.id,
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
        const result = await deps.panelService.deleteEvolution(
          request.professional!.id,
          params.data.evolutionId,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.get('/api/panel/document-templates', async (request, reply) => {
      const result = await deps.panelService.listDocumentTemplates(
        request.professional!.id,
      );
      return reply.status(200).send(result);
    });

    panelApp.post('/api/panel/document-templates', async (request, reply) => {
      const body = createDocumentTemplateSchema.safeParse(request.body ?? {});
      if (!body.success) {
        const firstIssue = body.error.issues[0]?.message;
        return reply.status(400).send({
          error: firstIssue ?? 'Dados inválidos do modelo.',
        });
      }
      const result = await deps.panelService.createDocumentTemplate(
        request.professional!.id,
        body.data,
      );
      return reply.status(201).send(result);
    });

    panelApp.patch(
      '/api/panel/document-templates/:id',
      async (request, reply) => {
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
          request.professional!.id,
          params.data.id,
          body.data,
        );
        return reply.status(200).send(result);
      },
    );

    panelApp.delete(
      '/api/panel/document-templates/:id',
      async (request, reply) => {
        const params = uuidIdParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const result = await deps.panelService.deleteDocumentTemplate(
          request.professional!.id,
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
        const result = await deps.panelService.listPatientDocuments(
          request.professional!.id,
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
        const result = await deps.panelService.createPatientDocument(
          request.professional!.id,
          params.data.id,
          body.data,
        );
        return reply.status(201).send(result);
      },
    );

    panelApp.delete(
      '/api/panel/documents/:docId',
      async (request, reply) => {
        const params = documentParamsSchema.safeParse(request.params);
        if (!params.success) {
          return reply.status(400).send({ error: 'ID inválido.' });
        }
        const result = await deps.panelService.deleteIssuedDocument(
          request.professional!.id,
          params.data.docId,
        );
        return reply.status(200).send(result);
      },
    );
  });
}
