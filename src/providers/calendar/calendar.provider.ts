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
  patientId: string;
  patientName: string;
  patientEmail?: string | null;
  startsAt: Date;
  endsAt: Date;
  modality?: AppointmentModality;
  initialStatus?: AppointmentStatus;
  notes?: string | null;
  priceCents?: number | null;
  recurrenceGroupId?: string | null;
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
}

export interface CreatedCalendarEvent {
  appointmentId: string;
  googleEventId: string | null;
  meetingUrl?: string | null;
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
  ): Promise<{ googleEventId: string | null; meetingUrl: string | null }>;

  updateEvent?(
    input: UpdateCalendarEventInput,
  ): Promise<{ googleEventId: string | null; meetingUrl?: string | null }>;

  getExternalBusyIntervals?(
    professional: Professional,
    range: { timeMin: Date; timeMax: Date },
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>>;

  listCalendars?(professional: Professional): Promise<GoogleCalendarListItem[]>;

  createDedicatedCalendar?(
    professional: Professional,
    input: CreateDedicatedGoogleCalendarInput,
  ): Promise<GoogleCalendarListItem>;

  cancelEvent(input: CancelCalendarEventInput): Promise<void>;
}
