import {
  ListedAppointmentContext,
  OfferedDateContext,
  OfferedSlotContext,
} from './bot.types';

export const BotMessages = {
  sessionExpiredPrefix(): string {
    return 'Sua conversa anterior expirou por inatividade. Vamos começar novamente!\n\n';
  },

  mainMenu(professionalName: string): string {
    return [
      `Olá! Sou o assistente de agendamentos de *${professionalName}*.`,
      '',
      'Como posso ajudar hoje?',
      '1) Agendar consulta',
      '2) Ver/Cancelar meu agendamento',
      '',
      '_Responda com o número da opção desejada._',
    ].join('\n');
  },

  invalidMenuOption(professionalName: string): string {
    return [
      'Não entendi sua opção. Por favor, escolha *1* ou *2*:',
      '',
      '1) Agendar consulta',
      '2) Ver/Cancelar meu agendamento',
      '',
      `_Atendimento de ${professionalName}_`,
    ].join('\n');
  },

  bookingClosed(): string {
    return [
      'No momento a agenda para novos agendamentos está temporariamente fechada.',
      '',
      'Você ainda pode consultar ou cancelar um horário já marcado respondendo *2*, ou digite *menu* para voltar.',
    ].join('\n');
  },

  noAvailableDays(): string {
    return [
      'No momento não há horários livres disponíveis na agenda.',
      '',
      'Digite *menu* para voltar ao início.',
    ].join('\n');
  },

  selectDate(dates: OfferedDateContext[]): string {
    const lines = dates.map((d, idx) => `${idx + 1}) ${d.label}`);
    return [
      'Escolha o *dia* desejado para sua consulta:',
      '',
      ...lines,
      '',
      '0) Voltar ao menu',
    ].join('\n');
  },

  invalidDateSelection(dates: OfferedDateContext[]): string {
    const lines = dates.map((d, idx) => `${idx + 1}) ${d.label}`);
    return [
      'Opção inválida. Escolha o número de um dos dias disponíveis:',
      '',
      ...lines,
      '',
      '0) Voltar ao menu',
    ].join('\n');
  },

  noSlotsForSelectedDate(dateLabel: string): string {
    return `Os horários de *${dateLabel}* acabaram de ser preenchidos. Por favor, escolha outro dia:`;
  },

  selectTime(dateLabel: string, slots: OfferedSlotContext[]): string {
    const lines = slots.map((s, idx) => `${idx + 1}) ${s.label}`);
    return [
      `Horários disponíveis em *${dateLabel}*:`,
      '',
      ...lines,
      '',
      '0) Escolher outro dia',
      '_Ou digite *menu* para voltar ao início._',
    ].join('\n');
  },

  invalidTimeSelection(dateLabel: string, slots: OfferedSlotContext[]): string {
    const lines = slots.map((s, idx) => `${idx + 1}) ${s.label}`);
    return [
      `Opção inválida. Escolha um horário de *${dateLabel}*:`,
      '',
      ...lines,
      '',
      '0) Escolher outro dia',
    ].join('\n');
  },

  askName(existingName: string | null, dateLabel: string, timeLabel: string): string {
    const summary = `Horário selecionado: *${dateLabel}* às *${timeLabel}*.`;
    if (existingName) {
      return [
        summary,
        '',
        `Deseja confirmar o agendamento no nome de *${existingName}*?`,
        '1) Sim, confirmar com este nome',
        '_Ou digite seu nome completo caso queira alterar._',
        '',
        '0) Voltar aos horários',
      ].join('\n');
    }

    return [
      summary,
      '',
      'Por favor, informe seu *nome completo* para confirmar o agendamento:',
      '',
      '0) Voltar aos horários',
    ].join('\n');
  },

  invalidName(): string {
    return 'Por favor, informe um nome válido (pelo menos 2 letras) para confirmar seu agendamento, ou digite *0* para voltar.';
  },

  slotJustTaken(dateLabel: string): string {
    return `Desculpe, esse horário em *${dateLabel}* acabou de ser reservado por outro paciente. Escolha outro horário disponível:`;
  },

  bookingConfirmed(params: {
    professionalName: string;
    patientName: string;
    dateLabel: string;
    timeLabel: string;
    durationMinutes: number;
  }): string {
    return [
      'Agendamento confirmado!',
      '',
      `Profissional: *${params.professionalName}*`,
      `Paciente: *${params.patientName}*`,
      `Data: *${params.dateLabel}*`,
      `Horário: *${params.timeLabel}* (${params.durationMinutes} min)`,
      '',
      'Caso precise remarcar ou cancelar, basta enviar *menu* por aqui.',
    ].join('\n');
  },

  noUpcomingAppointments(): string {
    return [
      'Você não possui agendamentos futuros confirmados no momento.',
      '',
      'Digite *1* para agendar uma consulta ou *menu* para ver as opções.',
    ].join('\n');
  },

  listAppointments(appointments: ListedAppointmentContext[]): string {
    const lines = appointments.map((appt, idx) => `${idx + 1}) ${appt.label}`);
    return [
      'Seus próximos agendamentos confirmados:',
      '',
      ...lines,
      '',
      'Se desejar cancelar algum, responda com o *número* correspondente.',
      '0) Voltar ao menu',
    ].join('\n');
  },

  invalidAppointmentSelection(appointments: ListedAppointmentContext[]): string {
    const lines = appointments.map((appt, idx) => `${idx + 1}) ${appt.label}`);
    return [
      'Opção inválida. Informe o número do agendamento que deseja cancelar:',
      '',
      ...lines,
      '',
      '0) Voltar ao menu',
    ].join('\n');
  },

  confirmCancel(appointmentLabel: string): string {
    return [
      `Confirma o cancelamento da consulta em *${appointmentLabel}*?`,
      '',
      '1) Sim, cancelar consulta',
      '2) Não, manter agendamento',
    ].join('\n');
  },

  invalidCancelConfirmation(appointmentLabel: string): string {
    return [
      `Responda *1* para confirmar o cancelamento de *${appointmentLabel}* ou *2* para manter.`,
    ].join('\n');
  },

  appointmentCancelled(appointmentLabel: string): string {
    return [
      `Consulta em *${appointmentLabel}* cancelada com sucesso.`,
      '',
      'Se quiser agendar outro horário, envie *menu*.',
    ].join('\n');
  },

  appointmentKept(): string {
    return [
      'Tudo certo! Seu agendamento foi mantido.',
      '',
      'Se precisar de algo mais, envie *menu*.',
    ].join('\n');
  },

  appointmentReminder(params: {
    patientName: string | null;
    professionalName: string;
    dateTimeLabel: string;
  }): string {
    const greeting = params.patientName
      ? `Olá, *${params.patientName}*!`
      : 'Olá!';
    return [
      `${greeting} Lembrete da sua consulta com *${params.professionalName}* em *${params.dateTimeLabel}*.`,
      '',
      'Por favor, responda com uma das opções abaixo:',
      '1) Confirmar presença',
      '2) Cancelar consulta',
    ].join('\n');
  },

  presenceConfirmed(dateTimeLabel: string): string {
    return [
      `Presença confirmada para *${dateTimeLabel}*! Até breve.`,
      '',
      'Se precisar de algo mais, envie *menu*.',
    ].join('\n');
  },

  invalidReminderResponse(dateTimeLabel: string): string {
    return [
      `Não entendi sua resposta sobre a consulta em *${dateTimeLabel}*.`,
      '',
      '1) Confirmar presença',
      '2) Cancelar consulta',
      '',
      '_Ou envie *menu* para voltar ao início._',
    ].join('\n');
  },
};
