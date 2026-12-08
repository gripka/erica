import { Professional } from '@prisma/client';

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
  startsAt: Date;
  endsAt: Date;
  lgpdConsentAt?: Date;
}

export interface CreatedCalendarEvent {
  appointmentId: string;
  googleEventId: string | null;
  startsAt: Date;
  endsAt: Date;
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

  cancelEvent(input: CancelCalendarEventInput): Promise<void>;
}
