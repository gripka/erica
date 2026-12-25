import { AppointmentModality, AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { assertCapability } from '../entitlements/entitlements';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { resolveProfessionalDisplayName } from '../profile/professional-identity';
import { ClinicError } from './clinic.service';
import {
  isClinicManagerRole,
  normalizeClinicRole,
  recordClinicAuditLog,
} from './rbac';

export const CLINIC_FINANCE_MODELS = [
  'none',
  'percentage',
  'fixed_per_session',
  'room_hourly',
] as const;
export type ClinicFinanceModel = (typeof CLINIC_FINANCE_MODELS)[number];

export interface ClinicFinanceRuleInput {
  model: ClinicFinanceModel;
  clinicSharePct?: number | null;
  fixedFeeCents?: number | null;
  roomHourlyCents?: number | null;
  applyToOnline?: boolean;
}

export interface ClinicFinanceRuleDto {
  professionalId: string;
  model: ClinicFinanceModel;
  clinicSharePct: number | null;
  fixedFeeCents: number | null;
  roomHourlyCents: number | null;
  applyToOnline: boolean;
}

export interface ClinicFinanceProfessionalRow {
  professionalId: string;
  displayName: string;
  role: string;
  sessionsCount: number;
  inPersonSessionsCount: number;
  onlineSessionsCount: number;
  paidSessionsCount: number;
  pendingSessionsCount: number;
  roomHoursUsed: number;
  grossCents: number;
  receivedCents: number;
  pendingCents: number;
  clinicShareCents: number;
  professionalNetCents: number;
  rule: ClinicFinanceRuleDto;
}

export interface ClinicRoomOccupancyRow {
  roomId: string;
  roomName: string;
  roomColor: string;
  sessionsCount: number;
  bookedMinutes: number;
  bookedHours: number;
  capacityHours: number;
  occupancyPct: number;
  shifts: {
    morningMinutes: number;
    afternoonMinutes: number;
    eveningMinutes: number;
  };
  idlestShift: 'Manhã' | 'Tarde' | 'Noite';
}

export interface ClinicFinanceSummaryDto {
  clinicId: string;
  clinicName: string;
  month: string;
  totals: {
    sessionsCount: number;
    inPersonSessionsCount: number;
    onlineSessionsCount: number;
    grossCents: number;
    receivedCents: number;
    pendingCents: number;
    clinicShareCents: number;
    professionalNetCents: number;
  };
  professionals: ClinicFinanceProfessionalRow[];
  rooms: ClinicRoomOccupancyRow[];
  idlestShiftOverall: 'Manhã' | 'Tarde' | 'Noite' | null;
}

const BILLABLE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.COMPLETED,
  AppointmentStatus.NO_SHOW,
];

function countBusinessDaysInMonth(monthIso: string): number {
  const start = DateTime.fromFormat(monthIso, 'yyyy-MM', {
    zone: 'America/Sao_Paulo',
  }).startOf('month');
  if (!start.isValid) return 22;
  const daysInMonth = start.daysInMonth ?? 30;
  let count = 0;
  for (let d = 1; d <= daysInMonth; d += 1) {
    const weekday = start.set({ day: d }).weekday;
    if (weekday >= 1 && weekday <= 5) {
      count += 1;
    }
  }
  return Math.max(1, count);
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatCentsPtBr(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function formatRuleLabel(rule: ClinicFinanceRuleDto): string {
  switch (rule.model) {
    case 'percentage':
      return `${(rule.clinicSharePct ?? 0).toFixed(2).replace('.', ',')}%${rule.applyToOnline ? ' (inclui online)' : ' (presencial)'}`;
    case 'fixed_per_session':
      return `R$ ${formatCentsPtBr(rule.fixedFeeCents ?? 0)} / sessão${rule.applyToOnline ? ' (inclui online)' : ' (presencial)'}`;
    case 'room_hourly':
      return `R$ ${formatCentsPtBr(rule.roomHourlyCents ?? 0)} / hora${rule.applyToOnline ? ' (inclui online)' : ' (presencial)'}`;
    default:
      return 'Sem repasse';
  }
}

function resolveIdlestShift(shifts: {
  morningMinutes: number;
  afternoonMinutes: number;
  eveningMinutes: number;
}): 'Manhã' | 'Tarde' | 'Noite' {
  const entries: Array<{ label: 'Manhã' | 'Tarde' | 'Noite'; minutes: number }> = [
    { label: 'Manhã', minutes: shifts.morningMinutes },
    { label: 'Tarde', minutes: shifts.afternoonMinutes },
    { label: 'Noite', minutes: shifts.eveningMinutes },
  ];
  entries.sort((a, b) => a.minutes - b.minutes);
  return entries[0]!.label;
}

function calculateClinicShareCents(params: {
  rule: ClinicFinanceRuleDto;
  eligibleGrossCents: number;
  eligibleSessionsCount: number;
  eligibleMinutes: number;
}): number {
  const { rule, eligibleGrossCents, eligibleSessionsCount, eligibleMinutes } = params;
  if (rule.model === 'percentage') {
    const pct = Math.max(0, Math.min(100, Number(rule.clinicSharePct ?? 0)));
    return Math.round(eligibleGrossCents * (pct / 100));
  }
  if (rule.model === 'fixed_per_session') {
    const fee = Math.max(0, Math.round(Number(rule.fixedFeeCents ?? 0)));
    return eligibleSessionsCount * fee;
  }
  if (rule.model === 'room_hourly') {
    const hourly = Math.max(0, Math.round(Number(rule.roomHourlyCents ?? 0)));
    return Math.round((eligibleMinutes / 60) * hourly);
  }
  return 0;
}

export class ClinicFinanceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly entitlementsService: EntitlementsService,
  ) {}

  private async requireFinanceManagerClinic(professionalId: string) {
    const membership = await this.prisma.clinicMember.findFirst({
      where: {
        professionalId,
        status: 'active',
        clinic: { isActive: true },
      },
      include: { clinic: true },
    });
    if (!membership || !membership.clinic) {
      throw new ClinicError('Você não pertence a uma clínica ativa.', 404);
    }
    const role = normalizeClinicRole(membership.role);
    if (!isClinicManagerRole(role)) {
      throw new ClinicError(
        'Apenas o proprietário ou gestor pode acessar o financeiro consolidado da clínica.',
        403,
        'FORBIDDEN',
      );
    }
    const license = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertCapability(
      license.entitlements,
      'canUseClinicFinance',
      'O financeiro consolidado com repasses não está disponível na licença atual da clínica.',
    );
    return membership;
  }

  async getClinicFinanceSummary(
    professionalId: string,
    monthIsoRaw?: string | null,
  ): Promise<ClinicFinanceSummaryDto> {
    const membership = await this.requireFinanceManagerClinic(professionalId);
    const nowSp = DateTime.now().setZone('America/Sao_Paulo');
    const monthIso =
      monthIsoRaw && /^\d{4}-\d{2}$/.test(monthIsoRaw)
        ? monthIsoRaw
        : nowSp.toFormat('yyyy-MM');

    const monthStartDt = DateTime.fromFormat(monthIso, 'yyyy-MM', {
      zone: 'America/Sao_Paulo',
    }).startOf('month');
    if (!monthStartDt.isValid) {
      throw new ClinicError('Mês inválido. Use o formato YYYY-MM.', 400);
    }
    const monthEndDt = monthStartDt.plus({ months: 1 });
    const monthStart = monthStartDt.toJSDate();
    const monthEnd = monthEndDt.toJSDate();

    const [members, rooms, rulesRows] = await Promise.all([
      this.prisma.clinicMember.findMany({
        where: {
          clinicId: membership.clinicId,
          status: 'active',
          role: { in: ['owner', 'admin', 'psychologist'] },
        },
        include: {
          professional: {
            select: { id: true, name: true, displayName: true },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.clinicRoom.findMany({
        where: { clinicId: membership.clinicId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, name: true, colorHex: true },
      }),
      typeof (this.prisma as unknown as { clinicFinanceRule?: { findMany?: unknown } })
        .clinicFinanceRule?.findMany === 'function'
        ? this.prisma.clinicFinanceRule.findMany({
            where: { clinicId: membership.clinicId },
          })
        : Promise.resolve([]),
    ]);

    const memberIdList = members.map((m) => m.professionalId);
    const appointments =
      memberIdList.length > 0
        ? await this.prisma.appointment.findMany({
            where: {
              professionalId: { in: memberIdList },
              status: { in: BILLABLE_STATUSES },
              startsAt: { gte: monthStart, lt: monthEnd },
            },
            select: {
              id: true,
              professionalId: true,
              clinicId: true,
              roomId: true,
              modality: true,
              status: true,
              paymentStatus: true,
              priceCents: true,
              startsAt: true,
              endsAt: true,
            },
          })
        : [];

    const memberIds = new Set(members.map((m) => m.professionalId));
    const rulesMap = new Map<string, ClinicFinanceRuleDto>();
    for (const r of rulesRows) {
      const model: ClinicFinanceModel = (CLINIC_FINANCE_MODELS as readonly string[]).includes(
        r.model,
      )
        ? (r.model as ClinicFinanceModel)
        : 'none';
      rulesMap.set(r.professionalId, {
        professionalId: r.professionalId,
        model,
        clinicSharePct:
          r.clinicSharePct !== null && r.clinicSharePct !== undefined
            ? Number(r.clinicSharePct)
            : null,
        fixedFeeCents: r.fixedFeeCents ?? null,
        roomHourlyCents: r.roomHourlyCents ?? null,
        applyToOnline: Boolean(r.applyToOnline),
      });
    }

    const profStats = new Map<
      string,
      {
        sessionsCount: number;
        inPersonSessionsCount: number;
        onlineSessionsCount: number;
        paidSessionsCount: number;
        pendingSessionsCount: number;
        roomMinutes: number;
        eligibleGrossCents: number;
        eligibleSessionsCount: number;
        eligibleMinutes: number;
        grossCents: number;
        receivedCents: number;
        pendingCents: number;
      }
    >();

    for (const m of members) {
      profStats.set(m.professionalId, {
        sessionsCount: 0,
        inPersonSessionsCount: 0,
        onlineSessionsCount: 0,
        paidSessionsCount: 0,
        pendingSessionsCount: 0,
        roomMinutes: 0,
        eligibleGrossCents: 0,
        eligibleSessionsCount: 0,
        eligibleMinutes: 0,
        grossCents: 0,
        receivedCents: 0,
        pendingCents: 0,
      });
    }

    const roomStats = new Map<
      string,
      {
        sessionsCount: number;
        bookedMinutes: number;
        morningMinutes: number;
        afternoonMinutes: number;
        eveningMinutes: number;
      }
    >();
    for (const rm of rooms) {
      roomStats.set(rm.id, {
        sessionsCount: 0,
        bookedMinutes: 0,
        morningMinutes: 0,
        afternoonMinutes: 0,
        eveningMinutes: 0,
      });
    }

    for (const appt of appointments) {
      if (!memberIds.has(appt.professionalId)) continue;
      // If appointment explicitly belongs to another clinic, skip it
      if (appt.clinicId && appt.clinicId !== membership.clinicId) continue;

      const ps = profStats.get(appt.professionalId)!;
      const rule = rulesMap.get(appt.professionalId) ?? {
        professionalId: appt.professionalId,
        model: 'none' as const,
        clinicSharePct: null,
        fixedFeeCents: null,
        roomHourlyCents: null,
        applyToOnline: false,
      };
      const price = Math.max(0, Math.round(appt.priceCents ?? 0));
      const durationMin = Math.max(
        0,
        Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60_000),
      );
      const isInPerson = appt.modality === AppointmentModality.IN_PERSON;
      const isEligible = isInPerson || rule.applyToOnline;

      ps.sessionsCount += 1;
      if (isInPerson) {
        ps.inPersonSessionsCount += 1;
        ps.roomMinutes += durationMin;
      } else {
        ps.onlineSessionsCount += 1;
      }

      if (appt.paymentStatus !== 'WAIVED') {
        ps.grossCents += price;
        if (appt.paymentStatus === 'PAID') {
          ps.receivedCents += price;
          ps.paidSessionsCount += 1;
        } else {
          ps.pendingCents += price;
          ps.pendingSessionsCount += 1;
        }
      }

      if (isEligible && appt.paymentStatus !== 'WAIVED') {
        ps.eligibleGrossCents += price;
        ps.eligibleSessionsCount += 1;
        ps.eligibleMinutes += durationMin;
      }

      if (
        isInPerson &&
        appt.clinicId === membership.clinicId &&
        appt.roomId &&
        roomStats.has(appt.roomId)
      ) {
        const rs = roomStats.get(appt.roomId)!;
        rs.sessionsCount += 1;
        rs.bookedMinutes += durationMin;
        const startSp = DateTime.fromJSDate(appt.startsAt, {
          zone: 'America/Sao_Paulo',
        });
        const hour = startSp.hour;
        if (hour < 12) {
          rs.morningMinutes += durationMin;
        } else if (hour < 18) {
          rs.afternoonMinutes += durationMin;
        } else {
          rs.eveningMinutes += durationMin;
        }
      }
    }

    const totals = {
      sessionsCount: 0,
      inPersonSessionsCount: 0,
      onlineSessionsCount: 0,
      grossCents: 0,
      receivedCents: 0,
      pendingCents: 0,
      clinicShareCents: 0,
      professionalNetCents: 0,
    };

    const professionals: ClinicFinanceProfessionalRow[] = members.map((m) => {
      const ps = profStats.get(m.professionalId)!;
      const rule: ClinicFinanceRuleDto = rulesMap.get(m.professionalId) ?? {
        professionalId: m.professionalId,
        model: 'none',
        clinicSharePct: null,
        fixedFeeCents: null,
        roomHourlyCents: null,
        applyToOnline: false,
      };
      const clinicShareCents = calculateClinicShareCents({
        rule,
        eligibleGrossCents: ps.eligibleGrossCents,
        eligibleSessionsCount: ps.eligibleSessionsCount,
        eligibleMinutes: ps.eligibleMinutes,
      });
      const professionalNetCents = ps.grossCents - clinicShareCents;

      totals.sessionsCount += ps.sessionsCount;
      totals.inPersonSessionsCount += ps.inPersonSessionsCount;
      totals.onlineSessionsCount += ps.onlineSessionsCount;
      totals.grossCents += ps.grossCents;
      totals.receivedCents += ps.receivedCents;
      totals.pendingCents += ps.pendingCents;
      totals.clinicShareCents += clinicShareCents;
      totals.professionalNetCents += professionalNetCents;

      return {
        professionalId: m.professionalId,
        displayName: resolveProfessionalDisplayName(m.professional),
        role: normalizeClinicRole(m.role),
        sessionsCount: ps.sessionsCount,
        inPersonSessionsCount: ps.inPersonSessionsCount,
        onlineSessionsCount: ps.onlineSessionsCount,
        paidSessionsCount: ps.paidSessionsCount,
        pendingSessionsCount: ps.pendingSessionsCount,
        roomHoursUsed: Math.round((ps.roomMinutes / 60) * 100) / 100,
        grossCents: ps.grossCents,
        receivedCents: ps.receivedCents,
        pendingCents: ps.pendingCents,
        clinicShareCents,
        professionalNetCents,
        rule,
      };
    });

    const businessDays = countBusinessDaysInMonth(monthIso);
    const capacityHoursPerRoom = businessDays * 10; // 08:00-18:00 baseline
    let totalMorning = 0;
    let totalAfternoon = 0;
    let totalEvening = 0;

    const roomRows: ClinicRoomOccupancyRow[] = rooms.map((rm) => {
      const rs = roomStats.get(rm.id)!;
      const bookedHours = Math.round((rs.bookedMinutes / 60) * 100) / 100;
      const occupancyPct =
        capacityHoursPerRoom > 0
          ? Math.min(100, Math.round((bookedHours / capacityHoursPerRoom) * 1000) / 10)
          : 0;
      totalMorning += rs.morningMinutes;
      totalAfternoon += rs.afternoonMinutes;
      totalEvening += rs.eveningMinutes;
      const shifts = {
        morningMinutes: rs.morningMinutes,
        afternoonMinutes: rs.afternoonMinutes,
        eveningMinutes: rs.eveningMinutes,
      };
      return {
        roomId: rm.id,
        roomName: rm.name,
        roomColor: rm.colorHex,
        sessionsCount: rs.sessionsCount,
        bookedMinutes: rs.bookedMinutes,
        bookedHours,
        capacityHours: capacityHoursPerRoom,
        occupancyPct,
        shifts,
        idlestShift: resolveIdlestShift(shifts),
      };
    });

    return {
      clinicId: membership.clinic.id,
      clinicName: membership.clinic.name,
      month: monthIso,
      totals,
      professionals,
      rooms: roomRows,
      idlestShiftOverall:
        roomRows.length > 0
          ? resolveIdlestShift({
              morningMinutes: totalMorning,
              afternoonMinutes: totalAfternoon,
              eveningMinutes: totalEvening,
            })
          : null,
    };
  }

  async upsertClinicFinanceRule(
    actorProfessionalId: string,
    targetProfessionalId: string,
    input: ClinicFinanceRuleInput,
  ): Promise<{ rule: ClinicFinanceRuleDto }> {
    const membership = await this.requireFinanceManagerClinic(actorProfessionalId);

    const targetMember = await this.prisma.clinicMember.findFirst({
      where: {
        clinicId: membership.clinicId,
        professionalId: targetProfessionalId,
        status: 'active',
        role: { in: ['owner', 'admin', 'psychologist'] },
      },
      select: { id: true, professionalId: true },
    });
    if (!targetMember) {
      throw new ClinicError(
        'Profissional não encontrado nesta clínica ativa.',
        404,
      );
    }

    const model = input.model;
    const clinicSharePct =
      model === 'percentage'
        ? Math.max(0, Math.min(100, Number(input.clinicSharePct ?? 0)))
        : null;
    const fixedFeeCents =
      model === 'fixed_per_session'
        ? Math.max(0, Math.round(Number(input.fixedFeeCents ?? 0)))
        : null;
    const roomHourlyCents =
      model === 'room_hourly'
        ? Math.max(0, Math.round(Number(input.roomHourlyCents ?? 0)))
        : null;
    const applyToOnline = model === 'none' ? false : Boolean(input.applyToOnline);

    await this.prisma.clinicFinanceRule.upsert({
      where: {
        clinicId_professionalId: {
          clinicId: membership.clinicId,
          professionalId: targetProfessionalId,
        },
      },
      create: {
        clinicId: membership.clinicId,
        professionalId: targetProfessionalId,
        model,
        clinicSharePct,
        fixedFeeCents,
        roomHourlyCents,
        applyToOnline,
      },
      update: {
        model,
        clinicSharePct,
        fixedFeeCents,
        roomHourlyCents,
        applyToOnline,
      },
    });

    await recordClinicAuditLog(this.prisma, {
      clinicId: membership.clinicId,
      actorUserId: actorProfessionalId,
      targetProfessionalId,
      entityType: 'payment',
      entityId: targetProfessionalId,
      action: 'finance_rule_updated',
      metadata: {
        status: model,
      },
    });

    return {
      rule: {
        professionalId: targetProfessionalId,
        model,
        clinicSharePct,
        fixedFeeCents,
        roomHourlyCents,
        applyToOnline,
      },
    };
  }

  async getMyClinicRepasse(professionalId: string, rawMonthIso?: string | null) {
    const membership = await this.prisma.clinicMember.findFirst({
      where: { professionalId, status: 'active' },
      include: { clinic: true },
    });
    if (!membership || !membership.clinic || !membership.clinic.isActive) {
      throw new ClinicError('Você não pertence a uma clínica ativa.', 404);
    }
    const role = normalizeClinicRole(membership.role);
    if (role === 'receptionist') {
      throw new ClinicError(
        'Contas de recepção não possuem repasse profissional.',
        403,
        'FORBIDDEN',
      );
    }

    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertCapability(
      clinicLicense.entitlements,
      'canUseClinicFinance',
      'O repasse financeiro da clínica não está disponível na licença atual.',
    );

    const tz = 'America/Sao_Paulo';
    const monthIso =
      rawMonthIso && /^\d{4}-\d{2}$/.test(rawMonthIso)
        ? rawMonthIso
        : DateTime.now().setZone(tz).toFormat('yyyy-MM');
    const monthStartDt = DateTime.fromISO(`${monthIso}-01`, { zone: tz }).startOf('month');
    const monthEndDt = monthStartDt.plus({ months: 1 });

    const [ruleRow, appointments] = await Promise.all([
      this.prisma.clinicFinanceRule.findUnique({
        where: {
          clinicId_professionalId: {
            clinicId: membership.clinicId,
            professionalId,
          },
        },
      }),
      this.prisma.appointment.findMany({
        where: {
          professionalId,
          status: 'COMPLETED',
          startsAt: { gte: monthStartDt.toJSDate(), lt: monthEndDt.toJSDate() },
        },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          modality: true,
          status: true,
          paymentStatus: true,
          priceCents: true,
          room: { select: { name: true } },
        },
      }),
    ]);

    const rule: ClinicFinanceRuleDto = ruleRow
      ? {
          professionalId,
          model: ruleRow.model as ClinicFinanceModel,
          clinicSharePct:
            ruleRow.clinicSharePct !== null && ruleRow.clinicSharePct !== undefined
              ? Number(ruleRow.clinicSharePct)
              : null,
          fixedFeeCents: ruleRow.fixedFeeCents ?? null,
          roomHourlyCents: ruleRow.roomHourlyCents ?? null,
          applyToOnline: Boolean(ruleRow.applyToOnline),
        }
      : {
          professionalId,
          model: 'none',
          clinicSharePct: null,
          fixedFeeCents: null,
          roomHourlyCents: null,
          applyToOnline: false,
        };

    let grossCents = 0;
    let totalClinicShareCents = 0;
    let inPersonSessions = 0;
    let onlineSessions = 0;

    const items = appointments.map((appt) => {
      const priceCents = Math.max(0, Number(appt.priceCents ?? 0));
      const minutes = Math.max(
        1,
        Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60_000),
      );
      const isInPerson = appt.modality === 'IN_PERSON';
      if (isInPerson) inPersonSessions += 1;
      else onlineSessions += 1;

      grossCents += priceCents;
      const eligible = isInPerson || rule.applyToOnline;
      const shareCents = eligible
        ? calculateClinicShareCents({
            rule,
            eligibleGrossCents: priceCents,
            eligibleSessionsCount: 1,
            eligibleMinutes: minutes,
          })
        : 0;
      totalClinicShareCents += shareCents;

      const sDt = DateTime.fromJSDate(appt.startsAt, { zone: tz });
      return {
        id: appt.id,
        dateIso: sDt.toISODate()!,
        time: sDt.toFormat('HH:mm'),
        modality: appt.modality,
        status: appt.status,
        paymentStatus: appt.paymentStatus ?? 'PENDING',
        priceCents,
        clinicShareCents: shareCents,
        netCents: Math.max(0, priceCents - shareCents),
        roomName: appt.room?.name ?? null,
      };
    });

    return {
      month: monthIso,
      clinicId: membership.clinicId,
      clinicName: membership.clinic.name,
      rule,
      ruleLabel: formatRuleLabel(rule),
      summary: {
        completedSessions: items.length,
        inPersonSessions,
        onlineSessions,
        grossCents,
        clinicShareCents: totalClinicShareCents,
        netCents: Math.max(0, grossCents - totalClinicShareCents),
      },
      items,
    };
  }

  buildClinicFinanceCsv(summary: ClinicFinanceSummaryDto): string {
    const header = [
      'Competência',
      'Profissional',
      'Sessões',
      'Presenciais',
      'Online',
      'Horas de sala',
      'Regra de repasse',
      'Faturamento bruto (R$)',
      'Recebido (R$)',
      'Pendente (R$)',
      'Parcela da clínica (R$)',
      'Líquido profissional (R$)',
    ];

    const lines: string[] = [header.map(escapeCsvCell).join(';')];
    for (const row of summary.professionals) {
      lines.push(
        [
          summary.month,
          row.displayName,
          row.sessionsCount,
          row.inPersonSessionsCount,
          row.onlineSessionsCount,
          row.roomHoursUsed.toFixed(2).replace('.', ','),
          formatRuleLabel(row.rule),
          formatCentsPtBr(row.grossCents),
          formatCentsPtBr(row.receivedCents),
          formatCentsPtBr(row.pendingCents),
          formatCentsPtBr(row.clinicShareCents),
          formatCentsPtBr(row.professionalNetCents),
        ]
          .map(escapeCsvCell)
          .join(';'),
      );
    }

    lines.push(
      [
        summary.month,
        'TOTAL DA CLÍNICA',
        summary.totals.sessionsCount,
        summary.totals.inPersonSessionsCount,
        summary.totals.onlineSessionsCount,
        '',
        '',
        formatCentsPtBr(summary.totals.grossCents),
        formatCentsPtBr(summary.totals.receivedCents),
        formatCentsPtBr(summary.totals.pendingCents),
        formatCentsPtBr(summary.totals.clinicShareCents),
        formatCentsPtBr(summary.totals.professionalNetCents),
      ]
        .map(escapeCsvCell)
        .join(';'),
    );

    return `\uFEFF${lines.join('\r\n')}`;
  }
}
