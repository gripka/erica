import { describe, expect, it, vi } from 'vitest';
import { AppointmentModality, AppointmentStatus } from '@prisma/client';
import { DateTime } from 'luxon';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { PanelService } from '../src/modules/panel/panel.service';
import { InsightsService } from '../src/modules/insights/insights.service';
import { renderPanelPage } from '../src/modules/panel/panel.page';

const TEST_SECRET = 'test-session-secret-panel-ux-32chars';

const PROF_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_PROF_ID = '22222222-2222-4222-8222-222222222222';
const RECEPT_ID = '33333333-3333-4333-8333-333333333333';

function createMockPanelHarness() {
  const now = DateTime.now().setZone('America/Sao_Paulo');
  const monthIso = now.toFormat('yyyy-MM');
  const pastStart = now.minus({ hours: 3 }).toJSDate();
  const pastEnd = now.minus({ hours: 2 }).toJSDate();
  const futureStart = now.plus({ days: 1 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 }).toJSDate();
  const futureEnd = now.plus({ days: 1 }).set({ hour: 10, minute: 50, second: 0, millisecond: 0 }).toJSDate();

  const professional = {
    id: PROF_ID,
    name: 'Dra. Helena UX',
    displayName: 'Dra. Helena UX',
    slug: 'dra-helena-ux',
    email: 'helena@vernapsi.com.br',
    publicEmail: 'helena@vernapsi.com.br',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingWindowDays: 30,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Rua Augusta, 100',
    defaultSessionPriceCents: 18000,
    pixKey: 'helena@vernapsi.com.br',
    pixKeyType: 'EMAIL',
    pixRecipientName: 'Helena UX',
    pixRecipientCity: 'SAO PAULO',
    chargeNoShowByDefault: false,
    requireBookingApproval: true,
    role: 'professional',
    accountStatus: 'active',
    isActive: true,
    googleCalendarConnected: false,
    crp: '06/123456',
  };

  const patientCustom = {
    id: 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    professionalId: PROF_ID,
    name: 'Paciente Valor Custom',
    phone: '11999990001',
    email: 'custom@exemplo.com',
    sessionFeeCents: 24000,
    customSessionPriceCents: 24000,
    needsReview: false,
  };

  const patientNoFee = {
    id: 'bbbb2222-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    professionalId: PROF_ID,
    name: 'Paciente Sem Preco',
    phone: '11999990002',
    email: 'sempreco@exemplo.com',
    sessionFeeCents: null,
    customSessionPriceCents: null,
    needsReview: false,
  };

  const appointments: any[] = [
    {
      id: '10000000-0000-4000-8000-000000000001',
      professionalId: PROF_ID,
      patientId: patientNoFee.id,
      patient: patientNoFee,
      professional,
      startsAt: pastStart,
      endsAt: pastEnd,
      status: AppointmentStatus.COMPLETED,
      modality: AppointmentModality.ONLINE,
      priceCents: null,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      patientPackageId: null,
      patientPackage: null,
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: pastStart,
      updatedAt: pastEnd,
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      professionalId: PROF_ID,
      patientId: null,
      patient: null,
      requesterName: 'Solicitante Pendente',
      requesterPhone: '11988887777',
      requesterEmail: 'solicitante@exemplo.com',
      requesterNotes: 'Prefiro horário de manhã',
      professional,
      startsAt: futureStart,
      endsAt: futureEnd,
      status: AppointmentStatus.PENDING,
      modality: AppointmentModality.ONLINE,
      priceCents: null,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      patientPackageId: null,
      patientPackage: null,
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: now.toJSDate(),
      updatedAt: now.toJSDate(),
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      professionalId: PROF_ID,
      patientId: patientCustom.id,
      patient: patientCustom,
      professional,
      startsAt: pastStart,
      endsAt: pastEnd,
      status: AppointmentStatus.COMPLETED,
      modality: AppointmentModality.ONLINE,
      priceCents: 0,
      paymentStatus: 'PAID',
      paymentMethod: 'PACKAGE',
      paidAt: pastEnd,
      paymentNotes: null,
      patientPackageId: '99999999-9999-4999-8999-999999999999',
      patientPackage: {
        id: '99999999-9999-4999-8999-999999999999',
        name: 'Pacote 4 sessões',
        totalSessions: 4,
        usedSessions: 1,
        replacementCredits: 0,
      },
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: pastStart,
      updatedAt: pastEnd,
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      professionalId: PROF_ID,
      patientId: patientNoFee.id,
      patient: patientNoFee,
      professional,
      startsAt: pastStart,
      endsAt: pastEnd,
      status: AppointmentStatus.COMPLETED,
      modality: AppointmentModality.ONLINE,
      priceCents: 0,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: pastEnd,
      paymentNotes: null,
      patientPackageId: null,
      patientPackage: null,
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: pastStart,
      updatedAt: pastEnd,
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      professionalId: PROF_ID,
      patientId: patientCustom.id,
      patient: patientCustom,
      requesterName: 'Solicitante Aprovado',
      requesterPhone: '11977776666',
      requesterEmail: 'aprovado@exemplo.com',
      requesterNotes: 'Primeira conversa',
      rejectionReason: null,
      professional,
      startsAt: futureStart,
      endsAt: futureEnd,
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      priceCents: 24000,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      patientPackageId: null,
      patientPackage: null,
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: now.toJSDate(),
      updatedAt: now.toJSDate(),
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      professionalId: PROF_ID,
      patientId: null,
      patient: null,
      requesterName: 'Solicitante Recusado',
      requesterPhone: '11966665555',
      requesterEmail: 'recusado@exemplo.com',
      requesterNotes: 'Horário noturno',
      rejectionReason: 'Sem disponibilidade neste dia',
      professional,
      startsAt: futureStart,
      endsAt: futureEnd,
      status: AppointmentStatus.CANCELLED,
      modality: AppointmentModality.ONLINE,
      priceCents: null,
      paymentStatus: 'PENDING',
      paymentMethod: null,
      paidAt: null,
      paymentNotes: null,
      patientPackageId: null,
      patientPackage: null,
      googleEventId: null,
      meetingUrl: null,
      lgpdConsentAt: now.toJSDate(),
      cancelledAt: now.toJSDate(),
      updatedAt: now.toJSDate(),
    },
  ];

  const prisma: any = {
    professional: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id === PROF_ID) return professional;
        if (where.id === OTHER_PROF_ID) return { ...professional, id: OTHER_PROF_ID, slug: 'other' };
        if (where.id === RECEPT_ID) return { ...professional, id: RECEPT_ID, slug: 'recept' };
        return null;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        if (where.id === PROF_ID) return professional;
        if (where.id === OTHER_PROF_ID) return { ...professional, id: OTHER_PROF_ID, slug: 'other' };
        if (where.id === RECEPT_ID) return { ...professional, id: RECEPT_ID, slug: 'recept' };
        return null;
      }),
    },
    clinicMember: {
      findMany: vi.fn(async ({ where }: any) => {
        if (where?.professionalId === RECEPT_ID) {
          return [
            {
              id: 'cm-recept-1',
              clinicId: 'clinic-1',
              professionalId: RECEPT_ID,
              role: 'receptionist',
              status: 'active',
              canManageAllAgendas: true,
              canManageFinance: false,
              clinic: {
                id: 'clinic-1',
                name: 'Clinica Teste',
                slug: 'clinica-teste',
                ownerProfessionalId: PROF_ID,
                isActive: true,
                publicBookingEnabled: false,
                logoVersion: 0,
              },
            },
          ];
        }
        return [];
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        if (where?.professionalId === RECEPT_ID) {
          return {
            id: 'cm-recept-1',
            clinicId: 'clinic-1',
            professionalId: RECEPT_ID,
            role: 'receptionist',
            status: 'active',
            canManageAllAgendas: true,
            canManageFinance: false,
            clinic: {
              id: 'clinic-1',
              name: 'Clinica Teste',
              slug: 'clinica-teste',
              ownerProfessionalId: PROF_ID,
              isActive: true,
              publicBookingEnabled: false,
              logoVersion: 0,
            },
          };
        }
        if (where?.professionalId === PROF_ID && where?.clinicId === 'clinic-1') {
          return {
            id: 'cm-owner-1',
            clinicId: 'clinic-1',
            professionalId: PROF_ID,
            role: 'owner',
            status: 'active',
            canManageAllAgendas: true,
            canManageFinance: true,
          };
        }
        return null;
      }),
    },
    clinicAuditLog: {
      create: vi.fn(async () => ({})),
    },
    subscription: {
      findUnique: vi.fn(async () => null),
      findFirst: vi.fn(async () => null),
    },
    patient: {
      findMany: vi.fn(async () => [patientCustom, patientNoFee]),
      findFirst: vi.fn(async ({ where }: any) => {
        if (where.id === patientCustom.id) return patientCustom;
        if (where.id === patientNoFee.id) return patientNoFee;
        return null;
      }),
      findUnique: vi.fn(async () => null),
      create: vi.fn(async ({ data }: any) => ({
        id: 'cccc3333-cccc-4ccc-8ccc-cccccccccccc',
        ...data,
        sessionFeeCents: null,
        customSessionPriceCents: null,
      })),
    },
    patientPackage: {
      findMany: vi.fn(async () => []),
    },
    clinicalEvolution: {
      findMany: vi.fn(async () => []),
    },
    appointment: {
      findMany: vi.fn(async ({ where }: any) => {
        return appointments.filter((a) => {
          if (where.professionalId && a.professionalId !== where.professionalId) return false;
          if (where.status) {
            if (typeof where.status === 'string' && a.status !== where.status) return false;
            if (where.status.notIn && where.status.notIn.includes(a.status)) return false;
            if (where.status.in && !where.status.in.includes(a.status)) return false;
          }
          if (where.OR) {
            const matchOr = where.OR.some((clause: any) => {
              if (clause.requesterName?.not === null) return a.requesterName != null;
              if (clause.rejectionReason?.not === null) return a.rejectionReason != null;
              return false;
            });
            if (!matchOr) return false;
          }
          return true;
        });
      }),
      count: vi.fn(async ({ where }: any) =>
        appointments.filter(
          (a) =>
            a.professionalId === where.professionalId &&
            (!where.status || a.status === where.status),
        ).length,
      ),
      findUnique: vi.fn(async ({ where }: any) =>
        appointments.find((a) => a.id === where.id) ?? null,
      ),
      findFirst: vi.fn(async ({ where }: any) =>
        appointments.find(
          (a) =>
            a.id === where.id &&
            (!where.professionalId || a.professionalId === where.professionalId),
        ) ?? null,
      ),
      update: vi.fn(async ({ where, data }: any) => {
        const found = appointments.find((a) => a.id === where.id);
        if (!found) throw new Error('Not found');
        Object.assign(found, data);
        return found;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const matched = appointments.filter(
          (a) =>
            a.id === where.id &&
            a.professionalId === where.professionalId &&
            (!where.status || a.status === where.status),
        );
        matched.forEach((a) => Object.assign(a, data));
        return { count: matched.length };
      }),
    },
    $transaction: vi.fn(async (fn: any) => fn(prisma)),
  };

  const schedulingService: any = {
    createAppointmentEvent: vi.fn(async () => ({ created: false })),
    syncApprovedAppointment: vi.fn(async () => ({ created: false })),
    enqueueGoogleSyncForAppointment: vi.fn(async () => false),
  };

  const panelService = new PanelService(prisma, schedulingService);
  return { prisma, panelService, professional, appointments, monthIso, patientCustom };
}

describe('Panel UX Cleanup, Finance Guards, Quick Price & Booking Requests History', () => {
  it('excludes PENDING requests from Finance and never marks Sem valor as overdue', async () => {
    const { panelService, professional, monthIso } = createMockPanelHarness();
    // Temporarily unset default price so patientNoFee resolves truly to Sem valor (0/null)
    professional.defaultSessionPriceCents = null as any;

    const fin = await panelService.getFinance(PROF_ID, {
      month: monthIso,
      paymentStatus: 'ALL',
    });

    const ids = fin.items.map((i) => i.id);
    // PENDING request #2 must NOT appear in Finance
    expect(ids).not.toContain('10000000-0000-4000-8000-000000000002');

    // Completed Sem valor session #1 must NOT be marked isOverdue
    const noPriceItem = fin.items.find((i) => i.id === '10000000-0000-4000-8000-000000000001');
    expect(noPriceItem).toBeDefined();
    expect(noPriceItem?.priceCents).toBeNull();
    expect(noPriceItem?.isOverdue).toBe(false);
  });

  it('blocks Pix generation and receipt issuance for Sem valor (null or 0) sessions', async () => {
    const { panelService, professional } = createMockPanelHarness();
    professional.defaultSessionPriceCents = null as any;

    // Pix blocked for Sem valor session #1
    await expect(
      panelService.generateAppointmentPix(PROF_ID, '10000000-0000-4000-8000-000000000001'),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Pix blocked for PENDING request #2
    await expect(
      panelService.generateAppointmentPix(PROF_ID, '10000000-0000-4000-8000-000000000002'),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Receipt blocked for legacy PAID session #4 with priceCents === 0
    await expect(
      panelService.getAppointmentReceipt(PROF_ID, '10000000-0000-4000-8000-000000000004'),
    ).rejects.toMatchObject({ statusCode: 400 });

    // Receipt blocked for PACKAGE session #3
    await expect(
      panelService.getAppointmentReceipt(PROF_ID, '10000000-0000-4000-8000-000000000003'),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('updates appointment price via PATCH /api/panel/appointments/:id/price with RBAC and PACKAGE protection', async () => {
    const { prisma, panelService } = createMockPanelHarness();

    const clinicService: any = {
      resolveOperationalContext: vi.fn(async (loggedId: string) => {
        if (loggedId === RECEPT_ID) {
          return {
            loggedProfessionalId: RECEPT_ID,
            actingProfessionalId: PROF_ID,
            isActingOnBehalf: true,
            clinicId: 'clinic-1',
            clinicRole: 'receptionist',
            canManageFinance: false,
          };
        }
        return {
          loggedProfessionalId: loggedId,
          actingProfessionalId: loggedId,
          isActingOnBehalf: false,
          clinicId: null,
          clinicRole: null,
          canManageFinance: true,
        };
      }),
    };

    const app = await buildApp({
      env: loadEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
        ADMIN_API_KEY: 'test-admin-key-1234',
        APP_BASE_URL: 'http://localhost:3000',
        SESSION_SECRET: TEST_SECRET,
        TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
        CLINICAL_DATA_ENCRYPTION_KEY: 'b'.repeat(64),
        WHATSAPP_PROVIDER: 'disabled',
        CALENDAR_PROVIDER: 'local',
        EMAIL_PROVIDER: 'disabled',
        REMINDER_ENABLED: 'false',
      }),
      panelService,
      clinicService,
      prisma,
    });

    const ownerCookie = `agenda_session=${signToken({ pid: PROF_ID, exp: Date.now() + 60_000 }, TEST_SECRET)}`;
    const receptCookie = `agenda_session=${signToken({ pid: RECEPT_ID, exp: Date.now() + 60_000 }, TEST_SECRET)}`;

    // 1. Receptionist without finance permission receives 403
    const forbidRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/appointments/10000000-0000-4000-8000-000000000001/price',
      headers: {
        cookie: receptCookie,
        origin: 'http://localhost:3000',
      },
      payload: { priceCents: 19000 },
    });
    expect(forbidRes.statusCode).toBe(403);

    // 2. PACKAGE session returns 409
    const pkgRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/appointments/10000000-0000-4000-8000-000000000003/price',
      headers: {
        cookie: ownerCookie,
        origin: 'http://localhost:3000',
      },
      payload: { priceCents: 19000 },
    });
    expect(pkgRes.statusCode).toBe(409);

    // 3. Valid quick price update succeeds and unlocks receipt on legacy paid session #4
    const okRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/appointments/10000000-0000-4000-8000-000000000004/price',
      headers: {
        cookie: ownerCookie,
        origin: 'http://localhost:3000',
      },
      payload: { priceCents: 21000 },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().appointment.priceCents).toBe(21000);

    const receiptRes = await app.inject({
      method: 'GET',
      url: '/api/panel/appointments/10000000-0000-4000-8000-000000000004/receipt',
      headers: { cookie: ownerCookie },
    });
    expect(receiptRes.statusCode).toBe(200);
    expect(receiptRes.json().amountCents).toBe(21000);

    await app.close();
  });

  it('inherits defaultSessionPriceCents (patient > professional) and allows explicit override on approve', async () => {
    // 1. Inherit patient custom fee (24000) over professional default (18000)
    const h1 = createMockPanelHarness();
    const resPatient = await h1.panelService.approveAppointment(
      PROF_ID,
      '10000000-0000-4000-8000-000000000002',
      { mode: 'link_existing', existingPatientId: h1.patientCustom.id },
    );
    expect(resPatient.appointment.priceCents).toBe(24000);

    // 2. Inherit professional default (18000) when creating new patient without custom fee
    const h2 = createMockPanelHarness();
    const resDefault = await h2.panelService.approveAppointment(
      PROF_ID,
      '10000000-0000-4000-8000-000000000002',
      {
        mode: 'create_patient',
        patientName: 'Novo Paciente Default',
        patientPhone: '11988887777',
      },
    );
    expect(resDefault.appointment.priceCents).toBe(18000);

    // 3. Explicit priceCents override from #approve-request-modal wins
    const h3 = createMockPanelHarness();
    const resOverride = await h3.panelService.approveAppointment(
      PROF_ID,
      '10000000-0000-4000-8000-000000000002',
      {
        mode: 'link_existing',
        existingPatientId: h3.patientCustom.id,
        priceCents: 15500,
      },
    );
    expect(resOverride.appointment.priceCents).toBe(15500);
  });

  it('lists pending and historical booking requests with requester email and notes', async () => {
    const { panelService } = createMockPanelHarness();

    const pending = await panelService.listBookingRequests(PROF_ID, 'pending');
    expect(pending.view).toBe('pending');
    expect(pending.pendingCount).toBe(1);
    expect(pending.requests).toHaveLength(1);
    expect(pending.requests[0]?.requester?.email).toBe('solicitante@exemplo.com');
    expect(pending.requests[0]?.requester?.notes).toBe('Prefiro horário de manhã');

    const history = await panelService.listBookingRequests(PROF_ID, 'history');
    expect(history.view).toBe('history');
    expect(history.pendingCount).toBe(1);
    expect(history.requests.length).toBe(2);
    const decisions = history.requests.map((r: any) => r.decision).sort();
    expect(decisions).toEqual(['APPROVED', 'REJECTED']);
  });

  it('formats occupancy hours as XhYY, omits absence rate, and omits em-dash from today headline', () => {
    const insights = new InsightsService({} as any, { aiEnabled: false } as any);
    const occCopy = (insights as any).buildLocalOccupancyCopy({
      configuredDaysCount: 5,
      configuredHours: 32,
      bookedHours: 3.3,
      configuredMinutes: 1920,
      bookedMinutes: 200,
      freeMinutes: 1720, // 28h40
      horas_livres_7d: 28.67,
      occupancyPct: 10,
      freeSlotsNext7d: 34,
      last30dTotalAppointments: 10,
      last30dAbsenceCount: 4,
      sessoes_30d_total: 10,
      ausencias_30d_qtd: 4,
      overallAbsencePct: 40,
      manha_ausencias_qtd: 4,
      manha_total_30d: 10,
      tarde_ausencias_qtd: 0,
      tarde_total_30d: 0,
      noite_ausencias_qtd: 0,
      noite_total_30d: 0,
      worstAbsenceShift: 'manha',
    });
    expect(occCopy.headline).toContain('28h40');
    expect(occCopy.headline).not.toContain('28,7');
    expect(occCopy.highlights.join(' ').toLowerCase()).not.toContain('falta');

    const todayCopy = (insights as any).buildLocalTodayCopy({
      totalToday: 0,
      remainingCount: 0,
      onlineCount: 0,
      inPersonCount: 0,
      remainingUnconfirmedCount: 0,
      firstConsultationCount: 0,
      maxConsecutiveSessions: 0,
      maxConsecutiveStart: null,
      maxConsecutiveEnd: null,
      maxConsecutiveIsUpcoming: false,
      nextFreeWindow: null,
      freeSlotsRemainingToday: 0,
      pendingBookingRequestsCount: 1,
      pendingEvolutionsLast7DaysCount: 0,
      proximas_sessoes_7d: 2,
      proximo_atendimento_dia_semana: 'terça-feira',
      proximo_atendimento_hora: '10:00',
      evolucoes_pendentes_7d: 0,
      sessoes_sem_valor_mes: 0,
    });
    expect(todayCopy.headline).not.toContain('—');
  });

  it('enforces UI/CSS contracts for sidebar shortcut, single-row patients toolbar, amber holiday legend, and clean headers', () => {
    const html = renderPanelPage({
      site: { baseUrl: 'https://vernapsi.com.br', displayDomain: 'vernapsi.com.br' },
      initialTab: 'overview',
      initialView: 'app',
      ssrShell: {
        greeting: 'Bom dia, Dra. Helena!',
        todayDateLabel: 'segunda-feira, 28 de dezembro de 2026',
        todayDateIso: '2026-12-28',
        timezone: 'America/Sao_Paulo',
        currentMonthIso: '2026-12',
        currentMonthLabel: 'Dezembro de 2026',
        pendingRequestsCount: 1,
        publicBookingUrl: 'https://vernapsi.com.br/agendar/dra-helena',
        publicSlug: 'dra-helena',
        displayName: 'Dra. Helena',
        topSub: 'CRP 06/123456',
        avatarUrl: null,
        initials: 'DH',
        googleCalendarConnected: true,
      },
    });
    const css = readFileSync(resolve(process.cwd(), 'public/panel-base.css'), 'utf8');

    // Removed redundancies
    expect(html).not.toContain('id="save-availability-btn-bottom"');
    expect(html).not.toContain('id="agenda-requests-btn"');
    expect(html).not.toContain('data-ai-refresh="today"');

    // New controls & shortcuts
    expect(html).toContain('id="open-public-link-btn"');
    expect(html).toContain('aria-label="Abrir página de agendamento"');
    expect(html).toContain('id="copy-monday-weekdays-btn"');
    expect(html).toContain('id="agenda-utils-btn"');
    expect(html).toContain('id="fin-export-btn"');
    expect(html).toContain('id="quick-price-modal"');
    expect(html).toContain('id="arm-price"');
    expect(html).toContain('id="req-tab-pending"');
    expect(html).toContain('id="req-tab-history"');
    const bootMatch = html.match(/<script type="application\/json" id="vernapsi-boot">([\s\S]*?)<\/script>/);
    expect(bootMatch).not.toBeNull();
    const bootJson = JSON.parse(bootMatch![1]!);
    expect(bootJson.ssrShell.timezone).toBe('America/Sao_Paulo');

    // Amber holiday legend (no purple) & single-row patients toolbar
    expect(css).toContain('--holiday-accent: #d97706;');
    expect(css).not.toContain('--holiday-accent: #6d28d9;');
    expect(css).toContain('#patient-filter-review');
    expect(css).toContain('#agenda-layout[data-agenda-view="year"] .agenda-side-panel');

    // Flat editorial calendar events (Month single status dot, Week/Day flat 5px blocks, hover-reveal + buttons)
    const appJs = readFileSync(resolve(process.cwd(), 'public/panel-app.js'), 'utf8');
    expect(css).toContain('.month-status-dot');
    expect(css).toContain('.month-pill-time');
    expect(css).toContain('font-variant-numeric: tabular-nums;');
    expect(css).toMatch(/\.timeline-event\s*\{[^}]*border-radius:\s*5px;/);
    expect(css).not.toMatch(/\.month-pill[^{]*\{[^}]*border-left:\s*3px/);
    expect(css).not.toMatch(/\.timeline-event[^{]*\{[^}]*border-left:\s*3px/);
    expect(css).toContain('.month-cell:hover .month-add-btn');
    expect(css).toContain('.month-cell:focus-within .month-add-btn');
    expect(css).toContain('@media (hover: none), (max-width: 768px)');
    expect(appJs).toContain("statusDot.className = 'month-status-dot status-' + appt.status;");

    // V50 Screen Architecture, Navigation De-duplication & QHD/Ultrawide Contracts
    expect(html).not.toContain('data-tab="new-appointment"');
    expect(html).not.toContain('id="agenda-new-btn"');
    expect(html).not.toContain('id="gcal-badge"');
    expect(html).not.toContain('id="ovw-refresh-btn"');
    expect(html).not.toContain('id="refresh-requests-btn"');
    expect(html).not.toContain('id="refresh-patients-btn"');
    expect(html).not.toContain('id="refresh-finance-btn"');
    expect(html).not.toContain('id="refresh-appts-btn"');
    expect(html).not.toContain('id="ovw-pending-action-btn"');
    expect(html).toContain('id="agenda-gcal-status-pill"');
    expect(html).toContain('id="agenda-side-day-list"');
    expect(html).toContain('id="agenda-side-radar-list"');
    expect(html).toContain('id="req-context-panel"');
    expect(html).toContain('id="myday-upcoming-week-list"');
    expect(html).toContain('id="avail-side-summary"');
    expect(html).toContain('id="nc-end-preview"');
    expect(html).toContain('id="nc-quick-slots-list"');
    expect(html).toContain('id="nc-context-body"');
    // Logout button is inside sidebar footer profile block, NOT inside topbar-actions
    const sbFooterIdx = html.indexOf('class="sidebar-footer"');
    const logoutIdx = html.indexOf('id="logout-btn"');
    const topbarIdx = html.indexOf('class="topbar-actions"');
    expect(logoutIdx).toBeGreaterThan(sbFooterIdx);
    expect(logoutIdx).toBeLessThan(topbarIdx);
    // Fiscal note moved below annual section in Finance
    expect(html.indexOf('id="fin-annual-section"')).toBeLessThan(html.indexOf('<p class="fin-fiscal-note">'));
    // Responsive width policy (fluid Agenda & Pacientes; 1480px comfortable container for others)
    expect(css).toMatch(/#tab-agenda,\s*#tab-patients\s*\{[^}]*max-width:\s*none;/);
    expect(css).toMatch(/#tab-overview,\s*#tab-new-appointment,\s*#tab-requests,\s*#tab-finance,\s*#tab-availability,\s*#tab-shared-room,\s*#tab-clinic\s*\{[^}]*max-width:\s*1480px;/);
  });

  it('enriches listBookingRequests with slotAvailability & sameDayAppointments and listPatients with nextAppointmentAt & financeSummary (sanitized when includeFinance=false)', async () => {
    const { panelService, prisma } = createMockPanelHarness();

    // Pending booking request gets slotAvailability and sameDayAppointments
    const pendingRes = await panelService.listBookingRequests(PROF_ID, 'pending');
    expect(pendingRes.requests.length).toBeGreaterThan(0);
    const req = pendingRes.requests[0] as any;
    expect(['free', 'conflict']).toContain(req.slotAvailability);
    expect(Array.isArray(req.sameDayAppointments)).toBe(true);

    // listPatients with includeFinance=true returns nextAppointmentAt & financeSummary
    const futureStarts = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const futureEnds = new Date(futureStarts.getTime() + 50 * 60 * 1000);
    prisma.patient.findMany.mockResolvedValueOnce([
      {
        id: 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        name: 'Paciente Completo',
        socialName: null,
        status: 'ACTIVE',
        patientGroup: 'ADULT',
        phone: '5511999990001',
        secondaryPhone: null,
        email: 'completo@teste.com',
        cpf: null,
        financialResponsibleCpf: null,
        hasFinancialGuardian: false,
        financialGuardianName: null,
        financialGuardianCpf: null,
        financialGuardianRelationship: null,
        rg: null,
        gender: null,
        birthDate: null,
        tags: [],
        billingPlan: 'PER_SESSION',
        sessionFeeCents: 22000,
        customSessionPriceCents: 22000,
        feeUpdatedAt: null,
        scheduledFeeCents: null,
        scheduledFeeEffectiveDate: null,
        sendReminders: true,
        notes: null,
        preferredModality: 'ONLINE',
        waitingList: false,
        waitingListPreference: null,
        needsReview: false,
        appointments: [
          {
            id: 'appt-fut-1',
            startsAt: futureStarts,
            endsAt: futureEnds,
            status: 'CONFIRMED',
            paymentStatus: 'PENDING',
            priceCents: 22000,
            patientPackageId: null,
          },
        ],
      },
    ]);
    const patFull = await panelService.listPatients(PROF_ID, { includeFinance: true });
    expect(patFull.patients[0]?.nextAppointmentAt).toBe(futureStarts.toISOString());
    expect(patFull.patients[0]?.financeSummary).toMatchObject({
      effectiveFeeCents: 22000,
      pendingCount: 1,
      pendingCents: 22000,
    });

    // listPatients with includeFinance=false strips financial amounts (RBAC receptionist guard)
    prisma.patient.findMany.mockResolvedValueOnce([
      {
        id: 'aaaa1111-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        name: 'Paciente Completo',
        socialName: null,
        status: 'ACTIVE',
        patientGroup: 'ADULT',
        phone: '5511999990001',
        secondaryPhone: null,
        email: 'completo@teste.com',
        cpf: null,
        financialResponsibleCpf: null,
        hasFinancialGuardian: false,
        financialGuardianName: null,
        financialGuardianCpf: null,
        financialGuardianRelationship: null,
        rg: null,
        gender: null,
        birthDate: null,
        tags: [],
        billingPlan: 'PER_SESSION',
        sessionFeeCents: 22000,
        customSessionPriceCents: 22000,
        feeUpdatedAt: null,
        scheduledFeeCents: null,
        scheduledFeeEffectiveDate: null,
        sendReminders: true,
        notes: null,
        preferredModality: 'ONLINE',
        waitingList: false,
        waitingListPreference: null,
        needsReview: false,
        appointments: [
          {
            id: 'appt-fut-1',
            startsAt: futureStarts,
            endsAt: futureEnds,
            status: 'CONFIRMED',
            paymentStatus: 'PENDING',
            priceCents: 22000,
            patientPackageId: null,
          },
        ],
      },
    ]);
    const patSanitized = await panelService.listPatients(PROF_ID, { includeFinance: false });
    expect(patSanitized.patients[0]?.financeSummary).toBeNull();
    expect(patSanitized.patients[0]?.sessionFeeCents).toBeNull();
    expect(patSanitized.patients[0]?.nextAppointmentAt).toBe(futureStarts.toISOString());
  });
});
