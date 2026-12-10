export type TimeFormatMode = '24h' | '12h';
export type Meridiem = 'AM' | 'PM';

/**
 * Strictly parses a typed time string according to the active 24h or 12h AM/PM mode.
 * Rejects letters or invalid characters, returning canonical 'HH:MM' (24h) or '' when invalid.
 */
export function parseStrictTimeInput(
  raw: string,
  format: TimeFormatMode,
  meridiem?: Meridiem | null,
): string {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  if (/[a-zA-Z]/.test(cleaned)) return '';
  if (!/^[0-9:]+$/.test(cleaned)) return '';

  let h = -1;
  let min = 0;

  if (cleaned.includes(':')) {
    const match = cleaned.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) return '';
    h = Number(match[1]);
    min = Number(match[2]);
  } else if (cleaned.length === 3) {
    h = Number(cleaned.slice(0, 1));
    min = Number(cleaned.slice(1));
  } else if (cleaned.length === 4) {
    h = Number(cleaned.slice(0, 2));
    min = Number(cleaned.slice(2));
  } else {
    return '';
  }

  if (Number.isNaN(h) || Number.isNaN(min) || min < 0 || min > 59) {
    return '';
  }

  if (format === '12h') {
    if (meridiem !== 'AM' && meridiem !== 'PM') return '';
    if (h < 1 || h > 12) return '';
    if (meridiem === 'AM') {
      if (h === 12) h = 0;
    } else if (h < 12) {
      h += 12;
    }
  } else if (h < 0 || h > 23) {
    return '';
  }

  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function formatTimeForMode(hhmm24: string, format: TimeFormatMode): string {
  const match = String(hhmm24 || '')
    .trim()
    .match(/^(\d{2}):(\d{2})$/);
  if (!match) return String(hhmm24 || '').trim();

  const h = Number(match[1]);
  const m = match[2];
  if (Number.isNaN(h) || h < 0 || h > 23) return String(hhmm24 || '').trim();

  if (format !== '12h') {
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  const suffix: Meridiem = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${suffix}`;
}

export function splitTimeForInput(
  hhmm24: string,
  format: TimeFormatMode,
): { value: string; meridiem: Meridiem } {
  const match = String(hhmm24 || '')
    .trim()
    .match(/^(\d{2}):(\d{2})$/);
  if (!match) return { value: '', meridiem: 'AM' };

  const h = Number(match[1]);
  const m = match[2];
  const meridiem: Meridiem = h >= 12 ? 'PM' : 'AM';

  if (format !== '12h') {
    return {
      value: `${String(h).padStart(2, '0')}:${m}`,
      meridiem,
    };
  }

  const h12 = h % 12 === 0 ? 12 : h % 12;
  return {
    value: `${String(h12).padStart(2, '0')}:${m}`,
    meridiem,
  };
}
