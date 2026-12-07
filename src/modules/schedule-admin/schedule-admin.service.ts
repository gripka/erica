import {
  AvailabilityOverrideType,
  CalendarProviderType,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { dateOnlyIsoToUtcDate, parseLocalDateTime, timeToMinutes, toDateOnlyIso } from '../../lib/date';

export class AdminDomainError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'AdminDomainError';
  }
}

export interface WeeklyRulePayloadItem {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive?: boolean;
}

export interface UpdateScheduleSettingsInput {
  isBookingOpen?: boolean;
  bookingOpenUntil?: string | null;
  bookingWindowDays?: number;
  sessionDurationMinutes?: number;
  bufferMinutes?: number;
  minAdvanceHours?: number;
  calendarProvider?: CalendarProviderType;
  googleCalendarId?: string | null;
}

export interface CreateOverrideInput {
  date: string;
  type: AvailabilityOverrideType;
  startTime?: string | null;
  endTime?: string | null;
  reason?: string | null;
}

export class ScheduleAdminService {
  constructor(private readonly prisma: PrismaClient) {}

  private async findProfessionalOrThrow(slug: string): Promise<Professional> {
    const professional = await this.prisma.professional.findUnique({
      where: { slug },
    });
    if (!professional) {
      throw new AdminDomainError(404, `Profissional "${slug}" não encontrado.`);
    }
    return professional;
  }

  async getScheduleOverview(slug: string) {
    const professional = await this.findProfessionalOrThrow(slug);
    const todayIso = DateTime.now().setZone(professional.timezone).toISODate()!;
    const todayDateOnly = dateOnlyIsoToUtcDate(todayIso);

    const [rules, overrides] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { professionalId: professional.id },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      this.prisma.availabilityOverride.findMany({
        where: {
          professionalId: professional.id,
          date: { gte: todayDateOnly },
        },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      }),
    ]);

    return {
      professional: {
        id: professional.id,
        name: professional.name,
        slug: professional.slug,
        timezone: professional.timezone,
        isBookingOpen: professional.isBookingOpen,
        bookingOpenUntil: professional.bookingOpenUntil
          ? toDateOnlyIso(professional.bookingOpenUntil)
          : null,
        bookingWindowDays: professional.bookingWindowDays,
        sessionDurationMinutes: professional.sessionDurationMinutes,
        bufferMinutes: professional.bufferMinutes,
        minAdvanceHours: professional.minAdvanceHours,
        calendarProvider: professional.calendarProvider,
        googleCalendarId: professional.googleCalendarId,
      },
      weeklyRules: rules.map((r) => ({
        id: r.id,
        dayOfWeek: r.dayOfWeek,
        startTime: r.startTime,
        endTime: r.endTime,
        isActive: r.isActive,
      })),
      upcomingOverrides: overrides.map((o) => ({
        id: o.id,
        date: toDateOnlyIso(o.date),
        type: o.type,
        startTime: o.startTime,
        endTime: o.endTime,
        reason: o.reason,
      })),
    };
  }

  async updateSettings(slug: string, input: UpdateScheduleSettingsInput) {
    const professional = await this.findProfessionalOrThrow(slug);

    let bookingOpenUntilValue: Date | null | undefined = undefined;
    if (input.bookingOpenUntil !== undefined) {
      bookingOpenUntilValue =
        input.bookingOpenUntil === null
          ? null
          : dateOnlyIsoToUtcDate(input.bookingOpenUntil);
    }

    const updated = await this.prisma.professional.update({
      where: { id: professional.id },
      data: {
        isBookingOpen: input.isBookingOpen,
        bookingOpenUntil: bookingOpenUntilValue,
        bookingWindowDays: input.bookingWindowDays,
        sessionDurationMinutes: input.sessionDurationMinutes,
        bufferMinutes: input.bufferMinutes,
        minAdvanceHours: input.minAdvanceHours,
        calendarProvider: input.calendarProvider,
        googleCalendarId: input.googleCalendarId,
      },
    });

    return {
      slug: updated.slug,
      isBookingOpen: updated.isBookingOpen,
      bookingOpenUntil: updated.bookingOpenUntil
        ? toDateOnlyIso(updated.bookingOpenUntil)
        : null,
      bookingWindowDays: updated.bookingWindowDays,
      sessionDurationMinutes: updated.sessionDurationMinutes,
      bufferMinutes: updated.bufferMinutes,
      minAdvanceHours: updated.minAdvanceHours,
      calendarProvider: updated.calendarProvider,
      googleCalendarId: updated.googleCalendarId,
    };
  }

  async replaceWeeklyRules(slug: string, rules: WeeklyRulePayloadItem[]) {
    const professional = await this.findProfessionalOrThrow(slug);

    // Validate time ranges and check overlaps on same active dayOfWeek
    const activeByDay = new Map<number, Array<{ start: number; end: number }>>();
    for (const rule of rules) {
      const start = timeToMinutes(rule.startTime);
      const end = timeToMinutes(rule.endTime);
      if (end <= start) {
        throw new AdminDomainError(
          400,
          `Intervalo inválido no dia ${rule.dayOfWeek}: ${rule.startTime} - ${rule.endTime}`,
        );
      }

      if (rule.isActive ?? true) {
        const list = activeByDay.get(rule.dayOfWeek) ?? [];
        for (const existing of list) {
          if (start < existing.end && end > existing.start) {
            throw new AdminDomainError(
              400,
              `Turnos sobrepostos no dia ${rule.dayOfWeek}: ${rule.startTime} - ${rule.endTime}`,
            );
          }
        }
        list.push({ start, end });
        activeByDay.set(rule.dayOfWeek, list);
      }
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.availabilityRule.deleteMany({
        where: { professionalId: professional.id },
      });

      if (rules.length === 0) {
        return [];
      }

      await tx.availabilityRule.createMany({
        data: rules.map((r) => ({
          professionalId: professional.id,
          dayOfWeek: r.dayOfWeek,
          startTime: r.startTime,
          endTime: r.endTime,
          isActive: r.isActive ?? true,
        })),
      });

      return tx.availabilityRule.findMany({
        where: { professionalId: professional.id },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    });

    return created.map((r) => ({
      id: r.id,
      dayOfWeek: r.dayOfWeek,
      startTime: r.startTime,
      endTime: r.endTime,
      isActive: r.isActive,
    }));
  }

  async createOverride(slug: string, input: CreateOverrideInput) {
    const professional = await this.findProfessionalOrThrow(slug);

    const startTime = input.startTime ?? null;
    const endTime = input.endTime ?? null;

    if (input.type === 'OPEN') {
      if (!startTime || !endTime) {
        throw new AdminDomainError(
          400,
          'Exceções do tipo OPEN exigem startTime e endTime.',
        );
      }
    }

    if ((startTime && !endTime) || (!startTime && endTime)) {
      throw new AdminDomainError(
        400,
        'Informe startTime e endTime juntos, ou omita ambos para bloquear o dia inteiro.',
      );
    }

    if (startTime && endTime && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      throw new AdminDomainError(400, 'endTime deve ser maior que startTime.');
    }

    const override = await this.prisma.availabilityOverride.create({
      data: {
        professionalId: professional.id,
        date: dateOnlyIsoToUtcDate(input.date),
        type: input.type,
        startTime,
        endTime,
        reason: input.reason ?? null,
      },
    });

    // Warn (without cancelling) if BLOCK overlaps confirmed appointments
    let conflictingConfirmedAppointmentsCount = 0;
    if (input.type === 'BLOCK') {
      const rangeStart =
        startTime !== null
          ? parseLocalDateTime(input.date, startTime, professional.timezone).toJSDate()
          : DateTime.fromISO(input.date, { zone: professional.timezone })
              .startOf('day')
              .toJSDate();
      const rangeEnd =
        endTime !== null
          ? parseLocalDateTime(input.date, endTime, professional.timezone).toJSDate()
          : DateTime.fromISO(input.date, { zone: professional.timezone })
              .plus({ days: 1 })
              .startOf('day')
              .toJSDate();

      conflictingConfirmedAppointmentsCount = await this.prisma.appointment.count({
        where: {
          professionalId: professional.id,
          status: 'CONFIRMED',
          endsAt: { gt: rangeStart },
          startsAt: { lt: rangeEnd },
        },
      });
    }

    return {
      override: {
        id: override.id,
        date: toDateOnlyIso(override.date),
        type: override.type,
        startTime: override.startTime,
        endTime: override.endTime,
        reason: override.reason,
      },
      conflictingConfirmedAppointmentsCount,
    };
  }

  async deleteOverride(slug: string, overrideId: string): Promise<void> {
    const professional = await this.findProfessionalOrThrow(slug);

    const deleted = await this.prisma.availabilityOverride.deleteMany({
      where: {
        id: overrideId,
        professionalId: professional.id,
      },
    });

    if (deleted.count === 0) {
      throw new AdminDomainError(404, 'Exceção de agenda não encontrada.');
    }
  }
}
