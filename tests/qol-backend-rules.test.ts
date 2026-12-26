import {
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  encryptClinicalText,
  resolveClinicalEncryptionKeys,
  signToken,
} from '../src/lib/crypto';
import { dateOnlyIsoToUtcDate } from '../src/lib/date';
import { calculateSlotsForDate } from '../src/modules/scheduling/slot-calculator';
import {
  computeBrazilNationalHolidaysFallback,
  HolidaysService,
} from '../src/services/holidays.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');
const TEST_CLINICAL_KEY = randomBytes(32).toString('hex');

function makeEnv() {
  return loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
    ADMIN_API_KEY: 'test-admin-key-1234',
    WHATSAPP_PROVIDER: 'disabled',
    CALENDAR_PROVIDER: 'local',
    APP_BASE_URL: 'http://127.0.0.1:3010',
    SESSION_SECRET: TEST_SESSION_SECRET,
    TOKEN_ENCRYPTION_KEY: TEST_TOKEN_KEY,
    CLINICAL_DATA_ENCRYPTION_KEY: TEST_CLINICAL_KEY,
  });
}

function makeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Dra. Helena Martins',
    slug: 'prof-a',
    email: 'helena@exemplo.com',
    googleSub: 'sub-a',
    avatarUrl: null,
    crp: '06/12345',
    whatsappInstance: null,
    phone: '5511999990001',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 0,
    minAdvanceHours: 0,
    bookingWindowDays: 400,
    bookingOpenUntil: null,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: 'Av. Paulista, 100',
    defaultSessionPriceCents: 18000,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
    isBookingOpen: true,
    requireBookingApproval: false,
    calendarProvider: 'LOCAL',
    googleCalendarId: 'primary',
    googleCalendarConnected: false,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    autoCreateGoogleMeet: false,
    isActive: true,
    role: 'professional',
    accountStatus: 'active',
    approvedAt: null,
    approvedBy: null,
    displayName: null,
    headline: null,
    bio: null,
    publicEmail: null,
    avatarMode: 'initials',
    avatarVersion: 0,
    profileCustomized: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Backend QoL Rules (Buffer, Recurring Holiday Skip, Pre-Session Summary, Waiting List)', () => {
  it('applies buffer_minutes after booked sessions in both public slots and internal slots-preview', async () => {
    let nextTuesday = DateTime.now()
      .setZone('America/Sao_Paulo')
      .startOf('day')
      .plus({ days: 7 });
    while (
      computeBrazilNationalHolidaysFallback(nextTuesday.year).some(
        (h) => h.date === nextTuesday.toISODate(),
      )
    ) {
      nextTuesday = nextTuesday.plus({ days: 1 });
    }
    const targetIso = nextTuesday.toISODate()!;
    const targetWeekday = nextTuesday.weekday;

    const profWithBuffer = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-buffer',
      bufferMinutes: 15,
      sessionDurationMinutes: 50,
    });
    const profNoBuffer = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-nobuffer',
      email: 'nobuffer@exemplo.com',
      googleSub: 'sub-b',
      bufferMinutes: 0,
      sessionDurationMinutes: 50,
    });

    const apptStart = DateTime.fromISO(`${targetIso}T09:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const apptEndBuffer = DateTime.fromISO(`${targetIso}T10:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const apptStartNoBuf = DateTime.fromISO(`${targetIso}T08:50:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const apptEndNoBuffer = DateTime.fromISO(`${targetIso}T09:40:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    // Unit check: buffer 15 blocks 10:10 (< 10:15 endWithBuffer), allows 11:15; buffer 0 allows back-to-back 09:40
    const rules = [
      { dayOfWeek: targetWeekday, startTime: '08:00', endTime: '14:00', isActive: true },
    ];
    const nowBefore = DateTime.fromISO(`${targetIso}T08:00:00`, {
      zone: 'America/Sao_Paulo',
    })
      .minus({ days: 1 })
      .toJSDate();

    const bufferedUnitSlots = calculateSlotsForDate({
      professional: profWithBuffer,
      rules,
      overrides: [],
      appointments: [{ startsAt: apptStart, endsAt: apptEndBuffer }],
      dateIso: targetIso,
      now: nowBefore,
    });
    expect(bufferedUnitSlots.map((s) => s.label)).toEqual(['11:15', '12:20']);

    const zeroBufferUnitSlots = calculateSlotsForDate({
      professional: profNoBuffer,
      rules,
      overrides: [],
      appointments: [{ startsAt: apptStartNoBuf, endsAt: apptEndNoBuffer }],
      dateIso: targetIso,
      now: nowBefore,
    });
    expect(zeroBufferUnitSlots.map((s) => s.label)).toContain('08:00');
    expect(zeroBufferUnitSlots.map((s) => s.label)).toContain('09:40');

    // Integration check across /api/panel/slots-preview and /api/public/professionals/:slug/slots
    const appointmentsStore = [
      {
        id: 'appt-buf-1',
        professionalId: profWithBuffer.id,
        patientId: 'pat-1',
        startsAt: apptStart,
        endsAt: apptEndBuffer,
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        patient: { id: 'pat-1', name: 'Carlos Lima' },
      },
      {
        id: 'appt-buf-2',
        professionalId: profNoBuffer.id,
        patientId: 'pat-2',
        startsAt: apptStartNoBuf,
        endsAt: apptEndNoBuffer,
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        patient: { id: 'pat-2', name: 'Marina Souza' },
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.id === profWithBuffer.id || where.slug === profWithBuffer.slug) return profWithBuffer;
          if (where.id === profNoBuffer.id || where.slug === profNoBuffer.slug) return profNoBuffer;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profWithBuffer.id) return profWithBuffer;
          if (where.id === profNoBuffer.id) return profNoBuffer;
          return null;
        }),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue(rules),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
          appointmentsStore.filter((a) => a.professionalId === where.professionalId),
        ),
      },
    } as unknown as PrismaClient;

    const holidaysService = new HolidaysService({ disableExternalFetch: true });
    const app = await buildApp({ env: makeEnv(), prisma, holidaysService });
    const cookieBuf = `agenda_session=${signToken({ pid: profWithBuffer.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const previewRes = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${targetIso}`,
      headers: { cookie: cookieBuf },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().bufferMinutes).toBe(15);
    expect(previewRes.json().freeSlots.map((s: { time: string }) => s.time)).toEqual([
      '11:15',
      '12:20',
    ]);
    expect(previewRes.json().busyIntervals[0].endTime).toBe('10:00');
    expect(previewRes.json().busyIntervals[0].effectiveEndTime).toBe('10:15');

    const publicBufRes = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${profWithBuffer.slug}/slots?date=${targetIso}`,
    });
    expect(publicBufRes.statusCode).toBe(200);
    expect(publicBufRes.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '11:15',
      '12:20',
    ]);

    const publicNoBufRes = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${profNoBuffer.slug}/slots?date=${targetIso}`,
    });
    expect(publicNoBufRes.statusCode).toBe(200);
    expect(publicNoBufRes.json().slots.map((s: { time: string }) => s.time)).toContain('09:40');
  });

  it('creates WEEKLY/BIWEEKLY recurring appointments skipping blocked national holidays per professional_id unless disabled or opened', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
    });

    const holidayYear = new Date().getUTCFullYear() + 1;
    // Find Tiradentes ({holidayYear}-04-21) and its week +/- 7/14 days
    const holidayIso = `${holidayYear}-04-21`;
    const startWeeklyIso = DateTime.fromISO(holidayIso).minus({ days: 7 }).toISODate()!;
    const endWeeklyIso = DateTime.fromISO(holidayIso).plus({ days: 7 }).toISODate()!;
    const startBiweeklyIso = DateTime.fromISO(holidayIso).minus({ days: 14 }).toISODate()!;
    const endBiweeklyIso = DateTime.fromISO(holidayIso).plus({ days: 14 }).toISODate()!;

    const patientA = {
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      name: 'Ana Clara',
      phone: '5511999991111',
      email: 'ana@exemplo.com',
      customSessionPriceCents: 20000,
    };
    const patientB = {
      id: '22222222-2222-4222-8222-222222222222',
      professionalId: profB.id,
      name: 'Bruno Reis',
      phone: '5511999992222',
      email: 'bruno@exemplo.com',
      customSessionPriceCents: 22000,
    };

    // Only Prof A opened the holiday date; Prof B kept it blocked
    const overridesDb = [
      {
        id: 'ov-a-open',
        professionalId: profA.id,
        date: dateOnlyIsoToUtcDate(holidayIso),
        type: AvailabilityOverrideType.OPEN,
        startTime: null,
        endTime: null,
        reason: 'Feriado liberado: Tiradentes',
      },
    ];

    let apptSeq = 1;
    const appointmentsDb: Array<{
      id: string;
      professionalId: string;
      patientId: string;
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
    }> = [];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      patient: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId: string } }) => {
          if (where.id === patientA.id && where.professionalId === profA.id) return patientA;
          if (where.id === patientB.id && where.professionalId === profB.id) return patientB;
          return null;
        }),
      },
      availabilityOverride: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; type?: AvailabilityOverrideType } }) =>
          overridesDb.filter(
            (o) =>
              o.professionalId === where.professionalId &&
              (!where.type || o.type === where.type),
          ),
        ),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId: string; endsAt?: { gt: Date }; startsAt?: { lt: Date } } }) => {
          if (where.id) {
            const match = appointmentsDb.find(
              (a) => a.id === where.id && a.professionalId === where.professionalId,
            );
            if (!match) return null;
            return {
              ...match,
              patient: match.professionalId === profA.id ? patientA : patientB,
            };
          }
          if (where.endsAt && where.startsAt) {
            return (
              appointmentsDb.find(
                (a) =>
                  a.professionalId === where.professionalId &&
                  a.status !== AppointmentStatus.CANCELLED &&
                  a.endsAt > where.endsAt!.gt &&
                  a.startsAt < where.startsAt!.lt,
              ) ?? null
            );
          }
          return null;
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: `33333333-3333-4333-8333-${String(apptSeq++).padStart(12, '0')}`,
            professionalId: String(data.professionalId),
            patientId: String(data.patientId),
            startsAt: data.startsAt as Date,
            endsAt: data.endsAt as Date,
            status: (data.status as AppointmentStatus) ?? AppointmentStatus.CONFIRMED,
            modality: (data.modality as AppointmentModality) ?? AppointmentModality.ONLINE,
            googleEventId: null,
            meetingUrl: null,
            notes: (data.notes as string | null) ?? null,
            rejectionReason: null,
            priceCents: (data.priceCents as number | null) ?? null,
            paymentStatus: 'PENDING',
            paymentMethod: null,
            paidAt: null,
            paymentNotes: null,
            lgpdConsentAt: null,
          };
          appointmentsDb.push(created);
          return created;
        }),
      },
      $transaction: vi.fn().mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    } as unknown as PrismaClient;

    const holidaysService = new HolidaysService({
      fetchFn: (async () => ({
        ok: true,
        json: async () => [{ date: holidayIso, name: 'Tiradentes' }],
      })) as unknown as typeof fetch,
    });

    const app = await buildApp({ env: makeEnv(), prisma, holidaysService });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Prof B weekly recurrence with default skip_blocked_holidays (omitted -> true): skips holiday
    const weeklySkipRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/recurring',
      headers: { cookie: cookieB },
      payload: {
        patientId: patientB.id,
        date: startWeeklyIso,
        time: '14:00',
        modality: 'ONLINE',
        recurrence: {
          frequency: 'WEEKLY',
          occurrences: 3,
        },
      },
    });
    expect(weeklySkipRes.statusCode).toBe(201);
    expect(weeklySkipRes.json().createdCount).toBe(2);
    expect(
      (weeklySkipRes.json().appointments as Array<{ dateIso: string }>).map(
        (a) => a.dateIso,
      ),
    ).toEqual([startWeeklyIso, endWeeklyIso]);
    expect(weeklySkipRes.json().skippedHolidays).toEqual([
      { date: holidayIso, name: 'Tiradentes' },
    ]);
    expect(weeklySkipRes.json().recurrence.skip_blocked_holidays).toBe(true);

    // 2. Prof B biweekly recurrence at different time (16:00) also skips blocked holiday
    const biweeklySkipRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments',
      headers: { cookie: cookieB },
      payload: {
        patientId: patientB.id,
        date: startBiweeklyIso,
        time: '16:00',
        modality: 'ONLINE',
        recurrence: {
          frequency: 'BIWEEKLY',
          occurrences: 3,
          skip_blocked_holidays: true,
        },
      },
    });
    expect(biweeklySkipRes.statusCode).toBe(201);
    expect(
      (biweeklySkipRes.json().appointments as Array<{ dateIso: string }>).map(
        (a) => a.dateIso,
      ),
    ).toEqual([startBiweeklyIso, endBiweeklyIso]);
    expect(biweeklySkipRes.json().skippedHolidays).toEqual([
      { date: holidayIso, name: 'Tiradentes' },
    ]);

    // 3. Prof A opened the holiday -> same skip_blocked_holidays=true includes holiday for Prof A only
    const profAOpenRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/recurring',
      headers: { cookie: cookieA },
      payload: {
        patientId: patientA.id,
        date: startWeeklyIso,
        time: '14:00',
        modality: 'ONLINE',
        recurrence: {
          frequency: 'WEEKLY',
          occurrences: 3,
          skip_blocked_holidays: true,
        },
      },
    });
    expect(profAOpenRes.statusCode).toBe(201);
    expect(profAOpenRes.json().createdCount).toBe(3);
    expect(
      (profAOpenRes.json().appointments as Array<{ dateIso: string }>).map(
        (a) => a.dateIso,
      ),
    ).toEqual([startWeeklyIso, holidayIso, endWeeklyIso]);
    expect(profAOpenRes.json().skippedHolidays).toEqual([]);

    // 4. Prof B explicitly passes skip_blocked_holidays: false -> holiday is booked
    const forceIncludeRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/recurring',
      headers: { cookie: cookieB },
      payload: {
        patientId: patientB.id,
        date: startWeeklyIso,
        time: '18:00',
        modality: 'ONLINE',
        recurrence: {
          frequency: 'WEEKLY',
          occurrences: 3,
          skip_blocked_holidays: false,
        },
      },
    });
    expect(forceIncludeRes.statusCode).toBe(201);
    expect(
      (forceIncludeRes.json().appointments as Array<{ dateIso: string }>).map(
        (a) => a.dateIso,
      ),
    ).toEqual([startWeeklyIso, holidayIso, endWeeklyIso]);
    expect(forceIncludeRes.json().skippedHolidays).toEqual([]);
  });

  it('returns financial status and decrypted last-2-lines evolution excerpt in GET /api/panel/appointments/:id without cross-tenant leakage', async () => {
    const env = makeEnv();
    const cryptoKeys = resolveClinicalEncryptionKeys(env);
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
    });

    const apptIdA = '44444444-4444-4444-8444-444444444444';
    const patientAId = '11111111-1111-4111-8111-111111111111';
    const fullNote = [
      'Linha 1: Queixa inicial do paciente na sessão.',
      'Linha 2: Exploração de conflitos familiares.',
      'Linha 3: Combinado exercício de respiração antes de dormir.',
      'Linha 4: Retomar metas semanais na próxima consulta.',
    ].join('\n');

    const encryptedTitle = encryptClinicalText(
      'Sessão #12 - Regulação Emocional',
      cryptoKeys.primaryKey,
      profA.id,
    );
    const encryptedContent = encryptClinicalText(
      fullNote,
      cryptoKeys.primaryKey,
      profA.id,
    );

    const apptA = {
      id: apptIdA,
      professionalId: profA.id,
      patientId: patientAId,
      startsAt: new Date('2026-12-20T14:00:00.000Z'),
      endsAt: new Date('2026-12-20T14:50:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      googleEventId: null,
      meetingUrl: null,
      notes: 'Confirmar envio do formulário',
      rejectionReason: null,
      priceCents: 21000,
      paymentStatus: 'PAID',
      paymentMethod: 'PIX',
      paidAt: new Date('2026-12-19T18:00:00.000Z'),
      paymentNotes: 'Pago via Pix',
      lgpdConsentAt: null,
      patient: {
        id: patientAId,
        name: 'Paciente Sigiloso',
        phone: '5511999990010',
        email: 'sigilo@exemplo.com',
        cpf: null,
      },
    };

    const evolutionsDb = [
      {
        id: '55555555-5555-4555-8555-555555555555',
        professionalId: profA.id,
        patientId: patientAId,
        appointmentId: apptIdA,
        sessionDate: dateOnlyIsoToUtcDate('2026-12-13'),
        title: encryptedTitle,
        content: encryptedContent,
        createdAt: new Date('2026-12-13T16:00:00.000Z'),
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) => {
          if (where.id === apptA.id && where.professionalId === apptA.professionalId) {
            return apptA;
          }
          return null;
        }),
      },
      clinicalEvolution: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; patientId: string } }) => {
          return (
            evolutionsDb.find(
              (ev) =>
                ev.professionalId === where.professionalId &&
                ev.patientId === where.patientId,
            ) ?? null
          );
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env, prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    const resA = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptIdA}`,
      headers: { cookie: cookieA },
    });
    expect(resA.statusCode).toBe(200);
    expect(resA.headers['cache-control']).toBe('no-store');
    const bodyA = resA.json();
    expect(bodyA.appointment.id).toBe(apptIdA);
    expect(bodyA.preSessionSummary.financial).toMatchObject({
      paymentStatus: 'PAID',
      priceCents: 21000,
      paymentMethod: 'PIX',
      paidAt: '2026-12-19T18:00:00.000Z',
      paymentNotes: 'Pago via Pix',
    });
    expect(bodyA.preSessionSummary.lastEvolution).toEqual({
      id: '55555555-5555-4555-8555-555555555555',
      sessionDate: '2026-12-13',
      title: 'Sessão #12 - Regulação Emocional',
      excerpt: [
        'Linha 3: Combinado exercício de respiração antes de dormir.',
        'Linha 4: Retomar metas semanais na próxima consulta.',
      ].join('\n'),
    });
    expect(bodyA.preSessionSummary.lastEvolution.excerpt).not.toContain('Linha 1:');
    expect(bodyA.preSessionSummary.lastEvolution.excerpt).not.toContain('enc:v1:');

    // Prof B cannot read Prof A's appointment summary
    const resB = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptIdA}`,
      headers: { cookie: cookieB },
    });
    expect(resB.statusCode).toBe(404);
  });

  it('suggests active waiting-list patients for the professional when cancelling a future session and keeps waiting list isolated by professional_id', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
    });

    const futureApptId = '66666666-6666-4666-8666-666666666661';
    const pastApptId = '66666666-6666-4666-8666-666666666662';

    const futureStart = new Date(Date.now() + 72 * 3600_000);
    const futureEnd = new Date(futureStart.getTime() + 50 * 60_000);
    const pastStart = new Date(Date.now() - 72 * 3600_000);
    const pastEnd = new Date(pastStart.getTime() + 50 * 60_000);

    const appointmentsDb = [
      {
        id: futureApptId,
        professionalId: profA.id,
        patientId: 'pat-regular',
        startsAt: futureStart,
        endsAt: futureEnd,
        status: AppointmentStatus.CONFIRMED,
        googleEventId: null,
        professional: profA,
      },
      {
        id: pastApptId,
        professionalId: profA.id,
        patientId: 'pat-regular',
        startsAt: pastStart,
        endsAt: pastEnd,
        status: AppointmentStatus.COMPLETED,
        googleEventId: null,
        professional: profA,
      },
    ];

    const patientsDb: Array<Record<string, unknown>> = [
      {
        id: '77777777-7777-4777-8777-777777777771',
        professionalId: profA.id,
        name: 'Juliana Encaixe',
        socialName: null,
        phone: '5511999993333',
        status: 'ACTIVE',
        waitingList: true,
        waitingListPreference: 'Terças após 18h',
        preferredModality: AppointmentModality.ONLINE,
        appointments: [],
        updatedAt: new Date('2026-12-08T10:00:00.000Z'),
        createdAt: new Date(),
      },
      {
        id: '77777777-7777-4777-8777-777777777772',
        professionalId: profA.id,
        name: 'Paciente Inativo Espera',
        socialName: null,
        phone: '5511999994444',
        status: 'INACTIVE',
        waitingList: true,
        waitingListPreference: 'Manhã',
        preferredModality: AppointmentModality.IN_PERSON,
        appointments: [],
        updatedAt: new Date(),
        createdAt: new Date(),
      },
      {
        id: '77777777-7777-4777-8777-777777777773',
        professionalId: profA.id,
        name: 'Paciente Sem Lista',
        socialName: null,
        phone: '5511999995555',
        status: 'ACTIVE',
        waitingList: false,
        waitingListPreference: null,
        preferredModality: null,
        appointments: [],
        updatedAt: new Date(),
        createdAt: new Date(),
      },
      {
        id: '88888888-8888-4888-8888-888888888881',
        professionalId: profB.id,
        name: 'Paciente Lista Prof B',
        socialName: null,
        phone: '5511999996666',
        status: 'ACTIVE',
        waitingList: true,
        waitingListPreference: 'Sextas pela manhã',
        preferredModality: AppointmentModality.ONLINE,
        appointments: [],
        updatedAt: new Date(),
        createdAt: new Date(),
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      appointment: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) =>
          appointmentsDb.find(
            (a) => a.id === where.id && a.professionalId === where.professionalId,
          ) ?? null,
        ),
        updateMany: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId: string }; data: { status: AppointmentStatus } }) => {
          const item = appointmentsDb.find(
            (a) => a.id === where.id && a.professionalId === where.professionalId,
          );
          if (!item) return { count: 0 };
          item.status = data.status;
          return { count: 1 };
        }),
      },
      patient: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; status?: string; waitingList?: boolean } }) =>
          patientsDb.filter(
            (p) =>
              p.professionalId === where.professionalId &&
              (where.status === undefined || p.status === where.status) &&
              (where.waitingList === undefined || p.waitingList === where.waitingList),
          ),
        ),
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; professionalId: string } }) =>
          patientsDb.find(
            (p) => p.id === where.id && p.professionalId === where.professionalId,
          ) ?? null,
        ),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: '77777777-7777-4777-8777-777777777799',
            ...data,
            appointments: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          patientsDb.push(created);
          return created;
        }),
        update: vi.fn().mockImplementation(async ({ where, data }: { where: { id: string; professionalId: string }; data: Record<string, unknown> }) => {
          const target = patientsDb.find(
            (p) => p.id === where.id && p.professionalId === where.professionalId,
          )!;
          for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) target[key] = value;
          }
          return target;
        }),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Cancel future session -> returns only Prof A's active waitingList=true patients
    const cancelFutureRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${futureApptId}/status`,
      headers: { cookie: cookieA },
      payload: { status: 'CANCELLED' },
    });
    expect(cancelFutureRes.statusCode).toBe(200);
    expect(cancelFutureRes.json().status).toBe('CANCELLED');
    expect(cancelFutureRes.json().waitingListSuggestions).toEqual([
      {
        id: '77777777-7777-4777-8777-777777777771',
        name: 'Juliana Encaixe',
        socialName: null,
        phone: '5511999993333',
        preferredModality: 'ONLINE',
        waitingListPreference: 'Terças após 18h',
        whatsappUrl: 'https://wa.me/5511999993333',
      },
    ]);

    // 2. Cancel past session -> waitingListSuggestions is empty
    const cancelPastRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${pastApptId}/status`,
      headers: { cookie: cookieA },
      payload: { status: 'CANCELLED' },
    });
    expect(cancelPastRes.statusCode).toBe(200);
    expect(cancelPastRes.json().waitingListSuggestions).toEqual([]);

    // 3. Dedicated waiting list endpoints and patient creation/filter keep strict tenant isolation
    const createWaitingPatientRes = await app.inject({
      method: 'POST',
      url: '/api/panel/patients',
      headers: { cookie: cookieA },
      payload: {
        name: 'Lucas Encaixe',
        phone: '11988887777',
        waitingList: true,
        waitingListPreference: 'Manhã',
      },
    });
    expect(createWaitingPatientRes.statusCode).toBe(201);
    expect(createWaitingPatientRes.json().patient.waitingList).toBe(true);
    expect(createWaitingPatientRes.json().patient.waitingListPreference).toBe('Manhã');

    const listARes = await app.inject({
      method: 'GET',
      url: '/api/panel/waiting-list',
      headers: { cookie: cookieA },
    });
    expect(listARes.statusCode).toBe(200);
    expect(
      (listARes.json().patients as Array<{ name: string }>).map((p) => p.name),
    ).toEqual(['Juliana Encaixe', 'Lucas Encaixe']);

    const listBRes = await app.inject({
      method: 'GET',
      url: '/api/panel/waiting-list',
      headers: { cookie: cookieB },
    });
    expect(listBRes.statusCode).toBe(200);
    expect(
      (listBRes.json().patients as Array<{ name: string }>).map((p) => p.name),
    ).toEqual(['Paciente Lista Prof B']);
  });

  it('renders /painel with buffer config, recurring holiday skip checkbox, blurred pre-session summary, waiting-list suggestions, valid inline JS, and intact DOM IDs', async () => {
    const prof = makeProfessional();
    const prisma = {
      professional: {
        findFirst: vi.fn().mockResolvedValue(prof),
        findUnique: vi.fn().mockResolvedValue(prof),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma });
    const cookie = `agenda_session=${signToken({ pid: prof.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const res = await app.inject({
      method: 'GET',
      url: '/painel',
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    const html = res.body;

    const appJsRes = await app.inject({ method: 'GET', url: '/panel-app.js?v=17' });
    expect(appJsRes.statusCode).toBe(200);
    const appJs = appJsRes.body;

    // 1. Settings buffer input
    expect(html).toContain('id="cfg-buffer"');
    expect(html).toContain('Intervalo entre sessões em minutos');

    // 2. Recurring appointments & skip_blocked_holidays checkbox (checked by default)
    expect(html).toContain('id="nc-recurrence-freq"');
    expect(html).toContain('id="nc-recurrence-count"');
    expect(html).toContain('id="nc-skip-blocked-holidays"');
    expect(html).toContain('Pular feriados bloqueados');
    expect(appJs).toContain('skip_blocked_holidays');

    // 3. Pre-session summary inside detail modal with privacy-blur on excerpt/title/value
    expect(html).toContain('id="ad-presession"');
    expect(appJs).toContain('Briefing pré-sessão');
    expect(appJs).toContain('preSessionSummary');
    expect(appJs).toContain('presession-excerpt privacy-blur');

    // 4. Waiting list banner on cancellation + patient profile waiting-list fields
    expect(html).toContain('id="waiting-list-banner"');
    expect(appJs).toContain('waitingListSuggestions');
    expect(appJs).toContain('Encaixar neste horário');
    expect(html).toContain('id="pf-waiting-list"');
    expect(html).toContain('id="pf-waiting-list-pref"');

    // 5. JS syntax check via new Function & complete DOM ID integrity
    const scripts = Array.from(
      html.matchAll(/<script(?:\s+nonce="[^"]+")?>([\s\S]*?)<\/script>/g),
    ).map((m) => m[1]!);
    expect(scripts.length).toBeGreaterThan(0);
    for (const scriptContent of [...scripts, appJs]) {
      expect(() => new Function(scriptContent)).not.toThrow();
    }

    const idsInHtml = new Set(
      Array.from(html.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1]!),
    );
    const referencedIds = Array.from(
      appJs.matchAll(/document\.getElementById\('([^']+)'\)/g),
    ).map((m) => m[1]!);
    expect(referencedIds.length).toBeGreaterThan(0);
    for (const id of referencedIds) {
      expect(idsInHtml.has(id)).toBe(true);
    }
  });
});
