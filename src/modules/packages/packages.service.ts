import { PrismaClient } from '@prisma/client';
import { toDateOnlyIso } from '../../lib/date';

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
  totalPriceCents: number;
  priceCents: number;
  paymentStatus: string;
  paymentMethod: string | null;
  paidAt: string | null;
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

export class PackagesService {
  constructor(private readonly prisma: PrismaClient) {}

  serializePackage(pkg: any, events?: any[]): SerializedPatientPackage {
    const usedSessions = Number(pkg.usedSessions ?? 0);
    const totalSessions = Number(pkg.totalSessions ?? 0);
    const replacementCredits = Math.max(0, Number(pkg.replacementCredits ?? 0));
    const remainingSessions = Math.max(0, totalSessions - usedSessions);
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
      validUntil: pkg.validUntil ? toDateOnlyIso(pkg.validUntil) : null,
      totalPriceCents: Number(pkg.totalPriceCents ?? 0),
      priceCents: Number(pkg.totalPriceCents ?? 0),
      paymentStatus: pkg.paymentStatus ?? 'PENDING',
      paymentMethod: pkg.paymentMethod ?? null,
      paidAt: pkg.paidAt ? new Date(pkg.paidAt).toISOString() : null,
      notes: pkg.notes ?? null,
      status: pkg.status ?? 'ACTIVE',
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

  /**
   * Atomically consumes 1 session from a linked or active patient package.
   * Uses a regular session slot first; if regular slots are exhausted, consumes 1 replacement credit.
   * Idempotent per appointmentId when patientPackageEvent delegate is available.
   */
  async consumeForAppointment(
    tx: any,
    params: {
      professionalId: string;
      patientId: string;
      appointmentId: string;
      preferredPackageId?: string | null;
      note?: string | null;
      now?: Date;
    },
  ): Promise<PackageConsumeResult | null> {
    if (typeof tx.patientPackage?.findMany !== 'function') {
      return null;
    }

    const candidates = await tx.patientPackage.findMany({
      where: {
        professionalId: params.professionalId,
        patientId: params.patientId,
        status: { in: ['ACTIVE', 'active'] },
        ...(params.preferredPackageId ? { id: params.preferredPackageId } : {}),
      },
      orderBy: { createdAt: 'asc' },
    });

    const activePkg = candidates.find((pkg: any) => {
      const rem = Math.max(0, Number(pkg.totalSessions) - Number(pkg.usedSessions));
      const rep = Math.max(0, Number(pkg.replacementCredits ?? 0));
      return rem > 0 || rep > 0;
    });

    if (!activePkg) {
      return null;
    }

    // Idempotency guard against double-consumption for the same appointment
    if (typeof tx.patientPackageEvent?.findFirst === 'function') {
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

    const usedSessions = Number(activePkg.usedSessions ?? 0);
    const totalSessions = Number(activePkg.totalSessions ?? 0);
    const replacementCredits = Math.max(0, Number(activePkg.replacementCredits ?? 0));
    const hasRegularSlot = usedSessions < totalSessions;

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
    const pkg = await tx.patientPackage.findFirst({
      where: { id: params.packageId, professionalId: params.professionalId },
    });
    if (!pkg) {
      return null;
    }

    if (typeof tx.patientPackageEvent?.findFirst === 'function') {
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
}
