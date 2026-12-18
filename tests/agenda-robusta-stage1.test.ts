import {
  AgendaItemCategory,
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import {
  CLINICAL_CIPHER_PREFIX,
  ClinicalCryptoError,
  decryptClinicalText,
  encryptClinicalText,
  signToken,
} from '../src/lib/crypto';
import { dateOnlyIsoToUtcDate } from '../src/lib/date';
import {
  LocalCalendarProvider,
  SlotUnavailableError,
} from '../src/providers/calendar/local-calendar.provider';
import {
  OAuthGoogleCalendarApi,
  OAuthGoogleCalendarProvider,
} from '../src/providers/calendar/oauth-google-calendar.provider';
import { HolidaysService } from '../src/services/holidays.service';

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

interface PatientRow {
  id: string;
  professionalId: string;
  phone: string;
  name: string | null;
  socialName: string | null;
  status: string;
  patientGroup: string;
  secondaryPhone: string | null;
  email: string | null;
  cpf: string | null;
  rg: string | null;
  gender: string | null;
  birthDate: Date | null;
  tags: string[];
  billingPlan: string;
  customSessionPriceCents: number | null;
  sendReminders: boolean;
  notes: string | null;
  preferredModality: AppointmentModality | null;
  zipCode: string | null;
  street: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  guardianName: string | null;
  guardianRelationship: string | null;
  guardianPhone: string | null;
  guardianCpf: string | null;
  anamnesisNotes: string | null;
  clinicalHistory: string | null;
  waitingList: boolean;
  waitingListPreference: string | null;
  createdAt: Date;
  updatedAt: Date;
}

function makePatientRow(overrides: Partial<PatientRow> = {}): PatientRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    professionalId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    phone: '5511999991111',
    name: 'Lucas Pereira',
    socialName: null,
    status: 'ACTIVE',
    patientGroup: 'ADULT',
    secondaryPhone: null,
    email: 'lucas@exemplo.com',
    cpf: null,
    rg: null,
    gender: null,
    birthDate: null,
    tags: [],
    billingPlan: 'PER_SESSION',
    customSessionPriceCents: null,
    sendReminders: true,
    notes: null,
    preferredModality: AppointmentModality.ONLINE,
    zipCode: null,
    street: null,
    addressNumber: null,
    addressComplement: null,
    neighborhood: null,
    city: null,
    state: null,
    guardianName: null,
    guardianRelationship: null,
    guardianPhone: null,
    guardianCpf: null,
    anamnesisNotes: null,
    clinicalHistory: null,
    waitingList: false,
    waitingListPreference: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeAuthCookie(professionalId: string): string {
  return `agenda_session=${signToken(
    { pid: professionalId, exp: Date.now() + 60_000 },
    TEST_SESSION_SECRET,
  )}`;
}

function nextFutureWeekdayIso(daysAhead = 14, preferredWeekday?: number): string {
  let cursor = DateTime.now()
    .setZone('America/Sao_Paulo')
    .startOf('day')
    .plus({ days: daysAhead });
  while (preferredWeekday !== undefined && cursor.weekday !== preferredWeekday) {
    cursor = cursor.plus({ days: 1 });
  }
  return cursor.toISODate()!;
}

describe('Agenda Robusta - Stage 1 Backend & Services', () => {
  it('supports AgendaItem CRUD with AES-256-GCM notes encryption, completion toggle, multi-tenant isolation, and availability blocking', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-agenda-a',
      sessionDurationMinutes: 60,
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-agenda-b',
      email: 'prof-b@exemplo.com',
      googleSub: 'sub-b',
      sessionDurationMinutes: 60,
    });

    const targetIso = nextFutureWeekdayIso(10, 2); // Future Tuesday
    const targetWeekday = 2;

    const patientA = makePatientRow({
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      name: 'Clara Mendes',
    });
    const patientB = makePatientRow({
      id: '22222222-2222-4222-8222-222222222222',
      professionalId: profB.id,
      phone: '5511999992222',
      name: 'Bruno Dias',
    });

    const agendaItemsStore: Array<{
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
    }> = [];

    const appointmentsStore: Array<{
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
      recurrenceGroupId: string | null;
      rejectionReason: string | null;
      priceCents: number | null;
      paymentStatus: string;
      paymentMethod: string | null;
      paidAt: Date | null;
      paymentNotes: string | null;
      sessionTranscript: string | null;
      lgpdConsentAt: Date | null;
    }> = [];

    const rules = [
      {
        dayOfWeek: targetWeekday,
        startTime: '09:00',
        endTime: '13:00',
        isActive: true,
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({ where }: { where: { id?: string; slug?: string } }) => {
              if (where.id === profA.id || where.slug === profA.slug) return profA;
              if (where.id === profB.id || where.slug === profB.slug) return profB;
              return null;
            },
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) => {
            if (where.id === profA.id) return profA;
            if (where.id === profB.id) return profB;
            return null;
          }),
      },
      patient: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { id?: string; professionalId?: string };
            }) => {
              const rows = [patientA, patientB];
              return (
                rows.find(
                  (p) =>
                    (!where.id || p.id === where.id) &&
                    (!where.professionalId ||
                      p.professionalId === where.professionalId),
                ) ?? null
              );
            },
          ),
        upsert: vi.fn().mockResolvedValue(patientA),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue(rules),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi
          .fn()
          .mockImplementation(
            async ({ where }: { where: { professionalId: string } }) =>
              appointmentsStore.filter(
                (a) => a.professionalId === where.professionalId,
              ),
          ),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: randomUUID(),
            professionalId: String(data.professionalId),
            patientId: String(data.patientId),
            startsAt: data.startsAt as Date,
            endsAt: data.endsAt as Date,
            status: (data.status as AppointmentStatus) ?? AppointmentStatus.CONFIRMED,
            modality: (data.modality as AppointmentModality) ?? AppointmentModality.ONLINE,
            googleEventId: null,
            meetingUrl: null,
            notes: (data.notes as string | null) ?? null,
            recurrenceGroupId: (data.recurrenceGroupId as string | null) ?? null,
            rejectionReason: null,
            priceCents: (data.priceCents as number | null) ?? null,
            paymentStatus: 'PENDING',
            paymentMethod: null,
            paidAt: null,
            paymentNotes: null,
            sessionTranscript: null,
            lgpdConsentAt: (data.lgpdConsentAt as Date | null) ?? null,
          };
          appointmentsStore.push(row);
          return row;
        }),
      },
      agendaItem: {
        findMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                professionalId: string;
                category?: AgendaItemCategory;
                completed?: boolean;
                blocksAvailability?: boolean;
                endAt?: { gt?: Date };
                startAt?: { lt?: Date };
              };
            }) => {
              return agendaItemsStore
                .filter((item) => {
                  if (item.professionalId !== where.professionalId) return false;
                  if (where.category && item.category !== where.category) return false;
                  if (
                    typeof where.completed === 'boolean' &&
                    item.completed !== where.completed
                  ) {
                    return false;
                  }
                  if (
                    where.blocksAvailability !== undefined &&
                    item.blocksAvailability !== where.blocksAvailability
                  ) {
                    return false;
                  }
                  if (where.endAt?.gt && !(item.endAt > where.endAt.gt)) return false;
                  if (where.startAt?.lt && !(item.startAt < where.startAt.lt)) return false;
                  return true;
                })
                .map((item) => ({
                  ...item,
                  patient:
                    item.patientId === patientA.id
                      ? { id: patientA.id, name: patientA.name }
                      : null,
                }));
            },
          ),
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { id: string; professionalId: string };
            }) => {
              const found = agendaItemsStore.find(
                (i) => i.id === where.id && i.professionalId === where.professionalId,
              );
              if (!found) return null;
              return {
                ...found,
                patient:
                  found.patientId === patientA.id
                    ? { id: patientA.id, name: patientA.name }
                    : null,
              };
            },
          ),
        create: vi
          .fn()
          .mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
            const now = new Date();
            const created = {
              id: randomUUID(),
              professionalId: String(data.professionalId),
              title: String(data.title),
              category: data.category as AgendaItemCategory,
              startAt: data.startAt as Date,
              endAt: data.endAt as Date,
              allDay: Boolean(data.allDay),
              blocksAvailability: Boolean(data.blocksAvailability),
              completed: Boolean(data.completed),
              patientId: (data.patientId as string | null) ?? null,
              notes: (data.notes as string | null) ?? null,
              createdAt: now,
              updatedAt: now,
            };
            agendaItemsStore.push(created);
            return {
              ...created,
              patient:
                created.patientId === patientA.id
                  ? { id: patientA.id, name: patientA.name }
                  : null,
            };
          }),
        update: vi
          .fn()
          .mockImplementation(
            async ({
              where,
              data,
            }: {
              where: { id: string; professionalId: string };
              data: Record<string, unknown>;
            }) => {
              const item = agendaItemsStore.find(
                (i) => i.id === where.id && i.professionalId === where.professionalId,
              )!;
              Object.assign(item, data, { updatedAt: new Date() });
              return {
                ...item,
                patient:
                  item.patientId === patientA.id
                    ? { id: patientA.id, name: patientA.name }
                    : null,
              };
            },
          ),
        delete: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { id: string; professionalId: string };
            }) => {
              const idx = agendaItemsStore.findIndex(
                (i) => i.id === where.id && i.professionalId === where.professionalId,
              );
              if (idx >= 0) {
                agendaItemsStore.splice(idx, 1);
              }
              return { id: where.id };
            },
          ),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });

    const cookieA = makeAuthCookie(profA.id);
    const cookieB = makeAuthCookie(profB.id);

    // 1. Cross-tenant patient link must fail (404)
    const crossPatientRes = await app.inject({
      method: 'POST',
      url: '/api/panel/agenda-items',
      headers: { cookie: cookieA },
      payload: {
        title: 'Tentativa indevida',
        category: 'ADMIN',
        date: targetIso,
        startTime: '10:00',
        endTime: '11:00',
        patientId: patientB.id,
      },
    });
    expect(crossPatientRes.statusCode).toBe(404);

    // 2. Create blocking PERSONAL item (10:00-11:30) with sensitive notes encrypted in DB
    const createBlockingRes = await app.inject({
      method: 'POST',
      url: '/api/panel/agenda-items',
      headers: { cookie: cookieA },
      payload: {
        title: 'Supervisão clínica',
        category: 'PERSONAL',
        date: targetIso,
        startTime: '10:00',
        endTime: '11:30',
        blocksAvailability: true,
        patientId: patientA.id,
        notes: 'Discutir manejo de caso confidencial',
      },
    });
    expect(createBlockingRes.statusCode).toBe(201);
    const createdBlocking = createBlockingRes.json().item;
    expect(createdBlocking.notes).toBe('Discutir manejo de caso confidencial');
    expect(createdBlocking.blocksAvailability).toBe(true);
    expect(createdBlocking.patient?.name).toBe('Clara Mendes');

    const rawStored = agendaItemsStore.find((i) => i.id === createdBlocking.id)!;
    expect(rawStored.notes).toBeTruthy();
    expect(rawStored.notes!.startsWith(CLINICAL_CIPHER_PREFIX)).toBe(true);
    expect(
      decryptClinicalText(rawStored.notes!, TEST_CLINICAL_KEY, {
        aad: profA.id,
      }),
    ).toBe('Discutir manejo de caso confidencial');
    expect(() =>
      decryptClinicalText(rawStored.notes!, TEST_CLINICAL_KEY, {
        aad: profB.id,
      }),
    ).toThrow(ClinicalCryptoError);

    // 3. Create non-blocking REMINDER at 12:00-12:30 (must NOT block slot 12:00)
    const createReminderRes = await app.inject({
      method: 'POST',
      url: '/api/panel/agenda-items',
      headers: { cookie: cookieA },
      payload: {
        title: 'Enviar nota fiscal',
        category: 'REMINDER',
        date: targetIso,
        startTime: '12:00',
        endTime: '12:30',
        blocksAvailability: false,
      },
    });
    expect(createReminderRes.statusCode).toBe(201);

    // 4. Verify Prof A's internal slots-preview and public /slots block 10:00 and 11:00, keep 09:00 & 12:00
    const previewRes = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${targetIso}`,
      headers: { cookie: cookieA },
    });
    expect(previewRes.statusCode).toBe(200);
    expect(previewRes.json().freeSlots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '12:00',
    ]);

    const publicSlotsA = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${profA.slug}/slots?date=${targetIso}`,
    });
    expect(publicSlotsA.statusCode).toBe(200);
    expect(publicSlotsA.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '12:00',
    ]);

    // Prof B must NOT be affected by Prof A's blocking item
    const publicSlotsB = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${profB.slug}/slots?date=${targetIso}`,
    });
    expect(publicSlotsB.statusCode).toBe(200);
    expect(publicSlotsB.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '10:00',
      '11:00',
      '12:00',
    ]);

    // Attempting public booking on blocked 10:00 slot fails with 409
    const publicBookBlocked = await app.inject({
      method: 'POST',
      url: `/api/public/professionals/${profA.slug}/appointments`,
      payload: {
        date: targetIso,
        time: '10:00',
        name: 'Paciente Bloqueado',
        phone: '5511999993333',
        lgpdConsent: true,
      },
    });
    expect(publicBookBlocked.statusCode).toBe(409);

    // 5. Toggle completion & isolation checks
    const toggleRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/agenda-items/${createdBlocking.id}/toggle`,
      headers: { cookie: cookieA },
      payload: {},
    });
    expect(toggleRes.statusCode).toBe(200);
    expect(toggleRes.json().item.completed).toBe(true);

    const listB = await app.inject({
      method: 'GET',
      url: '/api/panel/agenda-items',
      headers: { cookie: cookieB },
    });
    expect(listB.statusCode).toBe(200);
    expect(listB.json().items).toHaveLength(0);

    const patchB = await app.inject({
      method: 'PATCH',
      url: `/api/panel/agenda-items/${createdBlocking.id}`,
      headers: { cookie: cookieB },
      payload: { title: 'Invasão' },
    });
    expect(patchB.statusCode).toBe(404);

    const delB = await app.inject({
      method: 'DELETE',
      url: `/api/panel/agenda-items/${createdBlocking.id}`,
      headers: { cookie: cookieB },
    });
    expect(delB.statusCode).toBe(404);

    // Delete as Prof A restores 10:00 and 11:00 slots!
    const delA = await app.inject({
      method: 'DELETE',
      url: `/api/panel/agenda-items/${createdBlocking.id}`,
      headers: { cookie: cookieA },
    });
    expect(delA.statusCode).toBe(200);

    const publicSlotsAAfter = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/${profA.slug}/slots?date=${targetIso}`,
    });
    expect(
      publicSlotsAAfter.json().slots.map((s: { time: string }) => s.time),
    ).toEqual(['09:00', '10:00', '11:00', '12:00']);
  });

  it('returns 16-month annual summary (Nov prev year through Feb next year) with isolated counts and holidays', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-annual-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-annual-b',
      email: 'annual-b@exemplo.com',
      googleSub: 'sub-annual-b',
    });

    const appointmentsDb = [
      {
        professionalId: profA.id,
        startsAt: DateTime.fromISO('2025-11-10T10:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.COMPLETED,
      },
      {
        professionalId: profA.id,
        startsAt: DateTime.fromISO('2026-06-15T14:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CONFIRMED,
      },
      {
        professionalId: profA.id,
        startsAt: DateTime.fromISO('2026-06-15T16:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CANCELLED,
      },
      {
        professionalId: profA.id,
        startsAt: DateTime.fromISO('2027-02-05T09:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.PENDING,
      },
      {
        professionalId: profB.id,
        startsAt: DateTime.fromISO('2026-06-15T11:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CONFIRMED,
      },
    ];

    const agendaItemsDb = [
      {
        professionalId: profA.id,
        startAt: DateTime.fromISO('2026-06-15T08:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endAt: DateTime.fromISO('2026-06-15T09:00:00', {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        allDay: false,
        completed: false,
      },
    ];

    const overridesDb = [
      {
        professionalId: profA.id,
        date: dateOnlyIsoToUtcDate('2026-04-21'),
        type: AvailabilityOverrideType.OPEN,
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id === profA.id ? profA : profB,
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id === profA.id ? profA : where.id === profB.id ? profB : null,
          ),
      },
      appointment: {
        findMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                professionalId: string;
                status?: { not?: AppointmentStatus };
                startsAt?: { gte: Date; lt: Date };
              };
            }) =>
              appointmentsDb.filter(
                (a) =>
                  a.professionalId === where.professionalId &&
                  (!where.status?.not || a.status !== where.status.not) &&
                  (!where.startsAt ||
                    (a.startsAt >= where.startsAt.gte &&
                      a.startsAt < where.startsAt.lt)),
              ),
          ),
      },
      agendaItem: {
        findMany: vi
          .fn()
          .mockImplementation(
            async ({ where }: { where: { professionalId: string } }) =>
              agendaItemsDb.filter((i) => i.professionalId === where.professionalId),
          ),
      },
      availabilityOverride: {
        findMany: vi
          .fn()
          .mockImplementation(
            async ({ where }: { where: { professionalId: string } }) =>
              overridesDb.filter((o) => o.professionalId === where.professionalId),
          ),
      },
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/panel/calendar/annual?year=2026',
      headers: { cookie: makeAuthCookie(profA.id) },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.year).toBe(2026);
    expect(body.startMonth).toBe('2025-11');
    expect(body.endMonth).toBe('2027-02');
    expect(body.months).toHaveLength(16);

    const nov2025 = body.months.find((m: { month: string }) => m.month === '2025-11');
    const apr2026 = body.months.find((m: { month: string }) => m.month === '2026-04');
    const jun2026 = body.months.find((m: { month: string }) => m.month === '2026-06');
    const feb2027 = body.months.find((m: { month: string }) => m.month === '2027-02');

    expect(nov2025?.appointmentsCount).toBe(1);
    expect(nov2025?.isTargetYear).toBe(false);
    expect(apr2026?.openHolidaysCount).toBeGreaterThanOrEqual(1);
    expect(jun2026?.appointmentsCount).toBe(1); // CANCELLED + Prof B excluded
    expect(jun2026?.agendaItemsCount).toBe(1);
    expect(feb2027?.appointmentsCount).toBe(1);
    expect(feb2027?.isTargetYear).toBe(false);

    expect(body.days['2026-06-15']).toMatchObject({
      appointmentsCount: 1,
      confirmedCount: 1,
      agendaItemsCount: 1,
    });
    expect(body.days['2026-04-21']?.holidays?.[0]).toMatchObject({
      name: 'Tiradentes',
      isOpen: true,
    });
  });

  it('caches Google Calendar FreeBusy intervals, invalidates on mutations, and falls back silently on error or timeout', async () => {
    const prof = makeProfessional({
      googleCalendarConnected: true,
      calendarProvider: 'GOOGLE',
      googleCalendarId: 'primary',
      googleAccessTokenEnc: 'enc-a',
      googleRefreshTokenEnc: 'enc-r',
      sessionDurationMinutes: 60,
    });

    const targetIso = nextFutureWeekdayIso(12, 3); // Future Wednesday
    const targetWeekday = 3;

    const rules = [
      {
        dayOfWeek: targetWeekday,
        startTime: '09:00',
        endTime: '12:00',
        isActive: true,
      },
    ];

    const prisma = {
      professional: {
        findUnique: vi.fn().mockResolvedValue(prof),
      },
      availabilityRule: {
        findMany: vi.fn().mockResolvedValue(rules),
      },
      availabilityOverride: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'appt-new-fb',
          googleEventId: null,
          status: AppointmentStatus.CONFIRMED,
          startsAt: data.startsAt,
          endsAt: data.endsAt,
        })),
        update: vi.fn().mockResolvedValue({}),
      },
      patient: {
        findUnique: vi.fn().mockResolvedValue({ email: 'lucas@exemplo.com' }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const busyStart = DateTime.fromISO(`${targetIso}T10:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const busyEnd = DateTime.fromISO(`${targetIso}T11:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const queryFreeBusyMock = vi
      .fn()
      .mockResolvedValue([{ start: busyStart, end: busyEnd }]);

    const api: OAuthGoogleCalendarApi = {
      queryFreeBusy: queryFreeBusyMock,
      insertEvent: vi
        .fn()
        .mockResolvedValue({ eventId: 'g-ev-1', meetingUrl: null }),
      deleteEvent: vi.fn().mockResolvedValue(undefined),
    };

    const holidaysService = new HolidaysService({ disableExternalFetch: true });
    const localProvider = new LocalCalendarProvider(prisma, holidaysService);
    const oauthProvider = new OAuthGoogleCalendarProvider(
      prisma,
      localProvider,
      async () => api,
      { warn: vi.fn(), error: vi.fn() },
      holidaysService,
      { freeBusyCacheTtlMs: 120_000, freeBusyTimeoutMs: 150 },
    );

    const nowBefore = DateTime.fromISO(`${targetIso}T08:00:00`, {
      zone: 'America/Sao_Paulo',
    })
      .minus({ days: 2 })
      .toJSDate();

    // First call hits Google FreeBusy; 10:00 slot blocked
    const slots1 = await oauthProvider.getAvailableSlots(prof, targetIso, nowBefore);
    expect(slots1.map((s) => s.label)).toEqual(['09:00', '11:00']);
    expect(queryFreeBusyMock).toHaveBeenCalledTimes(1);

    // Second call uses cached FreeBusy (no extra Google API call)
    const slots2 = await oauthProvider.getAvailableSlots(prof, targetIso, nowBefore);
    expect(slots2.map((s) => s.label)).toEqual(['09:00', '11:00']);
    expect(queryFreeBusyMock).toHaveBeenCalledTimes(1);

    // Create event invalidates FreeBusy cache
    const createStart = DateTime.fromISO(`${targetIso}T09:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const createEnd = DateTime.fromISO(`${targetIso}T10:00:00`, {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    await oauthProvider.createEvent({
      professionalId: prof.id,
      patientId: '11111111-1111-4111-8111-111111111111',
      patientName: 'Lucas',
      startsAt: createStart,
      endsAt: createEnd,
    });
    // createEvent queries fresh FreeBusy (+1) and clears cache; next getAvailableSlots queries (+1)
    await oauthProvider.getAvailableSlots(prof, targetIso, nowBefore);
    expect(queryFreeBusyMock).toHaveBeenCalledTimes(3);

    // Silent fallback on timeout or API failure (never blocks /agendar/:slug)
    const failingProvider = new OAuthGoogleCalendarProvider(
      prisma,
      localProvider,
      async () => ({
        queryFreeBusy: vi.fn().mockImplementation(
          () => new Promise(() => {}), // hangs forever -> hits 50ms timeout
        ),
        insertEvent: vi.fn(),
        deleteEvent: vi.fn(),
      }),
      { warn: vi.fn(), error: vi.fn() },
      holidaysService,
      { freeBusyCacheTtlMs: 0, freeBusyTimeoutMs: 50 },
    );

    const fallbackSlots = await failingProvider.getAvailableSlots(
      prof,
      targetIso,
      nowBefore,
    );
    expect(fallbackSlots.map((s) => s.label)).toEqual(['09:00', '10:00', '11:00']);
  });

  it('assigns recurrenceGroupId, reports conflicts explicitly on create/reschedule, and supports SINGLE vs FUTURE reschedule scopes', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-rec-a',
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-rec-b',
      email: 'rec-b@exemplo.com',
      googleSub: 'sub-rec-b',
    });
    const patientA = makePatientRow({
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      name: 'Mariana Souza',
    });

    // Pick a Monday in May 2027 (no fixed Brazilian national holidays in May after May 1)
    let firstMonday = DateTime.fromISO('2027-05-03', { zone: 'America/Sao_Paulo' });
    while (firstMonday.weekday !== 1) {
      firstMonday = firstMonday.plus({ days: 1 });
    }
    const week1Iso = firstMonday.toISODate()!;
    const week2Iso = firstMonday.plus({ days: 7 }).toISODate()!;
    const week3Iso = firstMonday.plus({ days: 14 }).toISODate()!;
    const week4Iso = firstMonday.plus({ days: 21 }).toISODate()!;

    // Existing appointment blocking week2 at 14:00
    const blockerWeek2Id = '99999999-9999-4999-8999-999999999992';
    // Existing appointment blocking week3 at 15:00 (when rescheduling series from 14:00 -> 15:00!)
    const blockerWeek3At15Id = '99999999-9999-4999-8999-999999999993';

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
      recurrenceGroupId: string | null;
      rejectionReason: string | null;
      priceCents: number | null;
      paymentStatus: string;
      paymentMethod: string | null;
      paidAt: Date | null;
      paymentNotes: string | null;
      sessionTranscript: string | null;
      reminderSentAt: Date | null;
      lgpdConsentAt: Date | null;
    }> = [
      {
        id: blockerWeek2Id,
        professionalId: profA.id,
        patientId: patientA.id,
        startsAt: DateTime.fromISO(`${week2Iso}T14:00:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO(`${week2Iso}T14:50:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        googleEventId: null,
        meetingUrl: null,
        notes: 'Outro paciente',
        recurrenceGroupId: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        sessionTranscript: null,
        reminderSentAt: null,
        lgpdConsentAt: null,
      },
      {
        id: blockerWeek3At15Id,
        professionalId: profA.id,
        patientId: patientA.id,
        startsAt: DateTime.fromISO(`${week3Iso}T15:00:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO(`${week3Iso}T15:50:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        googleEventId: null,
        meetingUrl: null,
        notes: 'Conflito às 15h',
        recurrenceGroupId: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        sessionTranscript: null,
        reminderSentAt: null,
        lgpdConsentAt: null,
      },
    ];

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id === profA.id ? profA : profB,
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id === profA.id ? profA : profB,
          ),
      },
      patient: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: { id?: string; professionalId: string };
            }) =>
              where.id === patientA.id && where.professionalId === profA.id
                ? patientA
                : null,
          ),
      },
      availabilityRule: { findMany: vi.fn().mockResolvedValue([]) },
      availabilityOverride: { findMany: vi.fn().mockResolvedValue([]) },
      appointment: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                id?: string;
                professionalId?: string;
                status?: { in?: AppointmentStatus[] };
                endsAt?: { gt?: Date };
                startsAt?: { lt?: Date };
              };
            }) => {
              const found = appointmentsDb.find((a) => {
                if (where.id && a.id !== where.id) return false;
                if (
                  where.professionalId &&
                  a.professionalId !== where.professionalId
                ) {
                  return false;
                }
                if (where.status?.in && !where.status.in.includes(a.status)) {
                  return false;
                }
                if (where.endsAt?.gt && !(a.endsAt > where.endsAt.gt)) return false;
                if (where.startsAt?.lt && !(a.startsAt < where.startsAt.lt)) {
                  return false;
                }
                return true;
              });
              return found ? { ...found, patient: patientA } : null;
            },
          ),
        findMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                professionalId: string;
                id?: { notIn?: string[] };
                recurrenceGroupId?: string;
                status?: { in?: AppointmentStatus[] };
                endsAt?: { gt?: Date };
                startsAt?: { gte?: Date; lt?: Date };
              };
            }) => {
              return appointmentsDb
                .filter((a) => {
                  if (a.professionalId !== where.professionalId) return false;
                  if (where.id?.notIn && where.id.notIn.includes(a.id)) {
                    return false;
                  }
                  if (
                    where.recurrenceGroupId &&
                    a.recurrenceGroupId !== where.recurrenceGroupId
                  ) {
                    return false;
                  }
                  if (where.status?.in && !where.status.in.includes(a.status)) {
                    return false;
                  }
                  if (where.endsAt?.gt && !(a.endsAt > where.endsAt.gt)) return false;
                  if (where.startsAt?.gte && !(a.startsAt >= where.startsAt.gte)) {
                    return false;
                  }
                  if (where.startsAt?.lt && !(a.startsAt < where.startsAt.lt)) {
                    return false;
                  }
                  return true;
                })
                .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
                .map((a) => ({ ...a, patient: patientA }));
            },
          ),
        create: vi
          .fn()
          .mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
            const created = {
              id: randomUUID(),
              professionalId: String(data.professionalId),
              patientId: String(data.patientId),
              startsAt: data.startsAt as Date,
              endsAt: data.endsAt as Date,
              status: (data.status as AppointmentStatus) ?? AppointmentStatus.CONFIRMED,
              modality: (data.modality as AppointmentModality) ?? AppointmentModality.ONLINE,
              googleEventId: null,
              meetingUrl: null,
              notes: (data.notes as string | null) ?? null,
              recurrenceGroupId: (data.recurrenceGroupId as string | null) ?? null,
              rejectionReason: null,
              priceCents: (data.priceCents as number | null) ?? null,
              paymentStatus: 'PENDING',
              paymentMethod: null,
              paidAt: null,
              paymentNotes: null,
              sessionTranscript: null,
              reminderSentAt: null,
              lgpdConsentAt: null,
            };
            appointmentsDb.push(created);
            return created;
          }),
        update: vi
          .fn()
          .mockImplementation(
            async ({
              where,
              data,
            }: {
              where: { id: string; professionalId: string };
              data: Record<string, unknown>;
            }) => {
              const row = appointmentsDb.find(
                (a) => a.id === where.id && a.professionalId === where.professionalId,
              )!;
              Object.assign(row, data);
              return { ...row, patient: patientA };
            },
          ),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });

    const cookieA = makeAuthCookie(profA.id);
    const cookieB = makeAuthCookie(profB.id);

    // 1. Create 4 weekly occurrences starting week1 at 14:00 (week2 collides -> conflicts reported explicitly)
    const createRecRes = await app.inject({
      method: 'POST',
      url: '/api/panel/appointments/recurring',
      headers: { cookie: cookieA },
      payload: {
        patientId: patientA.id,
        date: week1Iso,
        time: '14:00',
        modality: AppointmentModality.ONLINE,
        recurrence: {
          frequency: 'WEEKLY',
          occurrences: 4,
          skip_blocked_holidays: true,
        },
      },
    });
    expect(createRecRes.statusCode).toBe(201);
    const recBody = createRecRes.json();
    expect(recBody.createdCount).toBe(3); // week1, week3, week4
    expect(recBody.recurrenceGroupId).toBeTruthy();
    expect(recBody.conflicts).toHaveLength(1);
    expect(recBody.conflicts[0]).toMatchObject({
      date: week2Iso,
      type: 'TIME_CONFLICT',
    });

    const [apptWeek1, apptWeek3, apptWeek4] = recBody.appointments;
    expect(apptWeek1.recurrenceGroupId).toBe(recBody.recurrenceGroupId);
    expect(apptWeek3.recurrenceGroupId).toBe(recBody.recurrenceGroupId);
    expect(apptWeek4.recurrenceGroupId).toBe(recBody.recurrenceGroupId);

    // 2. Reschedule SINGLE on week1 -> move from 14:00 to 16:00 (only week1 moves!)
    const singleRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptWeek1.id}/reschedule`,
      headers: { cookie: cookieA },
      payload: {
        date: week1Iso,
        time: '16:00',
        scope: 'SINGLE',
      },
    });
    expect(singleRes.statusCode).toBe(200);
    expect(singleRes.json().scope).toBe('SINGLE');
    expect(singleRes.json().updatedCount).toBe(1);
    expect(singleRes.json().appointment.time).toBe('16:00');
    expect(
      appointmentsDb.find((a) => a.id === apptWeek3.id)?.startsAt.toISOString(),
    ).toBe(apptWeek3.startsAt);

    // Cross-tenant attempt by Prof B must return 404
    const crossReschedule = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptWeek1.id}`,
      headers: { cookie: cookieB },
      payload: { date: week1Iso, time: '17:00', scope: 'FUTURE' },
    });
    expect(crossReschedule.statusCode).toBe(404);

    // 3. Reschedule FUTURE on week1 -> move to 15:00:
    //    - week1 moves 16:00 -> 15:00
    //    - week3 collides with blockerWeek3At15Id -> stays at 14:00 and appears in `conflicts`
    //    - week4 moves 14:00 -> 15:00!
    const futureRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptWeek1.id}`,
      headers: { cookie: cookieA },
      payload: {
        date: week1Iso,
        time: '15:00',
        scope: 'FUTURE',
      },
    });
    expect(futureRes.statusCode).toBe(200);
    const futureBody = futureRes.json();
    expect(futureBody.scope).toBe('FUTURE');
    expect(futureBody.updatedCount).toBe(2);
    expect(futureBody.appointments.map((a: { id: string; time: string }) => ({ id: a.id, time: a.time }))).toEqual([
      { id: apptWeek1.id, time: '15:00' },
      { id: apptWeek4.id, time: '15:00' },
    ]);
    expect(futureBody.conflicts).toHaveLength(1);
    expect(futureBody.conflicts[0]).toMatchObject({
      appointmentId: apptWeek3.id,
      date: week3Iso,
      type: 'TIME_CONFLICT',
    });

    // 4. Bottom-edge resize (same date/startTime, new endTime/durationMinutes) succeeds when free and returns 409 on overlap
    const resizeOkRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptWeek1.id}/reschedule`,
      headers: { cookie: cookieA },
      payload: {
        date: week1Iso,
        time: '15:00',
        endTime: '16:15',
        durationMinutes: 75,
        scope: 'SINGLE',
      },
    });
    expect(resizeOkRes.statusCode).toBe(200);
    expect(resizeOkRes.json().appointment.endTime).toBe('16:15');
    expect(resizeOkRes.json().appointment.durationMinutes).toBe(75);

    const resizeConflictRes = await app.inject({
      method: 'PATCH',
      url: `/api/panel/appointments/${apptWeek3.id}/reschedule`,
      headers: { cookie: cookieA },
      payload: {
        date: week3Iso,
        time: '14:00',
        endTime: '15:15',
        durationMinutes: 75,
        scope: 'SINGLE',
      },
    });
    expect(resizeConflictRes.statusCode).toBe(409);
  });

  it('detects impacted appointments before blocking a date range, applies BLOCK overrides on confirmation, and computes hasEvolution indicator', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-block-a',
    });
    const patientA = makePatientRow({
      id: '11111111-1111-4111-8111-111111111111',
      professionalId: profA.id,
      name: 'Fernanda Costa',
    });

    const day1Iso = '2027-07-05';
    const day2Iso = '2027-07-06';
    const day3Iso = '2027-07-07';

    const apptWithEvoId = '77777777-7777-4777-8777-777777777771';
    const apptWithoutEvoId = '77777777-7777-4777-8777-777777777772';
    const upcomingConfirmedId = '77777777-7777-4777-8777-777777777773';

    const appointmentsDb = [
      {
        id: apptWithEvoId,
        professionalId: profA.id,
        patientId: patientA.id,
        startsAt: DateTime.fromISO(`${day1Iso}T09:00:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO(`${day1Iso}T09:50:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.ONLINE,
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        recurrenceGroupId: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PAID',
        paymentMethod: 'PIX',
        paidAt: new Date(),
        paymentNotes: null,
        sessionTranscript: null,
        lgpdConsentAt: null,
      },
      {
        id: apptWithoutEvoId,
        professionalId: profA.id,
        patientId: patientA.id,
        startsAt: DateTime.fromISO(`${day2Iso}T09:00:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO(`${day2Iso}T09:50:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.COMPLETED,
        modality: AppointmentModality.IN_PERSON,
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        recurrenceGroupId: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        sessionTranscript: null,
        lgpdConsentAt: null,
      },
      {
        id: upcomingConfirmedId,
        professionalId: profA.id,
        patientId: patientA.id,
        startsAt: DateTime.fromISO(`${day2Iso}T14:00:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        endsAt: DateTime.fromISO(`${day2Iso}T14:50:00`, {
          zone: 'America/Sao_Paulo',
        }).toJSDate(),
        status: AppointmentStatus.CONFIRMED,
        modality: AppointmentModality.ONLINE,
        googleEventId: null,
        meetingUrl: null,
        notes: null,
        recurrenceGroupId: null,
        rejectionReason: null,
        priceCents: 18000,
        paymentStatus: 'PENDING',
        paymentMethod: null,
        paidAt: null,
        paymentNotes: null,
        sessionTranscript: null,
        lgpdConsentAt: null,
      },
    ];

    const evolutionsDb = [
      {
        id: '88888888-8888-4888-8888-888888888881',
        professionalId: profA.id,
        patientId: patientA.id,
        appointmentId: apptWithEvoId,
        sessionDate: dateOnlyIsoToUtcDate(day1Iso),
        title: null,
        content: encryptClinicalText('Evolução registrada.', TEST_CLINICAL_KEY, profA.id),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const overridesDb: Array<{
      id: string;
      professionalId: string;
      date: Date;
      type: AvailabilityOverrideType;
      startTime: string | null;
      endTime: string | null;
      reason: string | null;
    }> = [];

    const rules = [1, 2, 3, 4, 5].map((dayOfWeek) => ({
      dayOfWeek,
      startTime: '09:00',
      endTime: '18:00',
      isActive: true,
    }));

    const prisma = {
      professional: {
        findFirst: vi
          .fn()
          .mockImplementation(
            async ({ where }: { where: { id?: string; slug?: string } }) =>
              where.id === profA.id || where.slug === profA.slug ? profA : null,
          ),
        findUnique: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id?: string } }) =>
            where.id === profA.id ? profA : null,
          ),
      },
      availabilityRule: { findMany: vi.fn().mockResolvedValue(rules) },
      availabilityOverride: {
        findMany: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
            overridesDb.filter((o) => o.professionalId === where.professionalId),
          ),
        deleteMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                professionalId: string;
                date: { gte: Date; lte: Date };
              };
            }) => {
              for (let i = overridesDb.length - 1; i >= 0; i -= 1) {
                const o = overridesDb[i]!;
                if (
                  o.professionalId === where.professionalId &&
                  o.date >= where.date.gte &&
                  o.date <= where.date.lte
                ) {
                  overridesDb.splice(i, 1);
                }
              }
              return { count: 0 };
            },
          ),
        createMany: vi
          .fn()
          .mockImplementation(
            async ({
              data,
            }: {
              data: Array<{
                professionalId: string;
                date: Date;
                type: AvailabilityOverrideType;
                startTime: string | null;
                endTime: string | null;
                reason: string | null;
              }>;
            }) => {
              for (const row of data) {
                overridesDb.push({ id: randomUUID(), ...row });
              }
              return { count: data.length };
            },
          ),
      },
      appointment: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { id: string; professionalId: string } }) => {
            const found = appointmentsDb.find(
              (a) => a.id === where.id && a.professionalId === where.professionalId,
            );
            return found ? { ...found, patient: patientA } : null;
          }),
        findMany: vi
          .fn()
          .mockImplementation(
            async ({
              where,
            }: {
              where: {
                professionalId: string;
                status?: { in?: AppointmentStatus[]; not?: AppointmentStatus };
                endsAt?: { gt?: Date };
                startsAt?: { lt?: Date };
              };
            }) => {
              return appointmentsDb
                .filter((a) => {
                  if (a.professionalId !== where.professionalId) return false;
                  if (where.status?.in && !where.status.in.includes(a.status)) {
                    return false;
                  }
                  if (where.endsAt?.gt && !(a.endsAt > where.endsAt.gt)) return false;
                  if (where.startsAt?.lt && !(a.startsAt < where.startsAt.lt)) {
                    return false;
                  }
                  return true;
                })
                .map((a) => ({ ...a, patient: patientA }));
            },
          ),
      },
      clinicalEvolution: {
        findFirst: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { professionalId: string; patientId: string } }) =>
            evolutionsDb.find(
              (e) =>
                e.professionalId === where.professionalId &&
                e.patientId === where.patientId,
            ) ?? null,
          ),
        findMany: vi
          .fn()
          .mockImplementation(async ({ where }: { where: { professionalId: string } }) =>
            evolutionsDb.filter((e) => e.professionalId === where.professionalId),
          ),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({
      env: makeEnv(),
      prisma,
      holidaysService: new HolidaysService({ disableExternalFetch: true }),
    });
    const cookieA = makeAuthCookie(profA.id);

    // 1. Pre-check period block without confirmation returns impacted CONFIRMED appointment and writes 0 overrides
    const precheckRes = await app.inject({
      method: 'POST',
      url: '/api/panel/availability/block-range',
      headers: { cookie: cookieA },
      payload: {
        startDate: day1Iso,
        endDate: day3Iso,
        reason: 'Congresso de Psicologia',
      },
    });
    expect(precheckRes.statusCode).toBe(200);
    const precheck = precheckRes.json();
    expect(precheck.applied).toBe(false);
    expect(precheck.requiresConfirmation).toBe(true);
    expect(precheck.impactedCount).toBe(1);
    expect(precheck.impactedAppointments[0].id).toBe(upcomingConfirmedId);
    expect(overridesDb).toHaveLength(0);

    // 2. Confirm period block writes BLOCK overrides across all 3 dates
    const confirmRes = await app.inject({
      method: 'POST',
      url: '/api/panel/availability/block-range',
      headers: { cookie: cookieA },
      payload: {
        startDate: day1Iso,
        endDate: day3Iso,
        reason: 'Congresso de Psicologia',
        confirmWithAppointments: true,
      },
    });
    expect(confirmRes.statusCode).toBe(200);
    const confirmed = confirmRes.json();
    expect(confirmed.applied).toBe(true);
    expect(confirmed.requiresConfirmation).toBe(false);
    expect(confirmed.blockedDaysCount).toBe(3);
    expect(confirmed.blockedDates).toEqual([day1Iso, day2Iso, day3Iso]);
    expect(overridesDb).toHaveLength(3);
    expect(overridesDb.every((o) => o.type === AvailabilityOverrideType.BLOCK)).toBe(true);

    // 3. Verify hasEvolution indicator on appointments list and detail endpoints
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/panel/appointments',
      headers: { cookie: cookieA },
    });
    expect(listRes.statusCode).toBe(200);
    const listed = listRes.json().appointments as Array<{
      id: string;
      status: string;
      hasEvolution: boolean;
    }>;
    expect(listed.find((a) => a.id === apptWithEvoId)?.hasEvolution).toBe(true);
    expect(listed.find((a) => a.id === apptWithoutEvoId)?.hasEvolution).toBe(false);
    expect(listed.find((a) => a.id === upcomingConfirmedId)?.hasEvolution).toBe(false);

    const detailWithEvo = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptWithEvoId}`,
      headers: { cookie: cookieA },
    });
    expect(detailWithEvo.statusCode).toBe(200);
    expect(detailWithEvo.json().appointment.hasEvolution).toBe(true);

    const detailWithoutEvo = await app.inject({
      method: 'GET',
      url: `/api/panel/appointments/${apptWithoutEvoId}`,
      headers: { cookie: cookieA },
    });
    expect(detailWithoutEvo.statusCode).toBe(200);
    expect(detailWithoutEvo.json().appointment.hasEvolution).toBe(false);
  });
});
