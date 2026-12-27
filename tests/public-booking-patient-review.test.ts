import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it, vi } from 'vitest';
import { LocalCalendarProvider } from '../src/providers/calendar/local-calendar.provider';
import { CalendarProviderFactory } from '../src/providers/calendar/calendar.provider';
import { PanelService } from '../src/modules/panel/panel.service';
import { PublicBookingService } from '../src/modules/public-booking/public-booking.service';
import { SchedulingService } from '../src/modules/scheduling/scheduling.service';

const PROF_ID = '11111111-1111-4111-8111-111111111111';

function makeProf(requireBookingApproval: boolean) {
  return {
    id: PROF_ID,
    name: 'Dra. Helena Martins',
    displayName: 'Dra. Helena Martins',
    slug: 'dra-helena-review',
    phone: '5511999990000',
    email: 'helena@example.com',
    publicEmail: 'contato@helena.example.com',
    crp: '06/123456',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 30,
    isBookingOpen: true,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 1000',
    defaultSessionPriceCents: 20000,
    requireBookingApproval,
    calendarProvider: 'LOCAL',
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
  } as any;
}

function makeMemoryHarness(options: {
  requireBookingApproval: boolean;
  initialPatients?: Array<Record<string, any>>;
}) {
  const prof = makeProf(options.requireBookingApproval);
  const patients: Array<Record<string, any>> = (options.initialPatients ?? []).map((p) => ({
    needsReview: false,
    email: null,
    notes: null,
    sendReminders: true,
    customSessionPriceCents: null,
    sessionFeeCents: null,
    status: 'ACTIVE',
    patientGroup: 'ADULT',
    tags: [],
    createdAt: new Date('2026-01-10T12:00:00.000Z'),
    updatedAt: new Date('2026-01-10T12:00:00.000Z'),
    ...p,
  }));
  const appointments: Array<Record<string, any>> = [];
  let seq = 0;

  const targetDt = DateTime.now().setZone('America/Sao_Paulo').plus({ days: 7 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 });
  const targetDateIso = targetDt.toISODate()!;
  const weekday = targetDt.weekday;

  const prisma: any = {
    professional: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id === PROF_ID || where.slug === prof.slug) return prof;
        return null;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        if ((!where.id || where.id === PROF_ID) && (!where.slug || where.slug === prof.slug)) return prof;
        return null;
      }),
    },
    availabilityRule: {
      findMany: vi.fn(async () => [
        {
          id: 'rule-1',
          professionalId: PROF_ID,
          dayOfWeek: weekday,
          startTime: '08:00',
          endTime: '18:00',
          isActive: true,
        },
      ]),
    },
    availabilityOverride: {
      findMany: vi.fn(async () => []),
    },
    professionalHoliday: {
      findMany: vi.fn(async () => []),
    },
    patient: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id) return patients.find((p) => p.id === where.id) ?? null;
        if (where.professionalId_phone) {
          return (
            patients.find(
              (p) =>
                p.professionalId === where.professionalId_phone.professionalId &&
                p.phone === where.professionalId_phone.phone,
            ) ?? null
          );
        }
        return null;
      }),
      findFirst: vi.fn(async ({ where, include }: any) => {
        const found =
          patients.find((p) => {
            if (where.id && typeof where.id === 'string' && p.id !== where.id) return false;
            if (where.id?.not && p.id === where.id.not) return false;
            if (where.professionalId && p.professionalId !== where.professionalId) return false;
            if (where.phone && p.phone !== where.phone) return false;
            if (where.email?.equals) {
              return (p.email ?? '').toLowerCase() === String(where.email.equals).toLowerCase();
            }
            return true;
          }) ?? null;
        if (!found) return null;
        return include?.appointments ? { ...found, appointments: [] } : found;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return patients.filter((p) => {
          if (where?.professionalId && p.professionalId !== where.professionalId) return false;
          if (where?.needsReview !== undefined && Boolean(p.needsReview) !== where.needsReview) return false;
          if (where?.OR) {
            return where.OR.some((clause: any) => {
              if (clause.phone?.in) return clause.phone.in.includes(p.phone);
              if (clause.email?.equals) {
                return (p.email ?? '').toLowerCase() === String(clause.email.equals).toLowerCase();
              }
              return false;
            });
          }
          return true;
        });
      }),
      count: vi.fn(async ({ where }: any) => (await prisma.patient.findMany({ where })).length),
      create: vi.fn(async ({ data }: any) => {
        seq += 1;
        const row = {
          id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(seq).padStart(12, '0')}`,
          needsReview: false,
          email: null,
          notes: null,
          sendReminders: true,
          customSessionPriceCents: null,
          sessionFeeCents: null,
          status: 'ACTIVE',
          patientGroup: 'ADULT',
          tags: [],
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        patients.push(row);
        return row;
      }),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = await prisma.patient.findUnique({ where });
        if (existing) {
          Object.assign(existing, update ?? {});
          return existing;
        }
        return prisma.patient.create({ data: create });
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = patients.find((p) => p.id === where.id);
        if (!existing) throw new Error('Patient not found');
        for (const [k, v] of Object.entries(data)) {
          if (v !== undefined) existing[k] = v;
        }
        existing.updatedAt = new Date();
        return existing;
      }),
    },
    appointment: {
      findMany: vi.fn(async ({ where }: any) => {
        return appointments
          .filter((a) => {
            if (where?.professionalId && a.professionalId !== where.professionalId) return false;
            if (where?.status && typeof where.status === 'string' && a.status !== where.status) return false;
            return true;
          })
          .map((a) => ({
            ...a,
            patient: a.patientId ? patients.find((p) => p.id === a.patientId) ?? null : null,
            professional: prof,
          }));
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        const a = appointments.find(
          (row) =>
            (!where.id || row.id === where.id) &&
            (!where.professionalId || row.professionalId === where.professionalId),
        );
        if (!a) return null;
        return {
          ...a,
          patient: a.patientId ? patients.find((p) => p.id === a.patientId) ?? null : null,
          professional: prof,
        };
      }),
      create: vi.fn(async ({ data }: any) => {
        seq += 1;
        const row = {
          id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(seq).padStart(12, '0')}`,
          googleEventId: null,
          meetingUrl: null,
          notes: null,
          rejectionReason: null,
          cancelledAt: null,
          lgpdConsentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        appointments.push(row);
        return row;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const a of appointments) {
          if (where.id && a.id !== where.id) continue;
          if (where.professionalId && a.professionalId !== where.professionalId) continue;
          if (where.status && a.status !== where.status) continue;
          for (const [k, v] of Object.entries(data)) {
            if (v !== undefined) a[k] = v;
          }
          count += 1;
        }
        return { count };
      }),
    },
    $transaction: vi.fn(async (fn: any) => fn(prisma)),
  };

  const localProvider = new LocalCalendarProvider(prisma);
  const factory: CalendarProviderFactory = {
    getProviderForProfessional: () => localProvider,
  };
  const schedulingService = new SchedulingService(prisma, factory);
  const publicBookingService = new PublicBookingService(prisma, schedulingService);
  const panelService = new PanelService(prisma, schedulingService, undefined, {
    clinicalCipher: null,
  });

  return {
    prof,
    targetDateIso,
    patients,
    appointments,
    publicBookingService,
    panelService,
  };
}

describe('Blindagem de pacientes no agendamento público e revisão na aprovação', () => {
  it('1) pedido PENDING não cria Patient e não altera paciente existente, mas exibe possiblePatientMatches', async () => {
    const h = makeMemoryHarness({
      requireBookingApproval: true,
      initialPatients: [
        {
          id: 'cccccccc-cccc-4ccc-8ccc-000000000001',
          professionalId: PROF_ID,
          name: 'Ana Original',
          phone: '5511988887777',
          email: 'ana.original@example.com',
        },
      ],
    });

    const res = await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '10:00',
      name: 'Nome Digitado Errado',
      phone: '11988887777',
      email: 'outro@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });

    expect(res.requiresApproval).toBe(true);
    expect(h.patients).toHaveLength(1);
    expect(h.patients[0]?.name).toBe('Ana Original');
    expect(h.patients[0]?.email).toBe('ana.original@example.com');
    expect(h.appointments[0]?.patientId).toBeNull();
    expect(h.appointments[0]?.requesterName).toBe('Nome Digitado Errado');

    const reqs = await h.panelService.listBookingRequests(PROF_ID);
    expect(reqs.requests).toHaveLength(1);
    expect(reqs.requests[0]?.patient.id).toBeNull();
    expect(reqs.requests[0]?.patient.isUnlinked).toBe(true);
    expect(reqs.requests[0]?.possiblePatientMatches).toHaveLength(1);
    expect(reqs.requests[0]?.possiblePatientMatches?.[0]?.matchedBy).toEqual(['phone']);
  });

  it('2) recusar pedido PENDING mantém tabela patients intacta e gera whatsappUrl usando requesterPhone', async () => {
    const h = makeMemoryHarness({ requireBookingApproval: true });

    const created = await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '10:00',
      name: 'Visitante Efemero',
      phone: '11977776666',
      email: 'visitante@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });

    expect(h.patients).toHaveLength(0);
    const rej = await h.panelService.rejectAppointment(PROF_ID, created.appointment.id, 'Sem vaga');
    expect(rej.appointment.status).toBe(AppointmentStatus.CANCELLED);
    expect(h.patients).toHaveLength(0);
    expect(rej.whatsappUrl).toContain('5511977776666');
  });

  it('3) aprovar com mode create_patient e dados editados cria Patient com needsReview=false e vincula consulta', async () => {
    const h = makeMemoryHarness({ requireBookingApproval: true });

    const created = await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '10:00',
      name: 'lucas silva',
      phone: '11966665555',
      email: 'lucas.errado@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });
    expect(h.patients).toHaveLength(0);

    const approved = await h.panelService.approveAppointment(PROF_ID, created.appointment.id, {
      mode: 'create_patient',
      patientName: 'Lucas Silva Pereira',
      patientPhone: '(11) 96666-5555',
      patientEmail: 'lucas.correto@example.com',
      sendReminders: true,
      markReviewed: true,
    });

    expect(h.patients).toHaveLength(1);
    expect(h.patients[0]?.name).toBe('Lucas Silva Pereira');
    expect(h.patients[0]?.email).toBe('lucas.correto@example.com');
    expect(h.patients[0]?.needsReview).toBe(false);
    expect(approved.appointment.patient.id).toBe(h.patients[0]?.id);
    expect(approved.appointment.patient.isUnlinked).toBe(false);
  });

  it('4) aprovar com mode link_existing vincula sem duplicar e só sobrescreve contato quando updateExistingContact=true', async () => {
    const existingId = 'cccccccc-cccc-4ccc-8ccc-000000000002';
    const h = makeMemoryHarness({
      requireBookingApproval: true,
      initialPatients: [
        {
          id: existingId,
          professionalId: PROF_ID,
          name: 'Mariana Cadastro',
          phone: '5511955554444',
          email: 'mariana.antigo@example.com',
        },
      ],
    });

    const req1 = await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '10:00',
      name: 'Mari Outro Nome',
      phone: '11955554444',
      email: 'mariana.novo@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });

    await h.panelService.approveAppointment(PROF_ID, req1.appointment.id, {
      mode: 'link_existing',
      existingPatientId: existingId,
      updateExistingContact: false,
      patientEmail: 'mariana.novo@example.com',
    });

    expect(h.patients).toHaveLength(1);
    expect(h.patients[0]?.email).toBe('mariana.antigo@example.com');
    expect(h.appointments[0]?.patientId).toBe(existingId);

    const req2 = await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '11:00',
      name: 'Mari Outro Nome',
      phone: '11955554444',
      email: 'mariana.novo@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });

    await h.panelService.approveAppointment(PROF_ID, req2.appointment.id, {
      mode: 'link_existing',
      existingPatientId: existingId,
      updateExistingContact: true,
      patientEmail: 'mariana.novo@example.com',
    });
    expect(h.patients[0]?.email).toBe('mariana.novo@example.com');
  });

  it('5) auto-confirmação cria Patient com needsReview=true, nunca sobrescreve existente e PATCH limpa needsReview', async () => {
    const h = makeMemoryHarness({
      requireBookingApproval: false,
      initialPatients: [
        {
          id: 'cccccccc-cccc-4ccc-8ccc-000000000003',
          professionalId: PROF_ID,
          name: 'Beatriz Salva',
          phone: '5511944443333',
          email: 'beatriz@example.com',
        },
      ],
    });

    // Existing patient with divergent submitted name -> keeps saved name, flags needsReview=true
    await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '10:00',
      name: 'Bea Diferente',
      phone: '11944443333',
      email: 'invasor@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });
    expect(h.patients).toHaveLength(1);
    expect(h.patients[0]?.name).toBe('Beatriz Salva');
    expect(h.patients[0]?.email).toBe('beatriz@example.com');
    expect(h.patients[0]?.needsReview).toBe(true);

    // Brand new auto-confirmed patient -> created with needsReview=true
    await h.publicBookingService.createPublicAppointment(h.prof.slug, {
      date: h.targetDateIso,
      time: '11:00',
      name: 'Novo Auto',
      phone: '11933332222',
      email: 'novo@example.com',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    });
    expect(h.patients).toHaveLength(2);
    expect(h.patients[1]?.needsReview).toBe(true);

    // Editing/saving patient clears needsReview to false
    await h.panelService.updatePatient(PROF_ID, h.patients[1]!.id, {
      name: 'Novo Auto Revisado',
    });
    expect(h.patients[1]?.needsReview).toBe(false);
  });
});
