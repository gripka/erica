import { AppointmentStatus, PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { DEFAULT_TIMEZONE } from '../../config/constants';
import { AppEnv } from '../../config/env';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { maskEmail } from '../../lib/phone';
import { EmailLogger, EmailProvider } from '../../providers/email/email.provider';
import { maskIpAddress, parseDeviceLabel } from '../auth/auth.service';
import {
  EntitlementOverrides,
  Entitlements,
  PLAN_TIERS,
  PLAN_TIER_LABELS,
  PlanTier,
  SUBSCRIPTION_STATUSES,
  SubscriptionAccessState,
  SubscriptionStatus,
  evaluateSubscriptionAccess,
  normalizeBillingSource,
  normalizePlanTier,
  normalizeSubscriptionStatus,
  resolveEntitlements,
  sanitizeEntitlementOverrides,
  serializeSubscriptionSnapshot,
} from '../entitlements/entitlements';
import {
  EntitlementsService,
  ensureProfessionalSubscription,
} from '../entitlements/entitlements.service';

export type AdminAccountStatusFilter =
  | 'all'
  | 'active'
  | 'pending_approval'
  | 'suspended';

export type AdminAccountAction = 'approve' | 'suspend' | 'reactivate';

export type AdminExecutiveRange = '7d' | '30d' | '90d' | '12m';

export type AdminExportDataset = 'accounts' | 'waitlist' | 'audit' | 'executive';

export interface AdminKpiMetric {
  current: number;
  previous: number;
  deltaPct: number | null;
  sparkline: number[];
}

export interface AdminExecutiveSummaryResponse {
  range: AdminExecutiveRange;
  generatedAt: string;
  kpis: {
    activeAccounts: AdminKpiMetric & {
      breakdown: {
        active: number;
        trial: number;
        expiringSoon: number;
        pending: number;
        suspended: number;
      };
    };
    newSignups: AdminKpiMetric & {
      approvalRatePct: number;
    };
    platformSessions: AdminKpiMetric & {
      onlineCount: number;
      inPersonCount: number;
    };
    featureAdoption: AdminKpiMetric & {
      googleConnectedPct: number;
      publicBookingPct: number;
      localHolidaysPct: number;
      activeWithSessionsPct: number;
    };
  };
  planCohorts: Array<{
    planTier: PlanTier;
    label: string;
    accountsCount: number;
    sharePct: number;
    activeCount: number;
    trialCount: number;
    roomsCount: number;
    membersCount: number;
    sessionsInPeriod: number;
    googleConnectedPct: number;
    avgSessionsPerAccount: number;
  }>;
  activitySeries: Array<{
    key: string;
    label: string;
    signups: number;
    sessions: number;
    publicBookings: number;
    waitlistRequests: number;
  }>;
  activationFunnel: Array<{
    key: string;
    label: string;
    count: number;
    pctOfTotal: number;
    stepConversionPct: number | null;
  }>;
  attentionQueue: {
    pendingAccountsCount: number;
    pendingWaitlistCount: number;
    expiringTrialsCount: number;
    totalUrgent: number;
    pendingAccounts: Array<{
      id: string;
      name: string;
      email: string | null;
      crp: string | null;
      createdAt: string;
    }>;
    pendingWaitlist: Array<{
      id: string;
      name: string;
      email: string;
      desiredPlan: PlanTier;
      createdAt: string;
    }>;
    expiringTrials: Array<{
      id: string;
      subscriptionId: string;
      name: string;
      email: string | null;
      planTier: PlanTier;
      daysRemaining: number;
      currentPeriodEnd: string | null;
      isExpired: boolean;
    }>;
  };
  recentAudit: AdminAuditLogEntry[];
}

export interface AdminSystemHealthResponse {
  checkedAt: string;
  database: {
    status: 'connected' | 'degraded';
    latencyMs: number;
    migrationsApplied: number | null;
  };
  runtime: {
    uptimeSeconds: number;
    nodeVersion: string;
    environment: string;
    appVersion: string;
    memory: {
      rssMb: number;
      heapUsedMb: number;
      heapTotalMb: number;
    };
  };
  sessions: {
    activeCount: number;
  };
  entities: {
    professionals: number;
    clinics: number;
    rooms: number;
    inviteCodes: number;
    waitlistRequests: number;
    auditLogs: number;
  };
  services: Array<{
    key: string;
    label: string;
    status: 'ok' | 'warn' | 'off';
    detail: string;
  }>;
}

export interface AdminAccountDetailedSummary {
  id: string;
  name: string;
  displayName: string | null;
  email: string | null;
  crp: string | null;
  slug: string;
  role: string;
  accountStatus: string;
  googleCalendarConnected: boolean;
  isBookingOpen: boolean;
  createdAt: string;
  approvedAt: string | null;
  lastAccessAt: string | null;
  isSelf: boolean;
  workspace: {
    clinicId: string;
    clinicName: string;
    role: string;
  } | null;
  subscription: AdminSubscriptionSummary | null;
  stats: {
    sessions30d: number;
    sessionsTotal: number;
    patientsCount: number;
    roomsCount: number;
    membersCount: number;
    activeSessionsCount: number;
  };
  auditHistory: AdminAuditLogEntry[];
}

export function sanitizeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  const cleaned = str.replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const neutralized = /^[\s]*[=+\-@\t\r]/.test(cleaned)
    ? `'${cleaned}`
    : cleaned;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : 0;
  }
  return Math.round(((current - previous) / previous) * 100);
}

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
    pendingWaitlistCount: number;
    trialingAccountsCount: number;
    trialingExpiringSoonCount: number;
    activeInviteCodesCount: number;
    activeClinicsCount: number;
    activeRoomsCount: number;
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
  displayName?: string | null;
  slug: string;
  email: string | null;
  crp: string | null;
  role: string;
  accountStatus: string;
  authOrigin?: 'google' | 'email';
  approvedAt: string | null;
  googleCalendarConnected: boolean;
  createdAt: string;
  lastAccessAt: string | null;
  patientsCount: number;
  appointmentsCount: number;
  isSelf: boolean;
  workspace?: {
    clinicId: string;
    clinicName: string;
    role: string;
  } | null;
  subscription?: {
    id: string;
    planTier: PlanTier;
    status: SubscriptionStatus;
    billingSource: string;
    hasOverrides: boolean;
    isManualLocked: boolean;
    isTrialing?: boolean;
    isTrialExpired?: boolean;
    trialDaysRemaining?: number | null;
    trialProgressPct?: number;
    trialTone?: 'emerald' | 'amber' | 'danger';
    currentPeriodEnd?: string | null;
    graceUntil: string | null;
    manualLockUntil: string | null;
  } | null;
}

export interface AdminGlobalSubscriptionAuditEntry {
  id: string;
  subscriptionId: string;
  actorSource: string;
  actorName: string | null;
  actorEmail: string | null;
  targetName: string | null;
  targetEmail: string | null;
  targetType: 'professional' | 'clinic';
  reason: string;
  beforeJson: Record<string, unknown>;
  afterJson: Record<string, unknown>;
  createdAt: string;
}

export interface AdminSubscriptionSummary {
  id: string;
  professionalId: string | null;
  clinicId?: string | null;
  clinicName?: string | null;
  professionalName: string;
  professionalEmail: string | null;
  professionalCrp: string | null;
  planTier: PlanTier;
  status: SubscriptionStatus;
  billingSource: string;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  manualLockUntil: string | null;
  entitlementOverrides: EntitlementOverrides;
  hasOverrides: boolean;
  effectiveEntitlements: Entitlements;
  access: SubscriptionAccessState;
  adminNote: string | null;
  externalProvider: string | null;
  updatedAt: string;
}

export interface AdminSubscriptionAuditEntry {
  id: string;
  subscriptionId: string;
  actorSource: string;
  actorName: string | null;
  actorEmail: string | null;
  reason: string;
  beforeJson: Record<string, unknown>;
  afterJson: Record<string, unknown>;
  createdAt: string;
}

export interface UpdateAdminSubscriptionPayload {
  planTier?: PlanTier;
  status?: SubscriptionStatus;
  currentPeriodEnd?: string | null;
  graceUntil?: string | null;
  manualLockUntil?: string | null;
  entitlementOverrides?: EntitlementOverrides;
  restoreDefaults?: boolean;
  adminNote?: string | null;
  reason: string;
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

function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildApprovalEmail(params: {
  name: string;
  appBaseUrl: string;
  planLabel: string;
  trialEndsLabel: string | null;
}): { subject: string; text: string; html: string; replyTo: string } {
  const site = resolvePublicSiteConfig(params.appBaseUrl);
  const baseUrl = site.baseUrl;
  const loginUrl = `${baseUrl}/login`;
  const firstName = params.name.trim().split(/\s+/)[0] || 'profissional';
  const subject = 'Seu acesso ao VernaPsi foi liberado';
  const trialLineText = params.trialEndsLabel
    ? `Período de testes ativo até ${params.trialEndsLabel}.`
    : 'Sua conta já está pronta para uso.';
  const text = [
    `Olá, ${firstName}.`,
    '',
    'Seu acesso ao VernaPsi foi liberado.',
    `Plano: ${params.planLabel}.`,
    trialLineText,
    '',
    `Entre com sua conta Google em: ${loginUrl}`,
    '',
    `Qualquer dúvida, responda a este e-mail ou escreva para ${site.supportEmail}.`,
    'Equipe VernaPsi',
  ].join('\n');

  const safeFirstName = escapeEmailHtml(firstName);
  const safePlanLabel = escapeEmailHtml(params.planLabel);
  const safeTrialLine = escapeEmailHtml(trialLineText);
  const safeLoginUrl = escapeEmailHtml(loginUrl);
  const safeSupportEmail = escapeEmailHtml(site.supportEmail);
  const safeHost = escapeEmailHtml(site.host);

  const html = `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f7f3;color:#18241d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f7f3;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border:1px solid rgba(19,74,49,0.12);border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 18px;border-bottom:1px solid rgba(19,74,49,0.08);">
              <span style="font-size:17px;font-weight:700;color:#134a31;letter-spacing:-0.02em;">VernaPsi</span>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px 28px;">
              <h1 style="margin:0 0 12px;font-size:21px;line-height:1.3;color:#14281d;font-weight:700;">Seu acesso foi liberado</h1>
              <p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#34473c;">Olá, ${safeFirstName}. Sua conta no VernaPsi já está ativa e pronta para o dia a dia do consultório.</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f7f3;border:1px solid rgba(19,74,49,0.10);border-radius:10px;margin:0 0 20px;">
                <tr>
                  <td style="padding:14px 16px;font-size:14px;line-height:1.5;color:#1c3326;">
                    <strong>Plano:</strong> ${safePlanLabel}<br>
                    <span style="color:#4b6357;">${safeTrialLine}</span>
                  </td>
                </tr>
              </table>
              <a href="${safeLoginUrl}" style="display:inline-block;padding:12px 22px;background:#134a31;color:#f8f7f3;text-decoration:none;border-radius:9px;font-size:14px;font-weight:600;">Entrar no VernaPsi</a>
              <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#62756a;">Se o botão não abrir, copie este endereço:<br>${safeLoginUrl}</p>
              <p style="margin:18px 0 0;padding-top:14px;border-top:1px solid rgba(19,74,49,0.08);font-size:11px;line-height:1.5;color:#62756a;">VernaPsi &middot; ${safeHost} &middot; Suporte: <a href="mailto:${safeSupportEmail}" style="color:#134a31;text-decoration:none;">${safeSupportEmail}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html, replyTo: site.supportEmail };
}

export class AdminService {
  private readonly emailProvider?: EmailProvider;
  private readonly logger?: EmailLogger;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly env: AppEnv,
    private readonly entitlementsService?: EntitlementsService,
    options?: {
      emailProvider?: EmailProvider;
      logger?: EmailLogger;
    },
  ) {
    this.emailProvider = options?.emailProvider;
    this.logger = options?.logger;
  }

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

    const fiveDaysLater = new Date(now.getTime() + 5 * 86_400_000);
    const prismaAny = this.prisma as unknown as {
      accessWaitlistRequest?: { count?: (args: unknown) => Promise<number> };
      subscription?: {
        findMany?: (args: unknown) => Promise<
          Array<{ status: string; currentPeriodEnd: Date | null }>
        >;
      };
      accessInviteCode?: {
        findMany?: (args: unknown) => Promise<
          Array<{ usedCount: number; maxUses: number; revokedAt: Date | null; expiresAt: Date | null }>
        >;
      };
      clinic?: { count?: (args: unknown) => Promise<number> };
      clinicRoom?: { count?: (args: unknown) => Promise<number> };
    };

    const [
      totalAccounts,
      activeAccounts,
      pendingApprovalAccounts,
      suspendedAccounts,
      googleConnectedAccounts,
      monthlyAppointmentsCount,
      approvalSetting,
      pendingWaitlistCount,
      trialSubRows,
      inviteCodeRows,
      activeClinicsCount,
      activeRoomsCount,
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
      typeof prismaAny.accessWaitlistRequest?.count === 'function'
        ? prismaAny.accessWaitlistRequest.count({ where: { status: 'pending' } }).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.subscription?.findMany === 'function'
        ? prismaAny.subscription
            .findMany({
              where: { status: 'trialing' },
              select: { status: true, currentPeriodEnd: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.accessInviteCode?.findMany === 'function'
        ? prismaAny.accessInviteCode
            .findMany({
              where: { revokedAt: null },
              select: { usedCount: true, maxUses: true, revokedAt: true, expiresAt: true },
              take: 500,
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.clinic?.count === 'function'
        ? prismaAny.clinic.count({ where: { isActive: true } }).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.clinicRoom?.count === 'function'
        ? prismaAny.clinicRoom.count({ where: { isActive: true } }).catch(() => 0)
        : Promise.resolve(0),
    ]);

    const trialingRowsSafe = Array.isArray(trialSubRows) ? trialSubRows : [];
    let trialingAccountsCount = 0;
    let trialingExpiringSoonCount = 0;
    for (const s of trialingRowsSafe) {
      if (s?.status !== 'trialing') continue;
      if (s.currentPeriodEnd && s.currentPeriodEnd.getTime() < now.getTime()) {
        continue;
      }
      trialingAccountsCount += 1;
      if (s.currentPeriodEnd && s.currentPeriodEnd.getTime() <= fiveDaysLater.getTime()) {
        trialingExpiringSoonCount += 1;
      }
    }

    const inviteRowsSafe = Array.isArray(inviteCodeRows) ? inviteCodeRows : [];
    let activeInviteCodesCount = 0;
    for (const c of inviteRowsSafe) {
      if (!c || c.revokedAt) continue;
      if (c.expiresAt && c.expiresAt.getTime() <= now.getTime()) continue;
      if (c.usedCount >= c.maxUses) continue;
      activeInviteCodesCount += 1;
    }

    const mem = process.memoryUsage();

    return {
      kpis: {
        totalAccounts,
        activeAccounts,
        pendingApprovalAccounts,
        suspendedAccounts,
        monthlyAppointmentsCount,
        googleConnectedAccounts,
        pendingWaitlistCount,
        trialingAccountsCount,
        trialingExpiringSoonCount,
        activeInviteCodesCount,
        activeClinicsCount,
        activeRoomsCount,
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
        displayName: true,
        slug: true,
        email: true,
        crp: true,
        role: true,
        accountStatus: true,
        googleSub: true,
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

    const subscriptionDelegate = (
      this.prisma as unknown as {
        subscription?: {
          findMany?: (args: unknown) => Promise<
            Array<{
              id: string;
              professionalId: string | null;
              clinicId?: string | null;
              planTier: string;
              status: string;
              billingSource: string;
              trialStartedAt?: Date | null;
              currentPeriodEnd?: Date | null;
              graceUntil: Date | null;
              manualLockUntil: Date | null;
              entitlementOverrides: unknown;
              createdAt?: Date | null;
            }>
          >;
        };
      }
    )?.subscription;

    const clinicMemberDelegate = (
      this.prisma as unknown as {
        clinicMember?: {
          findMany?: (args: unknown) => Promise<
            Array<{
              professionalId: string;
              role: string;
              clinic: {
                id: string;
                name: string;
                billingMode: string;
                ownerProfessionalId: string;
                subscription: {
                  id: string;
                  professionalId: string | null;
                  clinicId?: string | null;
                  planTier: string;
                  status: string;
                  billingSource: string;
                  trialStartedAt?: Date | null;
                  currentPeriodEnd?: Date | null;
                  graceUntil: Date | null;
                  manualLockUntil: Date | null;
                  entitlementOverrides: unknown;
                  createdAt?: Date | null;
                } | null;
              } | null;
            }>
          >;
        };
      }
    )?.clinicMember;

    const now = new Date();
    const toSubSummary = (s: {
      id: string;
      planTier: string;
      status: string;
      billingSource: string;
      trialStartedAt?: Date | null;
      currentPeriodEnd?: Date | null;
      graceUntil: Date | null;
      manualLockUntil: Date | null;
      entitlementOverrides: unknown;
      createdAt?: Date | null;
    }): NonNullable<AdminAccountSummary['subscription']> => {
      const access = evaluateSubscriptionAccess(s, now);
      const cleanedOv = sanitizeEntitlementOverrides(s.entitlementOverrides);
      return {
        id: s.id,
        planTier: normalizePlanTier(s.planTier),
        status: normalizeSubscriptionStatus(s.status),
        billingSource: normalizeBillingSource(s.billingSource),
        hasOverrides: Object.keys(cleanedOv).length > 0,
        isManualLocked: access.isManualLocked,
        isTrialing: access.isTrialing,
        isTrialExpired: access.isTrialExpired,
        trialDaysRemaining: access.trialDaysRemaining,
        trialProgressPct: access.trialProgressPct,
        trialTone: access.trialTone,
        currentPeriodEnd: access.currentPeriodEnd,
        graceUntil: access.graceUntil,
        manualLockUntil: access.manualLockUntil,
      };
    };

    const subsByProfId = new Map<
      string,
      NonNullable<AdminAccountSummary['subscription']>
    >();
    const workspaceByProfId = new Map<
      string,
      NonNullable<AdminAccountSummary['workspace']>
    >();

    if (rows.length > 0) {
      const profIds = rows.map((r) => r.id);
      const [subRows, memberRows] = await Promise.all([
        subscriptionDelegate && typeof subscriptionDelegate.findMany === 'function'
          ? subscriptionDelegate
              .findMany({
                where: { professionalId: { in: profIds } },
                select: {
                  id: true,
                  professionalId: true,
                  clinicId: true,
                  planTier: true,
                  status: true,
                  billingSource: true,
                  trialStartedAt: true,
                  currentPeriodEnd: true,
                  graceUntil: true,
                  manualLockUntil: true,
                  entitlementOverrides: true,
                  createdAt: true,
                },
              })
              .catch(() => [])
          : Promise.resolve([]),
        clinicMemberDelegate && typeof clinicMemberDelegate.findMany === 'function'
          ? clinicMemberDelegate
              .findMany({
                where: {
                  professionalId: { in: profIds },
                  status: 'active',
                  clinic: { isActive: true },
                },
                include: {
                  clinic: {
                    select: {
                      id: true,
                      name: true,
                      billingMode: true,
                      ownerProfessionalId: true,
                      subscription: true,
                    },
                  },
                },
              })
              .catch(() => [])
          : Promise.resolve([]),
      ]);

      for (const s of subRows) {
        if (!s.professionalId) continue;
        subsByProfId.set(s.professionalId, toSubSummary(s));
      }

      for (const m of memberRows) {
        if (!m.clinic) continue;
        if (!workspaceByProfId.has(m.professionalId)) {
          workspaceByProfId.set(m.professionalId, {
            clinicId: m.clinic.id,
            clinicName: m.clinic.name,
            role: m.role,
          });
        }
        if (
          m.clinic.billingMode === 'workspace_covers_members' &&
          m.clinic.subscription
        ) {
          subsByProfId.set(m.professionalId, toSubSummary(m.clinic.subscription));
        }
      }
    }

    const accounts: AdminAccountSummary[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      displayName: (row as { displayName?: string | null }).displayName ?? null,
      slug: row.slug,
      email: row.email ?? null,
      crp: row.crp ?? null,
      role: row.role,
      accountStatus: row.accountStatus,
      authOrigin: (row as { googleSub?: string | null }).googleSub ? 'google' : 'email',
      approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
      googleCalendarConnected: row.googleCalendarConnected,
      createdAt: row.createdAt.toISOString(),
      lastAccessAt: row.sessions[0]?.lastSeenAt
        ? row.sessions[0].lastSeenAt.toISOString()
        : null,
      patientsCount: row._count.patients,
      appointmentsCount: row._count.appointments,
      isSelf: row.id === params.currentAdminId,
      ...(workspaceByProfId.has(row.id) ? { workspace: workspaceByProfId.get(row.id)! } : {}),
      ...(subsByProfId.has(row.id) ? { subscription: subsByProfId.get(row.id)! } : {}),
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
    approvalPlanTier?: PlanTier;
    approvalSubscriptionStatus?: 'active' | 'trialing';
    approvalTrialDays?: number;
    reason?: string;
    meta?: AdminRequestMeta;
    now?: Date;
  }): Promise<{
    id: string;
    accountStatus: string;
    approvedAt: string | null;
    action: AdminAccountAction;
    emailSent?: boolean;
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

      const cleanReason = params.reason ? params.reason.trim().slice(0, 300) : '';
      await this.prisma.adminAuditLog.create({
        data: {
          adminUserId: params.actorId,
          action: 'suspend_account',
          targetProfessionalId: target.id,
          targetEmail: target.email ?? null,
          metadata: {
            previousStatus: target.accountStatus,
            ...(cleanReason ? { reason: cleanReason } : {}),
          },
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

      const hasCustomApprovalSub = Boolean(
        params.approvalPlanTier ||
          params.approvalSubscriptionStatus ||
          params.approvalTrialDays,
      );
      const chosenPlan: PlanTier = normalizePlanTier(params.approvalPlanTier ?? 'solo');
      const chosenStatus: 'active' | 'trialing' =
        params.approvalSubscriptionStatus === 'trialing' ? 'trialing' : 'active';
      const chosenTrialDays = Math.min(
        365,
        Math.max(1, Math.trunc(params.approvalTrialDays ?? 14)),
      );
      const trialEndsDate =
        chosenStatus === 'trialing'
          ? new Date(now.getTime() + chosenTrialDays * 86_400_000)
          : null;

      const applyApprovalSub = async (tx: any) => {
        const updatedProf = await tx.professional.update({
          where: { id: target.id },
          data: {
            accountStatus: 'active',
            approvedAt: now,
            approvedBy: params.actorId,
          },
          select: { id: true, accountStatus: true, approvedAt: true },
        });

        if (
          hasCustomApprovalSub &&
          tx.subscription &&
          typeof tx.subscription.findUnique === 'function'
        ) {
          const existingSub = await tx.subscription
            .findUnique({ where: { professionalId: target.id } })
            .catch(() => null);
          const beforeJson = existingSub
            ? serializeSubscriptionSnapshot(existingSub)
            : {};
          const subData = {
            planTier: chosenPlan,
            status: chosenStatus,
            billingSource: 'manual',
            trialStartedAt: chosenStatus === 'trialing' ? now : null,
            currentPeriodEnd: trialEndsDate,
            graceUntil: null,
          };
          let subRow: any = null;
          if (existingSub && typeof tx.subscription.update === 'function') {
            subRow = await tx.subscription.update({
              where: { id: existingSub.id },
              data: subData,
            });
          } else if (typeof tx.subscription.create === 'function') {
            subRow = await tx.subscription.create({
              data: {
                professionalId: target.id,
                ...subData,
                entitlementOverrides: {},
              },
            });
          }
          if (
            subRow?.id &&
            tx.subscriptionAuditLog &&
            typeof tx.subscriptionAuditLog.create === 'function'
          ) {
            await tx.subscriptionAuditLog
              .create({
                data: {
                  subscriptionId: subRow.id,
                  actorSource: 'admin',
                  actorUserId: params.actorId,
                  reason:
                    chosenStatus === 'trialing'
                      ? `Aprovação manual da conta (${PLAN_TIER_LABELS[chosenPlan]}, teste ${chosenTrialDays} dias)`
                      : `Aprovação manual da conta (${PLAN_TIER_LABELS[chosenPlan]}, ativa)`,
                  beforeJson,
                  afterJson: serializeSubscriptionSnapshot(subRow),
                },
              })
              .catch(() => undefined);
          }
        }
        return updatedProf;
      };

      const updated =
        hasCustomApprovalSub &&
        typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction ===
          'function'
          ? await (this.prisma as any).$transaction(applyApprovalSub)
          : await applyApprovalSub(this.prisma);

      if (!hasCustomApprovalSub) {
        if (this.entitlementsService) {
          await this.entitlementsService.ensureProfessionalSubscription(target.id);
        } else {
          await ensureProfessionalSubscription(this.prisma, target.id);
        }
      }

      await this.prisma.adminAuditLog.create({
        data: {
          adminUserId: params.actorId,
          action: 'approve_account',
          targetProfessionalId: target.id,
          targetEmail: target.email ?? null,
          metadata: {
            previousStatus: 'pending_approval',
            ...(hasCustomApprovalSub
              ? {
                  planTier: chosenPlan,
                  subscriptionStatus: chosenStatus,
                  ...(chosenStatus === 'trialing' ? { trialDays: chosenTrialDays } : {}),
                }
              : {}),
          },
          ipMasked: maskIpAddress(params.meta?.ip),
          userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
        },
      });

      let emailSent = false;
      if (this.emailProvider && target.email) {
        try {
          let planLabel = hasCustomApprovalSub
            ? PLAN_TIER_LABELS[chosenPlan]
            : PLAN_TIER_LABELS.solo;
          let trialEndsLabel: string | null = trialEndsDate
            ? DateTime.fromJSDate(trialEndsDate)
                .setZone(this.env.TZ || DEFAULT_TIMEZONE)
                .toFormat('dd/MM/yyyy')
            : null;
          if (!hasCustomApprovalSub && this.entitlementsService) {
            const snap = await this.entitlementsService
              .getProfessionalLicenseSnapshot(target.id, now)
              .catch(() => null);
            if (snap) {
              planLabel = PLAN_TIER_LABELS[snap.planTier] ?? PLAN_TIER_LABELS.solo;
              if (snap.access.isTrialing && snap.access.trialEndsAt) {
                trialEndsLabel = DateTime.fromISO(snap.access.trialEndsAt)
                  .setZone(this.env.TZ || DEFAULT_TIMEZONE)
                  .toFormat('dd/MM/yyyy');
              }
            }
          }
          const content = buildApprovalEmail({
            name: target.name,
            appBaseUrl: this.env.APP_BASE_URL || 'https://vernapsi.com.br',
            planLabel,
            trialEndsLabel,
          });
          const mailResult = await this.emailProvider.sendEmail({
            to: target.email,
            replyTo: content.replyTo,
            subject: content.subject,
            text: content.text,
            html: content.html,
          });
          emailSent = Boolean(mailResult?.sent);
          if (emailSent) {
            this.logger?.info?.(
              {
                provider: this.emailProvider.name,
                kind: 'account_approval',
                targetProfessionalId: target.id,
                recipientHint: maskEmail(target.email),
                messageId: mailResult?.messageId,
              },
              'E-mail de aprovação de conta enviado com sucesso.',
            );
          } else {
            this.logger?.warn?.(
              {
                provider: this.emailProvider.name,
                kind: 'account_approval',
                targetProfessionalId: target.id,
                recipientHint: maskEmail(target.email),
                skippedReason: mailResult?.skippedReason ?? 'provider_not_sent',
              },
              'E-mail de aprovação de conta não enviado pelo provedor.',
            );
          }
        } catch (error) {
          emailSent = false;
          this.logger?.warn(
            {
              errName: error instanceof Error ? error.name : 'UnknownError',
              targetProfessionalId: target.id,
              recipientHint: maskEmail(target.email),
            },
            'Falha ao enviar e-mail de aprovação de conta',
          );
        }
      }

      return {
        id: updated.id,
        accountStatus: updated.accountStatus,
        approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
        action: 'approve',
        emailSent,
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

  async resendApprovalEmail(params: {
    actorId: string;
    targetId: string;
    meta?: AdminRequestMeta;
    now?: Date;
  }): Promise<{ ok: true; emailSent: boolean }> {
    const now = params.now ?? new Date();
    const target = await this.prisma.professional.findUnique({
      where: { id: params.targetId },
      select: { id: true, name: true, email: true, accountStatus: true, isActive: true },
    });
    if (!target || !target.isActive) {
      throw new AdminServiceError('Conta profissional não encontrada.', 404);
    }
    if (!target.email) {
      throw new AdminServiceError('Esta conta não possui e-mail cadastrado.', 400);
    }
    let emailSent = false;
    if (this.emailProvider) {
      try {
        let planLabel = PLAN_TIER_LABELS.solo;
        let trialEndsLabel: string | null = null;
        if (this.entitlementsService) {
          const snap = await this.entitlementsService
            .getProfessionalLicenseSnapshot(target.id, now)
            .catch(() => null);
          if (snap) {
            planLabel = PLAN_TIER_LABELS[snap.planTier] ?? PLAN_TIER_LABELS.solo;
            if (snap.access.isTrialing && snap.access.trialEndsAt) {
              trialEndsLabel = DateTime.fromISO(snap.access.trialEndsAt)
                .setZone(this.env.TZ || DEFAULT_TIMEZONE)
                .toFormat('dd/MM/yyyy');
            }
          }
        }
        const content = buildApprovalEmail({
          name: target.name,
          appBaseUrl: this.env.APP_BASE_URL || 'https://vernapsi.com.br',
          planLabel,
          trialEndsLabel,
        });
        const mailResult = await this.emailProvider.sendEmail({
          to: target.email,
          replyTo: content.replyTo,
          subject: content.subject,
          text: content.text,
          html: content.html,
        });
        emailSent = Boolean(mailResult?.sent);
        if (emailSent) {
          this.logger?.info?.(
            {
              provider: this.emailProvider.name,
              kind: 'resend_account_approval',
              targetProfessionalId: target.id,
              recipientHint: maskEmail(target.email),
              messageId: mailResult?.messageId,
            },
            'Reenvio de e-mail de acesso concluído com sucesso.',
          );
        } else {
          this.logger?.warn?.(
            {
              provider: this.emailProvider.name,
              kind: 'resend_account_approval',
              targetProfessionalId: target.id,
              recipientHint: maskEmail(target.email),
              skippedReason: mailResult?.skippedReason ?? 'provider_not_sent',
            },
            'Reenvio de e-mail de acesso não concluído pelo provedor.',
          );
        }
      } catch (error) {
        emailSent = false;
        this.logger?.warn(
          {
            errName: error instanceof Error ? error.name : 'UnknownError',
            targetProfessionalId: target.id,
            recipientHint: maskEmail(target.email),
          },
          'Falha ao reenviar e-mail de acesso',
        );
      }
    }

    await this.prisma.adminAuditLog.create({
      data: {
        adminUserId: params.actorId,
        action: 'resend_approval_email',
        targetProfessionalId: target.id,
        targetEmail: target.email,
        metadata: { emailSent },
        ipMasked: maskIpAddress(params.meta?.ip),
        userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
      },
    });
    return { ok: true, emailSent };
  }

  async listAuditLogs(
    params:
      | number
      | {
          limit?: number;
          actorSource?: 'all' | 'admin' | 'gateway' | 'system';
          search?: string;
        } = 40,
  ): Promise<{
    logs: AdminAuditLogEntry[];
    subscriptionLogs: AdminGlobalSubscriptionAuditEntry[];
  }> {
    const opts = typeof params === 'number' ? { limit: params } : params;
    const safeLimit = Math.min(100, Math.max(1, opts.limit ?? 40));
    const actorSourceFilter =
      opts.actorSource && opts.actorSource !== 'all' ? opts.actorSource : undefined;
    const searchLower = (opts.search ?? '').trim().toLowerCase();

    const subAuditDelegate = (
      this.prisma as unknown as {
        subscriptionAuditLog?: { findMany?: (args: unknown) => Promise<Array<any>> };
      }
    )?.subscriptionAuditLog;

    const [rows, rawSubLogs] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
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
      }),
      subAuditDelegate && typeof subAuditDelegate.findMany === 'function'
        ? subAuditDelegate
            .findMany({
              ...(actorSourceFilter ? { where: { actorSource: actorSourceFilter } } : {}),
              orderBy: { createdAt: 'desc' },
              take: Math.min(200, searchLower ? 150 : safeLimit),
              select: {
                id: true,
                subscriptionId: true,
                actorSource: true,
                reason: true,
                beforeJson: true,
                afterJson: true,
                createdAt: true,
                actor: { select: { name: true, email: true } },
                subscription: {
                  select: {
                    professional: { select: { name: true, email: true } },
                    clinic: { select: { name: true, slug: true } },
                  },
                },
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const mappedSubLogs: AdminGlobalSubscriptionAuditEntry[] = (Array.isArray(rawSubLogs) ? rawSubLogs : [])
      .map((row) => {
        const profTarget = row.subscription?.professional ?? null;
        const clinicTarget = row.subscription?.clinic ?? null;
        const isClinic = Boolean(clinicTarget && !profTarget);
        return {
          id: row.id,
          subscriptionId: row.subscriptionId,
          actorSource: row.actorSource,
          actorName: row.actor?.name ?? null,
          actorEmail: row.actor?.email ?? null,
          targetName: profTarget?.name ?? clinicTarget?.name ?? null,
          targetEmail: profTarget?.email ?? (clinicTarget?.slug ? `/clinica/${clinicTarget.slug}` : null),
          targetType: (isClinic ? 'clinic' : 'professional') as 'professional' | 'clinic',
          reason: row.reason ?? '',
          beforeJson:
            row.beforeJson && typeof row.beforeJson === 'object'
              ? (row.beforeJson as Record<string, unknown>)
              : {},
          afterJson:
            row.afterJson && typeof row.afterJson === 'object'
              ? (row.afterJson as Record<string, unknown>)
              : {},
          createdAt:
            row.createdAt instanceof Date
              ? row.createdAt.toISOString()
              : String(row.createdAt),
        };
      })
      .filter((entry) => {
        if (!searchLower) return true;
        const hay = [
          entry.targetName ?? '',
          entry.targetEmail ?? '',
          entry.actorName ?? '',
          entry.actorEmail ?? '',
          entry.reason,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(searchLower);
      })
      .slice(0, safeLimit);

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
      subscriptionLogs: mappedSubLogs,
    };
  }

  private formatSubscriptionSummary(
    sub: {
      id: string;
      professionalId: string | null;
      clinicId?: string | null;
      planTier: string;
      status: string;
      billingSource: string;
      currentPeriodEnd: Date | null;
      graceUntil: Date | null;
      manualLockUntil: Date | null;
      entitlementOverrides: unknown;
      externalProvider: string | null;
      adminNote: string | null;
      updatedAt: Date;
      professional?: {
        name: string;
        email: string | null;
        crp: string | null;
      } | null;
      clinic?: {
        id: string;
        name: string;
        ownerProfessionalId?: string;
      } | null;
    },
    now: Date,
  ): AdminSubscriptionSummary {
    const planTier = normalizePlanTier(sub.planTier);
    const status = normalizeSubscriptionStatus(sub.status);
    const billingSource = normalizeBillingSource(sub.billingSource);
    const overrides = sanitizeEntitlementOverrides(sub.entitlementOverrides);
    const effectiveEntitlements = resolveEntitlements(planTier, overrides);
    const access = evaluateSubscriptionAccess(sub, now);
    return {
      id: sub.id,
      professionalId: sub.professionalId,
      clinicId: sub.clinicId ?? null,
      clinicName: sub.clinic?.name ?? null,
      professionalName: sub.professional?.name ?? (sub.clinic?.name ? `Espaço: ${sub.clinic.name}` : 'Profissional'),
      professionalEmail: sub.professional?.email ?? null,
      professionalCrp: sub.professional?.crp ?? null,
      planTier,
      status,
      billingSource,
      currentPeriodEnd: access.currentPeriodEnd,
      graceUntil: access.graceUntil,
      manualLockUntil: access.manualLockUntil,
      entitlementOverrides: overrides,
      hasOverrides: Object.keys(overrides).length > 0,
      effectiveEntitlements,
      access,
      adminNote: sub.adminNote ?? null,
      externalProvider: sub.externalProvider ?? null,
      updatedAt: sub.updatedAt.toISOString(),
    };
  }

  /**
   * Lists subscriptions for active professionals (zero clinical/patient data).
   */
  async listSubscriptions(params?: {
    search?: string;
    status?: string;
    planTier?: string;
    now?: Date;
  }): Promise<{ subscriptions: AdminSubscriptionSummary[] }> {
    const now = params?.now ?? new Date();
    const subDelegate = (
      this.prisma as unknown as {
        subscription?: {
          findMany?: (args: unknown) => Promise<Array<any>>;
        };
      }
    )?.subscription;
    if (!subDelegate || typeof subDelegate.findMany !== 'function') {
      return { subscriptions: [] };
    }

    const search = (params?.search ?? '').trim();
    const statusFilter =
      params?.status && (SUBSCRIPTION_STATUSES as readonly string[]).includes(params.status)
        ? params.status
        : undefined;
    const planFilter =
      params?.planTier && (PLAN_TIERS as readonly string[]).includes(params.planTier)
        ? params.planTier
        : undefined;

    const where: Record<string, unknown> = {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(planFilter ? { planTier: planFilter } : {}),
      ...(search.length > 0
        ? {
            OR: [
              {
                professional: {
                  OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { email: { contains: search, mode: 'insensitive' } },
                    { crp: { contains: search, mode: 'insensitive' } },
                  ],
                },
              },
              {
                clinic: {
                  OR: [
                    { name: { contains: search, mode: 'insensitive' } },
                    { owner: { name: { contains: search, mode: 'insensitive' } } },
                    { owner: { email: { contains: search, mode: 'insensitive' } } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const rows = await subDelegate.findMany({
      where,
      include: {
        professional: {
          select: { name: true, email: true, crp: true },
        },
        clinic: {
          select: { id: true, name: true, ownerProfessionalId: true },
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: 200,
    });

    return {
      subscriptions: rows.map((row) => this.formatSubscriptionSummary(row, now)),
    };
  }

  async updateSubscription(params: {
    actorId: string;
    subscriptionId: string;
    payload: UpdateAdminSubscriptionPayload;
    now?: Date;
  }): Promise<AdminSubscriptionSummary> {
    const now = params.now ?? new Date();
    const reason = (params.payload.reason ?? '').trim();
    if (reason.length < 5) {
      throw new AdminServiceError(
        'Informe o motivo da alteração (mínimo de 5 caracteres).',
        400,
      );
    }

    const parseNullableIso = (raw: string | null | undefined, label: string): Date | null | undefined => {
      if (raw === undefined) return undefined;
      if (raw === null || raw.trim() === '') return null;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) {
        throw new AdminServiceError(`Data inválida para ${label}.`, 400);
      }
      return d;
    };

    const currentPeriodEnd = parseNullableIso(
      params.payload.currentPeriodEnd,
      'fim do período',
    );
    const graceUntil = parseNullableIso(params.payload.graceUntil, 'carência');
    const manualLockUntil = parseNullableIso(
      params.payload.manualLockUntil,
      'trava manual',
    );

    const runMutation = async (tx: any) => {
      const existing = await tx.subscription.findUnique({
        where: { id: params.subscriptionId },
        include: {
          professional: {
            select: { name: true, email: true, crp: true },
          },
        },
      });
      if (!existing) {
        throw new AdminServiceError('Assinatura não encontrada.', 404);
      }

      const buildSyncData = (targetSub: { trialStartedAt?: Date | null }): Record<string, unknown> => {
        const nextData: Record<string, unknown> = {
          billingSource: 'manual',
        };
        if (params.payload.planTier !== undefined) {
          nextData.planTier = normalizePlanTier(params.payload.planTier);
        }
        if (params.payload.status !== undefined) {
          const nextStatus = normalizeSubscriptionStatus(params.payload.status);
          nextData.status = nextStatus;
          if (nextStatus === 'trialing' && !targetSub.trialStartedAt) {
            nextData.trialStartedAt = now;
          }
        }
        if (currentPeriodEnd !== undefined) {
          nextData.currentPeriodEnd = currentPeriodEnd;
        }
        if (graceUntil !== undefined) {
          nextData.graceUntil = graceUntil;
        }
        if (manualLockUntil !== undefined) {
          nextData.manualLockUntil = manualLockUntil;
        }
        if (params.payload.restoreDefaults === true) {
          nextData.entitlementOverrides = {};
        } else if (params.payload.entitlementOverrides !== undefined) {
          nextData.entitlementOverrides = sanitizeEntitlementOverrides(
            params.payload.entitlementOverrides,
          );
        }
        if (params.payload.adminNote !== undefined) {
          nextData.adminNote =
            params.payload.adminNote && params.payload.adminNote.trim().length > 0
              ? params.payload.adminNote.trim().slice(0, 500)
              : null;
        }
        return nextData;
      };

      const beforeJson = serializeSubscriptionSnapshot(existing);
      const data = buildSyncData(existing);

      const updated = await tx.subscription.update({
        where: { id: params.subscriptionId },
        data,
        include: {
          professional: {
            select: { name: true, email: true, crp: true },
          },
        },
      });

      const afterJson = serializeSubscriptionSnapshot(updated);
      await tx.subscriptionAuditLog.create({
        data: {
          subscriptionId: params.subscriptionId,
          actorSource: 'admin',
          actorUserId: params.actorId,
          reason: reason.slice(0, 400),
          beforeJson,
          afterJson,
        },
      });

      let linkedClinicMeta: { id: string; name: string; ownerProfessionalId?: string } | null = null;

      // Case A: Edited subscription belongs to a professional -> sync any owned clinic subscriptions
      if (existing.professionalId && tx.clinic && typeof tx.clinic.findMany === 'function') {
        const ownedClinics = await tx.clinic.findMany({
          where: { ownerProfessionalId: existing.professionalId },
          include: { subscription: true },
        });
        for (const cl of ownedClinics ?? []) {
          if (!linkedClinicMeta) {
            linkedClinicMeta = { id: cl.id, name: cl.name, ownerProfessionalId: cl.ownerProfessionalId };
          }
          const clSub = cl?.subscription;
          if (!clSub || clSub.id === existing.id) continue;
          const clBefore = serializeSubscriptionSnapshot(clSub);
          const clUpdated = await tx.subscription.update({
            where: { id: clSub.id },
            data: buildSyncData(clSub),
          });
          await tx.subscriptionAuditLog.create({
            data: {
              subscriptionId: clSub.id,
              actorSource: 'admin',
              actorUserId: params.actorId,
              reason: `${reason.slice(0, 320)} (sincronizado da conta do titular)`,
              beforeJson: clBefore,
              afterJson: serializeSubscriptionSnapshot(clUpdated),
            },
          });
        }
      }

      // Case B: Edited subscription belongs to a clinic -> sync owner's professional subscription
      if (existing.clinicId && tx.clinic && typeof tx.clinic.findUnique === 'function') {
        const clinic = await tx.clinic.findUnique({
          where: { id: existing.clinicId },
          select: { id: true, name: true, ownerProfessionalId: true },
        });
        if (clinic) {
          linkedClinicMeta = clinic;
          if (clinic.ownerProfessionalId && typeof tx.subscription.findUnique === 'function') {
            const ownerSub = await tx.subscription.findUnique({
              where: { professionalId: clinic.ownerProfessionalId },
            });
            if (ownerSub && ownerSub.id !== existing.id) {
              const ownerBefore = serializeSubscriptionSnapshot(ownerSub);
              const ownerUpdated = await tx.subscription.update({
                where: { id: ownerSub.id },
                data: buildSyncData(ownerSub),
              });
              await tx.subscriptionAuditLog.create({
                data: {
                  subscriptionId: ownerSub.id,
                  actorSource: 'admin',
                  actorUserId: params.actorId,
                  reason: `${reason.slice(0, 320)} (sincronizado do espaço ${clinic.name})`,
                  beforeJson: ownerBefore,
                  afterJson: serializeSubscriptionSnapshot(ownerUpdated),
                },
              });
            }
          }
        }
      }

      return this.formatSubscriptionSummary(
        linkedClinicMeta ? { ...updated, clinic: linkedClinicMeta } : updated,
        now,
      );
    };

    if (typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction === 'function') {
      return (this.prisma as any).$transaction(runMutation);
    }
    return runMutation(this.prisma);
  }

  async listSubscriptionAuditLogs(
    subscriptionId: string,
    limit = 50,
  ): Promise<{ logs: AdminSubscriptionAuditEntry[] }> {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const delegate = (
      this.prisma as unknown as {
        subscriptionAuditLog?: {
          findMany?: (args: unknown) => Promise<Array<any>>;
        };
      }
    )?.subscriptionAuditLog;
    if (!delegate || typeof delegate.findMany !== 'function') {
      return { logs: [] };
    }

    const rows = await delegate.findMany({
      where: { subscriptionId },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
      select: {
        id: true,
        subscriptionId: true,
        actorSource: true,
        reason: true,
        beforeJson: true,
        afterJson: true,
        createdAt: true,
        actor: {
          select: { name: true, email: true },
        },
      },
    });

    return {
      logs: rows.map((row) => ({
        id: row.id,
        subscriptionId: row.subscriptionId,
        actorSource: row.actorSource,
        actorName: row.actor?.name ?? null,
        actorEmail: row.actor?.email ?? null,
        reason: row.reason,
        beforeJson:
          row.beforeJson && typeof row.beforeJson === 'object'
            ? (row.beforeJson as Record<string, unknown>)
            : {},
        afterJson:
          row.afterJson && typeof row.afterJson === 'object'
            ? (row.afterJson as Record<string, unknown>)
            : {},
        createdAt:
          row.createdAt instanceof Date
            ? row.createdAt.toISOString()
            : String(row.createdAt),
      })),
    };
  }

  /**
   * LGPD/CFP isolation: returns ONLY clinic workspace metadata, aggregate counts,
   * and subscription status (zero patient or clinical data).
   */
  async listClinics() {
    const clinicDelegate = (
      this.prisma as unknown as {
        clinic?: {
          findMany?: (args: unknown) => Promise<Array<any>>;
        };
      }
    )?.clinic;

    if (!clinicDelegate || typeof clinicDelegate.findMany !== 'function') {
      return { clinics: [] };
    }

    const now = new Date();
    const rows = await clinicDelegate.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        owner: {
          select: { id: true, name: true, email: true },
        },
        subscription: true,
        rooms: {
          where: { isActive: true },
          select: { id: true },
        },
        members: {
          where: { status: 'active' },
          select: { id: true, role: true },
        },
      },
    });

    const clinics = rows.map((row) => {
      const members = Array.isArray(row.members) ? row.members : [];
      const activeRoomsCount = Array.isArray(row.rooms) ? row.rooms.length : 0;
      const activeReceptionistsCount = members.filter(
        (m: { role?: string }) => m.role === 'receptionist',
      ).length;
      const activeClinicalMembersCount = members.filter(
        (m: { role?: string }) => m.role !== 'receptionist',
      ).length;
      const sub = row.subscription ?? null;
      const subFormatted = sub
        ? this.formatSubscriptionSummary(
            {
              ...sub,
              professional: row.owner
                ? { name: row.owner.name, email: row.owner.email, crp: null }
                : null,
            },
            now,
          )
        : null;

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        isActive: Boolean(row.isActive),
        publicBookingEnabled: Boolean(row.publicBookingEnabled),
        ownerName: row.owner?.name ?? '—',
        ownerEmail: row.owner?.email ?? null,
        activeRoomsCount,
        activeClinicalMembersCount,
        activeReceptionistsCount,
        maxMembers: subFormatted?.effectiveEntitlements?.maxMembers ?? null,
        maxRooms: subFormatted?.effectiveEntitlements?.maxRooms ?? null,
        createdAt:
          row.createdAt instanceof Date
            ? row.createdAt.toISOString()
            : String(row.createdAt),
        subscription: subFormatted,
      };
    });

    return { clinics };
  }

  /**
   * LGPD/CFP isolation: executive analytics strictly from aggregate counts and
   * professional/workspace metadata. Zero patient PII or clinical records queried.
   */
  async getExecutiveSummary(
    range: AdminExecutiveRange = '30d',
    now = new Date(),
  ): Promise<AdminExecutiveSummaryResponse> {
    const tz = this.env.TZ || DEFAULT_TIMEZONE;
    const zonedNow = DateTime.fromJSDate(now, { zone: tz });

    interface TimeBucket {
      key: string;
      label: string;
      startMs: number;
      endMs: number;
    }

    const buckets: TimeBucket[] = [];
    let periodStartDt: DateTime;
    let prevPeriodStartDt: DateTime;

    if (range === '7d' || range === '30d') {
      const days = range === '7d' ? 7 : 30;
      periodStartDt = zonedNow.minus({ days: days - 1 }).startOf('day');
      prevPeriodStartDt = periodStartDt.minus({ days });
      for (let i = 0; i < days; i += 1) {
        const d = periodStartDt.plus({ days: i });
        buckets.push({
          key: d.toISODate() || String(i),
          label: d.setLocale('pt-BR').toFormat('dd/MM'),
          startMs: d.startOf('day').toMillis(),
          endMs: d.endOf('day').toMillis(),
        });
      }
    } else if (range === '90d') {
      const weeks = 13;
      periodStartDt = zonedNow.minus({ weeks: weeks - 1 }).startOf('week');
      prevPeriodStartDt = periodStartDt.minus({ weeks });
      for (let i = 0; i < weeks; i += 1) {
        const w = periodStartDt.plus({ weeks: i });
        buckets.push({
          key: w.toISODate() || String(i),
          label: `Sem ${w.setLocale('pt-BR').toFormat('dd/MM')}`,
          startMs: w.startOf('week').toMillis(),
          endMs: w.endOf('week').toMillis(),
        });
      }
    } else {
      const months = 12;
      periodStartDt = zonedNow.minus({ months: months - 1 }).startOf('month');
      prevPeriodStartDt = periodStartDt.minus({ months });
      for (let i = 0; i < months; i += 1) {
        const m = periodStartDt.plus({ months: i });
        const shortM = m.setLocale('pt-BR').toFormat('LLL/yy').replace('.', '');
        buckets.push({
          key: m.toFormat('yyyy-MM'),
          label: shortM.charAt(0).toUpperCase() + shortM.slice(1),
          startMs: m.startOf('month').toMillis(),
          endMs: m.endOf('month').toMillis(),
        });
      }
    }

    const periodStart = periodStartDt.toJSDate();
    const prevPeriodStart = prevPeriodStartDt.toJSDate();
    const sevenDaysLaterMs = now.getTime() + 7 * 86_400_000;

    const prismaAny = this.prisma as unknown as {
      subscription?: { findMany?: (args: unknown) => Promise<Array<any>> };
      clinic?: { findMany?: (args: unknown) => Promise<Array<any>> };
      clinicMember?: { findMany?: (args: unknown) => Promise<Array<any>> };
      availabilityRule?: { findMany?: (args: unknown) => Promise<Array<any>> };
      professionalHoliday?: { findMany?: (args: unknown) => Promise<Array<any>> };
      accessWaitlistRequest?: { findMany?: (args: unknown) => Promise<Array<any>> };
    };

    const [
      profRows,
      subRows,
      clinicRows,
      memberRows,
      apptRows,
      availRuleRows,
      localHolidayRows,
      waitlistRows,
      auditRes,
    ] = await Promise.all([
      this.prisma.professional.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          crp: true,
          accountStatus: true,
          googleCalendarConnected: true,
          isBookingOpen: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 2000,
      }),
      typeof prismaAny.subscription?.findMany === 'function'
        ? prismaAny.subscription
            .findMany({
              select: {
                id: true,
                professionalId: true,
                clinicId: true,
                planTier: true,
                status: true,
                trialStartedAt: true,
                currentPeriodEnd: true,
                graceUntil: true,
                manualLockUntil: true,
                createdAt: true,
              },
              take: 3000,
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.clinic?.findMany === 'function'
        ? prismaAny.clinic
            .findMany({
              where: { isActive: true },
              select: {
                id: true,
                name: true,
                ownerProfessionalId: true,
                billingMode: true,
                subscription: {
                  select: {
                    id: true,
                    planTier: true,
                    status: true,
                    currentPeriodEnd: true,
                    graceUntil: true,
                    manualLockUntil: true,
                  },
                },
                rooms: { where: { isActive: true }, select: { id: true } },
                members: { where: { status: 'active' }, select: { id: true, professionalId: true } },
              },
              take: 500,
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.clinicMember?.findMany === 'function'
        ? prismaAny.clinicMember
            .findMany({
              where: { status: 'active' },
              select: { professionalId: true, clinicId: true, role: true },
              take: 3000,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.appointment
        .findMany({
          where: {
            createdAt: { gte: prevPeriodStart },
            status: { not: AppointmentStatus.CANCELLED },
          },
          select: {
            professionalId: true,
            modality: true,
            lgpdConsentAt: true,
            createdAt: true,
          },
          take: 50_000,
        })
        .catch(() => []),
      typeof prismaAny.availabilityRule?.findMany === 'function'
        ? prismaAny.availabilityRule
            .findMany({
              where: { isActive: true },
              select: { professionalId: true },
              take: 5000,
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.professionalHoliday?.findMany === 'function'
        ? prismaAny.professionalHoliday
            .findMany({
              where: { scope: { in: ['state', 'municipal', 'custom'] } },
              select: { professionalId: true },
              take: 5000,
            })
            .catch(() => [])
        : Promise.resolve([]),
      typeof prismaAny.accessWaitlistRequest?.findMany === 'function'
        ? prismaAny.accessWaitlistRequest
            .findMany({
              select: {
                id: true,
                name: true,
                email: true,
                desiredPlan: true,
                status: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'desc' },
              take: 1000,
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.listAuditLogs({ limit: 6 }).catch(() => ({ logs: [], subscriptionLogs: [] })),
    ]);

    const profs = Array.isArray(profRows) ? profRows : [];
    const subs = Array.isArray(subRows) ? subRows : [];
    const clinics = Array.isArray(clinicRows) ? clinicRows : [];
    const members = Array.isArray(memberRows) ? memberRows : [];
    const appts = Array.isArray(apptRows) ? apptRows : [];
    const waitlist = Array.isArray(waitlistRows) ? waitlistRows : [];

    // Resolve effective subscription per professional (workspace subscription overrides when billingMode covers members)
    const subByProf = new Map<string, any>();
    for (const s of subs) {
      if (s?.professionalId) {
        subByProf.set(s.professionalId, s);
      }
    }
    const clinicById = new Map<string, any>();
    for (const c of clinics) {
      if (c?.id) clinicById.set(c.id, c);
    }
    for (const m of members) {
      if (!m?.professionalId || !m?.clinicId) continue;
      const clinic = clinicById.get(m.clinicId);
      if (clinic?.billingMode === 'workspace_covers_members' && clinic.subscription) {
        subByProf.set(m.professionalId, clinic.subscription);
      }
    }

    // Adoption sets
    const profsWithSchedule = new Set<string>();
    for (const r of Array.isArray(availRuleRows) ? availRuleRows : []) {
      if (r?.professionalId) profsWithSchedule.add(r.professionalId);
    }
    const profsWithLocalHolidays = new Set<string>();
    for (const h of Array.isArray(localHolidayRows) ? localHolidayRows : []) {
      if (h?.professionalId) profsWithLocalHolidays.add(h.professionalId);
    }

    const periodStartMs = periodStart.getTime();
    const prevPeriodStartMs = prevPeriodStart.getTime();

    // Activity series buckets
    const seriesMap = buckets.map((b) => ({
      key: b.key,
      label: b.label,
      startMs: b.startMs,
      endMs: b.endMs,
      signups: 0,
      sessions: 0,
      publicBookings: 0,
      waitlistRequests: 0,
    }));

    const findBucketIndex = (ms: number): number => {
      for (let i = 0; i < seriesMap.length; i += 1) {
        if (ms >= seriesMap[i]!.startMs && ms <= seriesMap[i]!.endMs) {
          return i;
        }
      }
      return -1;
    };

    // Sessions metrics
    let sessionsCurrent = 0;
    let sessionsPrevious = 0;
    let onlineCount = 0;
    let inPersonCount = 0;
    const sessionsByProfCurrent = new Map<string, number>();

    for (const a of appts) {
      const createdMs = a?.createdAt instanceof Date ? a.createdAt.getTime() : Date.parse(String(a?.createdAt ?? ''));
      if (!Number.isFinite(createdMs)) continue;
      if (createdMs >= periodStartMs) {
        sessionsCurrent += 1;
        if (String(a.modality) === 'IN_PERSON') inPersonCount += 1;
        else onlineCount += 1;
        if (a.professionalId) {
          sessionsByProfCurrent.set(
            a.professionalId,
            (sessionsByProfCurrent.get(a.professionalId) ?? 0) + 1,
          );
        }
        const bi = findBucketIndex(createdMs);
        if (bi >= 0) {
          seriesMap[bi]!.sessions += 1;
          if (a.lgpdConsentAt) {
            seriesMap[bi]!.publicBookings += 1;
          }
        }
      } else if (createdMs >= prevPeriodStartMs) {
        sessionsPrevious += 1;
      }
    }

    // Account metrics, cohorts, trials & funnel
    let activeCount = 0;
    let activeBeforePeriod = 0;
    let pendingCount = 0;
    let suspendedCount = 0;
    let trialCount = 0;
    let expiringSoonCount = 0;
    let signupsCurrent = 0;
    let signupsPrevious = 0;
    let signupsCurrentApproved = 0;
    let googleConnectedActive = 0;
    let publicBookingActive = 0;
    let localHolidaysActive = 0;
    let configuredActive = 0;
    let activeWithSessions = 0;

    const pendingAccountsList: AdminExecutiveSummaryResponse['attentionQueue']['pendingAccounts'] = [];
    const expiringTrialsList: AdminExecutiveSummaryResponse['attentionQueue']['expiringTrials'] = [];

    const cohortAcc: Record<
      PlanTier,
      {
        accountsCount: number;
        activeCount: number;
        trialCount: number;
        roomsCount: number;
        membersCount: number;
        sessionsInPeriod: number;
        googleConnectedCount: number;
      }
    > = {
      solo: { accountsCount: 0, activeCount: 0, trialCount: 0, roomsCount: 0, membersCount: 0, sessionsInPeriod: 0, googleConnectedCount: 0 },
      shared_room: { accountsCount: 0, activeCount: 0, trialCount: 0, roomsCount: 0, membersCount: 0, sessionsInPeriod: 0, googleConnectedCount: 0 },
      clinic: { accountsCount: 0, activeCount: 0, trialCount: 0, roomsCount: 0, membersCount: 0, sessionsInPeriod: 0, googleConnectedCount: 0 },
    };

    for (const c of clinics) {
      const cTier = normalizePlanTier(c?.subscription?.planTier ?? 'shared_room');
      const rCount = Array.isArray(c?.rooms) ? c.rooms.length : 0;
      const mCount = Array.isArray(c?.members) ? c.members.length : 0;
      cohortAcc[cTier].roomsCount += rCount;
      cohortAcc[cTier].membersCount += mCount;
    }

    for (const p of profs) {
      const createdMs = p.createdAt instanceof Date ? p.createdAt.getTime() : Date.parse(String(p.createdAt));
      if (createdMs >= periodStartMs) {
        signupsCurrent += 1;
        if (p.accountStatus === 'active') signupsCurrentApproved += 1;
        const bi = findBucketIndex(createdMs);
        if (bi >= 0) seriesMap[bi]!.signups += 1;
      } else if (createdMs >= prevPeriodStartMs) {
        signupsPrevious += 1;
      }

      if (p.accountStatus === 'active') {
        activeCount += 1;
        if (createdMs < periodStartMs) activeBeforePeriod += 1;
        if (p.googleCalendarConnected) googleConnectedActive += 1;
        if (p.isBookingOpen) publicBookingActive += 1;
        if (profsWithLocalHolidays.has(p.id)) localHolidaysActive += 1;
        if (p.googleCalendarConnected || profsWithSchedule.has(p.id)) configuredActive += 1;
        if ((sessionsByProfCurrent.get(p.id) ?? 0) > 0) activeWithSessions += 1;
      } else if (p.accountStatus === 'pending_approval') {
        pendingCount += 1;
        if (pendingAccountsList.length < 5) {
          pendingAccountsList.push({
            id: p.id,
            name: p.name,
            email: p.email ?? null,
            crp: p.crp ?? null,
            createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
          });
        }
      } else if (p.accountStatus === 'suspended') {
        suspendedCount += 1;
      }

      const sub = subByProf.get(p.id) ?? null;
      const tier = normalizePlanTier(sub?.planTier ?? 'solo');
      const subStatus = normalizeSubscriptionStatus(sub?.status ?? 'active');
      const access = sub ? evaluateSubscriptionAccess(sub, now) : null;

      cohortAcc[tier].accountsCount += 1;
      if (p.accountStatus === 'active') cohortAcc[tier].activeCount += 1;
      if (subStatus === 'trialing') cohortAcc[tier].trialCount += 1;
      if (p.googleCalendarConnected) cohortAcc[tier].googleConnectedCount += 1;
      cohortAcc[tier].sessionsInPeriod += sessionsByProfCurrent.get(p.id) ?? 0;

      if (subStatus === 'trialing' && sub) {
        trialCount += 1;
        const endMs = sub.currentPeriodEnd instanceof Date
          ? sub.currentPeriodEnd.getTime()
          : sub.currentPeriodEnd
            ? Date.parse(String(sub.currentPeriodEnd))
            : null;
        if (endMs !== null && Number.isFinite(endMs) && endMs <= sevenDaysLaterMs) {
          expiringSoonCount += 1;
          expiringTrialsList.push({
            id: p.id,
            subscriptionId: sub.id,
            name: p.name,
            email: p.email ?? null,
            planTier: tier,
            daysRemaining: access?.trialDaysRemaining ?? Math.max(0, Math.ceil((endMs - now.getTime()) / 86_400_000)),
            currentPeriodEnd: new Date(endMs).toISOString(),
            isExpired: endMs < now.getTime(),
          });
        }
      }
    }

    expiringTrialsList.sort((a, b) => a.daysRemaining - b.daysRemaining);

    // Waitlist metrics
    let pendingWaitlistCount = 0;
    const pendingWaitlistTop: AdminExecutiveSummaryResponse['attentionQueue']['pendingWaitlist'] = [];
    for (const w of waitlist) {
      const createdMs = w?.createdAt instanceof Date ? w.createdAt.getTime() : Date.parse(String(w?.createdAt ?? ''));
      if (Number.isFinite(createdMs) && createdMs >= periodStartMs) {
        const bi = findBucketIndex(createdMs);
        if (bi >= 0) seriesMap[bi]!.waitlistRequests += 1;
      }
      if (w?.status === 'pending') {
        pendingWaitlistCount += 1;
        if (pendingWaitlistTop.length < 5) {
          pendingWaitlistTop.push({
            id: w.id,
            name: w.name,
            email: w.email,
            desiredPlan: normalizePlanTier(w.desiredPlan ?? 'solo'),
            createdAt: w.createdAt instanceof Date ? w.createdAt.toISOString() : String(w.createdAt),
          });
        }
      }
    }

    // Build compact sparklines (up to 12 points sampled evenly from seriesMap)
    const sampleSparkline = (values: number[]): number[] => {
      if (values.length <= 12) return values;
      const out: number[] = [];
      const step = values.length / 12;
      for (let i = 0; i < 12; i += 1) {
        const start = Math.floor(i * step);
        const end = Math.max(start + 1, Math.floor((i + 1) * step));
        let sum = 0;
        for (let j = start; j < end && j < values.length; j += 1) sum += values[j]!;
        out.push(sum);
      }
      return out;
    };

    // Cumulative active sparkline
    let runningActive = activeBeforePeriod;
    const activeTrendPoints = seriesMap.map((b) => {
      runningActive += b.signups;
      return runningActive;
    });

    const pct = (part: number, whole: number): number =>
      whole > 0 ? Math.round((part / whole) * 100) : 0;

    const googleConnectedPct = pct(googleConnectedActive, activeCount);
    const publicBookingPct = pct(publicBookingActive, activeCount);
    const localHolidaysPct = pct(localHolidaysActive, activeCount);
    const activeWithSessionsPct = pct(activeWithSessions, activeCount);
    const compositeAdoptionPct = activeCount > 0
      ? Math.round((googleConnectedPct + publicBookingPct + activeWithSessionsPct) / 3)
      : 0;

    const totalAccountsForShare = Math.max(1, profs.length);
    const planCohorts = PLAN_TIERS.map((tier) => {
      const c = cohortAcc[tier];
      return {
        planTier: tier,
        label: PLAN_TIER_LABELS[tier],
        accountsCount: c.accountsCount,
        sharePct: profs.length > 0 ? Math.round((c.accountsCount / totalAccountsForShare) * 100) : 0,
        activeCount: c.activeCount,
        trialCount: c.trialCount,
        roomsCount: c.roomsCount,
        membersCount: c.membersCount,
        sessionsInPeriod: c.sessionsInPeriod,
        googleConnectedPct: pct(c.googleConnectedCount, c.accountsCount),
        avgSessionsPerAccount:
          c.accountsCount > 0
            ? Math.round((c.sessionsInPeriod / c.accountsCount) * 10) / 10
            : 0,
      };
    });

    const leadsTotal = waitlist.length + profs.length;
    const funnelRaw = [
      { key: 'leads', label: 'Lista de espera e leads', count: leadsTotal },
      { key: 'accounts', label: 'Contas criadas', count: profs.length },
      { key: 'active', label: 'Contas aprovadas e ativas', count: activeCount },
      { key: 'configured', label: 'Google Calendar ou grade configurada', count: configuredActive },
      { key: 'sessions', label: 'Ativas com sessões no período', count: activeWithSessions },
    ];
    const funnelBase = Math.max(1, funnelRaw[0]!.count);
    const activationFunnel = funnelRaw.map((stage, idx) => {
      const prevCount = idx > 0 ? funnelRaw[idx - 1]!.count : null;
      return {
        key: stage.key,
        label: stage.label,
        count: stage.count,
        pctOfTotal: Math.round((stage.count / funnelBase) * 100),
        stepConversionPct:
          prevCount === null ? null : prevCount > 0 ? Math.round((stage.count / prevCount) * 100) : 0,
      };
    });

    return {
      range,
      generatedAt: now.toISOString(),
      kpis: {
        activeAccounts: {
          current: activeCount,
          previous: activeBeforePeriod,
          deltaPct: computeDeltaPct(activeCount, activeBeforePeriod),
          sparkline: sampleSparkline(activeTrendPoints),
          breakdown: {
            active: activeCount,
            trial: trialCount,
            expiringSoon: expiringSoonCount,
            pending: pendingCount,
            suspended: suspendedCount,
          },
        },
        newSignups: {
          current: signupsCurrent,
          previous: signupsPrevious,
          deltaPct: computeDeltaPct(signupsCurrent, signupsPrevious),
          sparkline: sampleSparkline(seriesMap.map((b) => b.signups)),
          approvalRatePct: pct(signupsCurrentApproved, signupsCurrent),
        },
        platformSessions: {
          current: sessionsCurrent,
          previous: sessionsPrevious,
          deltaPct: computeDeltaPct(sessionsCurrent, sessionsPrevious),
          sparkline: sampleSparkline(seriesMap.map((b) => b.sessions)),
          onlineCount,
          inPersonCount,
        },
        featureAdoption: {
          current: compositeAdoptionPct,
          previous: compositeAdoptionPct,
          deltaPct: 0,
          sparkline: [googleConnectedPct, publicBookingPct, localHolidaysPct, activeWithSessionsPct],
          googleConnectedPct,
          publicBookingPct,
          localHolidaysPct,
          activeWithSessionsPct,
        },
      },
      planCohorts,
      activitySeries: seriesMap.map((b) => ({
        key: b.key,
        label: b.label,
        signups: b.signups,
        sessions: b.sessions,
        publicBookings: b.publicBookings,
        waitlistRequests: b.waitlistRequests,
      })),
      activationFunnel,
      attentionQueue: {
        pendingAccountsCount: pendingCount,
        pendingWaitlistCount,
        expiringTrialsCount: expiringSoonCount,
        totalUrgent: pendingCount + pendingWaitlistCount + expiringSoonCount,
        pendingAccounts: pendingAccountsList,
        pendingWaitlist: pendingWaitlistTop,
        expiringTrials: expiringTrialsList.slice(0, 5),
      },
      recentAudit: auditRes.logs.slice(0, 6),
    };
  }

  /**
   * Operational observability endpoint (no secrets, no env leaks, no patient data).
   */
  async getSystemHealth(now = new Date()): Promise<AdminSystemHealthResponse> {
    const dbStart = performance.now();
    let dbConnected = true;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbConnected = false;
    }
    const dbLatencyMs = Math.max(1, Math.round(performance.now() - dbStart));

    let migrationsApplied: number | null = null;
    try {
      const migRows = (await this.prisma.$queryRaw`
        SELECT COUNT(*)::int AS count FROM "_prisma_migrations" WHERE finished_at IS NOT NULL
      `) as Array<{ count?: number | bigint }>;
      if (Array.isArray(migRows) && migRows[0] && migRows[0].count !== undefined) {
        migrationsApplied = Number(migRows[0].count);
      }
    } catch {
      migrationsApplied = null;
    }

    const prismaAny = this.prisma as unknown as {
      clinic?: { count?: (args: unknown) => Promise<number> };
      clinicRoom?: { count?: (args: unknown) => Promise<number> };
      accessInviteCode?: { count?: (args: unknown) => Promise<number> };
      accessWaitlistRequest?: { count?: (args: unknown) => Promise<number> };
      adminAuditLog?: { count?: (args: unknown) => Promise<number> };
      session?: { count?: (args: unknown) => Promise<number> };
    };

    const [
      professionals,
      clinics,
      rooms,
      inviteCodes,
      waitlistRequests,
      auditLogs,
      activeSessions,
    ] = await Promise.all([
      this.prisma.professional.count({ where: { isActive: true } }).catch(() => 0),
      typeof prismaAny.clinic?.count === 'function'
        ? prismaAny.clinic.count({ where: { isActive: true } }).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.clinicRoom?.count === 'function'
        ? prismaAny.clinicRoom.count({ where: { isActive: true } }).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.accessInviteCode?.count === 'function'
        ? prismaAny.accessInviteCode.count({}).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.accessWaitlistRequest?.count === 'function'
        ? prismaAny.accessWaitlistRequest.count({}).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.adminAuditLog?.count === 'function'
        ? prismaAny.adminAuditLog.count({}).catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.session?.count === 'function'
        ? prismaAny.session
            .count({
              where: { revokedAt: null, expiresAt: { gt: now } },
            })
            .catch(() => 0)
        : Promise.resolve(0),
    ]);

    const mem = process.memoryUsage();
    const emailConfigured = isEmailProviderConfigured(this.env);
    const calendarMode = this.env.CALENDAR_PROVIDER || 'local';
    const whatsappMode = this.env.WHATSAPP_PROVIDER || 'disabled';

    return {
      checkedAt: now.toISOString(),
      database: {
        status: dbConnected ? 'connected' : 'degraded',
        latencyMs: dbLatencyMs,
        migrationsApplied,
      },
      runtime: {
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        environment: this.env.NODE_ENV,
        appVersion: APP_VERSION,
        memory: {
          rssMb: bytesToMb(mem.rss),
          heapUsedMb: bytesToMb(mem.heapUsed),
          heapTotalMb: bytesToMb(mem.heapTotal),
        },
      },
      sessions: {
        activeCount: activeSessions,
      },
      entities: {
        professionals,
        clinics,
        rooms,
        inviteCodes,
        waitlistRequests,
        auditLogs,
      },
      services: [
        {
          key: 'postgres',
          label: 'PostgreSQL',
          status: dbConnected ? 'ok' : 'warn',
          detail: dbConnected ? `Conectado (${dbLatencyMs} ms)` : 'Conexão degradada',
        },
        {
          key: 'email',
          label: 'E-mail transacional',
          status: emailConfigured ? 'ok' : 'warn',
          detail: emailConfigured ? `Ativo (${this.env.EMAIL_PROVIDER})` : `Não configurado (${this.env.EMAIL_PROVIDER})`,
        },
        {
          key: 'calendar',
          label: 'Google Calendar',
          status: calendarMode === 'google' ? 'ok' : 'warn',
          detail: calendarMode === 'google' ? 'Integração ativa' : `Modo ${calendarMode}`,
        },
        {
          key: 'whatsapp',
          label: 'WhatsApp',
          status: whatsappMode === 'disabled' ? 'off' : 'ok',
          detail: whatsappMode === 'disabled' ? 'Desativado intencionalmente' : `Ativo (${whatsappMode})`,
        },
      ],
    };
  }

  /**
   * Account operational summary for admin side drawer (strictly aggregate counts & metadata).
   */
  async getAccountSummary(params: {
    currentAdminId: string;
    targetId: string;
    now?: Date;
  }): Promise<AdminAccountDetailedSummary> {
    const now = params.now ?? new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

    const prof = await this.prisma.professional.findUnique({
      where: { id: params.targetId },
      select: {
        id: true,
        name: true,
        displayName: true,
        email: true,
        crp: true,
        slug: true,
        role: true,
        accountStatus: true,
        isActive: true,
        googleCalendarConnected: true,
        isBookingOpen: true,
        createdAt: true,
        approvedAt: true,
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
    });

    if (!prof || !prof.isActive) {
      throw new AdminServiceError('Conta profissional não encontrada.', 404);
    }

    const prismaAny = this.prisma as unknown as {
      subscription?: { findFirst?: (args: unknown) => Promise<any> };
      clinicMember?: { findFirst?: (args: unknown) => Promise<any> };
      session?: { count?: (args: unknown) => Promise<number> };
      adminAuditLog?: { findMany?: (args: unknown) => Promise<Array<any>> };
    };

    const [
      sessions30d,
      activeSessionsCount,
      profSub,
      membership,
      auditRows,
    ] = await Promise.all([
      this.prisma.appointment
        .count({
          where: {
            professionalId: prof.id,
            createdAt: { gte: thirtyDaysAgo },
            status: { not: AppointmentStatus.CANCELLED },
          },
        })
        .catch(() => 0),
      typeof prismaAny.session?.count === 'function'
        ? prismaAny.session
            .count({
              where: {
                professionalId: prof.id,
                revokedAt: null,
                expiresAt: { gt: now },
              },
            })
            .catch(() => 0)
        : Promise.resolve(0),
      typeof prismaAny.subscription?.findFirst === 'function'
        ? prismaAny.subscription
            .findFirst({
              where: { professionalId: prof.id },
              include: {
                professional: { select: { name: true, email: true, crp: true } },
              },
            })
            .catch(() => null)
        : Promise.resolve(null),
      typeof prismaAny.clinicMember?.findFirst === 'function'
        ? prismaAny.clinicMember
            .findFirst({
              where: {
                professionalId: prof.id,
                status: 'active',
                clinic: { isActive: true },
              },
              include: {
                clinic: {
                  select: {
                    id: true,
                    name: true,
                    billingMode: true,
                    subscription: true,
                    rooms: { where: { isActive: true }, select: { id: true } },
                    members: { where: { status: 'active' }, select: { id: true } },
                  },
                },
              },
            })
            .catch(() => null)
        : Promise.resolve(null),
      typeof prismaAny.adminAuditLog?.findMany === 'function'
        ? prismaAny.adminAuditLog
            .findMany({
              where: { targetProfessionalId: prof.id },
              orderBy: { createdAt: 'desc' },
              take: 12,
              include: {
                actor: { select: { name: true, email: true } },
                target: { select: { name: true, email: true } },
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const clinic = membership?.clinic ?? null;
    const effectiveRawSub =
      clinic && clinic.billingMode === 'workspace_covers_members' && clinic.subscription
        ? {
            ...clinic.subscription,
            clinic: { id: clinic.id, name: clinic.name },
            professional: { name: prof.name, email: prof.email, crp: prof.crp },
          }
        : profSub;

    return {
      id: prof.id,
      name: prof.name,
      displayName: (prof as { displayName?: string | null }).displayName ?? null,
      email: prof.email ?? null,
      crp: prof.crp ?? null,
      slug: prof.slug,
      role: prof.role,
      accountStatus: prof.accountStatus,
      googleCalendarConnected: prof.googleCalendarConnected,
      isBookingOpen: prof.isBookingOpen,
      createdAt: prof.createdAt.toISOString(),
      approvedAt: prof.approvedAt ? prof.approvedAt.toISOString() : null,
      lastAccessAt: prof.sessions[0]?.lastSeenAt
        ? prof.sessions[0].lastSeenAt.toISOString()
        : null,
      isSelf: prof.id === params.currentAdminId,
      workspace: clinic
        ? { clinicId: clinic.id, clinicName: clinic.name, role: membership.role }
        : null,
      subscription: effectiveRawSub
        ? this.formatSubscriptionSummary(effectiveRawSub, now)
        : null,
      stats: {
        sessions30d,
        sessionsTotal: prof._count.appointments,
        patientsCount: prof._count.patients,
        roomsCount: Array.isArray(clinic?.rooms) ? clinic.rooms.length : 0,
        membersCount: Array.isArray(clinic?.members) ? clinic.members.length : 0,
        activeSessionsCount,
      },
      auditHistory: (Array.isArray(auditRows) ? auditRows : []).map((row: any) => ({
        id: row.id,
        action: row.action,
        actorName: row.actor?.name ?? null,
        actorEmail: row.actor?.email ?? null,
        targetName: row.target?.name ?? prof.name,
        targetEmail: row.target?.email ?? row.targetEmail ?? prof.email ?? null,
        metadata:
          row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
            ? (row.metadata as Record<string, unknown>)
            : null,
        ipMasked: row.ipMasked ?? null,
        userAgentSummary: row.userAgentSummary ?? null,
        createdAt:
          row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      })),
    };
  }

  /**
   * Ensures professional has a subscription row and updates plan/status/trial with full audit trail.
   */
  async upsertAccountSubscription(params: {
    actorId: string;
    targetId: string;
    payload: UpdateAdminSubscriptionPayload;
    meta?: AdminRequestMeta;
    now?: Date;
  }): Promise<AdminSubscriptionSummary> {
    const now = params.now ?? new Date();
    const prof = await this.prisma.professional.findUnique({
      where: { id: params.targetId },
      select: { id: true, name: true, email: true, isActive: true },
    });
    if (!prof || !prof.isActive) {
      throw new AdminServiceError('Conta profissional não encontrada.', 404);
    }

    await ensureProfessionalSubscription(this.prisma, prof.id);
    const subDelegate = (
      this.prisma as unknown as {
        subscription?: {
          findFirst?: (args: unknown) => Promise<{ id: string; currentPeriodEnd: Date | null } | null>;
        };
      }
    )?.subscription;
    const ensured =
      subDelegate && typeof subDelegate.findFirst === 'function'
        ? await subDelegate.findFirst({
            where: { professionalId: prof.id },
            select: { id: true, currentPeriodEnd: true },
          })
        : null;
    if (!ensured) {
      throw new AdminServiceError('Assinatura da conta não encontrada.', 404);
    }
    const updated = await this.updateSubscription({
      actorId: params.actorId,
      subscriptionId: ensured.id,
      payload: params.payload,
      now,
    });

    await this.prisma.adminAuditLog
      .create({
        data: {
          adminUserId: params.actorId,
          action: 'subscription_updated',
          targetProfessionalId: prof.id,
          targetEmail: prof.email ?? null,
          metadata: {
            subscriptionId: updated.id,
            planTier: updated.planTier,
            status: updated.status,
            currentPeriodEnd: updated.currentPeriodEnd,
            reason: params.payload.reason,
          },
          ipMasked: maskIpAddress(params.meta?.ip),
          userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
        },
      })
      .catch(() => {});

    return updated;
  }

  /**
   * Extends a professional's trial by +days (+7, +15, +30) with mandatory audit trail.
   */
  async extendAccountTrial(params: {
    actorId: string;
    targetId: string;
    days: number;
    reason?: string;
    meta?: AdminRequestMeta;
    now?: Date;
  }): Promise<AdminSubscriptionSummary> {
    const now = params.now ?? new Date();
    const prof = await this.prisma.professional.findUnique({
      where: { id: params.targetId },
      select: { id: true, name: true, email: true, isActive: true },
    });
    if (!prof || !prof.isActive) {
      throw new AdminServiceError('Conta profissional não encontrada.', 404);
    }

    await ensureProfessionalSubscription(this.prisma, prof.id);
    const subDelegate = (
      this.prisma as unknown as {
        subscription?: {
          findFirst?: (args: unknown) => Promise<{ id: string; currentPeriodEnd: Date | null } | null>;
        };
      }
    )?.subscription;
    const ensured =
      subDelegate && typeof subDelegate.findFirst === 'function'
        ? await subDelegate.findFirst({
            where: { professionalId: prof.id },
            select: { id: true, currentPeriodEnd: true },
          })
        : null;
    if (!ensured) {
      throw new AdminServiceError('Assinatura da conta não encontrada.', 404);
    }
    const baseMs =
      ensured.currentPeriodEnd && ensured.currentPeriodEnd.getTime() > now.getTime()
        ? ensured.currentPeriodEnd.getTime()
        : now.getTime();
    const nextEndIso = new Date(baseMs + params.days * 86_400_000).toISOString();
    const reasonText =
      params.reason && params.reason.trim().length >= 5
        ? params.reason.trim()
        : `Extensão de período de testes em +${params.days} dias via console executivo.`;

    const updated = await this.updateSubscription({
      actorId: params.actorId,
      subscriptionId: ensured.id,
      payload: {
        status: 'trialing',
        currentPeriodEnd: nextEndIso,
        reason: reasonText,
      },
      now,
    });

    await this.prisma.adminAuditLog
      .create({
        data: {
          adminUserId: params.actorId,
          action: 'trial_extended',
          targetProfessionalId: prof.id,
          targetEmail: prof.email ?? null,
          metadata: {
            daysAdded: params.days,
            currentPeriodEnd: nextEndIso,
            reason: reasonText,
          },
          ipMasked: maskIpAddress(params.meta?.ip),
          userAgentSummary: parseDeviceLabel(params.meta?.userAgent),
        },
      })
      .catch(() => {});

    return updated;
  }

  /**
   * Safe CSV export (UTF-8 BOM + CSV formula injection defense). Metadata/aggregates only.
   */
  async exportDatasetCsv(params: {
    currentAdminId: string;
    dataset: AdminExportDataset;
    range?: AdminExecutiveRange;
    waitlistRows?: Array<{
      id: string;
      name: string;
      email: string;
      desiredPlan: string;
      status: string;
      crp?: string | null;
      notes?: string | null;
      createdAt: string;
    }>;
  }): Promise<{ filename: string; csv: string }> {
    const todayIso = DateTime.now().setZone(this.env.TZ || DEFAULT_TIMEZONE).toISODate() || 'export';

    if (params.dataset === 'accounts') {
      const { accounts } = await this.listAccounts({
        currentAdminId: params.currentAdminId,
        status: 'all',
      });
      const csv = buildSafeCsv(
        [
          'Nome',
          'E-mail',
          'CRP',
          'Papel',
          'Status conta',
          'Plano',
          'Status licença',
          'Google Calendar',
          'Pacientes (qtd)',
          'Sessões (qtd)',
          'Criado em',
          'Último acesso',
        ],
        accounts.map((a) => [
          a.displayName || a.name,
          a.email ?? '',
          a.crp ?? '',
          a.role,
          a.accountStatus,
          a.subscription?.planTier ?? 'solo',
          a.subscription?.status ?? 'active',
          a.googleCalendarConnected ? 'Conectado' : 'Não conectado',
          a.patientsCount,
          a.appointmentsCount,
          a.createdAt,
          a.lastAccessAt ?? '',
        ]),
      );
      return { filename: `vernapsi-admin-accounts-${todayIso}.csv`, csv };
    }

    if (params.dataset === 'waitlist') {
      const rows = params.waitlistRows ?? [];
      const csv = buildSafeCsv(
        ['Nome', 'E-mail', 'CRP', 'Plano desejado', 'Status', 'Observação', 'Solicitado em'],
        rows.map((w) => [
          w.name,
          w.email,
          w.crp ?? '',
          w.desiredPlan,
          w.status,
          w.notes ?? '',
          w.createdAt,
        ]),
      );
      return { filename: `vernapsi-admin-waitlist-${todayIso}.csv`, csv };
    }

    if (params.dataset === 'audit') {
      const { logs } = await this.listAuditLogs({ limit: 100 });
      const csv = buildSafeCsv(
        ['Data/Hora', 'Ação', 'Administrador', 'Alvo', 'E-mail alvo', 'IP mascarado', 'Dispositivo'],
        logs.map((l) => [
          l.createdAt,
          l.action,
          l.actorName || l.actorEmail || '',
          l.targetName || '',
          l.targetEmail || '',
          l.ipMasked || '',
          l.userAgentSummary || '',
        ]),
      );
      return { filename: `vernapsi-admin-audit-${todayIso}.csv`, csv };
    }

    const summary = await this.getExecutiveSummary(params.range ?? '30d');
    const csv = buildSafeCsv(
      [
        'Período',
        'Plano',
        'Contas',
        'Participação (%)',
        'Ativas',
        'Em teste',
        'Salas',
        'Membros',
        'Sessões no período',
        'Google conectado (%)',
        'Média sessões/conta',
      ],
      summary.planCohorts.map((c) => [
        summary.range,
        c.label,
        c.accountsCount,
        c.sharePct,
        c.activeCount,
        c.trialCount,
        c.roomsCount,
        c.membersCount,
        c.sessionsInPeriod,
        c.googleConnectedPct,
        c.avgSessionsPerAccount,
      ]),
    );
    return { filename: `vernapsi-admin-executive-${summary.range}-${todayIso}.csv`, csv };
  }
}
