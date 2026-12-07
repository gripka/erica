import { ChatState, Patient, Professional } from '@prisma/client';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { formatDateTimePtBr } from '../../lib/date';
import { SlotUnavailableError } from '../../providers/calendar/local-calendar.provider';
import { BotMessages } from './bot.messages';
import {
  ChatSessionContext,
  ListedAppointmentContext,
  OfferedDateContext,
  OfferedSlotContext,
} from './bot.types';
import { UpcomingAppointmentSummary } from '../scheduling/scheduling.service';
import { AvailableDay, CreatedCalendarEvent, TimeSlot } from '../../providers/calendar/calendar.provider';

export interface BotSchedulingPort {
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
  listUpcomingPatientAppointments(
    professionalId: string,
    patientId: string,
    now?: Date,
  ): Promise<UpcomingAppointmentSummary[]>;
  updatePatientName(patientId: string, name: string): Promise<Patient>;
  bookAppointment(params: {
    professional: Professional;
    patientId: string;
    patientName: string;
    startsAt: Date;
    endsAt: Date;
  }): Promise<CreatedCalendarEvent>;
  cancelAppointment(professional: Professional, appointmentId: string): Promise<void>;
  confirmAppointmentPresence(
    professionalId: string,
    appointmentId: string,
    now?: Date,
  ): Promise<void>;
}

export interface StateTransitionResult {
  nextState: ChatState;
  nextContext: ChatSessionContext;
  reply: string;
}

const MENU_KEYWORDS = new Set(['menu', 'inicio', 'início', 'sair', 'cancelar fluxo', 'oi', 'olá', 'ola']);

function parsePositiveIndex(input: string, max: number): number | null {
  if (!/^\d+$/.test(input)) {
    return null;
  }
  const index = Number(input);
  if (index < 1 || index > max) {
    return null;
  }
  return index - 1;
}

function isBackCommand(input: string): boolean {
  const normalized = input.trim().toLowerCase();
  return normalized === '0' || normalized === 'voltar';
}

function isMenuCommand(input: string): boolean {
  return MENU_KEYWORDS.has(input.trim().toLowerCase());
}

export class BotStateMachine {
  constructor(private readonly scheduling: BotSchedulingPort) {}

  async handleInput(params: {
    professional: Professional;
    patient: Patient;
    currentState: ChatState;
    currentContext: ChatSessionContext;
    isSessionExpired: boolean;
    messageText: string;
    now?: Date;
  }): Promise<StateTransitionResult> {
    const now = params.now ?? new Date();
    const input = params.messageText.trim();
    const { professional, patient } = params;

    let state = params.currentState;
    let context: ChatSessionContext = params.currentContext ?? {};
    let prefix = '';

    if (params.isSessionExpired && state !== ChatState.IDLE) {
      state = ChatState.IDLE;
      context = {};
      prefix = BotMessages.sessionExpiredPrefix();
    }

    if (state !== ChatState.IDLE && isMenuCommand(input) && state !== ChatState.CONFIRMING_NAME) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: `${prefix}${BotMessages.mainMenu(professional.name)}`,
      };
    }

    if (
      state !== ChatState.IDLE &&
      ['menu', 'inicio', 'início', 'sair'].includes(input.toLowerCase())
    ) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: `${prefix}${BotMessages.mainMenu(professional.name)}`,
      };
    }

    switch (state) {
      case ChatState.IDLE:
        return {
          nextState: ChatState.AWAITING_MENU_OPTION,
          nextContext: {},
          reply: `${prefix}${BotMessages.mainMenu(professional.name)}`,
        };

      case ChatState.AWAITING_MENU_OPTION:
        return this.handleMenuOption(professional, patient, input, now, prefix);

      case ChatState.SELECTING_DATE:
        return this.handleSelectDate(professional, context, input, now);

      case ChatState.SELECTING_TIME:
        return this.handleSelectTime(professional, patient, context, input, now);

      case ChatState.CONFIRMING_NAME:
        return this.handleConfirmName(professional, patient, context, input, now);

      case ChatState.MANAGING_APPOINTMENTS:
        return this.handleManagingAppointments(professional, context, input);

      case ChatState.CONFIRMING_CANCEL:
        return this.handleConfirmCancel(professional, context, input);

      case ChatState.AWAITING_REMINDER_RESPONSE:
        return this.handleReminderResponse(professional, context, input, now);

      default:
        return {
          nextState: ChatState.AWAITING_MENU_OPTION,
          nextContext: {},
          reply: BotMessages.mainMenu(professional.name),
        };
    }
  }

  private async startBookingFlow(
    professional: Professional,
    now: Date,
    prefix = '',
  ): Promise<StateTransitionResult> {
    if (!professional.isBookingOpen) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: `${prefix}${BotMessages.bookingClosed()}`,
      };
    }

    const days = await this.scheduling.getAvailableDays(
      professional,
      MAX_OFFERED_DAYS,
      now,
    );

    if (days.length === 0) {
      return {
        nextState: ChatState.IDLE,
        nextContext: {},
        reply: `${prefix}${BotMessages.noAvailableDays()}`,
      };
    }

    const offeredDates: OfferedDateContext[] = days.map((d) => ({
      dateIso: d.dateIso,
      label: d.label,
    }));

    return {
      nextState: ChatState.SELECTING_DATE,
      nextContext: { offeredDates },
      reply: `${prefix}${BotMessages.selectDate(offeredDates)}`,
    };
  }

  private async startManageAppointmentsFlow(
    professional: Professional,
    patient: Patient,
    now: Date,
    prefix = '',
  ): Promise<StateTransitionResult> {
    const appointments = await this.scheduling.listUpcomingPatientAppointments(
      professional.id,
      patient.id,
      now,
    );

    if (appointments.length === 0) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: `${prefix}${BotMessages.noUpcomingAppointments()}`,
      };
    }

    const listedAppointments: ListedAppointmentContext[] = appointments.map((appt) => ({
      id: appt.id,
      startsAtIso: appt.startsAt.toISOString(),
      label: formatDateTimePtBr(appt.startsAt, professional.timezone),
    }));

    return {
      nextState: ChatState.MANAGING_APPOINTMENTS,
      nextContext: { listedAppointments },
      reply: `${prefix}${BotMessages.listAppointments(listedAppointments)}`,
    };
  }

  private async handleMenuOption(
    professional: Professional,
    patient: Patient,
    input: string,
    now: Date,
    prefix: string,
  ): Promise<StateTransitionResult> {
    if (input === '1') {
      return this.startBookingFlow(professional, now, prefix);
    }

    if (input === '2') {
      return this.startManageAppointmentsFlow(professional, patient, now, prefix);
    }

    return {
      nextState: ChatState.AWAITING_MENU_OPTION,
      nextContext: {},
      reply: `${prefix}${BotMessages.invalidMenuOption(professional.name)}`,
    };
  }

  private async handleSelectDate(
    professional: Professional,
    context: ChatSessionContext,
    input: string,
    now: Date,
  ): Promise<StateTransitionResult> {
    if (isBackCommand(input)) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: BotMessages.mainMenu(professional.name),
      };
    }

    const offeredDates = context.offeredDates ?? [];
    const selectedIdx = parsePositiveIndex(input, offeredDates.length);
    if (selectedIdx === null) {
      return {
        nextState: ChatState.SELECTING_DATE,
        nextContext: context,
        reply: BotMessages.invalidDateSelection(offeredDates),
      };
    }

    const chosenDate = offeredDates[selectedIdx]!;
    const slots = await this.scheduling.getAvailableSlots(
      professional,
      chosenDate.dateIso,
      now,
    );

    if (slots.length === 0) {
      const refreshedDays = await this.scheduling.getAvailableDays(
        professional,
        MAX_OFFERED_DAYS,
        now,
      );
      if (refreshedDays.length === 0) {
        return {
          nextState: ChatState.IDLE,
          nextContext: {},
          reply: BotMessages.noAvailableDays(),
        };
      }
      const nextOfferedDates = refreshedDays.map((d) => ({
        dateIso: d.dateIso,
        label: d.label,
      }));
      return {
        nextState: ChatState.SELECTING_DATE,
        nextContext: { offeredDates: nextOfferedDates },
        reply: `${BotMessages.noSlotsForSelectedDate(chosenDate.label)}\n\n${BotMessages.selectDate(nextOfferedDates)}`,
      };
    }

    const offeredSlots: OfferedSlotContext[] = slots.map((slot) => ({
      startsAtIso: slot.startsAt.toISOString(),
      endsAtIso: slot.endsAt.toISOString(),
      label: slot.label,
    }));

    return {
      nextState: ChatState.SELECTING_TIME,
      nextContext: {
        offeredDates,
        selectedDateIso: chosenDate.dateIso,
        selectedDateLabel: chosenDate.label,
        offeredSlots,
      },
      reply: BotMessages.selectTime(chosenDate.label, offeredSlots),
    };
  }

  private async handleSelectTime(
    professional: Professional,
    patient: Patient,
    context: ChatSessionContext,
    input: string,
    now: Date,
  ): Promise<StateTransitionResult> {
    if (isBackCommand(input)) {
      return this.startBookingFlow(professional, now);
    }

    const offeredSlots = context.offeredSlots ?? [];
    const dateLabel = context.selectedDateLabel ?? '';
    const selectedIdx = parsePositiveIndex(input, offeredSlots.length);

    if (selectedIdx === null) {
      return {
        nextState: ChatState.SELECTING_TIME,
        nextContext: context,
        reply: BotMessages.invalidTimeSelection(dateLabel, offeredSlots),
      };
    }

    const chosenSlot = offeredSlots[selectedIdx]!;

    return {
      nextState: ChatState.CONFIRMING_NAME,
      nextContext: {
        ...context,
        selectedSlot: chosenSlot,
      },
      reply: BotMessages.askName(patient.name, dateLabel, chosenSlot.label),
    };
  }

  private async handleConfirmName(
    professional: Professional,
    patient: Patient,
    context: ChatSessionContext,
    input: string,
    now: Date,
  ): Promise<StateTransitionResult> {
    const dateIso = context.selectedDateIso;
    const dateLabel = context.selectedDateLabel ?? '';
    const selectedSlot = context.selectedSlot;

    if (!dateIso || !selectedSlot) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: BotMessages.mainMenu(professional.name),
      };
    }

    if (isBackCommand(input)) {
      const refreshedSlots = await this.scheduling.getAvailableSlots(
        professional,
        dateIso,
        now,
      );
      if (refreshedSlots.length === 0) {
        return this.startBookingFlow(professional, now);
      }
      const offeredSlots = refreshedSlots.map((slot) => ({
        startsAtIso: slot.startsAt.toISOString(),
        endsAtIso: slot.endsAt.toISOString(),
        label: slot.label,
      }));
      return {
        nextState: ChatState.SELECTING_TIME,
        nextContext: {
          offeredDates: context.offeredDates,
          selectedDateIso: dateIso,
          selectedDateLabel: dateLabel,
          offeredSlots,
        },
        reply: BotMessages.selectTime(dateLabel, offeredSlots),
      };
    }

    let finalName: string;
    if (input === '1' && patient.name) {
      finalName = patient.name;
    } else {
      const cleanedName = input.replace(/\s+/g, ' ').trim();
      if (cleanedName.length < 2 || /^\d+$/.test(cleanedName)) {
        return {
          nextState: ChatState.CONFIRMING_NAME,
          nextContext: context,
          reply: BotMessages.invalidName(),
        };
      }
      finalName = cleanedName;
      if (finalName !== patient.name) {
        await this.scheduling.updatePatientName(patient.id, finalName);
      }
    }

    try {
      await this.scheduling.bookAppointment({
        professional,
        patientId: patient.id,
        patientName: finalName,
        startsAt: new Date(selectedSlot.startsAtIso),
        endsAt: new Date(selectedSlot.endsAtIso),
      });

      return {
        nextState: ChatState.IDLE,
        nextContext: {},
        reply: BotMessages.bookingConfirmed({
          professionalName: professional.name,
          patientName: finalName,
          dateLabel,
          timeLabel: selectedSlot.label,
          durationMinutes: professional.sessionDurationMinutes,
        }),
      };
    } catch (error) {
      if (error instanceof SlotUnavailableError) {
        const refreshedSlots = await this.scheduling.getAvailableSlots(
          professional,
          dateIso,
          now,
        );
        if (refreshedSlots.length === 0) {
          return this.startBookingFlow(
            professional,
            now,
            `${BotMessages.noSlotsForSelectedDate(dateLabel)}\n\n`,
          );
        }
        const offeredSlots = refreshedSlots.map((slot) => ({
          startsAtIso: slot.startsAt.toISOString(),
          endsAtIso: slot.endsAt.toISOString(),
          label: slot.label,
        }));
        return {
          nextState: ChatState.SELECTING_TIME,
          nextContext: {
            offeredDates: context.offeredDates,
            selectedDateIso: dateIso,
            selectedDateLabel: dateLabel,
            offeredSlots,
          },
          reply: `${BotMessages.slotJustTaken(dateLabel)}\n\n${BotMessages.selectTime(dateLabel, offeredSlots)}`,
        };
      }
      throw error;
    }
  }

  private async handleManagingAppointments(
    professional: Professional,
    context: ChatSessionContext,
    input: string,
  ): Promise<StateTransitionResult> {
    if (isBackCommand(input)) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: BotMessages.mainMenu(professional.name),
      };
    }

    const listedAppointments = context.listedAppointments ?? [];
    const selectedIdx = parsePositiveIndex(input, listedAppointments.length);
    if (selectedIdx === null) {
      return {
        nextState: ChatState.MANAGING_APPOINTMENTS,
        nextContext: context,
        reply: BotMessages.invalidAppointmentSelection(listedAppointments),
      };
    }

    const appointmentToCancel = listedAppointments[selectedIdx]!;
    return {
      nextState: ChatState.CONFIRMING_CANCEL,
      nextContext: {
        ...context,
        appointmentToCancel,
      },
      reply: BotMessages.confirmCancel(appointmentToCancel.label),
    };
  }

  private async handleConfirmCancel(
    professional: Professional,
    context: ChatSessionContext,
    input: string,
  ): Promise<StateTransitionResult> {
    const appointmentToCancel = context.appointmentToCancel;
    if (!appointmentToCancel) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: BotMessages.mainMenu(professional.name),
      };
    }

    if (input === '1') {
      await this.scheduling.cancelAppointment(professional, appointmentToCancel.id);
      return {
        nextState: ChatState.IDLE,
        nextContext: {},
        reply: BotMessages.appointmentCancelled(appointmentToCancel.label),
      };
    }

    if (input === '2' || isBackCommand(input)) {
      return {
        nextState: ChatState.IDLE,
        nextContext: {},
        reply: BotMessages.appointmentKept(),
      };
    }

    return {
      nextState: ChatState.CONFIRMING_CANCEL,
      nextContext: context,
      reply: BotMessages.invalidCancelConfirmation(appointmentToCancel.label),
    };
  }

  private async handleReminderResponse(
    professional: Professional,
    context: ChatSessionContext,
    input: string,
    now: Date,
  ): Promise<StateTransitionResult> {
    const reminderAppointment = context.reminderAppointment;
    if (!reminderAppointment) {
      return {
        nextState: ChatState.AWAITING_MENU_OPTION,
        nextContext: {},
        reply: BotMessages.mainMenu(professional.name),
      };
    }

    const normalized = input.trim().toLowerCase();
    if (['1', 'sim', 'confirmar', 'confirmo', 'confirmar presença', 'confirmar presenca'].includes(normalized)) {
      await this.scheduling.confirmAppointmentPresence(
        professional.id,
        reminderAppointment.id,
        now,
      );
      return {
        nextState: ChatState.IDLE,
        nextContext: {},
        reply: BotMessages.presenceConfirmed(reminderAppointment.label),
      };
    }

    if (['2', 'cancelar', 'cancelar consulta'].includes(normalized)) {
      return {
        nextState: ChatState.CONFIRMING_CANCEL,
        nextContext: {
          appointmentToCancel: reminderAppointment,
        },
        reply: BotMessages.confirmCancel(reminderAppointment.label),
      };
    }

    return {
      nextState: ChatState.AWAITING_REMINDER_RESPONSE,
      nextContext: context,
      reply: BotMessages.invalidReminderResponse(reminderAppointment.label),
    };
  }
}
