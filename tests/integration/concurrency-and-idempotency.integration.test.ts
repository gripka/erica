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
});
