import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { dateOnlyIsoToUtcDate, toDateOnlyIso } from '../../lib/date';

export interface SerializedPackageEvent {
  id: string;
  packageId: string;
  appointmentId: string | null;
  eventType: string;
  delta: number;
  note: string | null;
  createdAt: string;
}

export interface SerializedPatientPackage {
  id: string;
  name: string;
  title: string;
  totalSessions: number;
  usedSessions: number;
  remainingSessions: number;
  replacementCredits: number;
  validUntil: string | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  daysUntilExpiry: number | null;
  lowBalanceWarning: string | null;
  expiryWarning: string | null;
  totalPriceCents: number;
  priceCents: number;
  paymentStatus: string;
  paymentMethod: string | null;
  paidAt: string | null;
  receitaSaudeReportedAt: string | null;
  notes: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  events: SerializedPackageEvent[];
}

export interface PackageConsumeResult {
  packageId: string;
  name: string;
  usedSessions: number;
  totalSessions: number;
  remainingSessions: number;
  replacementCredits: number;
  usedReplacementCredit: boolean;
  lowBalanceWarning: string | null;
}

export interface PackageRevertResult {
  packageId: string;
  refundedSession: boolean;
  refundedCredit: boolean;
  revokedGrantedCredit: boolean;
  reopened: boolean;
  usedSessions: number;
  replacementCredits: number;
}

export function isPackageExpiredForZone(
  validUntil: Date | string | null | undefined,
  timezone = 'America/Sao_Paulo',
  now = new Date(),
): boolean {
  if (!validUntil) return false;
  const validIso = typeof validUntil === 'string' ? validUntil.slice(0, 10) : toDateOnlyIso(validUntil);
  if (!validIso || !/^\d{4}-\d{2}-\d{2}$/.test(validIso)) return false;
  const todayIso = DateTime.fromJSDate(now, { zone: timezone }).toISODate()!;
  return validIso < todayIso;
}

export function computeDaysUntilExpiry(
  validUntil: Date | string | null | undefined,
  timezone = 'America/Sao_Paulo',
  now = new Date(),
): number | null {
  if (!validUntil) return null;
  const validIso = typeof validUntil === 'string' ? validUntil.slice(0, 10) : toDateOnlyIso(validUntil);
  if (!validIso || !/^\d{4}-\d{2}-\d{2}$/.test(validIso)) return null;
  const todayDt = DateTime.fromJSDate(now, { zone: timezone }).startOf('day');
  const expDt = DateTime.fromISO(validIso, { zone: timezone }).startOf('day');
  if (!expDt.isValid) return null;
  return Math.round(expDt.diff(todayDt, 'days').days);
}

export class PackagesService {
  constructor(private readonly prisma: PrismaClient) {}

  serializePackage(
    pkg: any,
    events?: any[],
    options?: { timezone?: string; now?: Date },
  ): SerializedPatientPackage {
    const timezone = options?.timezone || 'America/Sao_Paulo';
    const now = options?.now ?? new Date();
    const usedSessions = Number(pkg.usedSessions ?? 0);
    const totalSessions = Number(pkg.totalSessions ?? 0);
    const replacementCredits = Math.max(0, Number(pkg.replacementCredits ?? 0));
    const remainingSessions = Math.max(0, totalSessions - usedSessions);
    const validUntilIso = pkg.validUntil ? toDateOnlyIso(pkg.validUntil) : null;
    const daysUntilExpiry = computeDaysUntilExpiry(validUntilIso, timezone, now);
    const isExpired =
      pkg.status === 'EXPIRED' ||
      (daysUntilExpiry !== null && daysUntilExpiry < 0);
    const effectiveStatus =
      isExpired && (pkg.status === 'ACTIVE' || pkg.status === 'active')
        ? 'EXPIRED'
        : (pkg.status ?? 'ACTIVE');
    const isExpiringSoon =
      effectiveStatus === 'ACTIVE' &&
      daysUntilExpiry !== null &&
      daysUntilExpiry >= 0 &&
      daysUntilExpiry <= 14;
    const totalAvailable = remainingSessions + replacementCredits;
    const lowBalanceWarning =
      effectiveStatus === 'ACTIVE' && totalAvailable === 1
        ? `Resta apenas 1 crédito no pacote "${pkg.name ?? 'Pacote'}".`
        : effectiveStatus === 'ACTIVE' && totalAvailable === 0
          ? `Saldo esgotado no pacote "${pkg.name ?? 'Pacote'}".`
          : null;
    const expiryWarning = isExpired
      ? 'Pacote vencido — renove para vincular novas sessões.'
      : isExpiringSoon
        ? daysUntilExpiry === 0
          ? 'Vence hoje.'
          : daysUntilExpiry === 1
            ? 'Vence amanhã.'
            : `Vence em ${daysUntilExpiry} dias.`
        : null;

    const normalizedEvents = Array.isArray(events ?? pkg.events)
      ? (events ?? pkg.events).map((ev: any) => ({
          id: ev.id,
          packageId: ev.packageId,
          appointmentId: ev.appointmentId ?? null,
          eventType: ev.eventType,
          delta: Number(ev.delta ?? 0),
          note: ev.note ?? null,
          createdAt:
            ev.createdAt instanceof Date
              ? ev.createdAt.toISOString()
              : String(ev.createdAt ?? ''),
        }))
      : [];

    return {
      id: pkg.id,
      name: pkg.name ?? 'Pacote de sessões',
      title: pkg.name ?? 'Pacote de sessões',
      totalSessions,
      usedSessions,
      remainingSessions,
      replacementCredits,
      validUntil: validUntilIso,
      isExpired,
      isExpiringSoon,
      daysUntilExpiry,
      lowBalanceWarning,
      expiryWarning,
      totalPriceCents: Number(pkg.totalPriceCents ?? 0),
      priceCents: Number(pkg.totalPriceCents ?? 0),
      paymentStatus: pkg.paymentStatus ?? 'PENDING',
      paymentMethod: pkg.paymentMethod ?? null,
      paidAt: pkg.paidAt ? new Date(pkg.paidAt).toISOString() : null,
      receitaSaudeReportedAt: pkg.receitaSaudeReportedAt
        ? new Date(pkg.receitaSaudeReportedAt).toISOString()
        : null,
      notes: pkg.notes ?? null,
      status: effectiveStatus,
      createdAt:
        pkg.createdAt instanceof Date
          ? pkg.createdAt.toISOString()
          : String(pkg.createdAt ?? ''),
      updatedAt:
        pkg.updatedAt instanceof Date
          ? pkg.updatedAt.toISOString()
          : String(pkg.updatedAt ?? ''),
      events: normalizedEvents,
    };
  }

  async expireIfPastDue(
    tx: any,
    pkg: { id: string; professionalId: string; status: string; validUntil?: Date | null },
    timezone = 'America/Sao_Paulo',
    now = new Date(),
  ): Promise<boolean> {
    if (
      (pkg.status === 'ACTIVE' || pkg.status === 'active') &&
      isPackageExpiredForZone(pkg.validUntil, timezone, now)
    ) {
      if (typeof tx.patientPackage?.updateMany === 'function') {
        await tx.patientPackage.updateMany({
          where: { id: pkg.id, professionalId: pkg.professionalId, status: { in: ['ACTIVE', 'active'] } },
          data: { status: 'EXPIRED' },
        });
      }
      return true;
    }
    return false;
  }

  /**
   * Acquires row-level lock on patient_packages (FOR UPDATE) inside a transaction.
   */
  async lockPackageRow(tx: any, packageId: string, professionalId: string): Promise<void> {
    if (typeof tx.$queryRaw === 'function') {
      await tx.$queryRaw`SELECT id FROM patient_packages WHERE id = ${packageId}::uuid AND professional_id = ${professionalId}::uuid FOR UPDATE`;
    }
  }

  /**
   * Atomically consumes 1 session from a linked or active patient package.
   * Uses row-level lock (FOR UPDATE) when inside a transaction and checks validUntil.
   */
  async consumeForAppointment(
    tx: any,
    params: {
      professionalId: string;
      patientId: string;
      appointmentId: string;
      preferredPackageId?: string | null;
      note?: string | null;
      timezone?: string;
      now?: Date;
      throwOnExpiredPreferred?: boolean;
    },
  ): Promise<PackageConsumeResult | null> {
    if (typeof tx.patientPackage?.findMany !== 'function') {
      return null;
    }
    const timezone = params.timezone || 'America/Sao_Paulo';
    const now = params.now ?? new Date();

    const candidates = await tx.patientPackage.findMany({
      where: {
        professionalId: params.professionalId,
        patientId: params.patientId,
        status: { in: ['ACTIVE', 'active', 'EXPIRED'] },
        ...(params.preferredPackageId ? { id: params.preferredPackageId } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    let chosenPkg: any = null;
    for (const pkg of candidates) {
      if (pkg.status === 'EXPIRED') {
        if (params.preferredPackageId && params.throwOnExpiredPreferred) {
          const err = new Error('Este pacote está vencido e não pode ser consumido.');
          (err as any).statusCode = 409;
          throw err;
        }
        continue;
      }
      if (await this.expireIfPastDue(tx, pkg, timezone, now)) {
        if (params.preferredPackageId && params.throwOnExpiredPreferred) {
          const err = new Error('Este pacote está vencido e não pode ser consumido.');
          (err as any).statusCode = 409;
          throw err;
        }
        continue;
      }
      const rem = Math.max(0, Number(pkg.totalSessions) - Number(pkg.usedSessions));
      const rep = Math.max(0, Number(pkg.replacementCredits ?? 0));
      if (rem > 0 || rep > 0) {
        chosenPkg = pkg;
        break;
      }
    }

    if (!chosenPkg) {
      return null;
    }

    // Lock chosen row and re-read authoritative counters inside transaction
    await this.lockPackageRow(tx, chosenPkg.id, params.professionalId);
    const activePkg =
      typeof tx.patientPackage?.findFirst === 'function'
        ? (await tx.patientPackage.findFirst({
            where: { id: chosenPkg.id, professionalId: params.professionalId },
          })) ?? chosenPkg
        : chosenPkg;

    if (
      activePkg.status !== 'ACTIVE' &&
      activePkg.status !== 'active'
    ) {
      return null;
    }
    if (await this.expireIfPastDue(tx, activePkg, timezone, now)) {
      if (params.preferredPackageId && params.throwOnExpiredPreferred) {
        const err = new Error('Este pacote está vencido e não pode ser consumido.');
        (err as any).statusCode = 409;
        throw err;
      }
      return null;
    }

    // Idempotency guard against double-consumption for the same appointment
    if (typeof tx.patientPackageEvent?.findFirst === 'function') {
      const priorConsumes =
        typeof tx.patientPackageEvent?.findMany === 'function'
          ? await tx.patientPackageEvent.findMany({
              where: {
                packageId: activePkg.id,
                appointmentId: params.appointmentId,
                eventType: { in: ['consume', 'credit_use', 'session_refund', 'credit_refund'] },
              },
              orderBy: { createdAt: 'desc' },
            })
          : [];
      if (priorConsumes.length > 0) {
        const latest = priorConsumes[0]!;
        if (latest.eventType === 'consume' || latest.eventType === 'credit_use') {
          return null;
        }
      } else {
        const alreadyConsumed = await tx.patientPackageEvent.findFirst({
          where: {
            packageId: activePkg.id,
            appointmentId: params.appointmentId,
            eventType: { in: ['consume', 'credit_use'] },
          },
          select: { id: true },
        });
        if (alreadyConsumed) {
          return null;
        }
      }
    }

    const usedSessions = Number(activePkg.usedSessions ?? 0);
    const totalSessions = Number(activePkg.totalSessions ?? 0);
    const replacementCredits = Math.max(0, Number(activePkg.replacementCredits ?? 0));
    const hasRegularSlot = usedSessions < totalSessions;
    if (!hasRegularSlot && replacementCredits <= 0) {
      return null;
    }

    const nextUsed = hasRegularSlot ? usedSessions + 1 : usedSessions;
    const nextRep = hasRegularSlot ? replacementCredits : Math.max(0, replacementCredits - 1);
    const remainingSessions = Math.max(0, totalSessions - nextUsed);
    const nextStatus =
      remainingSessions === 0 && nextRep === 0 ? 'COMPLETED' : 'ACTIVE';

    await tx.patientPackage.updateMany({
      where: { id: activePkg.id, professionalId: params.professionalId },
      data: {
        usedSessions: nextUsed,
        replacementCredits: nextRep,
        status: nextStatus,
      },
    });

    if (typeof tx.patientPackageEvent?.create === 'function') {
      await tx.patientPackageEvent.create({
        data: {
          packageId: activePkg.id,
          appointmentId: params.appointmentId,
          eventType: hasRegularSlot ? 'consume' : 'credit_use',
          delta: hasRegularSlot ? 1 : -1,
          note:
            params.note ??
            (hasRegularSlot
              ? `Sessão consumida (${nextUsed}/${totalSessions})`
              : 'Crédito de reposição utilizado'),
        },
      });
    }

    const totalRemainingAvailable = remainingSessions + nextRep;
    return {
      packageId: activePkg.id,
      name: activePkg.name,
      usedSessions: nextUsed,
      totalSessions,
      remainingSessions,
      replacementCredits: nextRep,
      usedReplacementCredit: !hasRegularSlot,
      lowBalanceWarning:
        totalRemainingAvailable === 1
          ? `Resta apenas 1 crédito no pacote "${activePkg.name}".`
          : totalRemainingAvailable === 0
            ? `Último crédito do pacote "${activePkg.name}" utilizado.`
            : null,
    };
  }

  /**
   * Grants +1 replacement credit on an excused absence for a package-linked appointment.
   * Re-opens COMPLETED packages to ACTIVE so the patient can schedule the makeup session.
   */
  async grantReplacementCredit(
    tx: any,
    params: {
      professionalId: string;
      appointmentId: string;
      packageId: string;
      note?: string | null;
    },
  ): Promise<{ packageId: string; replacementCredits: number } | null> {
    if (typeof tx.patientPackage?.findFirst !== 'function') {
      return null;
    }
    await this.lockPackageRow(tx, params.packageId, params.professionalId);
    const pkg = await tx.patientPackage.findFirst({
      where: { id: params.packageId, professionalId: params.professionalId },
    });
    if (!pkg) {
      return null;
    }

    if (typeof tx.patientPackageEvent?.findMany === 'function') {
      const priorGrants = await tx.patientPackageEvent.findMany({
        where: {
          packageId: pkg.id,
          appointmentId: params.appointmentId,
          eventType: { in: ['credit_grant', 'credit_revoke'] },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (priorGrants.length > 0 && priorGrants[0]!.eventType === 'credit_grant') {
        return {
          packageId: pkg.id,
          replacementCredits: Math.max(0, Number(pkg.replacementCredits ?? 0)),
        };
      }
    } else if (typeof tx.patientPackageEvent?.findFirst === 'function') {
      const existingGrant = await tx.patientPackageEvent.findFirst({
        where: {
          packageId: pkg.id,
          appointmentId: params.appointmentId,
          eventType: 'credit_grant',
        },
        select: { id: true },
      });
      if (existingGrant) {
        return {
          packageId: pkg.id,
          replacementCredits: Math.max(0, Number(pkg.replacementCredits ?? 0)),
        };
      }
    }

    const nextRep = Math.max(0, Number(pkg.replacementCredits ?? 0)) + 1;
    await tx.patientPackage.updateMany({
      where: { id: pkg.id, professionalId: params.professionalId },
      data: {
        replacementCredits: nextRep,
        ...(pkg.status === 'COMPLETED' ? { status: 'ACTIVE' } : {}),
      },
    });

    if (typeof tx.patientPackageEvent?.create === 'function') {
      await tx.patientPackageEvent.create({
        data: {
          packageId: pkg.id,
          appointmentId: params.appointmentId,
          eventType: 'credit_grant',
          delta: 1,
          note: params.note ?? 'Crédito de reposição por falta isenta / reagendamento',
        },
      });
    }

    return {
      packageId: pkg.id,
      replacementCredits: nextRep,
    };
  }

  /**
   * Idempotently reverses package consumption or granted replacement credit for an appointment.
   */
  async revertForAppointment(
    tx: any,
    params: {
      professionalId: string;
      appointmentId: string;
      packageId: string;
      revertConsume?: boolean;
      revertGrant?: boolean;
      timezone?: string;
      now?: Date;
      note?: string | null;
    },
  ): Promise<PackageRevertResult | null> {
    if (
      typeof tx.patientPackage?.findFirst !== 'function' ||
      typeof tx.patientPackageEvent?.findMany !== 'function'
    ) {
      return null;
    }

    const timezone = params.timezone || 'America/Sao_Paulo';
    const now = params.now ?? new Date();
    const shouldRevertConsume = params.revertConsume !== false;
    const shouldRevertGrant = params.revertGrant !== false;

    await this.lockPackageRow(tx, params.packageId, params.professionalId);
    const pkg = await tx.patientPackage.findFirst({
      where: { id: params.packageId, professionalId: params.professionalId },
    });
    if (!pkg) return null;

    const events = await tx.patientPackageEvent.findMany({
      where: {
        packageId: pkg.id,
        appointmentId: params.appointmentId,
      },
      orderBy: { createdAt: 'desc' },
    });

    let nextUsed = Number(pkg.usedSessions ?? 0);
    let nextRep = Math.max(0, Number(pkg.replacementCredits ?? 0));
    let refundedSession = false;
    let refundedCredit = false;
    let revokedGrantedCredit = false;

    if (shouldRevertConsume) {
      const consumeHistory = events.filter(
        (ev: any) =>
          ev.eventType === 'consume' ||
          ev.eventType === 'credit_use' ||
          ev.eventType === 'session_refund' ||
          ev.eventType === 'credit_refund',
      );
      const latestConsume = consumeHistory[0];
      if (latestConsume?.eventType === 'consume') {
        nextUsed = Math.max(0, nextUsed - 1);
        refundedSession = true;
        if (typeof tx.patientPackageEvent?.create === 'function') {
          await tx.patientPackageEvent.create({
            data: {
              packageId: pkg.id,
              appointmentId: params.appointmentId,
              eventType: 'session_refund',
              delta: -1,
              note: params.note ?? 'Estorno automático de sessão após reversão de status',
            },
          });
        }
      } else if (latestConsume?.eventType === 'credit_use') {
        nextRep += 1;
        refundedCredit = true;
        if (typeof tx.patientPackageEvent?.create === 'function') {
          await tx.patientPackageEvent.create({
            data: {
              packageId: pkg.id,
              appointmentId: params.appointmentId,
              eventType: 'credit_refund',
              delta: 1,
              note: params.note ?? 'Estorno automático de crédito de reposição',
            },
          });
        }
      }
    }

    if (shouldRevertGrant) {
      const grantHistory = events.filter(
        (ev: any) => ev.eventType === 'credit_grant' || ev.eventType === 'credit_revoke',
      );
      const latestGrant = grantHistory[0];
      if (latestGrant?.eventType === 'credit_grant') {
        nextRep = Math.max(0, nextRep - 1);
        revokedGrantedCredit = true;
        if (typeof tx.patientPackageEvent?.create === 'function') {
          await tx.patientPackageEvent.create({
            data: {
              packageId: pkg.id,
              appointmentId: params.appointmentId,
              eventType: 'credit_revoke',
              delta: -1,
              note: params.note ?? 'Revogação automática de crédito de reposição',
            },
          });
        }
      }
    }

    if (!refundedSession && !refundedCredit && !revokedGrantedCredit) {
      return {
        packageId: pkg.id,
        refundedSession: false,
        refundedCredit: false,
        revokedGrantedCredit: false,
        reopened: false,
        usedSessions: nextUsed,
        replacementCredits: nextRep,
      };
    }

    const totalSessions = Number(pkg.totalSessions ?? 0);
    const expired = isPackageExpiredForZone(pkg.validUntil, timezone, now);
    const hasBalance = nextUsed < totalSessions || nextRep > 0;
    let nextStatus = pkg.status;
    let reopened = false;

    if (pkg.status === 'COMPLETED' && hasBalance && !expired) {
      nextStatus = 'ACTIVE';
      reopened = true;
    } else if (expired && pkg.status === 'ACTIVE') {
      nextStatus = 'EXPIRED';
    } else if (!hasBalance && pkg.status === 'ACTIVE') {
      nextStatus = 'COMPLETED';
    }

    await tx.patientPackage.updateMany({
      where: { id: pkg.id, professionalId: params.professionalId },
      data: {
        usedSessions: nextUsed,
        replacementCredits: nextRep,
        status: nextStatus,
      },
    });

    return {
      packageId: pkg.id,
      refundedSession,
      refundedCredit,
      revokedGrantedCredit,
      reopened,
      usedSessions: nextUsed,
      replacementCredits: nextRep,
    };
  }

  /**
   * Computes projected validUntil for renewed package based on original package duration.
   */
  computeRenewedValidUntil(
    previous: { createdAt: Date; validUntil: Date | null },
    timezone = 'America/Sao_Paulo',
    now = new Date(),
  ): Date | null {
    if (!previous.validUntil) return null;
    const prevExpIso = toDateOnlyIso(previous.validUntil);
    const prevCreatedIso = DateTime.fromJSDate(previous.createdAt, { zone: timezone }).toISODate();
    if (!prevExpIso || !prevCreatedIso) return null;
    const createdDt = DateTime.fromISO(prevCreatedIso, { zone: timezone }).startOf('day');
    const expDt = DateTime.fromISO(prevExpIso, { zone: timezone }).startOf('day');
    const durationDays = Math.max(30, Math.round(expDt.diff(createdDt, 'days').days));
    const newExpIso = DateTime.fromJSDate(now, { zone: timezone })
      .startOf('day')
      .plus({ days: durationDays })
      .toISODate()!;
    return dateOnlyIsoToUtcDate(newExpIso);
  }
}
