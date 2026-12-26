import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  AppointmentModality,
  AppointmentStatus,
  AvailabilityOverrideType,
} from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { formatFriendlyTimezoneLabel } from '../src/lib/timezones';
import { PanelService } from '../src/modules/panel/panel.service';
import { renderPublicBookingPage } from '../src/modules/public-booking/public-booking.page';

function makeProf(overrides: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    name: 'Dra. Helena Teste',
    displayName: 'Dra. Helena Teste',
    slug: 'helena-teste',
    email: 'helena@example.com',
    timezone: 'America/Sao_Paulo',
    sessionDurationMinutes: 50,
    bufferMinutes: 15,
    minAdvanceHours: 0,
    isBookingOpen: true,
    bookingWindowDays: 30,
    offersOnline: true,
    offersInPerson: true,
    defaultSessionPriceCents: 20000,
    chargeNoShowByDefault: false,
    clinicAddress: 'Rua Exemplo, 100',
    crp: '06/12345',
    phone: '5511999998888',
    isActive: true,
    ...overrides,
  } as any;
}

describe('Onda 1B — Recorrência, feriados efetivos, bloqueios/buffer, fuso dinâmico e lista de espera', () => {
  it('FUNC-03 + FUNC-07: createAppointmentSeries respeita feriados municipais/estaduais/customizados e BLOCK overrides, retornando conflicts[]', async () => {
    const prof = makeProf();
    const patient = {
      id: randomUUID(),
      professionalId: prof.id,
      name: 'Paciente Série',
      phone: '5511988887777',
      email: 'pac@example.com',
      waitingList: false,
    };

    const appointments: any[] = [];
    const overrides = [
      {
        id: randomUUID(),
        professionalId: prof.id,
        date: new Date('2027-03-15T00:00:00.000Z'), // 2nd Monday (partial BLOCK overlapping 14:00-14:50)
        type: AvailabilityOverrideType.BLOCK,
        startTime: '13:30',
        endTime: '15:00',
        reason: 'Supervisão clínica',
      },
    ];
    const customHolidays = [
      {
        id: randomUUID(),
        professionalId: prof.id,
        name: 'Aniversário da Cidade',
        scope: 'municipal',
        uf: 'SP',
        cityName: 'São Paulo',
        date: '2027-03-22', // 3rd Monday
        monthDay: '03-22',
        isRecurringAnnual: false,
        isBlocked: true,
        isHidden: false,
        sourceKey: 'mun-sp-0322',
      },
    ];

    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async () => prof),
      },
      patient: {
        findFirst: vi.fn(async () => patient),
        updateMany: vi.fn(async () => ({ count: 1 })),
      },
      availabilityOverride: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where.type === AvailabilityOverrideType.BLOCK) {
            return overrides;
          }
          return [];
        }),
      },
      professionalHoliday: {
        findMany: vi.fn(async () => customHolidays),
      },
      appointmentSeries: {
        create: vi.fn(async ({ data }: any) => ({ id: randomUUID(), ...data })),
      },
      appointment: {
        updateMany: vi.fn(async () => ({ count: 1 })),
        findFirst: vi.fn(async () => null),
      },
    };

    const schedulingMock: any = {
      bookAppointment: vi.fn(async (params: any) => {
        const rec = {
          appointmentId: randomUUID(),
          googleEventId: null,
          startsAt: params.startsAt,
          endsAt: params.endsAt,
        };
        appointments.push(rec);
        return rec;
      }),
    };

    const panelService = new PanelService(prismaMock, schedulingMock);
    const res = await panelService.createAppointmentSeries(prof.id, {
      patientId: patient.id,
      startDate: '2027-03-08', // Monday
      startTime: '14:00',
      durationMinutes: 50,
      frequency: 'weekly',
      modality: AppointmentModality.ONLINE,
      skipBlockedHolidays: true,
      skipConflicts: true,
      totalOccurrences: 4,
    });

    // 4 weeks: 08/03 (ok), 15/03 (BLOCK_OVERRIDE), 22/03 (HOLIDAY_BLOCKED municipal), 29/03 (ok)
    expect(res.createdCount).toBe(2);
    expect(res.skippedHolidays).toEqual([
      { date: '2027-03-22', name: 'Aniversário da Cidade' },
    ]);
    expect(res.conflicts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          date: '2027-03-15',
          type: 'BLOCK_OVERRIDE',
          reason: expect.stringContaining('Supervisão clínica'),
        }),
        expect.objectContaining({
          date: '2027-03-22',
          type: 'HOLIDAY_BLOCKED',
          holidayName: 'Aniversário da Cidade',
        }),
      ]),
    );
  });

  it('FUNC-07: createManualAppointment e rescheduleAppointment SINGLE retornam warnings[] (BLOCK e buffer) sem impedir encaixe', async () => {
    const prof = makeProf({ bufferMinutes: 15 });
    const patient = {
      id: randomUUID(),
      professionalId: prof.id,
      name: 'Paciente Encaixe',
      phone: '5511977776666',
      email: 'enc@example.com',
      waitingList: true,
      sessionFeeCents: 20000,
    };

    const existingAppt = {
      id: randomUUID(),
      professionalId: prof.id,
      patientId: patient.id,
      startsAt: new Date('2027-03-08T17:00:00.000Z'), // 14:00 BRT
      endsAt: new Date('2027-03-08T17:50:00.000Z'),   // 14:50 BRT
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      notes: null,
      googleEventId: null,
      patient,
    };

    let savedAppt: any = null;
    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async () => prof),
      },
      patient: {
        findFirst: vi.fn(async () => patient),
        updateMany: vi.fn(async () => {
          patient.waitingList = false;
          return { count: 1 };
        }),
      },
      availabilityOverride: {
        findMany: vi.fn(async () => [
          {
            id: randomUUID(),
            professionalId: prof.id,
            date: new Date('2027-03-08T00:00:00.000Z'),
            type: AvailabilityOverrideType.BLOCK,
            startTime: '14:45',
            endTime: '16:00',
            reason: 'Consulta médica',
          },
        ]),
      },
      appointment: {
        findFirst: vi.fn(async ({ where }: any) => {
          if (where?.id && savedAppt && where.id === savedAppt.id) return savedAppt;
          if (where?.id === existingAppt.id) return existingAppt;
          if (where?.endsAt?.gt) return existingAppt; // violates 15 min buffer (14:50 -> 15:00 = 10 min)
          return null;
        }),
        findMany: vi.fn(async () => []),
        update: vi.fn(async ({ data }: any) => ({
          ...existingAppt,
          ...data,
          patient,
        })),
      },
    };

    const schedulingMock: any = {
      bookAppointment: vi.fn(async (params: any) => {
        savedAppt = {
          id: randomUUID(),
          professionalId: prof.id,
          patientId: patient.id,
          startsAt: params.startsAt,
          endsAt: params.endsAt,
          status: AppointmentStatus.CONFIRMED,
          modality: params.modality,
          googleEventId: null,
          meetingUrl: null,
          notes: null,
          rejectionReason: null,
          priceCents: 20000,
          paymentStatus: 'PENDING',
          paymentMethod: null,
          paidAt: null,
          paymentNotes: null,
          lgpdConsentAt: null,
          patient,
        };
        return {
          appointmentId: savedAppt.id,
          googleEventId: null,
          startsAt: params.startsAt,
          endsAt: params.endsAt,
        };
      }),
    };

    const panelService = new PanelService(prismaMock, schedulingMock);
    const created = await panelService.createManualAppointment(prof.id, {
      patientId: patient.id,
      date: '2027-03-08',
      time: '15:00', // 10 min after 14:50 (< 15 min buffer) AND inside 14:45-16:00 BLOCK
      durationMinutes: 50,
      modality: AppointmentModality.ONLINE,
      removeFromWaitingList: true,
    });

    expect(created.appointment.time).toBe('15:00');
    expect(created.warnings.map((w) => w.code).sort()).toEqual([
      'BLOCK_OVERRIDE',
      'BUFFER_VIOLATION',
    ]);
    expect(patient.waitingList).toBe(false);

    // Reschedule SINGLE also returns warnings without blocking
    const rescheduled = await panelService.rescheduleAppointment(
      prof.id,
      existingAppt.id,
      {
        date: '2027-03-08',
        time: '15:00',
        durationMinutes: 50,
        scope: 'SINGLE',
      },
    );
    expect(rescheduled.updatedCount).toBe(1);
    expect(rescheduled.warnings.map((w) => w.code).sort()).toEqual([
      'BLOCK_OVERRIDE',
      'BUFFER_VIOLATION',
    ]);
  });

  it('FUNC-11: formata fusos dinamicamente e elimina "Horário de Brasília" fixo em /agendar/:slug e getLocalTodayIso()', () => {
    expect(formatFriendlyTimezoneLabel('America/Sao_Paulo')).toBe('Horário de Brasília');
    expect(formatFriendlyTimezoneLabel('America/Manaus')).toBe('Horário de Manaus');
    expect(formatFriendlyTimezoneLabel('America/Cuiaba')).toBe('Horário de Mato Grosso');
    expect(formatFriendlyTimezoneLabel('America/Rio_Branco')).toBe('Horário do Acre');
    expect(formatFriendlyTimezoneLabel('America/Noronha')).toBe('Horário de Fernando de Noronha');
    expect(
      formatFriendlyTimezoneLabel('Europe/Lisbon', new Date('2027-01-15T12:00:00Z')),
    ).toBe('Europe/Lisbon (UTC+00:00)');

    const html = renderPublicBookingPage({
      slug: 'psi-manaus',
      professionalName: 'Dr. Manaus',
      offersOnline: true,
      offersInPerson: false,
    });
    expect(html).not.toContain('Horários no fuso de Brasília.');
    expect(html).not.toContain('<div>Horário de Brasília</div>');
    expect(html).toContain('id="slots-tz-sub"');
    expect(html).toContain('id="footer-tz"');
    expect(html).toContain('id="rev-local-tz"');
    expect(html).toContain('getViewerLocalHint');
    expect(html).toContain('America/Manaus');

    const panelAppJs = readFileSync(
      path.resolve(process.cwd(), 'public/panel-app.js'),
      'utf8',
    );
    expect(panelAppJs).toContain('function getProfileTimezone()');
    expect(panelAppJs).toContain("Intl.DateTimeFormat('en-CA'");
    expect(panelAppJs).toContain('syncNewAppointmentWaitlistBanner');
    expect(panelAppJs).toContain('fromWaitingList: true');
  });

  it('FUNC-12: cancelAppointmentWithScope("future") retorna waitingListSuggestions ordenadas por modalidade e preferência', async () => {
    const prof = makeProf();
    const seriesId = randomUUID();
    const targetStart = new Date('2027-03-15T17:00:00.000Z'); // Monday 14:00 BRT (segunda, tarde, ONLINE)
    const targetAppt = {
      id: randomUUID(),
      professionalId: prof.id,
      patientId: randomUUID(),
      seriesId,
      recurrenceGroupId: null,
      startsAt: targetStart,
      endsAt: new Date('2027-03-15T17:50:00.000Z'),
      status: AppointmentStatus.CONFIRMED,
      modality: AppointmentModality.ONLINE,
      professional: prof,
      patient: { id: randomUUID(), name: 'Paciente Ativo', phone: '5511999990000' },
    };

    const waitingPatients = [
      {
        id: 'wl-inperson',
        name: 'Aline Presencial',
        socialName: null,
        phone: '5511911111111',
        preferredModality: AppointmentModality.IN_PERSON,
        waitingListPreference: 'Terça manhã',
      },
      {
        id: 'wl-no-pref',
        name: 'Bruno Qualquer',
        socialName: null,
        phone: '5511922222222',
        preferredModality: null,
        waitingListPreference: null,
      },
      {
        id: 'wl-online-wrong-day',
        name: 'Carla Online Sexta',
        socialName: null,
        phone: '5511933333333',
        preferredModality: AppointmentModality.ONLINE,
        waitingListPreference: 'Sexta manhã',
      },
      {
        id: 'wl-online-exact',
        name: 'Daniel Online Segunda Tarde',
        socialName: null,
        phone: '5511944444444',
        preferredModality: AppointmentModality.ONLINE,
        waitingListPreference: 'Segunda à tarde',
      },
    ];

    let seriesDeactivated = false;
    const prismaMock: any = {
      professional: {
        findUnique: vi.fn(async () => prof),
      },
      patient: {
        findMany: vi.fn(async () => waitingPatients),
      },
      appointment: {
        findFirst: vi.fn(async () => targetAppt),
        findMany: vi.fn(async () => [targetAppt]),
      },
      appointmentSeries: {
        updateMany: vi.fn(async ({ data }: any) => {
          if (data.isActive === false) seriesDeactivated = true;
          return { count: 1 };
        }),
      },
    };

    const schedulingMock: any = {
      cancelAppointment: vi.fn(async () => undefined),
    };

    const panelService = new PanelService(prismaMock, schedulingMock);
    const res = await panelService.cancelAppointmentWithScope(
      prof.id,
      targetAppt.id,
      'future',
      new Date('2027-03-01T12:00:00.000Z'),
    );

    expect(seriesDeactivated).toBe(true);
    expect(res.cancelledCount).toBe(1);
    expect(res.waitingListSuggestions.map((s) => s.id)).toEqual([
      'wl-online-exact',
      'wl-online-wrong-day',
      'wl-no-pref',
      'wl-inperson',
    ]);
  });
});
