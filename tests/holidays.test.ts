import {
  AvailabilityOverrideType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  getRollingHolidayYears,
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
    timeFormat: '24h',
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
      timeFormat: '24h',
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
          const startTime = (data.startTime as string | null) ?? null;
          const endTime = (data.endTime as string | null) ?? null;
          const validFullDay = startTime === null && endTime === null;
          const validRange = startTime !== null && endTime !== null && endTime > startTime;
          if (!validFullDay && !validRange) {
            throw new Error('chk_availability_overrides_time_range violated');
          }
          const created = {
            id: `ov-${ovSeq++}`,
            professionalId: String(data.professionalId),
            date: data.date as Date,
            type: data.type as AvailabilityOverrideType,
            startTime,
            endTime,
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

    const publicProfABefore = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/prof-a',
    });
    expect(publicProfABefore.statusCode).toBe(200);
    expect(
      (publicProfABefore.json().availableDays as Array<{ dateIso: string }>).some(
        (d) => d.dateIso === holidayIso,
      ),
    ).toBe(false);

    const previewABefore = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${holidayIso}`,
      headers: { cookie: cookieA },
    });
    expect(previewABefore.statusCode).toBe(200);
    expect(previewABefore.json().holiday).toEqual({
      date: holidayIso,
      name: 'Natal',
      isOpen: false,
      customStartTime: null,
      customEndTime: null,
    });
    expect(previewABefore.json().freeSlots).toEqual([]);

    // 2. Prof A lists holidays -> blocked by default with holiday name
    const listA1 = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    expect(listA1.statusCode).toBe(200);
    expect(listA1.json().source).toBe('api');
    const natalA1 = (
      listA1.json().holidays as Array<{ date: string; name: string; isOpen: boolean }>
    ).find((h) => h.date === holidayIso);
    expect(natalA1?.name).toBe('Natal');
    expect(natalA1?.isOpen).toBe(false);

    // 3. Prof A opens holiday date -> Prof A gets slots and open status, Prof B stays blocked
    const openRes = await app.inject({
      method: 'POST',
      url: `/api/panel/holidays/${holidayIso}/open`,
      headers: { cookie: cookieA },
      payload: {},
    });
    expect(openRes.statusCode).toBe(200);
    expect(openRes.json().name).toBe('Natal');
    expect(openRes.json().isOpen).toBe(true);

    const listA2 = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieA },
    });
    const natalA2 = (
      listA2.json().holidays as Array<{ date: string; name: string; isOpen: boolean }>
    ).find((h) => h.date === holidayIso);
    expect(natalA2?.name).toBe('Natal');
    expect(natalA2?.isOpen).toBe(true);

    const previewAAfter = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${holidayIso}`,
      headers: { cookie: cookieA },
    });
    expect(previewAAfter.statusCode).toBe(200);
    expect(previewAAfter.json().holiday).toEqual({
      date: holidayIso,
      name: 'Natal',
      isOpen: true,
      customStartTime: null,
      customEndTime: null,
    });
    expect(previewAAfter.json().freeSlots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '10:00',
    ]);

    const slotsAAfter = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${holidayIso}`,
    });
    expect(slotsAAfter.json().slots.map((s: { time: string }) => s.time)).toEqual([
      '09:00',
      '10:00',
    ]);

    const publicProfAAfter = await app.inject({
      method: 'GET',
      url: '/api/public/professionals/prof-a',
    });
    expect(
      (publicProfAAfter.json().availableDays as Array<{ dateIso: string }>).some(
        (d) => d.dateIso === holidayIso,
      ),
    ).toBe(true);

    const slotsBAfter = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-b/slots?date=${holidayIso}`,
    });
    expect(slotsBAfter.json().slots).toEqual([]);

    const previewBAfter = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${holidayIso}`,
      headers: { cookie: cookieB },
    });
    expect(previewBAfter.statusCode).toBe(200);
    expect(previewBAfter.json().holiday).toEqual({
      date: holidayIso,
      name: 'Natal',
      isOpen: false,
      customStartTime: null,
      customEndTime: null,
    });
    expect(previewBAfter.json().freeSlots).toEqual([]);

    const listB = await app.inject({
      method: 'GET',
      url: `/api/panel/holidays?year=${nextYear}`,
      headers: { cookie: cookieB },
    });
    const natalB = (
      listB.json().holidays as Array<{ date: string; name: string; isOpen: boolean }>
    ).find((h) => h.date === holidayIso);
    expect(natalB?.name).toBe('Natal');
    expect(natalB?.isOpen).toBe(false);

    // 4. Prof A reverts to default block -> holiday name preserved, slots cleared
    const closeRes = await app.inject({
      method: 'DELETE',
      url: `/api/panel/holidays/${holidayIso}/open`,
      headers: { cookie: cookieA },
    });
    expect(closeRes.statusCode).toBe(200);
    expect(closeRes.json().name).toBe('Natal');
    expect(closeRes.json().isOpen).toBe(false);

    const previewAReverted = await app.inject({
      method: 'GET',
      url: `/api/panel/slots-preview?date=${holidayIso}`,
      headers: { cookie: cookieA },
    });
    expect(previewAReverted.json().holiday?.isOpen).toBe(false);
    expect(previewAReverted.json().freeSlots).toEqual([]);

    const slotsAReverted = await app.inject({
      method: 'GET',
      url: `/api/public/professionals/prof-a/slots?date=${holidayIso}`,
    });
    expect(slotsAReverted.json().slots).toEqual([]);

    // 5. Rolling years & on-demand future year resolution
    expect(getRollingHolidayYears(new Date('2026-06-15T12:00:00.000Z'))).toEqual({
      currentYear: 2026,
      nextYear: 2027,
      years: [2026, 2027],
    });
    expect(getRollingHolidayYears(new Date('2029-11-20T12:00:00.000Z'))).toEqual({
      currentYear: 2029,
      nextYear: 2030,
      years: [2029, 2030],
    });

    const mockRollingFetch = vi.fn().mockImplementation(async (url: string) => ({
      ok: true,
      json: async () => {
        const yr = String(url).slice(-4);
        return [{ date: `${yr}-01-01`, name: 'Confraternização Universal' }];
      },
    }));
    const rollingService = new HolidaysService({
      fetchFn: mockRollingFetch as unknown as typeof fetch,
    });
    const rollingRes = await rollingService.getHolidaysForCurrentAndNextYear(
      new Date('2029-11-20T12:00:00.000Z'),
    );
    expect(rollingRes.years).toEqual([2029, 2030]);
    expect(rollingRes.byYear[2029]?.holidays[0]?.date).toBe('2029-01-01');
    expect(rollingRes.byYear[2030]?.holidays[0]?.date).toBe('2030-01-01');

    const currentYear = new Date().getUTCFullYear();
    const listDefaultA = await app.inject({
      method: 'GET',
      url: '/api/panel/holidays',
      headers: { cookie: cookieA },
    });
    expect(listDefaultA.statusCode).toBe(200);
    expect(listDefaultA.json().currentYear).toBe(currentYear);
    expect(listDefaultA.json().nextYear).toBe(currentYear + 1);
    expect(listDefaultA.json().availableYears).toEqual([currentYear, currentYear + 1]);

    const onDemandRes = await app.inject({
      method: 'GET',
      url: '/api/panel/holidays?year=2031',
      headers: { cookie: cookieA },
    });
    expect(onDemandRes.statusCode).toBe(200);
    expect(onDemandRes.json().year).toBe(2031);
    expect(onDemandRes.json().availableYears).toEqual([
      currentYear,
      currentYear + 1,
      2031,
    ]);
    expect(onDemandRes.json().holidays.length).toBeGreaterThanOrEqual(12);

    // Non-holiday date rejected with 404
    const nonHolidayRes = await app.inject({
      method: 'POST',
      url: `/api/panel/holidays/${nextYear}-07-14/open`,
      headers: { cookie: cookieA },
      payload: {},
    });
    expect(nonHolidayRes.statusCode).toBe(404);
  });

  it('renders /painel with holiday color states, holiday name tags/banners, valid inline JS, and matching DOM IDs', async () => {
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

    // Holiday visual styles, containers, and pt-BR status/action copy
    expect(appJs).toContain('holiday-blocked');
    expect(appJs).toContain('holiday-open');
    expect(appJs).toContain('month-holiday-tag');
    expect(appJs).toContain('month-holiday-lock');
    expect(html).toContain('holiday-slim-bar');
    expect(html).toContain('holiday-day-banner');
    expect(appJs).toContain('week-holiday-chip');
    expect(appJs).toContain('holiday-card');
    expect(html).toContain('id="month-selected-day-holiday"');
    expect(html).toContain('id="holidays-summary"');
    expect(appJs).toContain('Feriado nacional');
    expect(appJs).toContain('Aberto para atendimento');
    expect(appJs).toContain('Abrir para atendimento');
    expect(appJs).toContain('Voltar para bloqueado');
    expect(appJs).toContain('Abrir dia');
    expect(appJs).toContain('Bloquear dia');
    const baseCssRes = await app.inject({ method: 'GET', url: '/panel-base.css?v=18' });
    expect(baseCssRes.statusCode).toBe(200);
    expect(baseCssRes.body).toContain('.holiday-day-banner:not(.holiday-slim-bar)');
    expect(baseCssRes.body).toContain('display: inline-flex;');
    expect(baseCssRes.body).toContain('line-height: 1;');

    // Privacy Mode (blur) button, localStorage persistence, and blur classes
    expect(html).toContain('id="privacy-toggle-btn"');
    expect(html).toContain('agenda_psico_privacy_mode_v1');
    expect(html).toContain('privacy-mode');
    expect(html).toContain('privacy-blur');

    // Refactored row/modal hierarchy, dynamic holiday years selector, and zero decorative emojis
    expect(baseCssRes.body).toContain('.appt-row');
    expect(appJs).toContain('buildAppointmentRow');
    expect(appJs).toContain('renderAppointmentDetailTabs');
    expect(html).toContain('id="ad-summary"');
    expect(html).toContain('id="ad-tabs"');
    expect(html).toContain('id="ad-pane-session"');
    expect(html).toContain('id="ad-pane-finance"');
    expect(html).toContain('id="ad-pane-clinical"');
    expect(html).toContain('ad-section');
    expect(appJs).toContain('syncHolidaysYearOptions');
    expect(html).not.toContain('&#128197;');
    expect(html).not.toContain('&#9776;');
    expect(html).not.toContain('&#10003;');
    expect(html).not.toContain('⏳');
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    expect(appJs).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);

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

  it('includes migration fixing chk_availability_overrides_time_range for full-day OPEN holiday overrides', () => {
    const migrationPath = resolve(
      __dirname,
      '../prisma/migrations/20261220000000_stage9_holiday_open_override_check/migration.sql',
    );
    expect(existsSync(migrationPath)).toBe(true);
    const sql = readFileSync(migrationPath, 'utf8');
    expect(sql).toContain('DROP CONSTRAINT IF EXISTS "chk_availability_overrides_time_range"');
    expect(sql).toContain('ADD CONSTRAINT "chk_availability_overrides_time_range" CHECK');
    expect(sql).toContain('"start_time" IS NULL AND "end_time" IS NULL');
    expect(sql).not.toContain(`"type" = 'BLOCK'`);
  });
});
