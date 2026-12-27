import { AppointmentModality, AppointmentStatus, Prisma, PrismaClient, Professional } from '@prisma/client';

const ACTIVE_SLOT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
];
import { DateTime } from 'luxon';
import { MAX_OFFERED_DAYS } from '../../config/constants';
import { dateOnlyIsoToUtcDate, toDateOnlyIso } from '../../lib/date';
import {
  BusyAppointmentInput,
  calculateAvailableDays,
  calculateSlotsForDate,
} from '../../modules/scheduling/slot-calculator';
import { HolidaysService } from '../../services/holidays.service';
import {
  ROOM_CONFLICT_MESSAGE,
  classifyAppointmentDbConflict,
  getAppointmentConflictMessage,
} from '../../lib/db-conflicts';
import {
  AvailableDay,
  CalendarProvider,
  CancelCalendarEventInput,
  CreateCalendarEventInput,
  CreatedCalendarEvent,
  TimeSlot,
} from './calendar.provider';

export class SlotUnavailableError extends Error {
  constructor(message = 'O horário selecionado não está mais disponível.') {
    super(message);
    this.name = 'SlotUnavailableError';
  }
}

export class LocalCalendarProvider implements CalendarProvider {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly holidaysService?: HolidaysService,
  ) {}

  private async loadBlockingAgendaIntervals(
    db: Pick<PrismaClient, 'agendaItem'> | Prisma.TransactionClient,
    professionalId: string,
    rangeStart: Date,
    rangeEnd: Date,
  ): Promise<BusyAppointmentInput[]> {
    const agendaRepo = (
      db as unknown as {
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

  async getExternalBusyIntervals(
    professional: Professional,
    range: { timeMin: Date; timeMax: Date },
  ): Promise<Array<{ startsAt: Date; endsAt: Date }>> {
    return this.loadBlockingAgendaIntervals(
      this.prisma,
      professional.id,
      range.timeMin,
      range.timeMax,
    );
  }

  async getAvailableDays(
    professional: Professional,
    maxDays = MAX_OFFERED_DAYS,
    now = new Date(),
  ): Promise<AvailableDay[]> {
    if (!professional.isBookingOpen) {
      return [];
    }

    const todayDt = DateTime.fromJSDate(now, { zone: professional.timezone }).startOf('day');
    const windowEndDt = todayDt.plus({ days: Math.max(0, professional.bookingWindowDays) + 1 });

    const todayDateOnly = dateOnlyIsoToUtcDate(todayDt.toISODate()!);
    const windowEndDateOnly = dateOnlyIsoToUtcDate(windowEndDt.toISODate()!);

    const [rules, overrides, appointments, blockingAgendaIntervals, holidayDates] =
      await Promise.all([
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
            status: { in: ACTIVE_SLOT_STATUSES },
            endsAt: { gte: now },
            startsAt: { lte: windowEndDt.toJSDate() },
          },
          select: { startsAt: true, endsAt: true },
        }),
        this.loadBlockingAgendaIntervals(
          this.prisma,
          professional.id,
          now,
          windowEndDt.toJSDate(),
        ),
        this.holidaysService
          ? this.holidaysService.getHolidayDateSetForRange(
              todayDt.toISODate()!,
              windowEndDt.toISODate()!,
              professional.id,
            )
          : Promise.resolve(undefined),
      ]);

    return calculateAvailableDays({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals: blockingAgendaIntervals,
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

    const dayStartDt = DateTime.fromISO(dateIso, { zone: professional.timezone }).startOf('day');
    if (!dayStartDt.isValid) {
      return [];
    }
    const dayEndDt = dayStartDt.plus({ days: 1 });
    const targetDateOnly = dateOnlyIsoToUtcDate(dateIso);

    const [rules, overrides, appointments, blockingAgendaIntervals, holidayDates] =
      await Promise.all([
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
            status: { in: ACTIVE_SLOT_STATUSES },
            endsAt: { gt: dayStartDt.toJSDate() },
            startsAt: { lt: dayEndDt.toJSDate() },
          },
          select: { startsAt: true, endsAt: true },
        }),
        this.loadBlockingAgendaIntervals(
          this.prisma,
          professional.id,
          dayStartDt.toJSDate(),
          dayEndDt.toJSDate(),
        ),
        this.holidaysService
          ? this.holidaysService.getHolidayDateSetForRange(
              dateIso,
              dateIso,
              professional.id,
            )
          : Promise.resolve(undefined),
      ]);

    return calculateSlotsForDate({
      professional,
      rules,
      overrides,
      appointments,
      externalBusyIntervals: blockingAgendaIntervals,
      holidayDates,
      dateIso,
      now,
    });
  }

  async createEvent(input: CreateCalendarEventInput): Promise<CreatedCalendarEvent> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Acquire row lock on professional first (global lock order: professionals -> clinic_rooms)
        // to serialize concurrent overlapping inserts and prevent PostgreSQL GiST 40P01 deadlocks.
        const txLock = tx as unknown as {
          $queryRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
        };
        if (typeof txLock.$queryRaw === 'function') {
          await txLock.$queryRaw`SELECT id FROM professionals WHERE id = ${input.professionalId}::uuid FOR UPDATE`;
        }

        const professional = await tx.professional.findUnique({
          where: { id: input.professionalId },
        });

        if (!professional || !professional.isActive) {
          throw new SlotUnavailableError('Profissional não encontrado ou inativo.');
        }

        if (!input.bypassScheduleRules) {
          if (!professional.isBookingOpen) {
            throw new SlotUnavailableError('A agenda está fechada no momento.');
          }

          const dateDt = DateTime.fromJSDate(input.startsAt, {
            zone: professional.timezone,
          });
          const dateIso = dateDt.toISODate()!;
          const dayStartDt = dateDt.startOf('day');
          const dayEndDt = dayStartDt.plus({ days: 1 });

          const [
            rules,
            overrides,
            appointments,
            blockingAgendaIntervals,
            holidayDates,
          ] = await Promise.all([
            tx.availabilityRule.findMany({
              where: {
                professionalId: professional.id,
                dayOfWeek: dayStartDt.weekday,
                isActive: true,
              },
            }),
            tx.availabilityOverride.findMany({
              where: {
                professionalId: professional.id,
                date: dateOnlyIsoToUtcDate(dateIso),
              },
            }),
            tx.appointment.findMany({
              where: {
                professionalId: professional.id,
                status: { in: ACTIVE_SLOT_STATUSES },
                endsAt: { gt: dayStartDt.toJSDate() },
                startsAt: { lt: dayEndDt.toJSDate() },
              },
              select: { startsAt: true, endsAt: true },
            }),
            this.loadBlockingAgendaIntervals(
              tx,
              professional.id,
              dayStartDt.toJSDate(),
              dayEndDt.toJSDate(),
            ),
            this.holidaysService
              ? this.holidaysService.getHolidayDateSetForRange(
                  dateIso,
                  dateIso,
                  professional.id,
                )
              : Promise.resolve(undefined),
          ]);

          const availableSlots = calculateSlotsForDate({
            professional,
            rules,
            overrides,
            appointments,
            externalBusyIntervals: blockingAgendaIntervals,
            holidayDates,
            dateIso,
            now: new Date(),
          });

          const matchingSlot = availableSlots.find(
            (slot) =>
              slot.startsAt.getTime() === input.startsAt.getTime() &&
              slot.endsAt.getTime() === input.endsAt.getTime(),
          );

          if (!matchingSlot) {
            throw new SlotUnavailableError();
          }

          if (professional.bookingOpenUntil) {
            const openUntilIso = toDateOnlyIso(professional.bookingOpenUntil);
            if (dateIso > openUntilIso) {
              throw new SlotUnavailableError('A agenda não está aberta para esta data.');
            }
          }
        } else {
          if (input.endsAt.getTime() <= input.startsAt.getTime()) {
            throw new SlotUnavailableError('Horário final deve ser maior que o inicial.');
          }

          const [conflicting, blockingItems] = await Promise.all([
            tx.appointment.findFirst({
              where: {
                professionalId: professional.id,
                status: { in: ACTIVE_SLOT_STATUSES },
                endsAt: { gt: input.startsAt },
                startsAt: { lt: input.endsAt },
              },
              select: { id: true },
            }),
            this.loadBlockingAgendaIntervals(
              tx,
              professional.id,
              input.startsAt,
              input.endsAt,
            ),
          ]);

          if (conflicting) {
            throw new SlotUnavailableError('Já existe uma consulta confirmada neste horário.');
          }

          if (blockingItems.length > 0) {
            throw new SlotUnavailableError(
              'Existe uma tarefa ou compromisso pessoal bloqueando este horário.',
            );
          }
        }

        if (input.roomId) {
          const txRaw = tx as unknown as {
            $queryRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
            clinic?: {
              findUnique?: (args: {
                where: { id: string };
                select: { turnaroundMinutes: true };
              }) => Promise<{ turnaroundMinutes: number | null } | null>;
            };
          };
          if (typeof txRaw.$queryRaw === 'function') {
            await txRaw.$queryRaw`SELECT id FROM clinic_rooms WHERE id = ${input.roomId}::uuid FOR UPDATE`;
          }
          let turnaroundMinutes = 0;
          if (input.clinicId && typeof txRaw.clinic?.findUnique === 'function') {
            const clinicRow = await txRaw.clinic.findUnique({
              where: { id: input.clinicId },
              select: { turnaroundMinutes: true },
            });
            turnaroundMinutes = Math.max(0, clinicRow?.turnaroundMinutes ?? 0);
          }
          const turnaroundMs = turnaroundMinutes * 60_000;
          const expandedStart = new Date(input.startsAt.getTime() - turnaroundMs);
          const expandedEnd = new Date(input.endsAt.getTime() + turnaroundMs);
          const roomConflict = await tx.appointment.findFirst({
            where: {
              roomId: input.roomId,
              status: {
                in: [
                  AppointmentStatus.PENDING,
                  AppointmentStatus.CONFIRMED,
                  AppointmentStatus.COMPLETED,
                ],
              },
              endsAt: { gt: expandedStart },
              startsAt: { lt: expandedEnd },
            },
            select: { id: true },
          });
          if (roomConflict) {
            throw new SlotUnavailableError(ROOM_CONFLICT_MESSAGE);
          }
        }

        const created = await tx.appointment.create({
          data: {
            professionalId: input.professionalId,
            patientId: input.patientId ?? null,
            ...(input.requesterName !== undefined ? { requesterName: input.requesterName } : {}),
            ...(input.requesterPhone !== undefined ? { requesterPhone: input.requesterPhone } : {}),
            ...(input.requesterEmail !== undefined ? { requesterEmail: input.requesterEmail } : {}),
            ...(input.requesterNotes !== undefined ? { requesterNotes: input.requesterNotes } : {}),
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            status: input.initialStatus ?? AppointmentStatus.CONFIRMED,
            modality: input.modality ?? AppointmentModality.ONLINE,
            ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
            ...(input.recurrenceGroupId
              ? { recurrenceGroupId: input.recurrenceGroupId }
              : {}),
            ...(input.roomId !== undefined ? { roomId: input.roomId } : {}),
            ...(input.clinicId !== undefined ? { clinicId: input.clinicId } : {}),
            ...(input.notes && input.notes.trim().length > 0
              ? { notes: input.notes.trim() }
              : {}),
            ...(input.lgpdConsentAt ? { lgpdConsentAt: input.lgpdConsentAt } : {}),
          },
        });

        return {
          appointmentId: created.id,
          googleEventId: created.googleEventId,
          status: created.status,
          startsAt: created.startsAt,
          endsAt: created.endsAt,
        };
      });
    } catch (error) {
      const conflictKind = classifyAppointmentDbConflict(error);
      if (conflictKind) {
        throw new SlotUnavailableError(getAppointmentConflictMessage(conflictKind));
      }
      throw error;
    }
  }

  async cancelEvent(input: CancelCalendarEventInput): Promise<void> {
    const result = await this.prisma.appointment.updateMany({
      where: {
        id: input.appointmentId,
        professionalId: input.professionalId,
        status: { in: ACTIVE_SLOT_STATUSES },
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    if (result.count === 0) {
      throw new Error('Agendamento não encontrado ou já cancelado.');
    }
  }
}
