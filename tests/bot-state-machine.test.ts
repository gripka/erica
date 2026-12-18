import { ChatState, Patient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
import {
  BotSchedulingPort,
  BotStateMachine,
} from '../src/modules/bot/bot.state-machine';
import { ChatSessionContext } from '../src/modules/bot/bot.types';
import { SlotUnavailableError } from '../src/providers/calendar/local-calendar.provider';

function createFakeProfessional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: 'prof-1',
    name: 'Dra. Ana Silva',
    slug: 'psicologo-principal',
    email: null,
    googleSub: null,
    avatarUrl: null,
    crp: null,
    whatsappInstance: 'psicologo-principal',
    phone: '5511999990000',
    timezone: 'America/Sao_Paulo',
    timeFormat: '24h',
    sessionDurationMinutes: 50,
    bufferMinutes: 10,
    minAdvanceHours: 2,
    isBookingOpen: true,
    bookingOpenUntil: null,
    bookingWindowDays: 30,
    calendarProvider: 'LOCAL',
    googleCalendarId: null,
    googleAccessTokenEnc: null,
    googleRefreshTokenEnc: null,
    googleTokenExpiresAt: null,
    googleCalendarConnected: false,
    autoCreateGoogleMeet: false,
    googleCalendarReminders: null,
    invitePatientToGoogleEvent: false,
    requireBookingApproval: false,
    offersOnline: true,
    offersInPerson: true,
    clinicAddress: null,
    defaultSessionPriceCents: null,
    pixKey: null,
    pixKeyType: null,
    pixRecipientName: null,
    pixRecipientCity: null,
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

function createFakePatient(overrides: Partial<Patient> = {}): Patient {
  return {
    id: 'pat-1',
    professionalId: 'prof-1',
    phone: '5511999998888',
    name: null,
    email: null,
    cpf: null,
    birthDate: null,
    notes: null,
    preferredModality: null,
    socialName: null,
    status: 'ACTIVE',
    patientGroup: 'ADULT',
    secondaryPhone: null,
    rg: null,
    gender: null,
    tags: [],
    billingPlan: 'PER_SESSION',
    customSessionPriceCents: null,
    sendReminders: true,
    zipCode: null,
    street: null,
    addressNumber: null,
    addressComplement: null,
    neighborhood: null,
    city: null,
    state: null,
    guardianName: null,
    guardianRelationship: null,
    guardianPhone: null,
    guardianCpf: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function createMockSchedulingPort() {
  const slot1Start = DateTime.fromISO('2026-12-14T09:00:00', {
    zone: 'America/Sao_Paulo',
  }).toJSDate();
  const slot1End = DateTime.fromISO('2026-12-14T09:50:00', {
    zone: 'America/Sao_Paulo',
  }).toJSDate();
  const slot2Start = DateTime.fromISO('2026-12-14T10:00:00', {
    zone: 'America/Sao_Paulo',
  }).toJSDate();
  const slot2End = DateTime.fromISO('2026-12-14T10:50:00', {
    zone: 'America/Sao_Paulo',
  }).toJSDate();

  const state = {
    updatedNames: [] as string[],
    booked: [] as Array<{ patientName: string; startsAt: Date }>,
    cancelledIds: [] as string[],
    confirmedPresenceIds: [] as string[],
    failNextBookWithConflict: false,
    upcomingAppointments: [] as Array<{ id: string; startsAt: Date; endsAt: Date }>,
  };

  const port: BotSchedulingPort = {
    async getAvailableDays() {
      return [
        { dateIso: '2026-12-14', label: 'Seg, 14/12', slotsCount: 2 },
        { dateIso: '2026-12-15', label: 'Ter, 15/12', slotsCount: 2 },
      ];
    },
    async getAvailableSlots() {
      return [
        { startsAt: slot1Start, endsAt: slot1End, label: '09:00' },
        { startsAt: slot2Start, endsAt: slot2End, label: '10:00' },
      ];
    },
    async listUpcomingPatientAppointments() {
      return state.upcomingAppointments;
    },
    async updatePatientName(patientId, name) {
      state.updatedNames.push(name);
      return createFakePatient({ id: patientId, name });
    },
    async bookAppointment(params) {
      if (state.failNextBookWithConflict) {
        state.failNextBookWithConflict = false;
        throw new SlotUnavailableError();
      }
      state.booked.push({
        patientName: params.patientName,
        startsAt: params.startsAt,
      });
      return {
        appointmentId: 'appt-new-1',
        googleEventId: null,
        startsAt: params.startsAt,
        endsAt: params.endsAt,
      };
    },
    async cancelAppointment(_professional, appointmentId) {
      state.cancelledIds.push(appointmentId);
    },
    async confirmAppointmentPresence(_professionalId, appointmentId) {
      state.confirmedPresenceIds.push(appointmentId);
    },
  };

  return { port, state, slot1Start, slot1End };
}

describe('BotStateMachine', () => {
  it('completes full booking flow from greeting to confirmation', async () => {
    const { port, state } = createMockSchedulingPort();
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient();

    let currentState: ChatState = ChatState.IDLE;
    let currentContext: ChatSessionContext = {};

    const step1 = await machine.handleInput({
      professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired: false,
      messageText: 'Olá',
    });
    expect(step1.nextState).toBe(ChatState.AWAITING_MENU_OPTION);
    expect(step1.reply).toContain('1) Agendar consulta');

    currentState = step1.nextState;
    currentContext = step1.nextContext;

    const step2 = await machine.handleInput({
      professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired: false,
      messageText: '1',
    });
    expect(step2.nextState).toBe(ChatState.SELECTING_DATE);
    expect(step2.reply).toContain('1) Seg, 14/12');

    currentState = step2.nextState;
    currentContext = step2.nextContext;

    const step3 = await machine.handleInput({
      professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired: false,
      messageText: '1',
    });
    expect(step3.nextState).toBe(ChatState.SELECTING_TIME);
    expect(step3.reply).toContain('1) 09:00');

    currentState = step3.nextState;
    currentContext = step3.nextContext;

    const step4 = await machine.handleInput({
      professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired: false,
      messageText: '1',
    });
    expect(step4.nextState).toBe(ChatState.CONFIRMING_NAME);
    expect(step4.reply).toContain('nome completo');

    currentState = step4.nextState;
    currentContext = step4.nextContext;

    const step5 = await machine.handleInput({
      professional,
      patient,
      currentState,
      currentContext,
      isSessionExpired: false,
      messageText: 'Maria Oliveira',
    });
    expect(step5.nextState).toBe(ChatState.IDLE);
    expect(step5.reply).toContain('Agendamento confirmado!');
    expect(step5.reply).toContain('Maria Oliveira');
    expect(state.updatedNames).toEqual(['Maria Oliveira']);
    expect(state.booked).toHaveLength(1);
  });

  it('allows returning patient to confirm existing name with option 1', async () => {
    const { port, state } = createMockSchedulingPort();
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient({ name: 'Carlos Souza' });

    const stepTime = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.SELECTING_TIME,
      currentContext: {
        selectedDateIso: '2026-12-14',
        selectedDateLabel: 'Seg, 14/12',
        offeredSlots: [
          {
            startsAtIso: '2026-12-14T12:00:00.000Z',
            endsAtIso: '2026-12-14T12:50:00.000Z',
            label: '09:00',
          },
        ],
      },
      isSessionExpired: false,
      messageText: '1',
    });

    expect(stepTime.nextState).toBe(ChatState.CONFIRMING_NAME);
    expect(stepTime.reply).toContain('Carlos Souza');
    expect(stepTime.reply).toContain('1) Sim, confirmar com este nome');

    const stepConfirm = await machine.handleInput({
      professional,
      patient,
      currentState: stepTime.nextState,
      currentContext: stepTime.nextContext,
      isSessionExpired: false,
      messageText: '1',
    });

    expect(stepConfirm.nextState).toBe(ChatState.IDLE);
    expect(state.booked[0]?.patientName).toBe('Carlos Souza');
    expect(state.updatedNames).toEqual([]);
  });

  it('informs closed schedule on option 1 while allowing option 2', async () => {
    const { port, state, slot1Start, slot1End } = createMockSchedulingPort();
    state.upcomingAppointments.push({
      id: 'appt-1',
      startsAt: slot1Start,
      endsAt: slot1End,
    });
    const machine = new BotStateMachine(port);
    const closedProf = createFakeProfessional({ isBookingOpen: false });
    const patient = createFakePatient({ name: 'Ana' });

    const tryBook = await machine.handleInput({
      professional: closedProf,
      patient,
      currentState: ChatState.AWAITING_MENU_OPTION,
      currentContext: {},
      isSessionExpired: false,
      messageText: '1',
    });
    expect(tryBook.nextState).toBe(ChatState.AWAITING_MENU_OPTION);
    expect(tryBook.reply).toContain('temporariamente fechada');

    const viewAppointments = await machine.handleInput({
      professional: closedProf,
      patient,
      currentState: ChatState.AWAITING_MENU_OPTION,
      currentContext: {},
      isSessionExpired: false,
      messageText: '2',
    });
    expect(viewAppointments.nextState).toBe(ChatState.MANAGING_APPOINTMENTS);
    expect(viewAppointments.reply).toContain('14/12/2026 às 09:00');
  });

  it('cancels an existing appointment via option 2 flow', async () => {
    const { port, state, slot1Start, slot1End } = createMockSchedulingPort();
    state.upcomingAppointments.push({
      id: 'appt-cancel-1',
      startsAt: slot1Start,
      endsAt: slot1End,
    });
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient({ name: 'Lucas' });

    const listRes = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.AWAITING_MENU_OPTION,
      currentContext: {},
      isSessionExpired: false,
      messageText: '2',
    });
    expect(listRes.nextState).toBe(ChatState.MANAGING_APPOINTMENTS);

    const pickRes = await machine.handleInput({
      professional,
      patient,
      currentState: listRes.nextState,
      currentContext: listRes.nextContext,
      isSessionExpired: false,
      messageText: '1',
    });
    expect(pickRes.nextState).toBe(ChatState.CONFIRMING_CANCEL);

    const confirmRes = await machine.handleInput({
      professional,
      patient,
      currentState: pickRes.nextState,
      currentContext: pickRes.nextContext,
      isSessionExpired: false,
      messageText: '1',
    });
    expect(confirmRes.nextState).toBe(ChatState.IDLE);
    expect(confirmRes.reply).toContain('cancelada com sucesso');
    expect(state.cancelledIds).toEqual(['appt-cancel-1']);
  });

  it('resets expired session and notifies user before showing main menu', async () => {
    const { port } = createMockSchedulingPort();
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient();

    const result = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.SELECTING_TIME,
      currentContext: { selectedDateIso: '2026-12-14' },
      isSessionExpired: true,
      messageText: '1',
    });

    expect(result.nextState).toBe(ChatState.AWAITING_MENU_OPTION);
    expect(result.reply).toContain('expirou por inatividade');
    expect(result.reply).toContain('1) Agendar consulta');
  });

  it('recovers gracefully when SlotUnavailableError occurs at confirmation', async () => {
    const { port, state } = createMockSchedulingPort();
    state.failNextBookWithConflict = true;
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient({ name: 'Fernanda' });

    const res = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.CONFIRMING_NAME,
      currentContext: {
        selectedDateIso: '2026-12-14',
        selectedDateLabel: 'Seg, 14/12',
        selectedSlot: {
          startsAtIso: '2026-12-14T12:00:00.000Z',
          endsAtIso: '2026-12-14T12:50:00.000Z',
          label: '09:00',
        },
      },
      isSessionExpired: false,
      messageText: '1',
    });

    expect(res.nextState).toBe(ChatState.SELECTING_TIME);
    expect(res.reply).toContain('acabou de ser reservado');
    expect(res.reply).toContain('Horários disponíveis em *Seg, 14/12*');
  });

  it('handles AWAITING_REMINDER_RESPONSE option 1 (confirm presence)', async () => {
    const { port, state } = createMockSchedulingPort();
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient({ name: 'Juliana' });

    const res = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.AWAITING_REMINDER_RESPONSE,
      currentContext: {
        reminderAppointment: {
          id: 'appt-rem-1',
          startsAtIso: '2026-12-14T12:00:00.000Z',
          label: 'Seg, 14/12/2026 às 09:00',
        },
      },
      isSessionExpired: false,
      messageText: '1',
    });

    expect(res.nextState).toBe(ChatState.IDLE);
    expect(res.reply).toContain('Presença confirmada');
    expect(state.confirmedPresenceIds).toEqual(['appt-rem-1']);
  });

  it('handles AWAITING_REMINDER_RESPONSE option 2 -> cancel confirmation', async () => {
    const { port, state } = createMockSchedulingPort();
    const machine = new BotStateMachine(port);
    const professional = createFakeProfessional();
    const patient = createFakePatient({ name: 'Juliana' });

    const step1 = await machine.handleInput({
      professional,
      patient,
      currentState: ChatState.AWAITING_REMINDER_RESPONSE,
      currentContext: {
        reminderAppointment: {
          id: 'appt-rem-2',
          startsAtIso: '2026-12-14T12:00:00.000Z',
          label: 'Seg, 14/12/2026 às 09:00',
        },
      },
      isSessionExpired: false,
      messageText: '2',
    });

    expect(step1.nextState).toBe(ChatState.CONFIRMING_CANCEL);
    expect(step1.reply).toContain('Confirma o cancelamento');

    const step2 = await machine.handleInput({
      professional,
      patient,
      currentState: step1.nextState,
      currentContext: step1.nextContext,
      isSessionExpired: false,
      messageText: '1',
    });

    expect(step2.nextState).toBe(ChatState.IDLE);
    expect(step2.reply).toContain('cancelada com sucesso');
    expect(state.cancelledIds).toEqual(['appt-rem-2']);
  });
});
