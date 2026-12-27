import { AppointmentModality, AppointmentStatus, Professional } from '@prisma/client';

export type GoogleReminderMethod = 'popup' | 'email';

export interface GoogleReminderOverride {
  method: GoogleReminderMethod;
  minutes: number;
}

export interface GoogleCalendarRemindersConfig {
  useDefault: boolean;
  overrides: GoogleReminderOverride[];
}

export interface GoogleCalendarListItem {
  id: string;
  summary: string;
  primary: boolean;
  backgroundColor: string | null;
  accessRole: 'owner' | 'writer';
}

export const GOOGLE_CALENDAR_COLOR_PALETTE = [
  { hex: '#134a31', label: 'Verde VernaPsi' },
  { hex: '#1f6f5b', label: 'Verde consultório' },
  { hex: '#2563eb', label: 'Azul' },
  { hex: '#4f46e5', label: 'Índigo' },
  { hex: '#7c3aed', label: 'Violeta' },
  { hex: '#d97706', label: 'Âmbar' },
  { hex: '#c2410c', label: 'Terracota' },
  { hex: '#475569', label: 'Grafite' },
] as const;

export function resolveGoogleCalendarForegroundColor(
  backgroundColor: string,
): '#ffffff' | '#111827' {
  const match = /^#([0-9a-fA-F]{6})$/.exec(backgroundColor.trim());
  if (!match) {
    return '#ffffff';
  }
  const intVal = Number.parseInt(match[1]!, 16);
  const r = ((intVal >> 16) & 255) / 255;
  const g = ((intVal >> 8) & 255) / 255;
  const b = (intVal & 255) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const luminance =
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.52 ? '#111827' : '#ffffff';
}

export interface UpdateGoogleCalendarColorInput {
  calendarId: string;
  backgroundColor: string;
  foregroundColor?: string;
}

export const DEFAULT_DEDICATED_CALENDAR_REMINDERS: GoogleReminderOverride[] = [
  { method: 'popup', minutes: 30 },
  { method: 'popup', minutes: 10 },
];

export interface CreateDedicatedGoogleCalendarInput {
  summary: string;
  description?: string;
  timeZone: string;
  backgroundColor?: string;
  foregroundColor?: string;
  defaultReminders?: GoogleReminderOverride[];
}

export function normalizeGoogleCalendarReminders(
  raw: unknown,
): GoogleCalendarRemindersConfig {
  if (!raw || typeof raw !== 'object') {
    return { useDefault: true, overrides: [] };
  }
  const obj = raw as { useDefault?: unknown; overrides?: unknown };
  const useDefault = obj.useDefault !== false;
  if (useDefault) {
    return { useDefault: true, overrides: [] };
  }

  const rawOverrides = Array.isArray(obj.overrides) ? obj.overrides : [];
  const overrides: GoogleReminderOverride[] = [];
  for (const item of rawOverrides) {
    if (overrides.length >= 5) break;
    if (!item || typeof item !== 'object') continue;
    const method = (item as { method?: unknown }).method;
    const minutes = (item as { minutes?: unknown }).minutes;
    if (
      (method === 'popup' || method === 'email') &&
      typeof minutes === 'number' &&
      Number.isInteger(minutes) &&
      minutes >= 0 &&
      minutes <= 40320
    ) {
      overrides.push({ method, minutes });
    }
  }

  return { useDefault: false, overrides };
}

export interface TimeSlot {
  startsAt: Date;
  endsAt: Date;
  label: string;
}

export interface AvailableDay {
  dateIso: string;
  label: string;
  slotsCount: number;
}

export interface CreateCalendarEventInput {
  professionalId: string;
  patientId: string | null;
  patientName: string;
  patientEmail?: string | null;
  requesterName?: string | null;
  requesterPhone?: string | null;
  requesterEmail?: string | null;
  requesterNotes?: string | null;
  startsAt: Date;
  endsAt: Date;
  modality?: AppointmentModality;
  initialStatus?: AppointmentStatus;
  notes?: string | null;
  priceCents?: number | null;
  recurrenceGroupId?: string | null;
  roomId?: string | null;
  clinicId?: string | null;
  bypassScheduleRules?: boolean;
  lgpdConsentAt?: Date;
}

export interface UpdateCalendarEventInput {
  professionalId: string;
  appointmentId: string;
  googleEventId?: string | null;
  patientName: string;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  modality?: AppointmentModality;
  notes?: string | null;
  createGoogleMeet?: boolean;
}

export interface GoogleCalendarEventSnapshot {
  id: string;
  status: string;
  startsAt: Date | null;
  endsAt: Date | null;
}

export interface GoogleReconcileResult {
  connected: boolean;
  checked: number;
  conflictsFound: number;
  cleared: number;
  skippedCooldown: boolean;
  retryAfterSeconds?: number;
  needsReconnect: boolean;
  error?: string | null;
}

export type GoogleSyncStatus = 'NOT_APPLICABLE' | 'SYNCED' | 'PENDING' | 'FAILED';

export interface CreatedCalendarEvent {
  appointmentId: string;
  googleEventId: string | null;
  meetingUrl?: string | null;
  googleSyncStatus?: GoogleSyncStatus;
  googleSyncError?: string | null;
  status?: AppointmentStatus;
  startsAt: Date;
  endsAt: Date;
}

export interface SyncApprovedEventInput {
  professionalId: string;
  appointmentId: string;
  patientName: string;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  modality?: AppointmentModality;
  notes?: string | null;
}

export interface CancelCalendarEventInput {
  professionalId: string;
  appointmentId: string;
}

export interface CalendarProvider {
  getAvailableDays(
    professional: Professional,
    maxDays?: number,
    now?: Date,
  ): Promise<AvailableDay[]>;

  getAvailableSlots(
    professional: Professional,
    dateIso: string,
    now?: Date,
  ): Promise<TimeSlot[]>;

  createEvent(input: CreateCalendarEventInput): Promise<CreatedCalendarEvent>;

  syncApprovedEvent?(
    input: SyncApprovedEventInput,
  ): Promise<{
    googleEventId: string | null;
    meetingUrl: string | null;
    googleSyncStatus?: GoogleSyncStatus;
    googleSyncError?: string | null;
  }>;

  updateEvent?(
    input: UpdateCalendarEventInput,
  ): Promise<{
    googleEventId: string | null;
    meetingUrl?: string | null;
    googleSyncStatus?: GoogleSyncStatus;
    googleSyncError?: string | null;
  }>;

  getExternalBusyIntervals?(
    professional: Professional,
    range: { timeMin: Date; timeMax: Date },
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>>;

  listCalendars?(professional: Professional): Promise<GoogleCalendarListItem[]>;

  createDedicatedCalendar?(
    professional: Professional,
    input: CreateDedicatedGoogleCalendarInput,
  ): Promise<GoogleCalendarListItem>;

  updateCalendarColor?(
    professional: Professional,
    input: UpdateGoogleCalendarColorInput,
  ): Promise<GoogleCalendarListItem>;

  getMissingCalendarId?(professionalId: string): string | null;

  clearMissingCalendar?(professionalId: string): void;

  markMissingCalendar?(professionalId: string, calendarId: string): void;

  enqueueGoogleSync?(params: {
    professional: Professional;
    appointmentId: string;
    action: 'google_create' | 'google_update' | 'google_delete';
    googleEventId?: string | null;
  }): Promise<boolean>;

  reconcileUpcomingEvents?(
    professionalId: string,
    options?: { now?: Date; force?: boolean; cooldownMs?: number },
  ): Promise<GoogleReconcileResult>;

  cancelEvent(input: CancelCalendarEventInput): Promise<void>;
}
