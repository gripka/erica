import { AppointmentStatus, PrismaClient, Professional } from '@prisma/client';
import { DateTime } from 'luxon';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { dateOnlyIsoToUtcDate } from '../../lib/date';
import {
  BusyAppointmentInput,
  calculateAvailableDays,
  calculateSlotsForDate,
} from '../../modules/scheduling/slot-calculator';
import { HolidaysService } from '../../services/holidays.service';
import {
  AvailableDay,
  CalendarProvider,
  CancelCalendarEventInput,
  CreateCalendarEventInput,
  CreatedCalendarEvent,
  TimeSlot,
} from './calendar.provider';
import { GoogleCalendarClient } from './google-calendar.client';
import {
  LocalCalendarProvider,
  SlotUnavailableError,
} from './local-calendar.provider';

export class GoogleCalendarProvider implements CalendarProvider {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly localProvider: LocalCalendarProvider,
    private readonly googleClient: GoogleCalendarClient,
    private readonly holidaysService?: HolidaysService,
  ) {}

  private async loadBlockingAgendaIntervals(
    professionalId: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<BusyAppointmentInput[]> {
    const agendaRepo = (
      this.prisma as unknown as {
        agendaItem?: {
          findMany?: (args: {
            where: {
              professionalId: string;
              blocksAvailability: boolean;
              endAt: { gt: Date };
              startAt: { lt: Date };
            };
            select: { startAt: true; endAt: true };
          }) => Promise<Array<{ startAt: Date; endAt: Date }>>;
        };
      }
    ).agendaItem;

    if (typeof agendaRepo?.findMany !== 'function') {
      return [];
    }

    const items = await agendaRepo.findMany({
      where: {
        professionalId,
        blocksAvailability: true,
        endAt: { gt: rangeStart },
        startAt: { lt: rangeEnd },
      },
      select: { startAt: true, endAt: true },
    });

    return items.map((item) => ({
      startsAt: item.startAt,
      endsAt: item.endAt,
    }));
  }

  async getAvailableDays(
    professional: Professional,
    maxDays = MAX_OFFERED_DAYS,
    now = new Date(),
  ): Promise<AvailableDay[]> {
    if (!professional.isBookingOpen) {
      return [];
    }

    if (!professional.googleCalendarId) {
      return this.localProvider.getAvailableDays(professional, maxDays, now);
    }

    const todayDt = DateTime.fromJSDate(now, { zone: professional.timezone }).startOf('day');
    const windowEndDt = todayDt.plus({
      days: Math.max(0, professional.bookingWindowDays) + 1,
    });

    const todayDateOnly = dateOnlyIsoToUtcDate(todayDt.toISODate()!);
    const windowEndDateOnly = dateOnlyIsoToUtcDate(windowEndDt.toISODate()!);

    const [
      rules,
      overrides,
      appointments,
      blockingAgendaIntervals,
      busyPeriods,
      holidayDates,
    ] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id, isActive: true },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: {
            gte: todayDateOnly,
            lte: windowEndDateOnly,
          },
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gte: now },
          startsAt: { lte: windowEndDt.toJSDate() },
        },
        select: { startsAt: true, endsAt: true },
      }),
      this.loadBlockingAgendaIntervals(
        professional.id,
        now,
        windowEndDt.toJSDate(),
      ),
      this.googleClient
        .queryFreeBusy({
          calendarId: professional.googleCalendarId,
          timeMin: now,
          timeMax: windowEndDt.toJSDate(),
          timeZone: professional.timezone,
        })
        .catch(() => []),
      this.holidaysService
        ? this.holidaysService.getHolidayDateSetForRange(
            todayDt.toISODate()!,
            windowEndDt.toISODate()!,
            professional.id,
          )
        : Promise.resolve(undefined),
    ]);

    const externalBusyIntervals: BusyAppointmentInput[] = [
      ...busyPeriods.map((b) => ({
        startsAt: b.start,
        endsAt: b.end,
      })),
      ...blockingAgendaIntervals,
    ];

    return calculateAvailableDays({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals,
      holidayDates,
      maxDays,
      now,
    });
  }

  async getAvailableSlots(
    professional: Professional,
    dateIso: string,
    now = new Date(),
  ): Promise<TimeSlot[]> {
    if (!professional.isBookingOpen) {
      return [];
    }

    if (!professional.googleCalendarId) {
      return this.localProvider.getAvailableSlots(professional, dateIso, now);
    }

    const dayStartDt = DateTime.fromISO(dateIso, { zone: professional.timezone }).startOf('day');
    if (!dayStartDt.isValid) {
      return [];
    }
    const dayEndDt = dayStartDt.plus({ days: 1 });
    const targetDateOnly = dateOnlyIsoToUtcDate(dateIso);

    const [
      rules,
      overrides,
      appointments,
      blockingAgendaIntervals,
      busyPeriods,
      holidayDates,
    ] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: {
          professionalId: professional.id,
          dayOfWeek: dayStartDt.weekday,
          isActive: true,
        },
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: targetDateOnly,
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId: professional.id,
          status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
          endsAt: { gt: dayStartDt.toJSDate() },
          startsAt: { lt: dayEndDt.toJSDate() },
        },
        select: { startsAt: true, endsAt: true },
      }),
      this.loadBlockingAgendaIntervals(
        professional.id,
        dayStartDt.toJSDate(),
        dayEndDt.toJSDate(),
      ),
      this.googleClient
        .queryFreeBusy({
          calendarId: professional.googleCalendarId,
          timeMin: dayStartDt.toJSDate(),
          timeMax: dayEndDt.toJSDate(),
          timeZone: professional.timezone,
        })
        .catch(() => []),
      this.holidaysService
        ? this.holidaysService.getHolidayDateSetForRange(
            dateIso,
            dateIso,
            professional.id,
          )
        : Promise.resolve(undefined),
    ]);

    const externalBusyIntervals: BusyAppointmentInput[] = [
      ...busyPeriods.map((b) => ({
        startsAt: b.start,
        endsAt: b.end,
      })),
      ...blockingAgendaIntervals,
    ];

    return calculateSlotsForDate({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals,
      holidayDates,
      dateIso,
      now,
    });
  }

  async createEvent(input: CreateCalendarEventInput): Promise<CreatedCalendarEvent> {
    const professional = await this.prisma.professional.findUnique({
      where: { id: input.professionalId },
    });

    if (!professional || !professional.isActive || !professional.isBookingOpen) {
      throw new SlotUnavailableError('A agenda está fechada no momento.');
    }

    if (!professional.googleCalendarId) {
      return this.localProvider.createEvent(input);
    }

    const busyPeriods = await this.googleClient.queryFreeBusy({
      calendarId: professional.googleCalendarId,
      timeMin: input.startsAt,
      timeMax: input.endsAt,
      timeZone: professional.timezone,
    });

    const hasExternalConflict = busyPeriods.some(
      (b) =>
        input.startsAt.getTime() < b.end.getTime() &&
        input.endsAt.getTime() > b.start.getTime(),
    );

    if (hasExternalConflict) {
      throw new SlotUnavailableError();
    }

    const localEvent = await this.localProvider.createEvent(input);
    if ((input.initialStatus ?? AppointmentStatus.CONFIRMED) === AppointmentStatus.PENDING) {
      return localEvent;
    }

    try {
      const { eventId } = await this.googleClient.insertEvent({
        calendarId: professional.googleCalendarId,
        summary: `Consulta - ${input.patientName}`,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        timeZone: professional.timezone,
      });

      await this.prisma.appointment.update({
        where: { id: localEvent.appointmentId },
        data: { googleEventId: eventId },
      });

      return {
        ...localEvent,
        googleEventId: eventId,
      };
    } catch (error) {
      // Compensate local booking if Google Calendar creation fails
      await this.prisma.appointment
        .delete({ where: { id: localEvent.appointmentId } })
        .catch(() => undefined);
      throw error;
    }
  }

  async cancelEvent(input: CancelCalendarEventInput): Promise<void> {
    const appointment = await this.prisma.appointment.findFirst({
      where: {
        id: input.appointmentId,
        professionalId: input.professionalId,
        status: { in: [AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED] },
      },
      include: {
        professional: {
          select: { googleCalendarId: true },
        },
      },
    });

    await this.localProvider.cancelEvent(input);

    if (
      appointment?.googleEventId &&
      appointment.professional.googleCalendarId
    ) {
      await this.googleClient.deleteEvent({
        calendarId: appointment.professional.googleCalendarId,
        eventId: appointment.googleEventId,
      });
    }
  }
}
