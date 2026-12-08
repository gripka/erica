import {
  AvailabilityOverrideType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadEnv } from '../src/config/env';
import { signToken } from '../src/lib/crypto';
import { dateOnlyIsoToUtcDate } from '../src/lib/date';
import {
  calculateAvailableDays,
  calculateSlotsForDate,
} from '../src/modules/scheduling/slot-calculator';
import {
  computeBrazilNationalHolidaysFallback,
  HolidaysService,
} from '../src/services/holidays.service';

const TEST_SESSION_SECRET = randomBytes(32).toString('hex');
const TEST_TOKEN_KEY = randomBytes(32).toString('hex');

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
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 0,
    bookingWindowDays: 60,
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
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe('Brazilian National Holidays Blocking, Cache & Per-Professional Release', () => {
  it('fetches holidays from external JSON API with in-memory cache and falls back cleanly on network/HTTP errors', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { date: '2026-12-25', name: 'Natal' },
        { date: '2026-04-21', name: 'Tiradentes' },
        { date: '2026-01-01', name: 'Confraternização Universal' },
      ],
    });

    const service = new HolidaysService({
      fetchFn: mockFetch as unknown as typeof fetch,
      cacheTtlMs: 60_000,
    });

    const first = await service.getHolidaysForYear(2026);
    const second = await service.getHolidaysForYear(2026);

    expect(first.source).toBe('api');
    expect(first.holidays.map((h) => h.date)).toEqual([
      '2026-01-01',
      '2026-04-21',
      '2026-12-25',
    ]);
    expect(second).toEqual(first);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // Fallback when API fails or rejects
    const failingFetch = vi.fn().mockRejectedValue(new Error('network down'));
    const fallbackService = new HolidaysService({
      fetchFn: failingFetch as unknown as typeof fetch,
    });

    const fallback = await fallbackService.getHolidaysForYear(2026);
    expect(fallback.source).toBe('fallback');
    expect(fallback.holidays.map((h) => h.date)).toEqual(
      expect.arrayContaining([
        '2026-01-01',
        '2026-04-03', // Sexta-feira Santa
        '2026-04-21', // Tiradentes
        '2026-05-01',
        '2026-09-07',
        '2026-10-12',
        '2026-11-02',
        '2026-11-15',
        '2026-11-20', // Consciência Negra
        '2026-12-25',
      ]),
    );
    expect(computeBrazilNationalHolidaysFallback(2026).length).toBeGreaterThanOrEqual(12);
  });

  it('blocks national holidays by default in slot calculation unless the professional opens full-day or timed hours', () => {
    const config = {
      timezone: 'America/Sao_Paulo',
      sessionDurationMinutes: 50,
      bufferMinutes: 10,
      minAdvanceHours: 0,
      isBookingOpen: true,
      bookingOpenUntil: null,
      bookingWindowDays: 30,
    };

    // 2026-04-21 is a Tuesday (Tiradentes)
    const rules = [
      { dayOfWeek: 2, startTime: '09:00', endTime: '12:00', isActive: true },
      { dayOfWeek: 3, startTime: '09:00', endTime: '11:00', isActive: true },
    ];
    const now = new Date('2026-04-20T12:00:00.000Z');
    const holidayDates = new Set(['2026-04-21']);

    // Default blocked
    const blockedSlots = calculateSlotsForDate({
      professional: config,
      rules,
      overrides: [],
      appointments: [],
      holidayDates,
      dateIso: '2026-04-21',
      now,
    });
    expect(blockedSlots).toEqual([]);

    const daysBlocked = calculateAvailableDays({
      professional: config,
      rules,
      overrides: [],
      appointments: [],
      holidayDates,
      maxDays: 5,
      now,
    });
    expect(daysBlocked.some((d) => d.dateIso === '2026-04-21')).toBe(false);
    expect(daysBlocked.some((d) => d.dateIso === '2026-04-22')).toBe(true);

    // Full-day OPEN override follows weekly rules
    const fullDayOpen = calculateSlotsForDate({
      professional: config,
      rules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-04-21'),
          type: AvailabilityOverrideType.OPEN,
          startTime: null,
          endTime: null,
        },
      ],
      appointments: [],
      holidayDates,
      dateIso: '2026-04-21',
      now,
    });
    expect(fullDayOpen.map((s) => s.label)).toEqual(['09:00', '10:00', '11:00']);

    // Timed OPEN override restricts to explicit interval
    const timedOpen = calculateSlotsForDate({
      professional: config,
      rules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-04-21'),
          type: AvailabilityOverrideType.OPEN,
          startTime: '14:00',
          endTime: '16:00',
        },
      ],
      appointments: [],
      holidayDates,
      dateIso: '2026-04-21',
      now,
    });
    expect(timedOpen.map((s) => s.label)).toEqual(['14:00', '15:00']);
  });

  it('allows each professional to open/close future holidays via panel API with strict professional_id isolation on public booking', async () => {
    const profA = makeProfessional({
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      slug: 'prof-a',
      bookingWindowDays: 400,
    });
    const profB = makeProfessional({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'prof-b',
      email: 'bruna@exemplo.com',
      googleSub: 'sub-b',
      bookingWindowDays: 400,
    });

    const nextYear = new Date().getUTCFullYear() + 1;
    const holidayIso = `${nextYear}-12-25`;
    const holidayWeekday = new Date(`${holidayIso}T12:00:00.000Z`).getUTCDay() || 7;

    const holidaysService = new HolidaysService({
      fetchFn: (async () => ({
        ok: true,
        json: async () => [
          { date: `${nextYear}-01-01`, name: 'Confraternização Universal' },
          { date: holidayIso, name: 'Natal' },
        ],
      })) as unknown as typeof fetch,
    });

    const rulesDb = [
      {
        id: 'rule-a',
        professionalId: profA.id,
        dayOfWeek: holidayWeekday,
        startTime: '09:00',
        endTime: '11:00',
        isActive: true,
      },
      {
        id: 'rule-b',
        professionalId: profB.id,
        dayOfWeek: holidayWeekday,
        startTime: '09:00',
        endTime: '11:00',
        isActive: true,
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
      createdAt: Date;
      updatedAt: Date;
    }> = [];

    let ovSeq = 1;
    const prisma = {
      professional: {
        findFirst: vi.fn().mockImplementation(async ({ where }: { where: { id?: string; slug?: string } }) => {
          if (where.id === profA.id || where.slug === profA.slug) return profA;
          if (where.id === profB.id || where.slug === profB.slug) return profB;
          return null;
        }),
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { id?: string } }) => {
          if (where.id === profA.id) return profA;
          if (where.id === profB.id) return profB;
          return null;
        }),
      },
      availabilityRule: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; dayOfWeek?: number } }) => {
          return rulesDb.filter(
            (r) =>
              r.professionalId === where.professionalId &&
              (where.dayOfWeek === undefined || r.dayOfWeek === where.dayOfWeek),
          );
        }),
      },
      availabilityOverride: {
        findMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; date?: Date } }) => {
          return overridesDb.filter((o) => {
            if (o.professionalId !== where.professionalId) return false;
            if (where.date instanceof Date) {
              return o.date.getTime() === where.date.getTime();
            }
            return true;
          });
        }),
        deleteMany: vi.fn().mockImplementation(async ({ where }: { where: { professionalId: string; date?: Date; type?: AvailabilityOverrideType } }) => {
          let removed = 0;
          for (let i = overridesDb.length - 1; i >= 0; i -= 1) {
            const o = overridesDb[i]!;
            if (o.professionalId !== where.professionalId) continue;
            if (where.date instanceof Date && o.date.getTime() !== where.date.getTime()) {
              continue;
            }
            if (where.type && o.type !== where.type) continue;
            overridesDb.splice(i, 1);
            removed += 1;
          }
          return { count: removed };
        }),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: `ov-${ovSeq++}`,
            professionalId: String(data.professionalId),
            date: data.date as Date,
            type: data.type as AvailabilityOverrideType,
            startTime: (data.startTime as string | null) ?? null,
            endTime: (data.endTime as string | null) ?? null,
            reason: (data.reason as string | null) ?? null,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          overridesDb.push(created);
          return created;
        }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      $transaction: vi.fn().mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => cb(prisma)),
    } as unknown as PrismaClient;

    const app = await buildApp({ env: makeEnv(), prisma, holidaysService });
    const cookieA = `agenda_session=${signToken({ pid: profA.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;
    const cookieB = `agenda_session=${signToken({ pid: profB.id, exp: Date.now() + 60_000 }, TEST_SESSION_SECRET)}`;

    // 1. Before opening, both Prof A and Prof B block the holiday
    const slotsABefore = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${holidayIso}`,
    });
    expect(slotsABefore.statusCode).toBe(200);
    expect(slotsABefore.json().slots).toEqual([]);

    // 2. Prof A lists holidays -> blocked by default
    const listA1 = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    expect(listA1.statusCode).toBe(200);
    expect(listA1.json().source).toBe('api');
    const natalA1 = (listA1.json().holidays as Array<{ date: string; isOpen: boolean }>).find(
      (h) => h.date === holidayIso,
    );
    expect(natalA1?.isOpen).toBe(false);

    // 3. Prof A opens holiday date -> Prof A gets slots, Prof B stays blocked
    const openRes = await app.inject({
      method: 'POST',
      url: `/api/panel/holidays/${holidayIso}/open`,
      headers: { cookie: cookieA },
      payload: {},
    });
    expect(openRes.statusCode).toBe(200);
    expect(openRes.json().isOpen).toBe(true);

    const slotsAAfter = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${holidayIso}`,
    });
    expect(slotsAAfter.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '10:00',
    ]);

    const slotsBAfter = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-b/slots?date=${holidayIso}`,
    });
    expect(slotsBAfter.json().slots).toEqual([]);

    const listB = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieB },
    });
    const natalB = (listB.json().holidays as Array<{ date: string; isOpen: boolean }>).find(
      (h) => h.date === holidayIso,
    );
    expect(natalB?.isOpen).toBe(false);

    // 4. Prof A reverts to default block
    const closeRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/holidays/${holidayIso}/open`,
      headers: { cookie: cookieA },
    });
    expect(closeRes.statusCode).toBe(200);
    expect(closeRes.json().isOpen).toBe(false);

    const slotsAReverted = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${holidayIso}`,
    });
    expect(slotsAReverted.json().slots).toEqual([]);

    // Non-holiday date rejected with 404
    const nonHolidayRes = await app.inject({
      method: 'POST',
      url: `/api/panel/holidays/${nextYear}-07-14/open`,
      headers: { cookie: cookieA },
      payload: {},
    });
    expect(nonHolidayRes.statusCode).toBe(404);
  });
});
