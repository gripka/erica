export interface OfferedDateContext {
  dateIso: string;
  label: string;
}

export interface OfferedSlotContext {
  startsAtIso: string;
  endsAtIso: string;
  label: string;
}

export interface ListedAppointmentContext {
  id: string;
  startsAtIso: string;
  label: string;
}

export interface ChatSessionContext {
  offeredDates?: OfferedDateContext[];
  selectedDateIso?: string;
  selectedDateLabel?: string;
  offeredSlots?: OfferedSlotContext[];
  selectedSlot?: OfferedSlotContext;
  listedAppointments?: ListedAppointmentContext[];
  appointmentToCancel?: ListedAppointmentContext;
  reminderAppointment?: ListedAppointmentContext;
}
