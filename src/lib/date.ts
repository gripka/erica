import { DateTime } from 'luxon';

const WEEKDAY_SHORT_PT_BR: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom',
};

export function timeToMinutes(time: string): number {
  const parts = time.split(':');
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (
    parts.length !== 2 ||
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    throw new Error(`Horário inválido: ${time}`);
  }
  return hours * 60 + minutes;
}

export function minutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function parseLocalDateTime(
  dateIso: string,
  time: string,
  timezone: string,
): DateTime {
  const dt = DateTime.fromISO(`${dateIso}T${time}:00`, { zone: timezone });
  if (!dt.isValid) {
    throw new Error(`Data/hora inválida: ${dateIso} ${time} (${dt.invalidReason ?? 'unknown'})`);
  }
  return dt;
}

/**
 * Prisma returns @db.Date columns as UTC midnight (YYYY-MM-DDT00:00:00.000Z).
 * Always extract the calendar date in UTC so local timezone offsets do not shift it to the previous day.
 */
export function toDateOnlyIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dateOnlyIsoToUtcDate(dateIso: string): Date {
  return new Date(`${dateIso}T00:00:00.000Z`);
}

export function formatDateLabelPtBr(dateIso: string, timezone: string): string {
  const dt = DateTime.fromISO(dateIso, { zone: timezone });
  const weekday = WEEKDAY_SHORT_PT_BR[dt.weekday] ?? '';
  return `${weekday}, ${dt.toFormat('dd/MM')}`;
}

export function formatFullDatePtBr(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date, { zone: timezone }).toFormat('dd/MM/yyyy');
}

export function formatTimePtBr(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date, { zone: timezone }).toFormat('HH:mm');
}

export function formatDateTimePtBr(date: Date, timezone: string): string {
  const dt = DateTime.fromJSDate(date, { zone: timezone });
  const weekday = WEEKDAY_SHORT_PT_BR[dt.weekday] ?? '';
  return `${weekday}, ${dt.toFormat('dd/MM/yyyy')} às ${dt.toFormat('HH:mm')}`;
}
