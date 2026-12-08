import { AvailabilityOverrideType } from '@prisma/client';
import { DateTime } from 'luxon';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import {
  formatDateLabelPtBr,
  parseLocalDateTime,
  timeToMinutes,
  toDateOnlyIso,
} from '../../lib/date';
import { AvailableDay, TimeSlot } from '../../providers/calendar/calendar.provider';

export interface ScheduleProfessionalConfig {
  timezone: string;
  sessionDurationMinutes: number;
  bufferMinutes: number;
  minAdvanceHours: number;
  isBookingOpen: boolean;
  bookingOpenUntil: Date | null;
  bookingWindowDays: number;
}

export interface WeeklyRuleInput {
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  startTime: string; // "HH:mm"
  endTime: string;   // "HH:mm"
  isActive: boolean;
}

export interface OverrideInput {
  date: Date;
  type: AvailabilityOverrideType;
  startTime: string | null;
  endTime: string | null;
}

export interface BusyAppointmentInput {
  startsAt: Date;
  endsAt: Date;
}

interface MinuteInterval {
  start: number;
  end: number;
}

export interface BufferedBusyInterval {
  startMs: number;
  endMs: number;
  endWithBufferMs: number;
}

export function normalizeBufferMinutes(
  bufferMinutes: number | null | undefined,
): number {
  if (typeof bufferMinutes !== 'number' || !Number.isFinite(bufferMinutes)) {
    return 0;
  }
  return Math.max(0, Math.floor(bufferMinutes));
}

export function computeBusyIntervalsWithBuffer(
  appointments: BusyAppointmentInput[],
  bufferMinutes: number,
): BufferedBusyInterval[] {
  const bufferMs = normalizeBufferMinutes(bufferMinutes) * 60_000;
  return appointments.map((appt) => {
    const startMs = appt.startsAt.getTime();
    const endMs = appt.endsAt.getTime();
    return {
      startMs,
      endMs,
      endWithBufferMs: endMs + bufferMs,
    };
  });
}

function coalesceIntervals(intervals: MinuteInterval[]): MinuteInterval[] {
  const valid = intervals
    .filter((item) => item.end > item.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  if (valid.length === 0) {
    return [];
  }

  const merged: MinuteInterval[] = [{ ...valid[0]! }];
  for (let i = 1; i < valid.length; i += 1) {
    const current = valid[i]!;
    const last = merged[merged.length - 1]!;
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

function subtractInterval(
  intervals: MinuteInterval[],
  block: MinuteInterval,
): MinuteInterval[] {
  const result: MinuteInterval[] = [];
  for (const item of intervals) {
    if (block.end <= item.start || block.start >= item.end) {
      result.push(item);
      continue;
    }
    if (block.start > item.start) {
      result.push({ start: item.start, end: block.start });
    }
    if (block.end < item.end) {
      result.push({ start: block.end, end: item.end });
    }
  }
  return result;
}

export function calculateSlotsForDate(params: {
  professional: ScheduleProfessionalConfig;
  rules: WeeklyRuleInput[];
  overrides: OverrideInput[];
  appointments: BusyAppointmentInput[];
  externalBusyIntervals?: BusyAppointmentInput[];
  holidayDates?: ReadonlySet<string>;
  dateIso: string;
  now?: Date;
}): TimeSlot[] {
  const {
    professional,
    rules,
    overrides,
    appointments,
    externalBusyIntervals = [],
    holidayDates,
    dateIso,
  } = params;
  const now = params.now ?? new Date();

  if (!professional.isBookingOpen) {
    return [];
  }

  if (professional.bookingOpenUntil) {
    const openUntilIso = toDateOnlyIso(professional.bookingOpenUntil);
    if (dateIso > openUntilIso) {
      return [];
    }
  }

  const todayDt = DateTime.fromJSDate(now, { zone: professional.timezone }).startOf('day');
  const maxWindowEndIso = todayDt
    .plus({ days: Math.max(0, professional.bookingWindowDays) })
    .toISODate()!;
  if (dateIso > maxWindowEndIso) {
    return [];
  }

  const dayDt = DateTime.fromISO(dateIso, { zone: professional.timezone });
  if (!dayDt.isValid) {
    return [];
  }

  const weekday = dayDt.weekday; // 1..7

  // 1. Base weekly intervals
  let openIntervals: MinuteInterval[] = rules
    .filter((rule) => rule.isActive && rule.dayOfWeek === weekday)
    .map((rule) => ({
      start: timeToMinutes(rule.startTime),
      end: timeToMinutes(rule.endTime),
    }));

  // 2. Filter overrides matching the target date (UTC date-only comparison)
  const dayOverrides = overrides.filter(
    (override) => toDateOnlyIso(override.date) === dateIso,
  );

  // 2b. National holidays are blocked by default unless the professional explicitly opens the date
  const isHoliday = Boolean(holidayDates?.has(dateIso));
  if (isHoliday) {
    const hasAnyOpenOverride = dayOverrides.some((o) => o.type === 'OPEN');
    if (!hasAnyOpenOverride) {
      return [];
    }
    const hasFullDayOpenOverride = dayOverrides.some(
      (o) => o.type === 'OPEN' && o.startTime === null && o.endTime === null,
    );
    if (!hasFullDayOpenOverride) {
      openIntervals = [];
    }
  }

  // 3. Add OPEN overrides
  for (const override of dayOverrides) {
    if (
      override.type === 'OPEN' &&
      override.startTime !== null &&
      override.endTime !== null
    ) {
      openIntervals.push({
        start: timeToMinutes(override.startTime),
        end: timeToMinutes(override.endTime),
      });
    }
  }

  openIntervals = coalesceIntervals(openIntervals);
  if (openIntervals.length === 0) {
    return [];
  }

  // 4. Apply BLOCK overrides
  for (const override of dayOverrides) {
    if (override.type === 'BLOCK') {
      if (override.startTime === null && override.endTime === null) {
        return [];
      }
      if (override.startTime !== null && override.endTime !== null) {
        openIntervals = subtractInterval(openIntervals, {
          start: timeToMinutes(override.startTime),
          end: timeToMinutes(override.endTime),
        });
      }
    }
  }

  openIntervals = coalesceIntervals(openIntervals);
  if (openIntervals.length === 0) {
    return [];
  }

  const safeBufferMinutes = normalizeBufferMinutes(professional.bufferMinutes);
  const sessionMs = professional.sessionDurationMinutes * 60_000;
  const bufferMs = safeBufferMinutes * 60_000;
  const stepMinutes =
    professional.sessionDurationMinutes + safeBufferMinutes;

  if (professional.sessionDurationMinutes <= 0 || stepMinutes <= 0) {
    return [];
  }

  const minAllowedStartMs =
    now.getTime() + professional.minAdvanceHours * 60 * 60_000;

  // Busy intervals include buffer time after each existing confirmed appointment
  const busyIntervals = computeBusyIntervalsWithBuffer(
    appointments,
    safeBufferMinutes,
  );

  // External personal commitments (Google Calendar) block direct overlap without adding session buffer
  const externalBusyMs = externalBusyIntervals.map((item) => ({
    startMs: item.startsAt.getTime(),
    endMs: item.endsAt.getTime(),
  }));

  const slots: TimeSlot[] = [];

  for (const interval of openIntervals) {
    for (
      let cursorMinutes = interval.start;
      cursorMinutes + professional.sessionDurationMinutes <= interval.end;
      cursorMinutes += stepMinutes
    ) {
      const hour = Math.floor(cursorMinutes / 60);
      const minute = cursorMinutes % 60;
      const label = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

      const startDt = parseLocalDateTime(dateIso, label, professional.timezone);
      const startMs = startDt.toMillis();
      const endMs = startMs + sessionMs;

      if (startMs < minAllowedStartMs) {
        continue;
      }

      const candidateEndWithBufferMs = endMs + bufferMs;
      const hasLocalConflict = busyIntervals.some(
        (busy) =>
          startMs < busy.endWithBufferMs &&
          candidateEndWithBufferMs > busy.startMs,
      );

      if (hasLocalConflict) {
        continue;
      }

      const hasExternalConflict = externalBusyMs.some(
        (busy) => startMs < busy.endMs && endMs > busy.startMs,
      );

      if (hasExternalConflict) {
        continue;
      }

      slots.push({
        startsAt: new Date(startMs),
        endsAt: new Date(endMs),
        label,
      });
    }
  }

  return slots;
}

export function calculateAvailableDays(params: {
  professional: ScheduleProfessionalConfig;
  rules: WeeklyRuleInput[];
  overrides: OverrideInput[];
  appointments: BusyAppointmentInput[];
  externalBusyIntervals?: BusyAppointmentInput[];
  holidayDates?: ReadonlySet<string>;
  maxDays?: number;
  now?: Date;
}): AvailableDay[] {
  const {
    professional,
    rules,
    overrides,
    appointments,
    externalBusyIntervals = [],
    holidayDates,
  } = params;
  const maxDays = params.maxDays ?? MAX_OFFERED_DAYS;
  const now = params.now ?? new Date();

  if (!professional.isBookingOpen || maxDays <= 0) {
    return [];
  }

  const todayDt = DateTime.fromJSDate(now, { zone: professional.timezone }).startOf('day');
  const todayIso = todayDt.toISODate()!;
  const maxWindowEndDt = todayDt.plus({ days: Math.max(0, professional.bookingWindowDays) });
  let effectiveEndIso = maxWindowEndDt.toISODate()!;

  if (professional.bookingOpenUntil) {
    const openUntilIso = toDateOnlyIso(professional.bookingOpenUntil);
    if (openUntilIso < effectiveEndIso) {
      effectiveEndIso = openUntilIso;
    }
  }

  if (effectiveEndIso < todayIso) {
    return [];
  }

  const result: AvailableDay[] = [];
  let cursor = todayDt;

  while (result.length < maxDays) {
    const dateIso = cursor.toISODate()!;
    if (dateIso > effectiveEndIso) {
      break;
    }

    const slots = calculateSlotsForDate({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals,
      holidayDates,
      dateIso,
      now,
    });

    if (slots.length > 0) {
      result.push({
        dateIso,
        label: formatDateLabelPtBr(dateIso, professional.timezone),
        slotsCount: slots.length,
      });
    }

    cursor = cursor.plus({ days: 1 });
  }

  return result;
}
