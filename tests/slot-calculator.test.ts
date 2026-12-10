import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import { dateOnlyIsoToUtcDate } from '../src/lib/date';
import {
  calculateAvailableDays,
  calculateSlotsForDate,
  ScheduleProfessionalConfig,
  WeeklyRuleInput,
} from '../src/modules/scheduling/slot-calculator';

const baseProfessional: ScheduleProfessionalConfig = {
  timezone: 'America/Sao_Paulo',
  timeFormat: '24h',
  sessionDurationMinutes: 50,
  bufferMinutes: 10,
  minAdvanceHours: 2,
  isBookingOpen: true,
  bookingOpenUntil: null,
  bookingWindowDays: 30,
};

const mondayToFridayRules: WeeklyRuleInput[] = [1, 2, 3, 4, 5].flatMap(
  (dayOfWeek) => [
    { dayOfWeek, startTime: '08:00', endTime: '12:00', isActive: true },
    { dayOfWeek, startTime: '14:00', endTime: '18:00', isActive: true },
  ],
);

describe('slot-calculator', () => {
  it('generates 50min slots with 10min buffer across morning and afternoon shifts', () => {
    // 2026-12-14 is Monday
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const slots = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      dateIso: '2026-12-14',
      now,
    });

    expect(slots.map((s) => s.label)).toEqual([
      '08:00',
      '09:00',
      '10:00',
      '11:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
    expect(slots[0]!.endsAt.getTime() - slots[0]!.startsAt.getTime()).toBe(
      50 * 60_000,
    );
  });

  it('enforces minimum 2-hour advance notice on the same day', () => {
    // Monday 2026-12-14 at 08:30 -> 2h later is 10:30, so 08:00, 09:00, 10:00 are excluded
    const now = DateTime.fromISO('2026-12-14T08:30:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const slots = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      dateIso: '2026-12-14',
      now,
    });

    expect(slots.map((s) => s.label)).toEqual([
      '11:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
  });

  it('excludes slots overlapping confirmed appointments including buffer boundaries', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const apptStart = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const apptEnd = DateTime.fromISO('2026-12-14T09:50:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const slots = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [{ startsAt: apptStart, endsAt: apptEnd }],
      dateIso: '2026-12-14',
      now,
    });

    // 09:00 is blocked; 08:00 (08:00-08:50 + 10min = 09:00) and 10:00 remain free
    expect(slots.map((s) => s.label)).toEqual([
      '08:00',
      '10:00',
      '11:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
  });

  it('returns empty when isBookingOpen is false', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const days = calculateAvailableDays({
      professional: { ...baseProfessional, isBookingOpen: false },
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      now,
    });

    expect(days).toEqual([]);
  });

  it('respects bookingOpenUntil cutoff date', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const days = calculateAvailableDays({
      professional: {
        ...baseProfessional,
        bookingOpenUntil: dateOnlyIsoToUtcDate('2026-12-15'),
      },
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      maxDays: 5,
      now,
    });

    expect(days.map((d) => d.dateIso)).toEqual(['2026-12-14', '2026-12-15']);
  });

  it('returns no slots in calculateSlotsForDate when dateIso exceeds bookingWindowDays', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const withinWindow = calculateSlotsForDate({
      professional: { ...baseProfessional, bookingWindowDays: 2 },
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      dateIso: '2026-12-15',
      now,
    });
    expect(withinWindow.length).toBeGreaterThan(0);

    const beyondWindow = calculateSlotsForDate({
      professional: { ...baseProfessional, bookingWindowDays: 2 },
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      dateIso: '2026-12-16',
      now,
    });
    expect(beyondWindow).toEqual([]);
  });

  it('handles full-day BLOCK and partial-range BLOCK overrides', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const fullDayBlocked = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-12-14'),
          type: 'BLOCK',
          startTime: null,
          endTime: null,
        },
      ],
      appointments: [],
      dateIso: '2026-12-14',
      now,
    });
    expect(fullDayBlocked).toEqual([]);

    const partialBlocked = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-12-14'),
          type: 'BLOCK',
          startTime: '14:00',
          endTime: '16:00',
        },
      ],
      appointments: [],
      dateIso: '2026-12-14',
      now,
    });
    expect(partialBlocked.map((s) => s.label)).toEqual([
      '08:00',
      '09:00',
      '10:00',
      '11:00',
      '16:00',
      '17:00',
    ]);
  });

  it('supports OPEN overrides on non-working days and combines with BLOCK', () => {
    // 2026-12-19 is Saturday
    const now = DateTime.fromISO('2026-12-18T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const slots = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-12-19'),
          type: 'OPEN',
          startTime: '09:00',
          endTime: '13:00',
        },
        {
          date: dateOnlyIsoToUtcDate('2026-12-19'),
          type: 'BLOCK',
          startTime: '11:00',
          endTime: '12:00',
        },
      ],
      appointments: [],
      dateIso: '2026-12-19',
      now,
    });

    expect(slots.map((s) => s.label)).toEqual(['09:00', '10:00', '12:00']);
  });

  it('skips closed/blocked days and returns up to 5 available days', () => {
    // Friday 2026-12-11 at 20:00 -> Sat/Sun closed, Mon 14 blocked full day -> returns Tue 15..Mon 21 (5 days)
    const now = DateTime.fromISO('2026-12-11T20:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const days = calculateAvailableDays({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [
        {
          date: dateOnlyIsoToUtcDate('2026-12-14'),
          type: 'BLOCK',
          startTime: null,
          endTime: null,
        },
      ],
      appointments: [],
      maxDays: 5,
      now,
    });

    expect(days.map((d) => d.dateIso)).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-21',
    ]);
  });

  it('blocks slots overlapping externalBusyIntervals without adding artificial buffer around personal events', () => {
    const now = DateTime.fromISO('2026-12-13T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    // Personal event from 09:00 to 10:00 should block 09:00-09:50, but allow 08:00-08:50 and 10:00-10:50
    const extStart = DateTime.fromISO('2026-12-14T09:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();
    const extEnd = DateTime.fromISO('2026-12-14T10:00:00', {
      zone: 'America/Sao_Paulo',
    }).toJSDate();

    const slots = calculateSlotsForDate({
      professional: baseProfessional,
      rules: mondayToFridayRules,
      overrides: [],
      appointments: [],
      externalBusyIntervals: [{ startsAt: extStart, endsAt: extEnd }],
      dateIso: '2026-12-14',
      now,
    });

    expect(slots.map((s) => s.label)).toEqual([
      '08:00',
      '10:00',
      '11:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
    ]);
  });
});
