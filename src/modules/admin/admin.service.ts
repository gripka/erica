import { AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { AppEnv } from '../../config/env';
import { maskIpAddress, parseDeviceLabel } from '../auth/auth.service';

export type AdminAccountStatusFilter =
  | 'all'
  | 'active'
  | 'pending_approval'
  | 'suspended';

export type AdminAccountAction = 'approve' | 'suspend' | 'reactivate';

export class AdminServiceError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'AdminServiceError';
  }
}

export interface AdminRequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export interface AdminOverviewResponse {
  kpis: {
    totalAccounts: number;
    activeAccounts: number;
    pendingApprovalAccounts: number;
    suspendedAccounts: number;
    monthlyAppointmentsCount: number;
    googleConnectedAccounts: number;
  };
  systemHealth: {
    database: {
      status: 'connected' | 'degraded';
      latencyMs: number;
    };
    uptimeSeconds: number;
    memory: {
      rssMb: number;
      heapUsedMb: number;
      heapTotalMb: number;
    };
    nodeVersion: string;
    environment: string;
    appVersion: string;
    email: {
      provider: string;
      configured: boolean;
    };
  };
  settings: {
    requireManualApproval: boolean;
    updatedAt: string | null;
  };
}

export interface AdminAccountSummary {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  crp: string | null;
  role: string;
  accountStatus: string;
  approvedAt: string | null;
  googleCalendarConnected: boolean;
  createdAt: string;
  lastAccessAt: string | null;
  patientsCount: number;
  appointmentsCount: number;
  isSelf: boolean;
}

export interface AdminAuditLogEntry {
  id: string;
  action: string;
  actorName: string | null;
  actorEmail: string | null;
  targetName: string | null;
  targetEmail: string | null;
  metadata: Record<string, unknown> | null;
  ipMasked: string | null;
  userAgentSummary: string | null;
  createdAt: string;
}

const APP_VERSION = process.env.npm_package_version || '0.1.0';

function isEmailProviderConfigured(env: AppEnv): boolean {
  if (env.EMAIL_PROVIDER === 'resend') {
    return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
  }
  if (env.EMAIL_PROVIDER === 'smtp') {
    return Boolean(env.SMTP_HOST && env.EMAIL_FROM);
  }
  if (env.EMAIL_PROVIDER === 'log') {
    return true;
  }
  return false;
}

function bytesToMb(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

export class AdminService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly env: AppEnv,
  ) {}

  async getOverview(now = new Date()): Promise<AdminOverviewResponse> {
    const tz = this.env.TZ || DEFAULT_TIMEZONE;
    const zonedNow = DateTime.fromJSDate(now, { zone: tz });
    const monthStart = zonedNow.startOf('month').toJSDate();
    const monthEnd = zonedNow.endOf('month').toJSDate();

    const dbStart = performance.now();
    let dbConnected = true;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbConnected = false;
    }
    const dbLatencyMs = Math.max(1, Math.round(performance.now() - dbStart));

    const [
      totalAccounts,
      activeAccounts,
      pendingApprovalAccounts,
      suspendedAccounts,
      googleConnectedAccounts,
      monthlyAppointmentsCount,
      approvalSetting,
    ] = await Promise.all([
      this.prisma.professional.count({ where: { isActive: true } }),
      this.prisma.professional.count({
        where: { isActive: true, accountStatus: 'active' },
      }),
      this.prisma.professional.count({
        where: { isActive: true, accountStatus: 'pending_approval' },
      }),
      this.prisma.professional.count({
        where: { isActive: true, accountStatus: 'suspended' },
      }),
      this.prisma.professional.count({
        where: { isActive: true, googleCalendarConnected: true },
      }),
      this.prisma.appointment.count({
        where: {
          startsAt: { gte: monthStart, lte: monthEnd },
          status: { not: AppointmentStatus.CANCELLED },
        },
      }),
      this.prisma.platformSetting.findUnique({
        where: { key: 'require_manual_approval' },
        select: { boolValue: true, updatedAt: true },
      }),
    ]);

    const mem = process.memoryUsage();

    return {
      kpis: {
        totalAccounts,
        activeAccounts,
        pendingApprovalAccounts,
        suspendedAccounts,
        monthlyAppointmentsCount,
        googleConnectedAccounts,
      },
      systemHealth: {
        database: {
          status: dbConnected ? 'connected' : 'degraded',
          latencyMs: dbLatencyMs,
        },
        uptimeSeconds: Math.floor(process.uptime()),
        memory: {
          rssMb: bytesToMb(mem.rss),
          heapUsedMb: bytesToMb(mem.heapUsed),
          heapTotalMb: bytesToMb(mem.heapTotal),
        },
        nodeVersion: process.version,
        environment: this.env.NODE_ENV,
        appVersion: APP_VERSION,
        email: {
          provider: this.env.EMAIL_PROVIDER,
          configured: isEmailProviderConfigured(this.env),
        },
      },
      settings: {
        requireManualApproval: approvalSetting?.boolValue === true,
        updatedAt: approvalSetting?.updatedAt
          ? approvalSetting.updatedAt.toISOString()
          : null,
      },
    };
  }

  /**
   * LGPD/CFP isolation: returns ONLY professional account metadata and aggregate counts.
   * Never queries or exposes patient identities, clinical evolutions, anamnesis, documents, or fees.
   */
  async listAccounts(params: {
    currentAdminId: string;
    search?: string;
    status?: AdminAccountStatusFilter;
  }): Promise<{ currentAdminId: string; accounts: AdminAccountSummary[] }> {
    const search = (params.search ?? '').trim();
    const status = params.status ?? 'all';

    const where: Record<string, unknown> = {
      isActive: true,
      ...(status !== 'all' ? { accountStatus: status } : {}),
      ...(search.length > 0
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { crp: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.professional.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        email: true,
        crp: true,
        role: true,
        accountStatus: true,
        approvedAt: true,
        googleCalendarConnected: true,
        createdAt: true,
        _count: {
          select: {
            patients: true,
            appointments: true,
          },
        },
        sessions: {
          orderBy: { lastSeenAt: 'desc' },
          take: 1,
          select: { lastSeenAt: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 200,
    });

    const accounts: AdminAccountSummary[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      email: row.email ?? null,
      crp: row.crp ?? null,
      role: row.role,
      accountStatus: row.accountStatus,
      approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
      googleCalendarConnected: row.googleCalendarConnected,
      createdAt: row.createdAt.toISOString(),
      lastAccessAt: row.sessions[0]?.lastSeenAt
        ? row.sessions[0].lastSeenAt.toISOString()
        : null,
      patientsCount: row._count.patients,
      appointmentsCount: row._count.appointments,
      isSelf: row.id === params.currentAdminId,
    }));

    return {
      currentAdminId: params.currentAdminId,
      accounts,
    };
  }

  async updateAccountStatus(params: {
    actorId: string;
    targetId: string;
    action: AdminAccountAction;
    meta?: AdminRequestMeta;
    now?: Date;
  }): Promise<{
    id: string;
    accountStatus: string;
    approvedAt: string | null;
    action: AdminAccountAction;
  }> {
    const now = params.now ?? new Date();
    const target = await this.prisma.professional.findUnique({
      where: { id: params.targetId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        approvedAt: true,
        isActive: true,
      },
    });

    if (!target || !target.isActive) {
      throw new AdminServiceError('Conta profissional não encontrada.', 404);
    }

    if (params.action === 'suspend') {
      if (target.id === params.actorId) {
        throw new AdminServiceError(
          'Você não pode suspender a própria conta administrativa.',
          400,
        );
      }

      if (target.role === 'admin' && target.accountStatus === 'active') {
        const activeAdminsCount = await this.prisma.professional.count({
          where: {
            role: 'admin',
            accountStatus: 'active',
            isActive: true,
          },
        });
        if (activeAdminsCount <= 1) {
          throw new AdminServiceError(
            'Não é possível suspender o último administrador ativo do sistema.',
            400,
          );
        }
      }

      if (target.accountStatus === 'suspended') {
        throw new AdminServiceError('Esta conta já está suspensa.', 400);
      }

      const updated = await this.prisma.professional.update({
        where: { id: target.id },
        data: { accountStatus: 'suspended' },
        select: { id: true, accountStatus: true, approvedAt: true },
      });

      if (typeof this.prisma.session?.updateMany === 'function') {
        await this.prisma.session.updateMany({
          where: { professionalId: target.id, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      await this.prisma.adminAuditLog.create({
        data: {
          adminUserId: params.actorId,
          action: 'suspend_account',
          targetProfessionalId: target.id,
          targetEmail: target.email ?? null,
          metadata: { previousStatus: target.accountStatus },
          ipMasked: maskIpAddress(params.meta?.ip),
          userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
        },
      });

      return {
        id: updated.id,
        accountStatus: updated.accountStatus,
        approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
        action: 'suspend',
      };
    }

    if (params.action === 'approve') {
      if (target.accountStatus !== 'pending_approval') {
        throw new AdminServiceError(
          'Apenas contas pendentes podem ser aprovadas.',
          400,
        );
      }

      const updated = await this.prisma.professional.update({
        where: { id: target.id },
        data: {
          accountStatus: 'active',
          approvedAt: now,
          approvedBy: params.actorId,
        },
        select: { id: true, accountStatus: true, approvedAt: true },
      });

      await this.prisma.adminAuditLog.create({
        data: {
          adminUserId: params.actorId,
          action: 'approve_account',
          targetProfessionalId: target.id,
          targetEmail: target.email ?? null,
          metadata: { previousStatus: 'pending_approval' },
          ipMasked: maskIpAddress(params.meta?.ip),
          userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
        },
      });

      return {
        id: updated.id,
        accountStatus: updated.accountStatus,
        approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
        action: 'approve',
      };
    }

    // reactivate
    if (target.accountStatus !== 'suspended') {
      throw new AdminServiceError(
        'Apenas contas suspensas podem ser reativadas.',
        400,
      );
    }

    const updated = await this.prisma.professional.update({
      where: { id: target.id },
      data: {
        accountStatus: 'active',
        approvedAt: target.approvedAt ?? now,
        approvedBy: params.actorId,
      },
      select: { id: true, accountStatus: true, approvedAt: true },
    });

    await this.prisma.adminAuditLog.create({
      data: {
        adminUserId: params.actorId,
        action: 'reactivate_account',
        targetProfessionalId: target.id,
        targetEmail: target.email ?? null,
        metadata: { previousStatus: 'suspended' },
        ipMasked: maskIpAddress(params.meta?.ip),
        userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
      },
    });

    return {
      id: updated.id,
      accountStatus: updated.accountStatus,
      approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
      action: 'reactivate',
    };
  }

  async setRequireManualApproval(params: {
    actorId: string;
    requireManualApproval: boolean;
    meta?: AdminRequestMeta;
  }): Promise<{ requireManualApproval: boolean; updatedAt: string }> {
    const setting = await this.prisma.platformSetting.upsert({
      where: { key: 'require_manual_approval' },
      update: {
        boolValue: params.requireManualApproval,
        updatedBy: params.actorId,
      },
      create: {
        key: 'require_manual_approval',
        boolValue: params.requireManualApproval,
        updatedBy: params.actorId,
      },
      select: { boolValue: true, updatedAt: true },
    });

    await this.prisma.adminAuditLog.create({
      data: {
        adminUserId: params.actorId,
        action: 'toggle_manual_approval',
        targetProfessionalId: null,
        targetEmail: null,
        metadata: { requireManualApproval: params.requireManualApproval },
        ipMasked: maskIpAddress(params.meta?.ip),
        userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
      },
    });

    return {
      requireManualApproval: setting.boolValue,
      updatedAt: setting.updatedAt.toISOString(),
    };
  }

  async listAuditLogs(limit = 40): Promise<{ logs: AdminAuditLogEntry[] }> {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const rows = await this.prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
      select: {
        id: true,
        action: true,
        targetEmail: true,
        metadata: true,
        ipMasked: true,
        userAgentSummary: true,
        createdAt: true,
        actor: {
          select: { name: true, email: true },
        },
        target: {
          select: { name: true, email: true },
        },
      },
    });

    return {
      logs: rows.map((row) => ({
        id: row.id,
        action: row.action,
        actorName: row.actor?.name ?? null,
        actorEmail: row.actor?.email ?? null,
        targetName: row.target?.name ?? null,
        targetEmail: row.target?.email ?? row.targetEmail ?? null,
        metadata:
          row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? (row.metadata as Record<string, unknown>)
            : null,
        ipMasked: row.ipMasked ?? null,
        userAgentSummary: row.userAgentSummary ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }
}
