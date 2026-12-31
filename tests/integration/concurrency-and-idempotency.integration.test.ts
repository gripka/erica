import { randomBytes, randomUUID } from 'node:crypto';
import {
  AppointmentModality,
  AppointmentStatus,
  PrismaClient,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import {
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from '../../src/modules/auth/auth.service';
import { ROOM_CONFLICT_MESSAGE } from '../../src/lib/db-conflicts';
import { hashAppointmentActionToken } from '../../src/modules/self-service/appointment-action-token';
import { ReminderService } from '../../src/modules/reminders/reminder.service';
import { IntegrationOutboxService } from '../../src/lib/integration-outbox';

const rawTestDbUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '';

function assertSafeTestDatabaseUrl(urlStr: string): string {
  if (!urlStr) {
    throw new Error(
      'TEST_DATABASE_URL (ou DATABASE_URL apontando para banco de teste) é obrigatório para rodar testes de integração.',
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('TEST_DATABASE_URL inválida.');
  }
  const dbName = parsed.pathname.replace(/^\/+/, '').toLowerCase();
  if (!dbName.includes('test')) {
    throw new Error(
      `Recusando executar testes de integração contra o banco "${dbName}". O nome do banco deve conter "test" (ex.: vernapsi_test).`,
    );
  }
  return urlStr;
}

const TEST_DB_URL = assertSafeTestDatabaseUrl(rawTestDbUrl);
const TEST_ORIGIN = 'https://vernapsi.com.br';
const TIMEZONE = 'America/Sao_Paulo';

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: TEST_DB_URL,
    APP_BASE_URL: TEST_ORIGIN,
    SESSION_SECRET: 'integration-test-session-secret-0123456789abcdef',
    TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    CLINICAL_DATA_ENCRYPTION_KEY:
      'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
    WHATSAPP_PROVIDER: 'disabled',
    EMAIL_PROVIDER: 'disabled',
    REMINDER_ENABLED: 'false',
    ADMIN_API_KEY: 'integration-test-admin-key-super-secret',
  });
}

function buildHeaders(sessionToken: string, extra?: Record<string, string>) {
  return {
    origin: TEST_ORIGIN,
    cookie: `${SESSION_COOKIE_NAME}=${sessionToken}`,
    ...(extra ?? {}),
  };
}

describe('Onda 1A — Integração real PostgreSQL: concorrência, rollback e idempotência', () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: TEST_DB_URL } },
  });
  let app: Awaited<ReturnType<typeof buildApp>>;

  const createdClinicIds: string[] = [];
  const createdProfIds: string[] = [];
  const createdIdempotencyKeys: string[] = [];
  const createdOutboxIds: string[] = [];

  async function createAuthenticatedProfessional(options: {
    name: string;
    slugPrefix: string;
    planTier?: 'solo' | 'shared_room' | 'clinic';
    requireBookingApproval?: boolean;
  }) {
    const suffix = randomBytes(4).toString('hex');
    const slug = `${options.slugPrefix}-${suffix}`;
    const prof = await prisma.professional.create({
      data: {
        name: options.name,
        slug,
        email: `${slug}@vernapsi-test.local`,
        timezone: TIMEZONE,
        sessionDurationMinutes: 50,
        bufferMinutes: 0,
        minAdvanceHours: 0,
        isBookingOpen: true,
        bookingWindowDays: 30,
        offersOnline: true,
        offersInPerson: true,
        requireBookingApproval: options.requireBookingApproval ?? false,
        role: 'professional',
        accountStatus: 'active',
        isActive: true,
      },
    });
    createdProfIds.push(prof.id);

    await prisma.subscription.create({
      data: {
        professionalId: prof.id,
        planTier: options.planTier ?? 'solo',
        status: 'active',
        billingSource: 'manual',
      },
    });

    const rawToken = randomBytes(32).toString('hex');
    await prisma.session.create({
      data: {
        professionalId: prof.id,
        tokenHash: hashSessionToken(rawToken),
        deviceLabel: 'Integration Test',
        ipMasked: '127.0.0.1',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return { prof, token: rawToken };
  }

  async function createPatient(professionalId: string, name: string) {
    const digits = `119${String(Math.floor(10000000 + Math.random() * 89999999))}`;
    return prisma.patient.create({
      data: {
        professionalId,
        phone: `55${digits}`,
        name,
        email: `${randomUUID().slice(0, 8)}@patient-test.local`,
      },
    });
  }

  function nextBusinessMondayIso(weeksAhead = 2): string {
    let dt = DateTime.now().setZone(TIMEZONE).startOf('day').plus({ weeks: weeksAhead });
    while (dt.weekday !== 1) {
      dt = dt.plus({ days: 1 });
    }
    return dt.toISODate()!;
  }

  beforeAll(async () => {
    await prisma.$connect();
    app = await buildApp({ env: makeEnv(), prisma });
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (createdOutboxIds.length > 0) {
      await prisma.integrationOutbox
        .deleteMany({ where: { id: { in: createdOutboxIds } } })
        .catch(() => undefined);
    }
    if (createdIdempotencyKeys.length > 0) {
      await prisma.idempotencyKey
        .deleteMany({ where: { idempotencyKey: { in: createdIdempotencyKeys } } })
        .catch(() => undefined);
    }
    if (createdProfIds.length > 0) {
      await prisma.integrationOutbox
        .deleteMany({ where: { professionalId: { in: createdProfIds } } })
        .catch(() => undefined);
      await prisma.clinicalEvolution.deleteMany({
        where: { professionalId: { in: createdProfIds } },
      });
      await prisma.issuedDocument.deleteMany({
        where: { professionalId: { in: createdProfIds } },
      });
      await prisma.appointment.deleteMany({
        where: { professionalId: { in: createdProfIds } },
      });
      await prisma.appointmentSeries.deleteMany({
        where: { professionalId: { in: createdProfIds } },
      });
      await prisma.patient.deleteMany({
        where: { professionalId: { in: createdProfIds } },
      });
    }
    if (createdClinicIds.length > 0) {
      await prisma.clinic.deleteMany({
        where: { id: { in: createdClinicIds } },
      });
    }
    if (createdProfIds.length > 0) {
      await prisma.professional.deleteMany({
        where: { id: { in: createdProfIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('1) bloqueia sobreposição concorrente com starts_at diferentes para o mesmo profissional (201 vs 409)', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Concorrência Slot',
      slugPrefix: 'int-overlap',
    });
    const patient = await createPatient(prof.id, 'Paciente Sobreposição');
    const dateIso = nextBusinessMondayIso(2);

    const [resA, resB] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/panel/appointments',
        headers: buildHeaders(token),
        payload: {
          patientId: patient.id,
          date: dateIso,
          time: '14:00',
          durationMinutes: 50,
          modality: AppointmentModality.ONLINE,
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/panel/appointments',
        headers: buildHeaders(token),
        payload: {
          patientId: patient.id,
          date: dateIso,
          time: '14:30',
          durationMinutes: 50,
          modality: AppointmentModality.ONLINE,
        },
      }),
    ]);

    const statuses = [resA.statusCode, resB.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const countInDb = await prisma.appointment.count({
      where: {
        professionalId: prof.id,
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
    });
    expect(countInDb).toBe(1);

    const conflictRes = resA.statusCode === 409 ? resA : resB;
    expect(String(conflictRes.json().error)).not.toContain('sala');
  });

  it('2) bloqueia alocação concorrente na mesma sala violando turnaroundMinutes (201 vs 409)', async () => {
    const owner = await createAuthenticatedProfessional({
      name: 'Psi Dona Sala',
      slugPrefix: 'int-room-owner',
      planTier: 'clinic',
    });
    const colleague = await createAuthenticatedProfessional({
      name: 'Psi Colega Sala',
      slugPrefix: 'int-room-col',
      planTier: 'clinic',
    });

    const clinic = await prisma.clinic.create({
      data: {
        name: 'Clínica Teste Turnaround',
        slug: `clinica-turn-${randomBytes(4).toString('hex')}`,
        ownerProfessionalId: owner.prof.id,
        turnaroundMinutes: 15,
        isActive: true,
      },
    });
    createdClinicIds.push(clinic.id);

    await prisma.subscription.create({
      data: {
        clinicId: clinic.id,
        planTier: 'clinic',
        status: 'active',
        billingSource: 'manual',
      },
    });

    const room = await prisma.clinicRoom.create({
      data: {
        clinicId: clinic.id,
        name: 'Sala 1',
        colorHex: '#134a31',
        isActive: true,
      },
    });

    await prisma.clinicMember.createMany({
      data: [
        {
          clinicId: clinic.id,
          professionalId: owner.prof.id,
          role: 'owner',
          defaultRoomId: room.id,
          status: 'active',
        },
        {
          clinicId: clinic.id,
          professionalId: colleague.prof.id,
          role: 'psychologist',
          defaultRoomId: room.id,
          status: 'active',
        },
      ],
    });

    const patientA = await createPatient(owner.prof.id, 'Paciente Sala A');
    const patientB = await createPatient(colleague.prof.id, 'Paciente Sala B');
    const dateIso = nextBusinessMondayIso(3);

    // 14:00-14:50 and 15:00-15:50 have a 10 min gap < turnaroundMinutes (15)
    const [resA, resB] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/panel/appointments',
        headers: buildHeaders(owner.token),
        payload: {
          patientId: patientA.id,
          date: dateIso,
          time: '14:00',
          durationMinutes: 50,
          modality: AppointmentModality.IN_PERSON,
          roomId: room.id,
          useSharedRoom: true,
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/panel/appointments',
        headers: buildHeaders(colleague.token),
        payload: {
          patientId: patientB.id,
          date: dateIso,
          time: '15:00',
          durationMinutes: 50,
          modality: AppointmentModality.IN_PERSON,
          roomId: room.id,
          useSharedRoom: true,
        },
      }),
    ]);

    const statuses = [resA.statusCode, resB.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const conflictRes = resA.statusCode === 409 ? resA : resB;
    expect(conflictRes.json().error).toBe(ROOM_CONFLICT_MESSAGE);

    const countInRoom = await prisma.appointment.count({
      where: {
        roomId: room.id,
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
    });
    expect(countInRoom).toBe(1);
  });

  it('3) faz rollback total ao reagendar série FUTURE com conflito de sala na 3ª ocorrência', async () => {
    const owner = await createAuthenticatedProfessional({
      name: 'Psi Série Rollback',
      slugPrefix: 'int-series-owner',
      planTier: 'clinic',
    });
    const colleague = await createAuthenticatedProfessional({
      name: 'Psi Bloqueio Sala',
      slugPrefix: 'int-series-col',
      planTier: 'clinic',
    });

    const clinic = await prisma.clinic.create({
      data: {
        name: 'Clínica Teste Rollback',
        slug: `clinica-rb-${randomBytes(4).toString('hex')}`,
        ownerProfessionalId: owner.prof.id,
        turnaroundMinutes: 0,
        isActive: true,
      },
    });
    createdClinicIds.push(clinic.id);

    await prisma.subscription.create({
      data: {
        clinicId: clinic.id,
        planTier: 'clinic',
        status: 'active',
        billingSource: 'manual',
      },
    });

    const room = await prisma.clinicRoom.create({
      data: {
        clinicId: clinic.id,
        name: 'Sala Rollback',
        colorHex: '#134a31',
        isActive: true,
      },
    });

    await prisma.clinicMember.createMany({
      data: [
        {
          clinicId: clinic.id,
          professionalId: owner.prof.id,
          role: 'owner',
          defaultRoomId: room.id,
          status: 'active',
        },
        {
          clinicId: clinic.id,
          professionalId: colleague.prof.id,
          role: 'psychologist',
          defaultRoomId: room.id,
          status: 'active',
        },
      ],
    });

    const patientOwner = await createPatient(owner.prof.id, 'Paciente Série');
    const patientCol = await createPatient(colleague.prof.id, 'Paciente Colega');
    const startDate = nextBusinessMondayIso(4);

    // Create 3 weekly in-person appointments at 10:00 in the shared room
    const seriesRes = await app.inject({
      method: 'POST',
      url: '/api/appointments/series',
      headers: buildHeaders(owner.token),
      payload: {
        patientId: patientOwner.id,
        startDate,
        startTime: '10:00',
        durationMinutes: 50,
        frequency: 'weekly',
        modality: AppointmentModality.IN_PERSON,
        roomId: room.id,
        useSharedRoom: true,
        skipBlockedHolidays: false,
        skipConflicts: false,
        totalOccurrences: 3,
      },
    });
    expect(seriesRes.statusCode).toBe(201);
    const createdAppts = seriesRes.json().appointments as Array<{
      id: string;
      dateIso: string;
      startsAt: string;
    }>;
    expect(createdAppts.length).toBe(3);

    const seriesId = seriesRes.json().series.id as string;
    const originalStarts = createdAppts.map((a) => ({
      id: a.id,
      startsAt: new Date(a.startsAt).toISOString(),
    }));

    // Colleague occupies the room at 16:00 on the 3rd occurrence's date
    const thirdDate = createdAppts[2]!.dateIso;
    const blockRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: buildHeaders(colleague.token),
      payload: {
        patientId: patientCol.id,
        date: thirdDate,
        time: '16:00',
        durationMinutes: 50,
        modality: AppointmentModality.IN_PERSON,
        roomId: room.id,
        useSharedRoom: true,
      },
    });
    expect(blockRes.statusCode).toBe(201);

    // Reschedule entire series from 10:00 to 16:00 -> must fail 409 with zero partial moves
    const rescheduleRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${createdAppts[0]!.id}`,
      headers: buildHeaders(owner.token),
      payload: {
        date: startDate,
        time: '16:00',
        durationMinutes: 50,
        scope: 'FUTURE',
      },
    });
    expect(rescheduleRes.statusCode).toBe(409);
    expect(String(rescheduleRes.json().error)).toContain('sala');

    // Confirm NONE of the 3 appointments moved
    for (const orig of originalStarts) {
      const current = await prisma.appointment.findUnique({ where: { id: orig.id } });
      expect(current?.startsAt.toISOString()).toBe(orig.startsAt);
    }
    const seriesAfter = await prisma.appointmentSeries.findUnique({
      where: { id: seriesId },
    });
    expect(seriesAfter?.startTime).toBe('10:00');
  });

  it('4) promove rascunho rápido atomicamente sob chamadas concorrentes (201 vs 409, apenas 1 evolução)', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Rascunho Atômico',
      slugPrefix: 'int-draft',
    });
    const patient = await createPatient(prof.id, 'Paciente Rascunho');
    const dateIso = nextBusinessMondayIso(2);

    const apptRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: buildHeaders(token),
      payload: {
        patientId: patient.id,
        date: dateIso,
        time: '09:00',
        durationMinutes: 50,
        modality: AppointmentModality.ONLINE,
      },
    });
    expect(apptRes.statusCode).toBe(201);
    const apptId = apptRes.json().appointment.id as string;

    const saveDraftRes = await app.inject({
      method: 'PUT',
      url: `/api/appointments/${apptId}/quick-draft`,
      headers: buildHeaders(token),
      payload: { text: 'Anotação pós-sessão para teste concorrente.' },
    });
    expect(saveDraftRes.statusCode).toBe(200);

    const [p1, p2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: `/api/appointments/${apptId}/quick-draft/promote`,
        headers: buildHeaders(token),
        payload: { title: 'Evolução Concorrente' },
      }),
      app.inject({
        method: 'POST',
        url: `/api/appointments/${apptId}/quick-draft/promote`,
        headers: buildHeaders(token),
        payload: { title: 'Evolução Concorrente' },
      }),
    ]);

    const statuses = [p1.statusCode, p2.statusCode].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const evoCount = await prisma.clinicalEvolution.count({
      where: { professionalId: prof.id, appointmentId: apptId },
    });
    expect(evoCount).toBe(1);
  });

  it('5) garante idempotência real via Idempotency-Key em evoluções e agendamento público', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Idempotência',
      slugPrefix: 'int-idemp',
      requireBookingApproval: false,
    });
    const patient = await createPatient(prof.id, 'Paciente Idempotente');
    const dateIso = nextBusinessMondayIso(2);

    // Open full weekday availability for public booking test
    await prisma.availabilityRule.create({
      data: {
        professionalId: prof.id,
        dayOfWeek: 1,
        startTime: '08:00',
        endTime: '18:00',
        isActive: true,
      },
    });

    // 5a. Concurrent POST /api/panel/patients/:id/evolutions with same Idempotency-Key
    const evoKey = `evo-${randomUUID()}`;
    createdIdempotencyKeys.push(evoKey);
    const evoPayload = {
      sessionDate: dateIso,
      title: 'Evolução Idempotente',
      content: 'Conteúdo clínico idempotente testado contra PostgreSQL real.',
    };

    const [e1, e2] = await Promise.all([
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patient.id}/evolutions`,
        headers: buildHeaders(token, { 'idempotency-key': evoKey }),
        payload: evoPayload,
      }),
      app.inject({
        method: 'POST',
        url: `/api/panel/patients/${patient.id}/evolutions`,
        headers: buildHeaders(token, { 'idempotency-key': evoKey }),
        payload: evoPayload,
      }),
    ]);

    expect(e1.statusCode).toBe(201);
    expect(e2.statusCode).toBe(201);
    expect(e1.json().evolution.id).toBe(e2.json().evolution.id);

    const evoCount = await prisma.clinicalEvolution.count({
      where: { professionalId: prof.id, patientId: patient.id },
    });
    expect(evoCount).toBe(1);

    // 5b. Same Idempotency-Key with different payload -> 409 Conflict
    const eConflict = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patient.id}/evolutions`,
      headers: buildHeaders(token, { 'idempotency-key': evoKey }),
      payload: { ...evoPayload, title: 'Outro título divergente' },
    });
    expect(eConflict.statusCode).toBe(409);

    // 5c. Public booking replay with same Idempotency-Key -> same appointment ID, single DB row
    const pubKey = `pub-${randomUUID()}`;
    createdIdempotencyKeys.push(pubKey);
    const pubPayload = {
      date: dateIso,
      time: '08:00',
      name: 'Paciente Público Idemp',
      phone: '11988887777',
      modality: AppointmentModality.ONLINE,
      lgpdConsent: true,
    };

    const pub1 = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      headers: { 'idempotency-key': pubKey },
      payload: pubPayload,
      remoteAddress: '198.51.100.42',
    });
    expect(pub1.statusCode).toBe(201);

    const pub2 = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      headers: { 'idempotency-key': pubKey },
      payload: pubPayload,
      remoteAddress: '198.51.100.42',
    });
    expect(pub2.statusCode).toBe(201);
    expect(pub2.headers['idempotency-replayed']).toBe('true');
    expect(pub2.json().appointment.id).toBe(pub1.json().appointment.id);

    const pubCount = await prisma.appointment.count({
      where: { professionalId: prof.id },
    });
    expect(pubCount).toBe(1);
  });

  it('6) Onda 1B: série pula feriado municipal e BLOCK override, DELETE ?scope=future ordena lista de espera e removeFromWaitingList dá baixa', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Onda 1B',
      slugPrefix: 'int-w1b',
    });
    const seriesPatient = await createPatient(prof.id, 'Paciente Série 1B');
    const wlInPerson = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        phone: `55119${String(Math.floor(10000000 + Math.random() * 89999999))}`,
        name: 'Espera Presencial',
        preferredModality: AppointmentModality.IN_PERSON,
        waitingList: true,
        waitingListPreference: 'Terça manhã',
      },
    });
    const wlOnline = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        phone: `55119${String(Math.floor(10000000 + Math.random() * 89999999))}`,
        name: 'Espera Online',
        preferredModality: AppointmentModality.ONLINE,
        waitingList: true,
        waitingListPreference: 'Segunda tarde',
      },
    });

    // Pick 4 Mondays starting 5 weeks ahead
    const d1 = nextBusinessMondayIso(5);
    const d2 = DateTime.fromISO(d1, { zone: TIMEZONE }).plus({ days: 7 }).toISODate()!;
    const d3 = DateTime.fromISO(d1, { zone: TIMEZONE }).plus({ days: 14 }).toISODate()!;
    const d4 = DateTime.fromISO(d1, { zone: TIMEZONE }).plus({ days: 21 }).toISODate()!;

    // Municipal holiday on d2
    await prisma.professionalHoliday.create({
      data: {
        professionalId: prof.id,
        name: 'Feriado Municipal Teste',
        scope: 'municipal',
        uf: 'SP',
        cityName: 'São Paulo',
        date: d2,
        monthDay: d2.slice(5),
        isRecurringAnnual: false,
        isBlocked: true,
        isHidden: false,
        sourceKey: `int-mun-${randomUUID()}`,
      },
    });

    // Partial BLOCK override on d3 covering 14:00-14:50
    await prisma.availabilityOverride.create({
      data: {
        professionalId: prof.id,
        date: new Date(`${d3}T00:00:00.000Z`),
        type: 'BLOCK',
        startTime: '13:30',
        endTime: '15:30',
        reason: 'Reunião clínica',
      },
    });

    const seriesRes = await app.inject({
      method: 'POST',
      url: '/api/appointments/series',
      headers: buildHeaders(token),
      payload: {
        patientId: seriesPatient.id,
        startDate: d1,
        startTime: '14:00',
        durationMinutes: 50,
        frequency: 'weekly',
        modality: AppointmentModality.ONLINE,
        skipBlockedHolidays: true,
        skipConflicts: true,
        totalOccurrences: 4,
      },
    });
    expect(seriesRes.statusCode).toBe(201);
    const seriesBody = seriesRes.json();
    expect(seriesBody.createdCount).toBe(2);
    expect(seriesBody.appointments.map((a: { dateIso: string }) => a.dateIso)).toEqual([d1, d4]);
    expect(seriesBody.conflicts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ date: d2, type: 'HOLIDAY_BLOCKED' }),
        expect.objectContaining({ date: d3, type: 'BLOCK_OVERRIDE' }),
      ]),
    );

    const firstApptId = seriesBody.appointments[0].id as string;
    const cancelRes = await app.inject({
      method: 'DELETE',
      url: `/api/appointments/${firstApptId}?scope=future`,
      headers: buildHeaders(token),
    });
    expect(cancelRes.statusCode).toBe(200);
    const cancelBody = cancelRes.json();
    expect(cancelBody.cancelledCount).toBe(2);
    expect(cancelBody.waitingListSuggestions[0]?.id).toBe(wlOnline.id);
    expect(cancelBody.waitingListSuggestions[1]?.id).toBe(wlInPerson.id);

    const seriesInDb = await prisma.appointmentSeries.findUnique({
      where: { id: seriesBody.series.id },
    });
    expect(seriesInDb?.isActive).toBe(false);

    // Fit wlOnline into d1 and remove from waiting list automatically
    const fitRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: buildHeaders(token),
      payload: {
        patientId: wlOnline.id,
        date: d1,
        time: '14:00',
        durationMinutes: 50,
        modality: AppointmentModality.ONLINE,
        removeFromWaitingList: true,
      },
    });
    expect(fitRes.statusCode).toBe(201);

    const updatedWl = await prisma.patient.findUnique({ where: { id: wlOnline.id } });
    expect(updatedWl?.waitingList).toBe(false);
  });

  it('7) integration_outbox: falha transitória fica PENDING e dois workers concorrentes (FOR UPDATE SKIP LOCKED) processam exatamente uma vez', async () => {
    await prisma.integrationOutbox.deleteMany({
      where: { status: 'PENDING' },
    });
    const outboxA = new IntegrationOutboxService(prisma);
    const outboxB = new IntegrationOutboxService(prisma);

    let sendCount = 0;
    let shouldFail = true;

    const handler = async () => {
      if (shouldFail) {
        throw new Error('Resend HTTP 503');
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
      sendCount += 1;
    };

    outboxA.registerHandler('EMAIL_SEND', handler);
    outboxB.registerHandler('EMAIL_SEND', handler);

    const dedupeKey = `int-outbox-${randomUUID()}`;
    const firstAttempt = await outboxA.enqueueAndAttemptOnce({
      kind: 'EMAIL_SEND',
      action: 'integration_test_email',
      dedupeKey,
      payload: {
        to: 'paciente@vernapsi-test.local',
        subject: 'Teste Outbox Real',
        text: 'Corpo de teste',
      },
      maxAttempts: 4,
    });

    expect(firstAttempt.queued).toBe(true);
    expect(firstAttempt.succeeded).toBe(false);
    expect(firstAttempt.jobId).toBeTruthy();
    createdOutboxIds.push(firstAttempt.jobId!);

    const pendingRow = await prisma.integrationOutbox.findUnique({
      where: { id: firstAttempt.jobId! },
    });
    expect(pendingRow?.status).toBe('PENDING');
    expect(pendingRow?.attempts).toBe(1);

    // Move past backoff window and race two independent workers
    shouldFail = false;
    const futureNow = new Date(Date.now() + 5 * 60 * 1000);
    const [resA, resB] = await Promise.all([
      outboxA.processPendingOutboxBatch(10, futureNow),
      outboxB.processPendingOutboxBatch(10, futureNow),
    ]);

    expect(resA.claimed + resB.claimed).toBe(1);
    expect(resA.succeeded + resB.succeeded).toBe(1);
    expect(sendCount).toBe(1);

    const doneRow = await prisma.integrationOutbox.findUnique({
      where: { id: firstAttempt.jobId! },
    });
    expect(doneRow?.status).toBe('DONE');
    expect(doneRow?.lastError).toBeNull();
  });

  it('8) Onda 2A: nextSessionFocus é cifrado no PostgreSQL, decifrado no preSessionSummary com saldo acumulado e faltas 90d', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Briefing 2A',
      slugPrefix: 'int-briefing-2a',
      planTier: 'solo',
    });
    const patient = await createPatient(prof.id, 'Paciente Briefing Real');
    const nowDt = DateTime.now().setZone(TIMEZONE);

    // 1 past completed unpaid session
    const pastDone = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: patient.id,
        startsAt: nowDt.minus({ days: 7 }).set({ hour: 10, minute: 0 }).toUTC().toJSDate(),
        endsAt: nowDt.minus({ days: 7 }).set({ hour: 10, minute: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.COMPLETED,
        paymentStatus: 'PENDING',
        priceCents: 22000,
      },
    });

    // 1 recent NO_SHOW (within 90d, excused)
    await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: patient.id,
        startsAt: nowDt.minus({ days: 14 }).set({ hour: 10, minute: 0 }).toUTC().toJSDate(),
        endsAt: nowDt.minus({ days: 14 }).set({ hour: 10, minute: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.NO_SHOW,
        paymentStatus: 'PENDING',
        priceCents: 22000,
        absenceBillingMode: 'excused',
      },
    });

    // 1 upcoming confirmed unpaid session
    const upcoming = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: patient.id,
        startsAt: nowDt.plus({ days: 3 }).set({ hour: 14, minute: 0 }).toUTC().toJSDate(),
        endsAt: nowDt.plus({ days: 3 }).set({ hour: 14, minute: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
        paymentStatus: 'PENDING',
        priceCents: 25000,
      },
    });

    const secretFocus = 'RETOMAR-SEGREDO-2A-ANSIEDADE';
    const evoRes = await app.inject({
      method: 'POST',
      url: `/api/panel/patients/${patient.id}/evolutions`,
      headers: buildHeaders(token, { 'content-type': 'application/json' }),
      payload: {
        sessionDate: nowDt.minus({ days: 7 }).toISODate()!,
        appointmentId: pastDone.id,
        title: 'Evolução base',
        content: 'Conteúdo clínico sigiloso da sessão anterior.',
        nextSessionFocus: secretFocus,
      },
    });
    expect(evoRes.statusCode).toBe(201);
    const evoId = evoRes.json().evolution.id as string;

    // Raw DB row must NOT contain plaintext nextSessionFocus
    const rawRows = (await prisma.$queryRaw`
      SELECT next_session_focus_ciphertext
      FROM clinical_evolutions
      WHERE id = ${evoId}::uuid
    `) as Array<{ next_session_focus_ciphertext: string | null }>;
    expect(rawRows[0]?.next_session_focus_ciphertext).toBeTruthy();
    expect(rawRows[0]?.next_session_focus_ciphertext).not.toContain(secretFocus);

    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${upcoming.id}`,
      headers: buildHeaders(token),
    });
    expect(detailRes.statusCode).toBe(200);
    const summary = detailRes.json().preSessionSummary;
    expect(summary.continuity.nextSessionFocus).toBe(secretFocus);
    expect(summary.bond.completedSessionsCount).toBe(1);
    expect(summary.bond.recentNoShowsCount).toBe(1);
    expect(summary.bond.lastNoShowDate).toBe(nowDt.minus({ days: 14 }).toISODate());
    // 22000 (completed pending) + 25000 (confirmed pending) = 47000 (excused no-show excluded)
    expect(summary.financial.totalOpenCents).toBe(47000);
    expect(summary.financial.openItemsCount).toBe(2);

    // Real patient route serves panel HTML (not 404)
    const routeRes = await app.inject({
      method: 'GET',
      url: `/painel/pacientes/${patient.id}?aba=prontuario`,
      headers: buildHeaders(token),
    });
    expect(routeRes.statusCode).toBe(200);
    expect(routeRes.body).toContain('id="tab-patient-form"');
  });

  it('9) Onda 2B: edição em lote de série preserva preço PAID, atualiza appointment_series e faz rollback 409 em choque de sala', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Lote 2B',
      slugPrefix: 'int-batch-2b',
      planTier: 'shared_room',
    });
    const { prof: colleague } = await createAuthenticatedProfessional({
      name: 'Psi Colega 2B',
      slugPrefix: 'int-col-2b',
      planTier: 'shared_room',
    });

    const clinic = await prisma.clinic.create({
      data: {
        name: 'Clínica Lote 2B',
        slug: `clin-lote-2b-${randomBytes(3).toString('hex')}`,
        ownerProfessionalId: prof.id,
        turnaroundMinutes: 0,
      },
    });
    createdClinicIds.push(clinic.id);
    await prisma.subscription.create({
      data: {
        clinicId: clinic.id,
        planTier: 'shared_room',
        status: 'active',
        billingSource: 'manual',
      },
    });
    const room = await prisma.clinicRoom.create({
      data: { clinicId: clinic.id, name: 'Sala 2B', colorHex: '#134a31' },
    });
    await prisma.clinicMember.createMany({
      data: [
        { clinicId: clinic.id, professionalId: prof.id, role: 'owner', status: 'active', defaultRoomId: room.id },
        { clinicId: clinic.id, professionalId: colleague.id, role: 'psychologist', status: 'active', defaultRoomId: room.id },
      ],
    });

    const pat = await createPatient(prof.id, 'Paciente Lote 2B');
    const colPat = await createPatient(colleague.id, 'Paciente Colega 2B');
    const d1 = nextBusinessMondayIso(7);

    const seriesRes = await app.inject({
      method: 'POST',
      url: '/api/appointments/series',
      headers: buildHeaders(token),
      payload: {
        patientId: pat.id,
        startDate: d1,
        startTime: '15:00',
        durationMinutes: 50,
        frequency: 'weekly',
        modality: AppointmentModality.IN_PERSON,
        roomId: room.id,
        totalOccurrences: 3,
      },
    });
    expect(seriesRes.statusCode).toBe(201);
    const appts = seriesRes.json().appointments as Array<{ id: string; startsAt: string; endsAt: string }>;
    expect(appts).toHaveLength(3);

    // Initialize prices and mark 2nd occurrence as PAID
    await prisma.appointment.updateMany({
      where: { id: { in: appts.map((a) => a.id) } },
      data: { priceCents: 20000 },
    });
    await prisma.appointment.update({
      where: { id: appts[1]!.id },
      data: { paymentStatus: 'PAID', priceCents: 18500, paidAt: new Date() },
    });

    // Batch update price + modality to ONLINE (clears roomId, preserves PAID price)
    const batchRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appts[0]!.id}`,
      headers: buildHeaders(token),
      payload: {
        scope: 'FUTURE',
        modality: AppointmentModality.ONLINE,
        priceCents: 26000,
      },
    });
    expect(batchRes.statusCode).toBe(200);
    expect(batchRes.json().updatedCount).toBe(3);
    expect(batchRes.json().skippedPaidPriceCount).toBe(1);

    const afterBatch = await prisma.appointment.findMany({
      where: { id: { in: appts.map((a) => a.id) } },
      orderBy: { startsAt: 'asc' },
    });
    expect(afterBatch[0]!.priceCents).toBe(26000);
    expect(afterBatch[1]!.priceCents).toBe(18500); // PAID preserved
    expect(afterBatch[2]!.priceCents).toBe(26000);
    expect(afterBatch.every((a) => a.modality === AppointmentModality.ONLINE && a.roomId === null)).toBe(true);

    const seriesRow = await prisma.appointmentSeries.findUnique({
      where: { id: seriesRes.json().series.id },
    });
    expect(seriesRow?.priceCents).toBe(26000);
    expect(seriesRow?.modality).toBe('online');

    // Colleague occupies room during 3rd occurrence slot -> switching back to IN_PERSON must roll back ALL 3 with 409
    await prisma.appointment.create({
      data: {
        professionalId: colleague.id,
        patientId: colPat.id,
        roomId: room.id,
        clinicId: clinic.id,
        startsAt: new Date(appts[2]!.startsAt),
        endsAt: new Date(appts[2]!.endsAt),
        modality: AppointmentModality.IN_PERSON,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    const clashRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appts[0]!.id}`,
      headers: buildHeaders(token),
      payload: {
        scope: 'FUTURE',
        modality: AppointmentModality.IN_PERSON,
        roomId: room.id,
      },
    });
    expect(clashRes.statusCode).toBe(409);

    const afterRollback = await prisma.appointment.findMany({
      where: { id: { in: appts.map((a) => a.id) } },
      orderBy: { startsAt: 'asc' },
    });
    expect(afterRollback.every((a) => a.modality === AppointmentModality.ONLINE && a.roomId === null)).toBe(true);
  });

  it('10) Onda 2B: google-reconcile bloqueia apply_google em colisão (409) e keep_local enfileira GOOGLE_SYNC', async () => {
    const gcalApp = await buildApp({
      env: loadEnv({
        NODE_ENV: 'test',
        DATABASE_URL: TEST_DB_URL,
        APP_BASE_URL: TEST_ORIGIN,
        SESSION_SECRET: 'integration-test-session-secret-0123456789abcdef',
        TOKEN_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
        CLINICAL_DATA_ENCRYPTION_KEY:
          'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
        WHATSAPP_PROVIDER: 'disabled',
        EMAIL_PROVIDER: 'disabled',
        REMINDER_ENABLED: 'false',
        ADMIN_API_KEY: 'integration-test-admin-key-super-secret',
        GOOGLE_OAUTH_CLIENT_ID: 'int-test-client-id.apps.googleusercontent.com',
        GOOGLE_OAUTH_CLIENT_SECRET: 'int-test-client-secret',
      }),
      prisma,
    });
    try {
      const { prof, token } = await createAuthenticatedProfessional({
        name: 'Psi Google 2B',
        slugPrefix: 'int-gcal-2b',
        planTier: 'solo',
      });
      await prisma.professional.update({
        where: { id: prof.id },
        data: { googleCalendarConnected: true },
      });
      const pat = await createPatient(prof.id, 'Paciente GCal 2B');
      const baseDt = DateTime.fromISO(nextBusinessMondayIso(8), { zone: TIMEZONE }).set({ hour: 10, minute: 0 });

      const apptA = await prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          startsAt: baseDt.toUTC().toJSDate(),
          endsAt: baseDt.plus({ minutes: 50 }).toUTC().toJSDate(),
          modality: AppointmentModality.ONLINE,
          status: AppointmentStatus.CONFIRMED,
          googleEventId: 'gev-int-a',
          googleConflictType: 'EXTERNAL_MOVED',
          googleConflictStartsAt: baseDt.plus({ hours: 2 }).toUTC().toJSDate(),
          googleConflictEndsAt: baseDt.plus({ hours: 2, minutes: 50 }).toUTC().toJSDate(),
          googleConflictDetectedAt: new Date(),
        },
      });

      // Existing appointment occupies 12:00-12:50
      await prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          startsAt: baseDt.plus({ hours: 2 }).toUTC().toJSDate(),
          endsAt: baseDt.plus({ hours: 2, minutes: 50 }).toUTC().toJSDate(),
          modality: AppointmentModality.ONLINE,
          status: AppointmentStatus.CONFIRMED,
        },
      });

      const applyClash = await gcalApp.inject({
        method: 'POST',
        url: `/api/panel/appointments/${apptA.id}/google-reconcile`,
        headers: buildHeaders(token),
        payload: { action: 'apply_google' },
      });
      expect(applyClash.statusCode).toBe(409);

      const unchanged = await prisma.appointment.findUnique({ where: { id: apptA.id } });
      expect(unchanged?.googleConflictType).toBe('EXTERNAL_MOVED');
      expect(unchanged?.startsAt.getTime()).toBe(baseDt.toUTC().toJSDate().getTime());

      const keepRes = await gcalApp.inject({
        method: 'POST',
        url: `/api/panel/appointments/${apptA.id}/google-reconcile`,
        headers: buildHeaders(token),
        payload: { action: 'keep_local' },
      });
      expect(keepRes.statusCode).toBe(200);
      expect(keepRes.json().outcome).toBe('queued_sync');

      const cleared = await prisma.appointment.findUnique({ where: { id: apptA.id } });
      expect(cleared?.googleConflictType).toBeNull();
      expect(cleared?.googleSyncStatus).toBe('PENDING');

      const outboxRows = await prisma.integrationOutbox.findMany({
        where: {
          professionalId: prof.id,
          appointmentId: apptA.id,
          kind: 'GOOGLE_SYNC',
        },
      });
      expect(outboxRows.length).toBeGreaterThanOrEqual(1);
      expect(outboxRows[0]?.action).toBe('google_update');
    } finally {
      await gcalApp.close();
    }
  });

  it('11) Onda 3A: duas execuções concorrentes de ReminderService.runOnce geram apenas 1 log 24H e 1 job na outbox sem token puro', async () => {
    const { prof } = await createAuthenticatedProfessional({
      name: 'Psi Lembrete 3A',
      slugPrefix: 'int-rem-3a',
    });
    const pat = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        name: 'Paciente Lembrete 3A',
        phone: `55119${String(Math.floor(10000000 + Math.random() * 89999999))}`,
        email: `rem3a-${randomUUID()}@vernapsi-test.local`,
        sendReminders: true,
      },
    });
    const now = new Date();
    const startsAt = new Date(now.getTime() + 12 * 3600_000);
    const endsAt = new Date(startsAt.getTime() + 50 * 60_000);
    const appt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        startsAt,
        endsAt,
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    const outbox = new IntegrationOutboxService(prisma);
    const sentEmails: string[] = [];
    const mockEmailProvider: any = {
      name: 'resend',
      sendEmail: async (mail: { to: string }) => {
        sentEmails.push(mail.to);
        return { sent: true, messageId: 'int-resend-3a' };
      },
    };
    const service = new ReminderService(
      prisma,
      { sendText: async () => undefined } as any,
      {
        outbox,
        emailProvider: mockEmailProvider,
        appBaseUrl: TEST_ORIGIN,
        enableEmail: true,
        enableWhatsapp: false,
      },
    );
    outbox.registerHandler('EMAIL_SEND', async (job) => {
      if (job.action === 'APPOINTMENT_REMINDER_EMAIL') {
        await service.processReminderEmailOutboxJob(job);
      }
    });

    await Promise.all([service.runOnce({ now }), service.runOnce({ now })]);

    const logs = await prisma.appointmentReminderLog.findMany({
      where: { appointmentId: appt.id, channel: 'EMAIL', windowKey: '24H' },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0]?.status).toBe('SENT');

    const jobs = await prisma.integrationOutbox.findMany({
      where: { appointmentId: appt.id, action: 'APPOINTMENT_REMINDER_EMAIL' },
    });
    expect(jobs).toHaveLength(1);
    const payload = jobs[0]?.payload as Record<string, unknown>;
    expect(payload.rawToken).toBeUndefined();
    expect(payload.actionToken).toBeUndefined();
    expect(sentEmails).toHaveLength(1);
  });

  it('12) Onda 3A: remarcação via /consulta/:token colidindo com outro agendamento retorna 409 sem corromper o horário original', async () => {
    const { prof } = await createAuthenticatedProfessional({
      name: 'Psi SelfService 3A',
      slugPrefix: 'int-ss-3a',
    });
    const pat = await createPatient(prof.id, 'Paciente SelfService 3A');
    const baseDt = DateTime.fromISO(nextBusinessMondayIso(9), { zone: TIMEZONE }).set({ hour: 10, minute: 0 });
    const origStart = baseDt.toUTC().toJSDate();
    const origEnd = baseDt.plus({ minutes: 50 }).toUTC().toJSDate();

    const apptA = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        startsAt: origStart,
        endsAt: origEnd,
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });
    // Existing conflict at 14:00
    await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        startsAt: baseDt.set({ hour: 14, minute: 0 }).toUTC().toJSDate(),
        endsAt: baseDt.set({ hour: 14, minute: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    const rawToken = `int-ss-${randomBytes(16).toString('hex')}`;
    await prisma.appointmentActionToken.create({
      data: {
        appointmentId: apptA.id,
        tokenHash: hashAppointmentActionToken(rawToken),
        expiresAt: origEnd,
      },
    });

    const res = await app.inject({
      method: 'POST',
      url: `/api/public/appointments/action/${rawToken}/reschedule`,
      headers: { origin: TEST_ORIGIN },
      payload: {
        date: baseDt.toISODate()!,
        time: '14:00',
      },
    });
    expect(res.statusCode).toBe(409);

    const unchanged = await prisma.appointment.findUnique({ where: { id: apptA.id } });
    expect(unchanged?.startsAt.getTime()).toBe(origStart.getTime());
    expect(unchanged?.endsAt.getTime()).toBe(origEnd.getTime());
  });

  it('13) Onda 3B: dois COMPLETED simultâneos disputando o último crédito de pacote usam FOR UPDATE sem lost update nem saldo negativo', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Pacote Concorrente 3B',
      slugPrefix: 'int-pkg-conc-3b',
    });
    const pat = await createPatient(prof.id, 'Paciente Pacote Concorrente');
    const pkg = await prisma.patientPackage.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        name: 'Pacote Último Crédito',
        totalSessions: 4,
        usedSessions: 3,
        replacementCredits: 0,
        totalPriceCents: 60000,
        paymentStatus: 'PAID',
        paymentMethod: 'PIX',
        status: 'ACTIVE',
      },
    });

    const baseDt = DateTime.fromISO(nextBusinessMondayIso(10), { zone: TIMEZONE }).set({ hour: 10, minute: 0 });
    const appt1 = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        patientPackageId: pkg.id,
        startsAt: baseDt.toUTC().toJSDate(),
        endsAt: baseDt.plus({ minutes: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });
    const appt2 = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        patientPackageId: pkg.id,
        startsAt: baseDt.plus({ hours: 2 }).toUTC().toJSDate(),
        endsAt: baseDt.plus({ hours: 2, minutes: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    const [r1, r2] = await Promise.all([
      app.inject({
        method: 'PATCH',
        url: `/api/panel/appointments/${appt1.id}/status`,
        headers: buildHeaders(token),
        payload: { status: AppointmentStatus.COMPLETED },
      }),
      app.inject({
        method: 'PATCH',
        url: `/api/panel/appointments/${appt2.id}/status`,
        headers: buildHeaders(token),
        payload: { status: AppointmentStatus.COMPLETED },
      }),
    ]);

    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);

    const updatedPkg = await prisma.patientPackage.findUnique({ where: { id: pkg.id } });
    expect(updatedPkg?.usedSessions).toBe(4);
    expect(updatedPkg?.usedSessions).toBeLessThanOrEqual(updatedPkg?.totalSessions ?? 0);
    expect(updatedPkg?.status).toBe('COMPLETED');

    const consumeEvents = await prisma.patientPackageEvent.count({
      where: { packageId: pkg.id, eventType: 'consume' },
    });
    expect(consumeEvents).toBe(1);
  });

  it('14) Onda 3B: COMPLETED -> CONFIRMED estorna crédito/reabre pacote e NO_SHOW isenta -> COMPLETED revoga reposição e consome sessão', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Pacote Estorno 3B',
      slugPrefix: 'int-pkg-rev-3b',
    });
    const pat = await createPatient(prof.id, 'Paciente Pacote Estorno');
    const futureValidUntil = DateTime.now().setZone(TIMEZONE).plus({ days: 30 }).startOf('day').toUTC().toJSDate();
    const pkg = await prisma.patientPackage.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        name: 'Pacote Estorno 4x',
        totalSessions: 4,
        usedSessions: 3,
        replacementCredits: 0,
        totalPriceCents: 60000,
        paymentStatus: 'PAID',
        paymentMethod: 'PIX',
        status: 'ACTIVE',
        validUntil: futureValidUntil,
      },
    });

    const baseDt = DateTime.fromISO(nextBusinessMondayIso(11), { zone: TIMEZONE }).set({ hour: 11, minute: 0 });
    const appt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        patientPackageId: pkg.id,
        startsAt: baseDt.toUTC().toJSDate(),
        endsAt: baseDt.plus({ minutes: 50 }).toUTC().toJSDate(),
        modality: AppointmentModality.ONLINE,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    // 1. Complete -> 4/4 COMPLETED
    const doneRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appt.id}/status`,
      headers: buildHeaders(token),
      payload: { status: AppointmentStatus.COMPLETED },
    });
    expect(doneRes.statusCode).toBe(200);
    let pkgRow = await prisma.patientPackage.findUnique({ where: { id: pkg.id } });
    expect(pkgRow?.usedSessions).toBe(4);
    expect(pkgRow?.status).toBe('COMPLETED');

    // 2. Revert COMPLETED -> CONFIRMED -> refunds to 3/4 ACTIVE
    const backRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appt.id}/status`,
      headers: buildHeaders(token),
      payload: { status: AppointmentStatus.CONFIRMED },
    });
    expect(backRes.statusCode, `backRes body: ${backRes.body}`).toBe(200);
    pkgRow = await prisma.patientPackage.findUnique({ where: { id: pkg.id } });
    expect(pkgRow?.usedSessions).toBe(3);
    expect(pkgRow?.status).toBe('ACTIVE');

    // 3. Excused NO_SHOW -> grants 1 replacement credit
    const nsRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appt.id}/status`,
      headers: buildHeaders(token),
      payload: { status: AppointmentStatus.NO_SHOW, chargeNoShow: false },
    });
    expect(nsRes.statusCode).toBe(200);
    pkgRow = await prisma.patientPackage.findUnique({ where: { id: pkg.id } });
    expect(pkgRow?.replacementCredits).toBe(1);
    expect(pkgRow?.usedSessions).toBe(3);

    // 4. Transition NO_SHOW (excused) -> COMPLETED -> revokes replacement credit & consumes session (4/4)
    const done2Res = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${appt.id}/status`,
      headers: buildHeaders(token),
      payload: { status: AppointmentStatus.COMPLETED },
    });
    expect(done2Res.statusCode).toBe(200);
    pkgRow = await prisma.patientPackage.findUnique({ where: { id: pkg.id } });
    expect(pkgRow?.replacementCredits).toBe(0);
    expect(pkgRow?.usedSessions).toBe(4);
    expect(pkgRow?.status).toBe('COMPLETED');

    const revokeCount = await prisma.patientPackageEvent.count({
      where: { packageId: pkg.id, appointmentId: appt.id, eventType: 'credit_revoke' },
    });
    expect(revokeCount).toBe(1);
  });

  it('15) agendamento público PENDING não cria Patient, aprovação revisada cria com needsReview=false, link_existing preserva contato e auto-confirm marca needsReview=true', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Psi Review Público',
      slugPrefix: 'int-pub-rev',
      requireBookingApproval: true,
    });
    const dateIso = nextBusinessMondayIso(2);
    const weekday = DateTime.fromISO(dateIso, { zone: TIMEZONE }).weekday;
    await prisma.availabilityRule.create({
      data: {
        professionalId: prof.id,
        dayOfWeek: weekday,
        startTime: '08:00',
        endTime: '18:00',
        isActive: true,
      },
    });

    const existing = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        name: 'Paciente Existente Original',
        phone: '5511987654321',
        email: 'original@vernapsi-test.local',
      },
    });

    // Fetch real generated slots (50min duration, 0 buffer)
    const slotsRes = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${prof.slug}/slots?date=${dateIso}`,
    });
    expect(slotsRes.statusCode).toBe(200);
    const availableSlots = slotsRes.json().slots as Array<{ time: string }>;
    expect(availableSlots.length).toBeGreaterThanOrEqual(4);
    const [slot0, slot1, slot2, slot3] = availableSlots;

    // 1. Public PENDING matching existing phone -> patientId is NULL, existing patient untouched
    const pendMatchRes = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: dateIso,
        time: slot0!.time,
        name: 'Nome Alterado Publico',
        phone: '11987654321',
        email: 'novo@vernapsi-test.local',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(pendMatchRes.statusCode).toBe(201);
    const pendMatchId = pendMatchRes.json().appointment.id as string;

    const rawPendMatch = await prisma.appointment.findUnique({ where: { id: pendMatchId } });
    expect(rawPendMatch?.patientId).toBeNull();
    expect(rawPendMatch?.requesterName).toBe('Nome Alterado Publico');

    const existingAfterPend = await prisma.patient.findUnique({ where: { id: existing.id } });
    expect(existingAfterPend?.name).toBe('Paciente Existente Original');
    expect(existingAfterPend?.email).toBe('original@vernapsi-test.local');

    // Check possiblePatientMatches returned by GET /api/panel/booking-requests
    const reqListRes = await app.inject({
      method: 'GET',
      url: '/api/panel/booking-requests',
      headers: buildHeaders(token),
    });
    expect(reqListRes.statusCode).toBe(200);
    const reqRow = reqListRes.json().requests.find((r: any) => r.id === pendMatchId);
    expect(reqRow?.possiblePatientMatches).toHaveLength(1);
    expect(reqRow?.possiblePatientMatches[0]?.id).toBe(existing.id);

    // 2. Approve link_existing without overwriting contact
    const linkRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${pendMatchId}/approve`,
      headers: buildHeaders(token),
      payload: {
        mode: 'link_existing',
        existingPatientId: existing.id,
        updateExistingContact: false,
      },
    });
    expect(linkRes.statusCode).toBe(200);
    expect(linkRes.json().appointment.patient.id).toBe(existing.id);
    const existingAfterLink = await prisma.patient.findUnique({ where: { id: existing.id } });
    expect(existingAfterLink?.email).toBe('original@vernapsi-test.local');

    // 3. Reject unlinked PENDING leaves patients count intact
    const pendRejectRes = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: dateIso,
        time: slot1!.time,
        name: 'Solicitante Recusado',
        phone: '11912340000',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(pendRejectRes.statusCode).toBe(201);
    const countBeforeReject = await prisma.patient.count({ where: { professionalId: prof.id } });
    const rejRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${pendRejectRes.json().appointment.id}/reject`,
      headers: buildHeaders(token),
      payload: { reason: 'Indisponível' },
    });
    expect(rejRes.statusCode).toBe(200);
    expect(await prisma.patient.count({ where: { professionalId: prof.id } })).toBe(countBeforeReject);

    // 4. Approve create_patient with edited name -> needsReview=false
    const pendCreateRes = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: dateIso,
        time: slot2!.time,
        name: 'maria errada',
        phone: '11911119999',
        email: 'maria@vernapsi-test.local',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(pendCreateRes.statusCode).toBe(201);
    const approveCreateRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${pendCreateRes.json().appointment.id}/approve`,
      headers: buildHeaders(token),
      payload: {
        mode: 'create_patient',
        patientName: 'Maria Revisada',
        patientPhone: '11911119999',
        patientEmail: 'maria.revisada@vernapsi-test.local',
        markReviewed: true,
      },
    });
    expect(approveCreateRes.statusCode).toBe(200);
    const newPatId = approveCreateRes.json().appointment.patient.id as string;
    const newPat = await prisma.patient.findUnique({ where: { id: newPatId } });
    expect(newPat?.name).toBe('Maria Revisada');
    expect(newPat?.needsReview).toBe(false);

    // 5. Auto-confirm booking creates patient with needsReview=true and filter finds it, PATCH clears it
    await prisma.professional.update({
      where: { id: prof.id },
      data: { requireBookingApproval: false },
    });
    const autoRes = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${prof.slug}/appointments`,
      payload: {
        date: dateIso,
        time: slot3!.time,
        name: 'Auto Confirmada',
        phone: '11922228888',
        modality: 'ONLINE',
        lgpdConsent: true,
      },
    });
    expect(autoRes.statusCode).toBe(201);
    const reviewListRes = await app.inject({
      method: 'GET',
      url: '/api/panel/patients?needsReview=true',
      headers: buildHeaders(token),
    });
    expect(reviewListRes.statusCode).toBe(200);
    const autoPat = reviewListRes.json().patients.find((p: any) => p.name === 'Auto Confirmada');
    expect(autoPat?.needsReview).toBe(true);

    const markOkRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/patients/${autoPat.id}`,
      headers: buildHeaders(token),
      payload: { needsReview: false },
    });
    expect(markOkRes.statusCode).toBe(200);
    expect(markOkRes.json().patient.needsReview).toBe(false);
  });

  it('Scenario 16 (Real PG): Finance excludes PENDING, blocks Sem valor Pix/receipt, quick price updates & blocks PACKAGE, and Pedidos history works', async () => {
    const { prof: professional, token } = await createAuthenticatedProfessional({
      name: 'Dra UX Fin PG',
      slugPrefix: 'ux-fin-pg',
    });

    await prisma.professional.update({
      where: { id: professional.id },
      data: {
        requireBookingApproval: true,
        defaultSessionPriceCents: null,
        pixKey: 'ux-fin@vernapsi.com.br',
        pixKeyType: 'EMAIL',
        pixRecipientName: 'Dra UX Fin',
        pixRecipientCity: 'SAO PAULO',
      },
    });

    const pat = await prisma.patient.create({
      data: {
        professionalId: professional.id,
        name: 'Paciente Fin PG',
        phone: '11911112222',
        email: 'pat-fin-pg@example.com',
      },
    });

    const nowDt = DateTime.now().setZone(professional.timezone);
    const monthIso = nowDt.toFormat('yyyy-MM');
    const slotBase = nowDt.startOf('hour').minus({ hours: 2 });

    // 1. Completed Sem valor session (priceCents: null)
    const noPriceAppt = await prisma.appointment.create({
      data: {
        professionalId: professional.id,
        patientId: pat.id,
        startsAt: slotBase.toJSDate(),
        endsAt: slotBase.plus({ minutes: 50 }).toJSDate(),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        priceCents: null,
        paymentStatus: 'PENDING',
      },
    });

    // 2. PENDING public booking request in same month
    const pendingReq = await prisma.appointment.create({
      data: {
        professionalId: professional.id,
        patientId: null,
        requesterName: 'Pedido Pendente PG',
        requesterPhone: '11933334444',
        requesterEmail: 'pedido-pg@example.com',
        requesterNotes: 'Prefiro online',
        startsAt: nowDt.plus({ days: 2 }).set({ hour: 10, minute: 0, second: 0, millisecond: 0 }).toJSDate(),
        endsAt: nowDt.plus({ days: 2 }).set({ hour: 10, minute: 50, second: 0, millisecond: 0 }).toJSDate(),
        status: AppointmentStatus.PENDING,
        modality: AppointmentModality.ONLINE,
        priceCents: null,
        paymentStatus: 'PENDING',
      },
    });

    // 3. Package-covered session
    const pkg = await prisma.patientPackage.create({
      data: {
        professionalId: professional.id,
        patientId: pat.id,
        name: 'Pacote PG 4x',
        totalSessions: 4,
        usedSessions: 1,
        totalPriceCents: 60000,
        paymentStatus: 'PAID',
        paidAt: nowDt.toJSDate(),
      },
    });
    const pkgAppt = await prisma.appointment.create({
      data: {
        professionalId: professional.id,
        patientId: pat.id,
        patientPackageId: pkg.id,
        startsAt: slotBase.minus({ hours: 2 }).toJSDate(),
        endsAt: slotBase.minus({ hours: 1, minutes: 10 }).toJSDate(),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        priceCents: 0,
        paymentStatus: 'PAID',
        paymentMethod: 'PACKAGE',
        paidAt: nowDt.toJSDate(),
      },
    });

    // Finance must exclude PENDING and not mark Sem valor as overdue
    const finRes = await app.inject({
      method: 'GET',
      url: `/api/panel/finance?month=${monthIso}&paymentStatus=ALL`,
      headers: buildHeaders(token),
    });
    expect(finRes.statusCode).toBe(200);
    const finItems = finRes.json().items as Array<any>;
    expect(finItems.some((i) => i.id === pendingReq.id)).toBe(false);
    const noPriceRow = finItems.find((i) => i.id === noPriceAppt.id);
    expect(noPriceRow).toBeDefined();
    expect(noPriceRow.isOverdue).toBe(false);

    // Pix blocked for Sem valor
    const pixFail = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${noPriceAppt.id}/pix`,
      headers: buildHeaders(token),
    });
    expect(pixFail.statusCode).toBe(400);

    // Quick price edit blocked on PACKAGE session (409)
    const pkgPriceFail = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${pkgAppt.id}/price`,
      headers: buildHeaders(token),
      payload: { priceCents: 15000 },
    });
    expect(pkgPriceFail.statusCode).toBe(409);

    // Quick price edit succeeds on Sem valor session and unlocks Pix + Paid + Receipt
    const setPriceRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${noPriceAppt.id}/price`,
      headers: buildHeaders(token),
      payload: { priceCents: 18500 },
    });
    expect(setPriceRes.statusCode).toBe(200);
    expect(setPriceRes.json().appointment.priceCents).toBe(18500);

    const pixOk = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${noPriceAppt.id}/pix`,
      headers: buildHeaders(token),
    });
    expect(pixOk.statusCode).toBe(200);

    const payOk = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${noPriceAppt.id}/pay`,
      headers: buildHeaders(token),
      payload: { paymentMethod: 'PIX' },
    });
    expect(payOk.statusCode).toBe(200);

    const receiptOk = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${noPriceAppt.id}/receipt`,
      headers: buildHeaders(token),
    });
    expect(receiptOk.statusCode).toBe(200);
    expect(receiptOk.json().amountCents).toBe(18500);

    // Approve pending request with explicit priceCents and verify Pedidos history
    const approveRes = await app.inject({
      method: 'POST',
      url: `/api/panel/appointments/${pendingReq.id}/approve`,
      headers: buildHeaders(token),
      payload: {
        mode: 'create_patient',
        patientName: 'Pedido Aprovado PG',
        patientPhone: '11933334444',
        patientEmail: 'pedido-pg@example.com',
        priceCents: 22000,
      },
    });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.json().appointment.priceCents).toBe(22000);

    const historyRes = await app.inject({
      method: 'GET',
      url: '/api/panel/booking-requests?view=history',
      headers: buildHeaders(token),
    });
    expect(historyRes.statusCode).toBe(200);
    const histItem = historyRes.json().requests.find((r: any) => r.id === pendingReq.id);
    expect(histItem).toBeDefined();
    expect(histItem.decision).toBe('APPROVED');
    expect(histItem.requester.email).toBe('pedido-pg@example.com');
  });

  it('17) Precificação e Reajustes (PG real): salva perfil, agenda reajuste futuro preservando sessões PAID e PACKAGE, atualiza apenas futuras em aberto, marca aviso e expõe histórico na ficha do paciente', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Dra Precificacao PG',
      slugPrefix: 'int-pricing-v51',
    });
    await prisma.professional.update({
      where: { id: prof.id },
      data: { defaultSessionPriceCents: 15000 },
    });
    const pat = await createPatient(prof.id, 'Paciente Reajuste PG');
    await prisma.patient.update({
      where: { id: pat.id },
      data: { customSessionPriceCents: 15000, sessionFeeCents: 15000 },
    });

    // Save pricing profile via API
    const saveProfileRes = await app.inject({
      method: 'PUT',
      url: '/api/panel/finance/pricing-profile',
      headers: buildHeaders(token),
      payload: {
        fixedCostsCents: 210000,
        desiredNetIncomeCents: 650000,
        taxRateBps: 1500,
        weeklyClinicalHours: 24,
        sessionDurationMinutes: 50,
        nonClinicalMinutesPerSession: 15,
        workingMonthsPerYear: 11,
        targetPaidMonthsPerYear: 13,
        regionCode: 'SP_INT',
        regionLabel: 'Catanduva / Interior SP',
        localAvgSalaryCents: 335000,
        roundingStepCents: 500,
      },
    });
    expect(saveProfileRes.statusCode).toBe(200);
    expect(saveProfileRes.json().profile.regionCode).toBe('SP_INT');
    expect(saveProfileRes.json().evaluation.pillarD.recommendedPriceCents).toBeGreaterThan(0);

    // Create 1 active package and 4 future sessions on/after effectiveFrom (35 days ahead)
    const effectiveDt = DateTime.now().setZone('America/Sao_Paulo').plus({ days: 35 }).startOf('day');
    const effectiveIso = effectiveDt.toISODate()!;
    const pkg = await prisma.patientPackage.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        name: 'Pacote Mensal PG',
        totalSessions: 4,
        usedSessions: 0,
        totalPriceCents: 52000,
        paymentStatus: 'PAID',
        status: 'ACTIVE',
      },
    });

    const mkSlot = (dayOffset: number, hour: number) => {
      const s = effectiveDt.plus({ days: dayOffset }).set({ hour, minute: 0 });
      return { startsAt: s.toJSDate(), endsAt: s.plus({ minutes: 50 }).toJSDate() };
    };

    const paidAppt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        ...mkSlot(1, 9),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        priceCents: 15000,
        paymentStatus: 'PAID',
        paidAt: new Date(),
      },
    });
    const pkgAppt = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        patientPackageId: pkg.id,
        ...mkSlot(2, 10),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        priceCents: 13000,
        paymentStatus: 'PENDING',
      },
    });
    const openAppt1 = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        ...mkSlot(3, 11),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        priceCents: 15000,
        paymentStatus: 'PENDING',
      },
    });
    const openAppt2 = await prisma.appointment.create({
      data: {
        professionalId: prof.id,
        patientId: pat.id,
        ...mkSlot(4, 14),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        priceCents: 15000,
        paymentStatus: 'PENDING',
      },
    });

    // Schedule future adjustment with updateFutureUnpaidAppointments = true
    const adjRes = await app.inject({
      method: 'POST',
      url: '/api/panel/finance/pricing/adjustments',
      headers: buildHeaders(token),
      payload: {
        effectiveFrom: effectiveIso,
        basis: 'INFLATION',
        basisNote: 'Revisao anual 12m',
        updateFutureUnpaidAppointments: true,
        items: [{ patientId: pat.id, newPriceCents: 19500 }],
      },
    });
    expect(adjRes.statusCode).toBe(201);
    const adjBody = adjRes.json();
    expect(adjBody.summary.status).toBe('SCHEDULED');
    expect(adjBody.summary.updatedAppointmentsCount).toBe(2);
    expect(adjBody.summary.skippedPaidCount).toBe(1);
    expect(adjBody.summary.skippedPackageCount).toBe(1);
    const logId = adjBody.logs[0].id as string;

    // Verify PAID and PACKAGE untouched; only openAppt1 & openAppt2 updated to 19500
    const apptsAfter = await prisma.appointment.findMany({
      where: { id: { in: [paidAppt.id, pkgAppt.id, openAppt1.id, openAppt2.id] } },
    });
    const byId = new Map(apptsAfter.map((a) => [a.id, a]));
    expect(byId.get(paidAppt.id)?.priceCents).toBe(15000);
    expect(byId.get(pkgAppt.id)?.priceCents).toBe(13000);
    expect(byId.get(openAppt1.id)?.priceCents).toBe(19500);
    expect(byId.get(openAppt2.id)?.priceCents).toBe(19500);

    // Patient current price stays 15000 until effectiveFrom; scheduledFeeCents synced to 19500
    const patAfter = await prisma.patient.findUnique({ where: { id: pat.id } });
    expect(patAfter?.customSessionPriceCents).toBe(15000);
    expect(patAfter?.scheduledFeeCents).toBe(19500);

    // Mark notified
    const notifyRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/finance/pricing/adjustments/${logId}`,
      headers: buildHeaders(token),
      payload: { action: 'mark_notified' },
    });
    expect(notifyRes.statusCode).toBe(200);
    expect(notifyRes.json().log.status).toBe('NOTIFIED');
    expect(notifyRes.json().log.notifiedAt).toBeTruthy();

    // Patient detail exposes priceHistory with scheduled NOTIFIED log
    const detailRes = await app.inject({
      method: 'GET',
      url: `/api/panel/patients/${pat.id}`,
      headers: buildHeaders(token),
    });
    expect(detailRes.statusCode).toBe(200);
    const detail = detailRes.json();
    expect(detail.priceHistory).toBeTruthy();
    expect(detail.priceHistory.scheduledAdjustment?.status).toBe('NOTIFIED');
    expect(detail.priceHistory.scheduledAdjustment?.newPriceCents).toBe(19500);
    expect(detail.priceHistory.logs.length).toBeGreaterThanOrEqual(1);
  });

  it('Cenário 18: emissão concorrente de recibos gera sequências únicas sem colisão + batch-pay consolidado + Receita Saúde persistido', async () => {
    const { prof, token } = await createAuthenticatedProfessional({
      name: 'Dra. Recibos Concorrentes',
      slugPrefix: 'recibos-pg',
    });
    const pat = await prisma.patient.create({
      data: {
        professionalId: prof.id,
        name: 'Paciente Recibos PG',
        phone: '5511997766554',
        email: 'pac.recibos@example.com',
        cpf: '52998224725',
      },
    });

    const mkSlot = (dayOffset: number, hour: number) => {
      const d = new Date(Date.now() + dayOffset * 86_400_000);
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      const startsAt = new Date(`${y}-${m}-${day}T${String(hour).padStart(2, '0')}:00:00.000Z`);
      return { startsAt, endsAt: new Date(startsAt.getTime() + 50 * 60_000) };
    };

    const [a1, a2, a3, a4] = await Promise.all([
      prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          ...mkSlot(5, 10),
          status: AppointmentStatus.COMPLETED,
          modality: AppointmentModality.ONLINE,
          priceCents: 20000,
          paymentStatus: 'PAID',
          paymentMethod: 'PIX',
          paidAt: new Date(),
        },
      }),
      prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          ...mkSlot(6, 10),
          status: AppointmentStatus.COMPLETED,
          modality: AppointmentModality.ONLINE,
          priceCents: 20000,
          paymentStatus: 'PAID',
          paymentMethod: 'PIX',
          paidAt: new Date(),
        },
      }),
      prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          ...mkSlot(7, 10),
          status: AppointmentStatus.COMPLETED,
          modality: AppointmentModality.ONLINE,
          priceCents: 21000,
          paymentStatus: 'PENDING',
        },
      }),
      prisma.appointment.create({
        data: {
          professionalId: prof.id,
          patientId: pat.id,
          ...mkSlot(8, 10),
          status: AppointmentStatus.CONFIRMED,
          modality: AppointmentModality.ONLINE,
          priceCents: 21000,
          paymentStatus: 'PENDING',
        },
      }),
    ]);

    // 1. Concurrent receipt issuance for 2 distinct sessions -> distinct sequential numbers without unique key error
    const [r1, r2] = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/panel/appointments/${a1.id}/receipt`,
        headers: buildHeaders(token),
      }),
      app.inject({
        method: 'GET',
        url: `/api/panel/appointments/${a2.id}/receipt`,
        headers: buildHeaders(token),
      }),
    ]);
    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    const num1 = r1.json().receipt.receiptNumber as string;
    const num2 = r2.json().receipt.receiptNumber as string;
    expect(num1).not.toBe(num2);
    const sortedNums = [num1, num2].sort();
    expect(sortedNums[0]).toMatch(/^REC-\d{4}-0001$/);
    expect(sortedNums[1]).toMatch(/^REC-\d{4}-0002$/);

    // 2. batch-pay marks a3 & a4 PAID and creates 1 MONTHLY_CONSOLIDATED receipt (#0003)
    const batchRes = await app.inject({
      method: 'POST',
      url: `/api/panel/finance/patients/${pat.id}/batch-pay`,
      headers: buildHeaders(token),
      payload: {
        appointmentIds: [a3.id, a4.id],
        paymentMethod: 'TRANSFER',
        issueConsolidatedReceipt: true,
        sendReceiptEmail: false,
      },
    });
    expect(batchRes.statusCode).toBe(200);
    const batchBody = batchRes.json();
    expect(batchBody.paidCount).toBe(2);
    expect(batchBody.totalCents).toBe(42000);
    expect(batchBody.receipt.kind).toBe('MONTHLY_CONSOLIDATED');
    expect(batchBody.receipt.receiptNumber).toMatch(/^REC-\d{4}-0003$/);

    const dbAppts = await prisma.appointment.findMany({
      where: { id: { in: [a3.id, a4.id] } },
    });
    expect(dbAppts.every((a) => a.paymentStatus === 'PAID' && a.paymentMethod === 'TRANSFER')).toBe(true);

    // 3. Receita Saúde mark persists receita_saude_reported_at in PostgreSQL
    const rsRes = await app.inject({
      method: 'PATCH',
      url: '/api/panel/finance/receita-saude/mark',
      headers: buildHeaders(token),
      payload: { targetType: 'appointment', targetId: a3.id, reported: true },
    });
    expect(rsRes.statusCode).toBe(200);
    expect(rsRes.json().reported).toBe(true);
    const a3Db = await prisma.appointment.findUnique({ where: { id: a3.id } });
    expect(a3Db?.receitaSaudeReportedAt).toBeInstanceOf(Date);
  });
});
