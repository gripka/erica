import {
  AppointmentModality,
  AppointmentStatus,
  Prisma,
  PrismaClient,
  Professional,
} from '@prisma/client';
import { DateTime } from 'luxon';
import { createHash, randomBytes } from 'node:crypto';
import { resolvePublicSiteConfig } from '../../config/public-url';
import { maskEmail } from '../../lib/phone';
import { AvailableDay, TimeSlot } from '../../providers/calendar/calendar.provider';
import { EmailLogger, EmailProvider } from '../../providers/email/email.provider';
import {
  Entitlements,
  assertCapability,
  assertLimit,
  assertSubscriptionOperational,
  serializeSubscriptionSnapshot,
} from '../entitlements/entitlements';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { ProcessedLetterheadAsset } from '../letterhead/letterhead-processor';
import {
  LETTERHEAD_ACCENT_HEX,
  LetterheadAccentColor,
  LetterheadLayout,
  LetterheadLogoScale,
  formatBrPhone,
  sanitizeLetterheadPlainText,
} from '../letterhead/letterhead.service';
import {
  resolveProfessionalAvatar,
  resolveProfessionalDisplayName,
  resolveProfessionalInitials,
} from '../profile/professional-identity';
import { computeOgVersionHash } from '../public-booking/booking-og-image';
import {
  PublicClinicPageData,
  PublicClinicProfessionalCard,
  PublicClinicSlotPreview,
} from './clinic-public.page';
import {
  ClinicRole,
  OperationalContext,
  RbacForbiddenError,
  isClinicManagerRole,
  normalizeClinicRole,
  recordClinicAuditLog,
} from './rbac';

export const ROOM_CONFLICT_MESSAGE = 'Esta sala já está ocupada neste horário.';

export const ACTIVE_ROOM_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.PENDING,
  AppointmentStatus.CONFIRMED,
  AppointmentStatus.COMPLETED,
];

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class ClinicError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ClinicError';
  }
}

export function isRoomOverlapDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as {
    code?: unknown;
    message?: unknown;
    meta?: { code?: unknown; message?: unknown; driverAdapterError?: unknown };
    cause?: { code?: unknown; message?: unknown };
  };
  if (err.code === '23P01') return true;
  if (err.meta?.code === '23P01') return true;
  if (err.cause?.code === '23P01') return true;
  const combined = [
    typeof err.message === 'string' ? err.message : '',
    typeof err.meta?.message === 'string' ? err.meta.message : '',
    typeof err.cause?.message === 'string' ? err.cause.message : '',
  ]
    .join(' ')
    .toLowerCase();
  return (
    combined.includes('23p01') ||
    combined.includes('appointments_room_time_excl') ||
    combined.includes('conflicting key value violates exclusion constraint')
  );
}

export function hashInviteToken(rawToken: string): string {
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function extractFirstName(fullName: string | null | undefined): string | null {
  const cleaned = (fullName ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const parts = cleaned.split(' ');
  const first = parts[0] ?? '';
  if (!first) return null;
  return first.slice(0, 40);
}

function slugifyClinicName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return normalized || 'consultorio';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ClinicMembershipBootItem {
  clinicId: string;
  clinicName: string;
  clinicSlug: string;
  role: ClinicRole;
  hasLogo: boolean;
  logoVersion: number;
  publicBookingEnabled: boolean;
}

export interface WorkspaceContextState {
  mode: 'personal' | 'clinic';
  clinicId: string | null;
}

export interface ClinicSummaryForBoot {
  hasActiveClinic: boolean;
  clinicId: string | null;
  clinicName: string | null;
  clinicSlug: string | null;
  role: ClinicRole | null;
  canManageFinance: boolean;
  canManageAllAgendas: boolean;
  canUseRoomView: boolean;
  canUseReception: boolean;
  canUseAuditLog: boolean;
  canUseClinicPublicPage: boolean;
  canUseClinicLetterhead: boolean;
  canUseClinicFinance: boolean;
  publicBookingEnabled: boolean;
  activeRoomsCount: number;
  maxRooms: number;
  hasLogo?: boolean;
  logoVersion?: number;
  memberships?: ClinicMembershipBootItem[];
  workspaceContext?: WorkspaceContextState;
}

export interface ClinicPublicSchedulingLike {
  getAvailableDays: (
    professional: Professional,
    maxDays?: number,
    now?: Date,
  ) => Promise<AvailableDay[]>;
  getAvailableSlots: (
    professional: Professional,
    dateIso: string,
    now?: Date,
  ) => Promise<TimeSlot[]>;
}

export interface ClinicLetterheadDto {
  clinicId: string;
  clinicName: string;
  layout: LetterheadLayout;
  accentColor: LetterheadAccentColor;
  accentHex: string;
  logoScale: LetterheadLogoScale;
  headerTitle: string;
  headerContact: string | null;
  headerAddress: string | null;
  footerText: string | null;
  hasLogo: boolean;
  logoVersion: number;
  logoWidth: number | null;
  logoHeight: number | null;
  logoUrl: string | null;
  updatedAt: string | null;
}

export interface RoomOccupancyItem {
  id: string;
  roomId: string;
  roomName: string;
  roomColor: string;
  startAt: string;
  endAt: string;
  colleagueLabel: string | null;
}

export interface ResolvedAppointmentRoom {
  clinicId: string | null;
  roomId: string | null;
}

export interface PublicSlotLike {
  startsAt: Date;
  endsAt: Date;
  label: string;
}

type ClinicTx = PrismaClient & {
  $queryRaw?: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
};

async function lockClinicRowForUpdate(tx: ClinicTx, clinicId: string): Promise<void> {
  if (typeof tx.$queryRaw === 'function') {
    await tx.$queryRaw`SELECT id FROM clinics WHERE id = ${clinicId}::uuid FOR UPDATE`;
  }
}

export class ClinicService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly entitlementsService: EntitlementsService,
    private readonly emailProvider?: EmailProvider,
    private readonly appBaseUrl = 'https://vernapsi.com.br',
    private readonly logger?: EmailLogger,
  ) {}

  private hasClinicModels(): boolean {
    const p = this.prisma as unknown as {
      clinic?: { findUnique?: unknown };
      clinicMember?: { findFirst?: unknown };
      clinicRoom?: { findMany?: unknown };
    };
    return (
      typeof p?.clinicMember?.findFirst === 'function' &&
      typeof p?.clinic?.findUnique === 'function' &&
      typeof p?.clinicRoom?.findMany === 'function'
    );
  }

  private async getActiveMembership(professionalId: string) {
    if (!this.hasClinicModels()) {
      return null;
    }
    return this.prisma.clinicMember.findFirst({
      where: {
        professionalId,
        status: 'active',
        clinic: { isActive: true },
      },
      include: {
        clinic: true,
      },
    });
  }

  async getClinicSummaryForBoot(
    professionalId: string,
    entitlementsHint?: Entitlements | null,
    preferredClinicId?: string | null,
  ): Promise<ClinicSummaryForBoot> {
    const maxRooms = entitlementsHint?.maxRooms ?? 0;
    const canUseRoomView = Boolean(entitlementsHint?.canUseRoomView);
    const canUseReception = Boolean(entitlementsHint?.canUseReception);
    const canUseAuditLog = Boolean(entitlementsHint?.canUseAuditLog);
    const canUseClinicPublicPage = Boolean(entitlementsHint?.canUseClinicPublicPage);
    const canUseClinicLetterhead = Boolean(entitlementsHint?.canUseClinicLetterhead);
    const canUseClinicFinance = Boolean(entitlementsHint?.canUseClinicFinance);
    if (!this.hasClinicModels()) {
      return {
        hasActiveClinic: false,
        clinicId: null,
        clinicName: null,
        clinicSlug: null,
        role: null,
        canManageFinance: true,
        canManageAllAgendas: false,
        canUseRoomView,
        canUseReception,
        canUseAuditLog,
        canUseClinicPublicPage,
        canUseClinicLetterhead,
        canUseClinicFinance,
        publicBookingEnabled: false,
        activeRoomsCount: 0,
        maxRooms,
        hasLogo: false,
        logoVersion: 0,
        memberships: [],
      };
    }

    const memberDelegate = this.prisma.clinicMember as unknown as {
      findMany?: (args: Record<string, unknown>) => Promise<Array<Record<string, unknown>>>;
    };
    const rawMemberships =
      typeof memberDelegate?.findMany === 'function'
        ? await memberDelegate
            .findMany({
              where: { professionalId, status: 'active' },
              orderBy: { joinedAt: 'asc' },
              include: { clinic: true },
            })
            .catch(() => null)
        : null;
    const activeMembershipList =
      rawMemberships && rawMemberships.length > 0
        ? rawMemberships.filter((m) => Boolean(m && m.clinic && (m.clinic as { isActive?: boolean }).isActive !== false))
        : [];
    const fallbackMembership =
      activeMembershipList.length === 0
        ? await this.getActiveMembership(professionalId).catch(() => null)
        : null;
    const allMemberships =
      activeMembershipList.length > 0
        ? activeMembershipList
        : fallbackMembership && fallbackMembership.clinic
          ? [fallbackMembership as unknown as Record<string, unknown>]
          : [];

    if (allMemberships.length === 0) {
      return {
        hasActiveClinic: false,
        clinicId: null,
        clinicName: null,
        clinicSlug: null,
        role: null,
        canManageFinance: true,
        canManageAllAgendas: false,
        canUseRoomView,
        canUseReception,
        canUseAuditLog,
        canUseClinicPublicPage,
        canUseClinicLetterhead,
        canUseClinicFinance,
        publicBookingEnabled: false,
        activeRoomsCount: 0,
        maxRooms,
        hasLogo: false,
        logoVersion: 0,
        memberships: [],
      };
    }

    const membership = (
      (preferredClinicId
        ? allMemberships.find((m) => String(m.clinicId) === preferredClinicId)
        : null) ?? allMemberships[0]!
    ) as unknown as NonNullable<Awaited<ReturnType<ClinicService['getActiveMembership']>>>;

    const clinicIds = allMemberships.map((m) => String(m.clinicId));
    const logoMap = new Map<string, { hasLogo: boolean; logoVersion: number }>();
    if (
      typeof this.prisma.clinicLetterheadSetting?.findMany === 'function' &&
      clinicIds.length > 0
    ) {
      const lhRows = await this.prisma.clinicLetterheadSetting
        .findMany({
          where: { clinicId: { in: clinicIds } },
          select: { clinicId: true, logoVersion: true, logoEtag: true },
        })
        .catch(() => []);
      for (const lr of lhRows) {
        logoMap.set(lr.clinicId, {
          hasLogo: Boolean(lr.logoEtag),
          logoVersion: Number(lr.logoVersion ?? 0),
        });
      }
    }

    const activeRoomsCount =
      typeof this.prisma.clinicRoom?.count === 'function'
        ? await this.prisma.clinicRoom
            .count({
              where: {
                clinicId: membership.clinicId,
                isActive: true,
              },
            })
            .catch(() => 0)
        : 0;

    const clinicLicense = await this.entitlementsService
      .getClinicLicenseSnapshot(membership.clinicId)
      .catch(() => null);
    const effectiveEnt = entitlementsHint ?? clinicLicense?.entitlements ?? null;

    if (effectiveEnt && effectiveEnt.canShareRooms === false) {
      return {
        hasActiveClinic: false,
        clinicId: null,
        clinicName: null,
        clinicSlug: null,
        role: null,
        canManageFinance: true,
        canManageAllAgendas: false,
        canUseRoomView: false,
        canUseReception: false,
        canUseAuditLog: false,
        canUseClinicPublicPage: false,
        canUseClinicLetterhead: false,
        canUseClinicFinance: false,
        publicBookingEnabled: false,
        activeRoomsCount: 0,
        maxRooms: effectiveEnt.maxRooms ?? 0,
        hasLogo: false,
        logoVersion: 0,
        memberships: [],
      };
    }

    const role = normalizeClinicRole(membership.role);
    const isManager = isClinicManagerRole(role);
    const mFlags = membership as { canManageFinance?: boolean; canManageAllAgendas?: boolean };
    const selectedLogo = logoMap.get(membership.clinic.id) ?? { hasLogo: false, logoVersion: 0 };
    const membershipsBoot: ClinicMembershipBootItem[] = allMemberships.map((m) => {
      const c = m.clinic as { id: string; name: string; slug: string; publicBookingEnabled?: boolean };
      const lm = logoMap.get(c.id) ?? { hasLogo: false, logoVersion: 0 };
      return {
        clinicId: c.id,
        clinicName: c.name,
        clinicSlug: c.slug,
        role: normalizeClinicRole(String(m.role || 'psychologist')),
        hasLogo: lm.hasLogo,
        logoVersion: lm.logoVersion,
        publicBookingEnabled: Boolean(c.publicBookingEnabled),
      };
    });

    return {
      hasActiveClinic: true,
      clinicId: membership.clinic.id,
      clinicName: membership.clinic.name,
      clinicSlug: membership.clinic.slug,
      role,
      canManageFinance: isManager ? true : Boolean(mFlags.canManageFinance),
      canManageAllAgendas: isManager ? true : Boolean(mFlags.canManageAllAgendas),
      canUseRoomView: Boolean(effectiveEnt?.canUseRoomView ?? canUseRoomView),
      canUseReception: Boolean(effectiveEnt?.canUseReception ?? canUseReception),
      canUseAuditLog: Boolean(effectiveEnt?.canUseAuditLog ?? canUseAuditLog),
      canUseClinicPublicPage: Boolean(
        effectiveEnt?.canUseClinicPublicPage ?? canUseClinicPublicPage,
      ),
      canUseClinicLetterhead: Boolean(
        effectiveEnt?.canUseClinicLetterhead ?? canUseClinicLetterhead,
      ),
      canUseClinicFinance: Boolean(
        effectiveEnt?.canUseClinicFinance ?? canUseClinicFinance,
      ),
      publicBookingEnabled: Boolean(
        (effectiveEnt?.canUseClinicPublicPage ?? canUseClinicPublicPage) &&
          (membership.clinic as { publicBookingEnabled?: boolean }).publicBookingEnabled,
      ),
      activeRoomsCount,
      maxRooms: effectiveEnt?.maxRooms ?? maxRooms,
      hasLogo: selectedLogo.hasLogo,
      logoVersion: selectedLogo.logoVersion,
      memberships: membershipsBoot,
    };
  }

  async getClinicWorkspace(professionalId: string) {
    const license = await this.entitlementsService.getProfessionalLicenseSnapshot(professionalId);
    const membership = await this.getActiveMembership(professionalId);

    if (!membership || !membership.clinic) {
      return {
        clinic: null,
        rooms: [],
        members: [],
        invites: [],
        myMembership: null,
        capabilities: {
          canShareRooms: license.entitlements.canShareRooms,
          maxRooms: license.entitlements.maxRooms,
          maxMembers: license.entitlements.maxMembers,
          canCreateClinic:
            license.entitlements.canShareRooms && license.access.isOperationalActive,
          isOperationalActive: license.access.isOperationalActive,
        },
      };
    }

    const myRole = normalizeClinicRole(membership.role);
    const isManager = isClinicManagerRole(myRole);
    const myFlags = membership as { canManageFinance?: boolean; canManageAllAgendas?: boolean };
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    const now = new Date();

    const [rooms, members, invites] = await Promise.all([
      this.prisma.clinicRoom.findMany({
        where: { clinicId: membership.clinicId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          clinicId: true,
          name: true,
          colorHex: true,
          description: true,
          isActive: true,
          sortOrder: true,
        },
      }),
      this.prisma.clinicMember.findMany({
        where: { clinicId: membership.clinicId, status: 'active' },
        orderBy: [{ joinedAt: 'asc' }],
        select: {
          id: true,
          professionalId: true,
          role: true,
          canManageFinance: true,
          canManageAllAgendas: true,
          defaultRoomId: true,
          joinedAt: true,
          professional: {
            select: {
              id: true,
              name: true,
              displayName: true,
            },
          },
        },
      }),
      isManager
        ? this.prisma.clinicInvite.findMany({
            where: {
              clinicId: membership.clinicId,
              acceptedAt: null,
              revokedAt: null,
              expiresAt: { gt: now },
            },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              email: true,
              role: true,
              canManageFinance: true,
              canManageAllAgendas: true,
              expiresAt: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
    ]);

    return {
      clinic: {
        id: membership.clinic.id,
        name: membership.clinic.name,
        slug: membership.clinic.slug,
        billingMode: membership.clinic.billingMode,
        showColleagueNameOnBusy: membership.clinic.showColleagueNameOnBusy,
        turnaroundMinutes: membership.clinic.turnaroundMinutes,
        publicBookingEnabled: Boolean(
          (membership.clinic as { publicBookingEnabled?: boolean }).publicBookingEnabled,
        ),
        publicDescription:
          (membership.clinic as { publicDescription?: string | null }).publicDescription ?? null,
        publicAddress:
          (membership.clinic as { publicAddress?: string | null }).publicAddress ?? null,
        publicPhone:
          (membership.clinic as { publicPhone?: string | null }).publicPhone ?? null,
        publicWebsite:
          (membership.clinic as { publicWebsite?: string | null }).publicWebsite ?? null,
        isActive: membership.clinic.isActive,
      },
      rooms,
      members: members.map((m) => {
        const mRole = normalizeClinicRole(m.role);
        const mManager = isClinicManagerRole(mRole);
        const flags = m as { canManageFinance?: boolean; canManageAllAgendas?: boolean };
        return {
          id: m.id,
          professionalId: m.professionalId,
          displayName: resolveProfessionalDisplayName(m.professional),
          role: mRole,
          canManageFinance: mManager ? true : Boolean(flags.canManageFinance),
          canManageAllAgendas: mManager ? true : Boolean(flags.canManageAllAgendas),
          defaultRoomId: m.defaultRoomId,
          isSelf: m.professionalId === professionalId,
        };
      }),
      invites: invites.map((inv) => {
        const flags = inv as { canManageFinance?: boolean; canManageAllAgendas?: boolean };
        return {
          id: inv.id,
          email: inv.email,
          role: normalizeClinicRole(inv.role),
          canManageFinance: Boolean(flags.canManageFinance),
          canManageAllAgendas: Boolean(flags.canManageAllAgendas),
          expiresAt: inv.expiresAt.toISOString(),
          createdAt: inv.createdAt.toISOString(),
        };
      }),
      myMembership: {
        id: membership.id,
        role: myRole,
        canManageFinance: isManager ? true : Boolean(myFlags.canManageFinance),
        canManageAllAgendas: isManager ? true : Boolean(myFlags.canManageAllAgendas),
        defaultRoomId: membership.defaultRoomId,
        showInVitrine:
          (membership as { showInVitrine?: boolean }).showInVitrine !== false,
        useClinicLetterhead:
          (membership as { useClinicLetterhead?: boolean }).useClinicLetterhead !== false,
      },
      capabilities: {
        canShareRooms: clinicLicense.entitlements.canShareRooms,
        canUseRoomView: clinicLicense.entitlements.canUseRoomView,
        canUseReception: clinicLicense.entitlements.canUseReception,
        canUseAuditLog: clinicLicense.entitlements.canUseAuditLog,
        canUseClinicPublicPage: clinicLicense.entitlements.canUseClinicPublicPage,
        canUseClinicLetterhead: clinicLicense.entitlements.canUseClinicLetterhead,
        canUseClinicFinance: clinicLicense.entitlements.canUseClinicFinance,
        maxRooms: clinicLicense.entitlements.maxRooms,
        maxMembers: clinicLicense.entitlements.maxMembers,
        maxReceptionists: clinicLicense.entitlements.maxReceptionists,
        canCreateClinic: false,
        isOperationalActive: clinicLicense.access.isOperationalActive,
        canManageRooms:
          isManager &&
          clinicLicense.access.isOperationalActive &&
          clinicLicense.entitlements.canShareRooms,
        canInviteMembers:
          isManager &&
          clinicLicense.access.isOperationalActive &&
          clinicLicense.entitlements.canShareRooms,
      },
    };
  }

  async createClinic(
    professionalId: string,
    input: { name: string; firstRoomName?: string },
  ) {
    const license = await this.entitlementsService.getProfessionalLicenseSnapshot(professionalId);
    assertSubscriptionOperational(license.access);
    assertCapability(
      license.entitlements,
      'canShareRooms',
      'O compartilhamento de salas não está disponível na licença atual da sua conta.',
    );

    const existingMembership = await this.getActiveMembership(professionalId);
    if (existingMembership) {
      throw new ClinicError(
        'Você já participa de um consultório ou sala compartilhada ativa.',
        409,
        'ALREADY_IN_CLINIC',
      );
    }

    const clinicName = input.name.trim();
    const firstRoomName = (input.firstRoomName ?? '').trim() || 'Sala 1';
    const baseSlug = slugifyClinicName(clinicName);
    const uniqueSlug = `${baseSlug}-${randomBytes(3).toString('hex')}`;

    await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as PrismaClient;
      const clinic = await tx.clinic.create({
        data: {
          name: clinicName,
          slug: uniqueSlug,
          ownerProfessionalId: professionalId,
          billingMode: 'workspace_covers_members',
          showColleagueNameOnBusy: false,
          turnaroundMinutes: 0,
          isActive: true,
        },
      });

      const room = await tx.clinicRoom.create({
        data: {
          clinicId: clinic.id,
          name: firstRoomName,
          colorHex: '#134a31',
          isActive: true,
          sortOrder: 0,
        },
      });

      await tx.clinicMember.create({
        data: {
          clinicId: clinic.id,
          professionalId,
          role: 'owner',
          defaultRoomId: room.id,
          status: 'active',
        },
      });

      const existingSub =
        typeof tx.subscription?.findUnique === 'function'
          ? await tx.subscription.findUnique({ where: { professionalId } })
          : null;

      if (existingSub) {
        const beforeJson = serializeSubscriptionSnapshot(existingSub);
        await tx.subscription.update({
          where: { id: existingSub.id },
          data: {
            professionalId: null,
            clinicId: clinic.id,
          },
        });
        await tx.subscription.create({
          data: {
            professionalId,
            planTier: 'solo',
            status: 'active',
            billingSource: 'manual',
            entitlementOverrides: {},
          },
        });
        if (typeof tx.subscriptionAuditLog?.create === 'function') {
          await tx.subscriptionAuditLog.create({
            data: {
              subscriptionId: existingSub.id,
              actorSource: 'system',
              actorUserId: professionalId,
              reason: 'Vinculação automática da assinatura ao novo espaço compartilhado.',
              beforeJson: beforeJson as object,
              afterJson: {
                ...beforeJson,
                professionalId: null,
                clinicId: clinic.id,
              } as object,
            },
          });
        }
      } else if (typeof tx.subscription?.create === 'function') {
        await tx.subscription.create({
          data: {
            clinicId: clinic.id,
            planTier: license.planTier,
            status: license.status,
            billingSource: license.billingSource,
            entitlementOverrides: license.overrides as object,
          },
        });
        await tx.subscription.create({
          data: {
            professionalId,
            planTier: 'solo',
            status: 'active',
            billingSource: 'manual',
            entitlementOverrides: {},
          },
        });
      }
    });

    return this.getClinicWorkspace(professionalId);
  }

  async updateClinic(
    professionalId: string,
    input: {
      name?: string;
      showColleagueNameOnBusy?: boolean;
      turnaroundMinutes?: number;
      publicBookingEnabled?: boolean;
      publicDescription?: string | null;
      publicAddress?: string | null;
      publicPhone?: string | null;
      publicWebsite?: string | null;
    },
  ) {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    const touchesPublicPage =
      input.publicBookingEnabled !== undefined ||
      input.publicDescription !== undefined ||
      input.publicAddress !== undefined ||
      input.publicPhone !== undefined ||
      input.publicWebsite !== undefined;

    if (touchesPublicPage) {
      assertCapability(
        clinicLicense.entitlements,
        'canUseClinicPublicPage',
        'A página pública da clínica não está disponível na licença atual.',
      );
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.showColleagueNameOnBusy !== undefined) {
      patch.showColleagueNameOnBusy = input.showColleagueNameOnBusy;
    }
    if (input.turnaroundMinutes !== undefined) {
      patch.turnaroundMinutes = input.turnaroundMinutes;
    }
    if (input.publicBookingEnabled !== undefined) {
      patch.publicBookingEnabled = input.publicBookingEnabled;
    }
    if (input.publicDescription !== undefined) {
      patch.publicDescription = sanitizeLetterheadPlainText(input.publicDescription, 500);
    }
    if (input.publicAddress !== undefined) {
      patch.publicAddress = sanitizeLetterheadPlainText(input.publicAddress, 240);
    }
    if (input.publicPhone !== undefined) {
      const cleanPhone = sanitizeLetterheadPlainText(input.publicPhone, 60);
      patch.publicPhone = cleanPhone ? formatBrPhone(cleanPhone) : null;
    }
    if (input.publicWebsite !== undefined) {
      patch.publicWebsite = sanitizeLetterheadPlainText(input.publicWebsite, 200);
    }
    if (Object.keys(patch).length > 0) {
      await this.prisma.clinic.update({
        where: { id: membership.clinicId },
        data: patch,
      });
    }
    return this.getClinicWorkspace(professionalId);
  }

  async updateMemberPreferences(
    professionalId: string,
    input: {
      defaultRoomId?: string | null;
      showInVitrine?: boolean;
      useClinicLetterhead?: boolean;
    },
  ) {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership) {
      throw new ClinicError('Você não participa de um consultório ativo.', 404);
    }

    const patch: Record<string, unknown> = {};
    if (input.defaultRoomId !== undefined) {
      if (input.defaultRoomId !== null) {
        const room = await this.prisma.clinicRoom.findFirst({
          where: {
            id: input.defaultRoomId,
            clinicId: membership.clinicId,
            isActive: true,
          },
          select: { id: true },
        });
        if (!room) {
          throw new ClinicError('Sala não encontrada ou inativa neste consultório.', 404);
        }
      }
      patch.defaultRoomId = input.defaultRoomId;
    }
    if (input.showInVitrine !== undefined) {
      patch.showInVitrine = Boolean(input.showInVitrine);
    }
    if (input.useClinicLetterhead !== undefined) {
      patch.useClinicLetterhead = Boolean(input.useClinicLetterhead);
    }

    if (Object.keys(patch).length > 0) {
      await this.prisma.clinicMember.update({
        where: { id: membership.id },
        data: patch as Prisma.ClinicMemberUpdateInput,
      });
    }

    if (input.useClinicLetterhead !== undefined) {
      if (typeof this.prisma.professionalLetterheadSetting?.upsert === 'function') {
        await this.prisma.professionalLetterheadSetting
          .upsert({
            where: { professionalId },
            create: {
              professionalId,
              useClinicLetterhead: Boolean(input.useClinicLetterhead),
            },
            update: {
              useClinicLetterhead: Boolean(input.useClinicLetterhead),
            },
          })
          .catch(() => null);
      }
    }

    return this.getClinicWorkspace(professionalId);
  }

  async checkInAppointment(
    actorProfessionalId: string,
    appointmentId: string,
    undo = false,
  ): Promise<{ id: string; checkedInAt: string | null }> {
    const membership = await this.getActiveMembership(actorProfessionalId);
    if (!membership || !membership.clinic) {
      throw new ClinicError('Você não pertence a uma clínica ativa.', 404);
    }
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    const actorRole = normalizeClinicRole(membership.role);
    const isReceptionOrManager =
      isClinicManagerRole(actorRole) || actorRole === 'receptionist';

    const appt = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true,
        professionalId: true,
        clinicId: true,
        status: true,
      },
    });
    if (!appt) {
      throw new ClinicError('Agendamento não encontrado.', 404);
    }
    if (appt.status === 'CANCELLED') {
      throw new ClinicError('Não é possível confirmar chegada de uma consulta cancelada.', 400);
    }

    let belongsToClinic = appt.clinicId === membership.clinicId;
    if (!belongsToClinic) {
      const targetMember = await this.prisma.clinicMember.findFirst({
        where: {
          clinicId: membership.clinicId,
          professionalId: appt.professionalId,
          status: 'active',
        },
        select: { id: true },
      });
      belongsToClinic = Boolean(targetMember);
    }
    if (!belongsToClinic) {
      throw new ClinicError('Agendamento não pertence a esta clínica.', 403, 'FORBIDDEN');
    }
    if (!isReceptionOrManager && appt.professionalId !== actorProfessionalId) {
      throw new ClinicError('Você só pode confirmar chegada das suas próprias consultas.', 403, 'FORBIDDEN');
    }

    const nextValue = undo ? null : new Date();
    const updated = await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: { checkedInAt: nextValue },
      select: { id: true, checkedInAt: true },
    });

    await recordClinicAuditLog(this.prisma, {
      clinicId: membership.clinicId,
      actorUserId: actorProfessionalId,
      targetProfessionalId: appt.professionalId,
      entityType: 'appointment',
      entityId: appt.id,
      action: undo ? 'appointment_check_in_undo' : 'appointment_check_in',
    }).catch(() => null);

    return {
      id: updated.id,
      checkedInAt: updated.checkedInAt ? updated.checkedInAt.toISOString() : null,
    };
  }

  async getClinicDayBoard(actorProfessionalId: string, dateIso?: string) {
    const membership = await this.getActiveMembership(actorProfessionalId);
    if (!membership || !membership.clinic) {
      throw new ClinicError('Você não pertence a uma clínica ativa.', 404);
    }
    const actorRole = normalizeClinicRole(membership.role);
    const canSeeAll =
      isClinicManagerRole(actorRole) || actorRole === 'receptionist';
    if (!canSeeAll) {
      throw new ClinicError('Acesso restrito à gestão ou recepção da clínica.', 403, 'FORBIDDEN');
    }

    const zone = 'America/Sao_Paulo';
    const resolvedDate =
      dateIso && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)
        ? dateIso
        : DateTime.now().setZone(zone).toISODate()!;
    const dayStart = DateTime.fromISO(resolvedDate, { zone }).startOf('day').toJSDate();
    const dayEnd = DateTime.fromISO(resolvedDate, { zone }).plus({ days: 1 }).startOf('day').toJSDate();

    const members = await this.prisma.clinicMember.findMany({
      where: {
        clinicId: membership.clinicId,
        status: 'active',
        role: { in: ['owner', 'admin', 'psychologist'] },
      },
      include: {
        professional: {
          select: { id: true, name: true, displayName: true, timezone: true },
        },
      },
    });
    const profIds = members.map((m) => m.professionalId);
    const profMap = new Map(
      members.map((m) => [
        m.professionalId,
        {
          name: resolveProfessionalDisplayName(m.professional),
          timezone: m.professional?.timezone || zone,
        },
      ]),
    );

    const appts = profIds.length > 0
      ? await this.prisma.appointment.findMany({
          where: {
            professionalId: { in: profIds },
            status: { not: 'CANCELLED' },
            startsAt: { gte: dayStart, lt: dayEnd },
          },
          orderBy: { startsAt: 'asc' },
          select: {
            id: true,
            startsAt: true,
            endsAt: true,
            status: true,
            modality: true,
            checkedInAt: true,
            professionalId: true,
            roomId: true,
            patientId: true,
            room: { select: { id: true, name: true, colorHex: true } },
            patient: { select: { id: true, name: true, socialName: true } },
          },
        })
      : [];

    return {
      dateIso: resolvedDate,
      clinicId: membership.clinicId,
      clinicName: membership.clinic.name,
      items: appts.map((a) => {
        const pInfo = profMap.get(a.professionalId);
        const tz = pInfo?.timezone || zone;
        const sDt = DateTime.fromJSDate(a.startsAt, { zone: tz });
        const eDt = DateTime.fromJSDate(a.endsAt, { zone: tz });
        return {
          id: a.id,
          dateIso: sDt.toISODate()!,
          time: sDt.toFormat('HH:mm'),
          endTime: eDt.toFormat('HH:mm'),
          status: a.status,
          modality: a.modality,
          checkedInAt: a.checkedInAt ? a.checkedInAt.toISOString() : null,
          roomId: a.roomId ?? null,
          roomName: a.room?.name ?? null,
          roomColorHex: a.room?.colorHex ?? null,
          professionalId: a.professionalId,
          professionalName: pInfo?.name ?? 'Profissional',
          patientId: a.patientId,
          patientName: a.patient?.socialName || a.patient?.name || 'Paciente',
        };
      }),
    };
  }

  async createRoom(
    professionalId: string,
    input: { name: string; colorHex?: string; description?: string | null },
  ) {
    const membership = await this.requireOwnerMembership(professionalId);
    const room = await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as ClinicTx;
      await lockClinicRowForUpdate(tx, membership.clinicId);
      const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
        membership.clinicId,
        new Date(),
        tx,
      );
      assertSubscriptionOperational(clinicLicense.access);
      assertCapability(
        clinicLicense.entitlements,
        'canShareRooms',
        'O gerenciamento de salas não está disponível na licença atual.',
      );

      const activeRoomsCount = await tx.clinicRoom.count({
        where: { clinicId: membership.clinicId, isActive: true },
      });
      assertLimit(
        clinicLicense.entitlements,
        'maxRooms',
        activeRoomsCount,
        `Limite de salas atingido (${activeRoomsCount}/${clinicLicense.entitlements.maxRooms}).`,
      );

      const createdRoom = await tx.clinicRoom.create({
        data: {
          clinicId: membership.clinicId,
          name: input.name.trim(),
          colorHex: input.colorHex?.trim() || '#134a31',
          description: input.description?.trim() || null,
          isActive: true,
          sortOrder: activeRoomsCount,
        },
        select: {
          id: true,
          clinicId: true,
          name: true,
          colorHex: true,
          description: true,
          isActive: true,
          sortOrder: true,
        },
      });

      await recordClinicAuditLog(tx, {
        clinicId: membership.clinicId,
        actorUserId: professionalId,
        entityType: 'room',
        entityId: createdRoom.id,
        action: 'room_created',
        metadata: { roomId: createdRoom.id, roomName: createdRoom.name },
      });

      return createdRoom;
    });

    return { room };
  }

  async updateRoom(
    professionalId: string,
    roomId: string,
    input: {
      name?: string;
      colorHex?: string;
      description?: string | null;
      sortOrder?: number;
    },
  ) {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    const existing = await this.prisma.clinicRoom.findFirst({
      where: { id: roomId, clinicId: membership.clinicId },
      select: { id: true },
    });
    if (!existing) {
      throw new ClinicError('Sala não encontrada.', 404);
    }

    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.colorHex !== undefined) patch.colorHex = input.colorHex.trim();
    if (input.description !== undefined) patch.description = input.description?.trim() || null;
    if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;

    const room = await this.prisma.clinicRoom.update({
      where: { id: roomId },
      data: patch,
      select: {
        id: true,
        clinicId: true,
        name: true,
        colorHex: true,
        description: true,
        isActive: true,
        sortOrder: true,
      },
    });
    return { room };
  }

  async deleteRoom(professionalId: string, roomId: string) {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    const existing = await this.prisma.clinicRoom.findFirst({
      where: { id: roomId, clinicId: membership.clinicId, isActive: true },
      select: { id: true },
    });
    if (!existing) {
      throw new ClinicError('Sala não encontrada.', 404);
    }

    const historicalCount = await this.prisma.appointment.count({
      where: { roomId },
    });

    await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as PrismaClient;
      await tx.clinicMember.updateMany({
        where: { clinicId: membership.clinicId, defaultRoomId: roomId },
        data: { defaultRoomId: null },
      });

      if (historicalCount > 0) {
        await tx.clinicRoom.update({
          where: { id: roomId },
          data: { isActive: false },
        });
      } else {
        await tx.clinicRoom.delete({
          where: { id: roomId },
        });
      }
    });

    return { ok: true, deactivated: historicalCount > 0 };
  }

  async createInvite(
    professionalId: string,
    input: {
      email: string;
      role?: 'psychologist' | 'admin' | 'receptionist' | 'owner';
      canManageFinance?: boolean;
      canManageAllAgendas?: boolean;
    },
  ) {
    if (input.role === 'owner') {
      throw new ClinicError(
        'Não é permitido convidar outro proprietário.',
        403,
        'FORBIDDEN',
      );
    }
    const membership = await this.requireOwnerMembership(professionalId);
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = hashInviteToken(rawToken);
    const emailNormalized = input.email.trim().toLowerCase();
    const targetRole: ClinicRole = input.role ? normalizeClinicRole(input.role) : 'psychologist';
    const isReceptionist = targetRole === 'receptionist';
    const isManager = isClinicManagerRole(targetRole);
    const canManageFinance = isManager ? true : isReceptionist ? Boolean(input.canManageFinance) : false;
    const canManageAllAgendas = isManager
      ? true
      : isReceptionist
        ? input.canManageAllAgendas !== false
        : false;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);

    const invite = await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as ClinicTx;
      await lockClinicRowForUpdate(tx, membership.clinicId);
      const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
        membership.clinicId,
        now,
        tx,
      );
      assertSubscriptionOperational(clinicLicense.access);

      if (isReceptionist) {
        assertCapability(
          clinicLicense.entitlements,
          'canUseReception',
          'O papel de recepção não está disponível na licença atual da clínica.',
        );
        const [activeRecCount, pendingRecInvCount] = await Promise.all([
          tx.clinicMember.count({
            where: { clinicId: membership.clinicId, status: 'active', role: 'receptionist' },
          }),
          tx.clinicInvite.count({
            where: {
              clinicId: membership.clinicId,
              role: 'receptionist',
              acceptedAt: null,
              revokedAt: null,
              expiresAt: { gt: now },
            },
          }),
        ]);
        const totalRec = activeRecCount + pendingRecInvCount;
        assertLimit(
          clinicLicense.entitlements,
          'maxReceptionists',
          totalRec,
          `Limite de recepcionistas atingido (${totalRec}/${clinicLicense.entitlements.maxReceptionists}, incluindo convites pendentes).`,
        );
      } else {
        assertCapability(
          clinicLicense.entitlements,
          'canShareRooms',
          'Convites para salas compartilhadas não estão disponíveis na licença atual.',
        );
        const [activeMembersCount, pendingInvitesCount] = await Promise.all([
          tx.clinicMember.count({
            where: {
              clinicId: membership.clinicId,
              status: 'active',
              role: { not: 'receptionist' },
            },
          }),
          tx.clinicInvite.count({
            where: {
              clinicId: membership.clinicId,
              role: { not: 'receptionist' },
              acceptedAt: null,
              revokedAt: null,
              expiresAt: { gt: now },
            },
          }),
        ]);
        const totalReserved = activeMembersCount + pendingInvitesCount;
        assertLimit(
          clinicLicense.entitlements,
          'maxMembers',
          totalReserved,
          `Limite de profissionais atingido (${totalReserved}/${clinicLicense.entitlements.maxMembers}, incluindo convites pendentes).`,
        );
      }

      const created = await tx.clinicInvite.create({
        data: {
          clinicId: membership.clinicId,
          email: emailNormalized,
          role: targetRole,
          canManageFinance,
          canManageAllAgendas,
          tokenHash,
          invitedById: professionalId,
          expiresAt,
        },
        select: {
          id: true,
          email: true,
          role: true,
          canManageFinance: true,
          canManageAllAgendas: true,
          expiresAt: true,
          createdAt: true,
        },
      });

      await recordClinicAuditLog(tx, {
        clinicId: membership.clinicId,
        actorUserId: professionalId,
        entityType: 'member',
        entityId: created.id,
        action: 'invite_created',
        metadata: {
          role: targetRole,
          canManageFinance,
          canManageAllAgendas,
        },
      });

      return created;
    });

    const invitePath = `/convite-consultorio/${rawToken}`;
    const site = resolvePublicSiteConfig(this.appBaseUrl);
    const inviteUrl = `${site.baseUrl}${invitePath}`;

    let emailSent = false;
    if (this.emailProvider && this.emailProvider.name !== 'disabled') {
      const clinicName = membership.clinic.name;
      const safeClinicName = escapeHtml(clinicName);
      const safeInviteUrl = escapeHtml(inviteUrl);
      const safeSupportEmail = escapeHtml(site.supportEmail);
      const safeHost = escapeHtml(site.host);
      const recipientHint = maskEmail(emailNormalized);
      try {
        const sendResult = await this.emailProvider.sendEmail({
          to: emailNormalized,
          replyTo: site.supportEmail,
          subject: `Convite para sala compartilhada — ${clinicName}`,
          text: [
            `Você foi convidado(a) para compartilhar a agenda física do consultório "${clinicName}" no VernaPsi.`,
            '',
            `Para aceitar o convite, acesse: ${inviteUrl}`,
            '',
            'Seus pacientes, prontuários, evoluções e financeiro continuam 100% separados e visíveis apenas para você.',
            'Este link expira em 7 dias.',
            '',
            `VernaPsi — ${site.host} · Suporte: ${site.supportEmail}`,
          ].join('\n'),
          html: `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f7f3;color:#18241d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8f7f3;padding:24px 12px;">
    <tr>
      <td align="center">
        <div style="max-width:540px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #dfe5e0;border-radius:14px;padding:24px;box-sizing:border-box;text-align:left;">
          <h2 style="color:#134a31;margin:0 0 10px;font-size:20px;line-height:1.3;">Convite para ${safeClinicName}</h2>
          <p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#18241d;">Você foi convidado(a) para compartilhar salas físicas de atendimento no VernaPsi.</p>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#34473c;background:#f8f7f3;border:1px solid #dfe5e0;border-radius:10px;padding:12px 14px;"><strong>Sigilo garantido:</strong> seus pacientes, prontuários, evoluções e financeiro continuam 100% separados e visíveis apenas para você.</p>
          <p style="margin:0 0 16px;"><a href="${safeInviteUrl}" style="display:inline-block;background:#134a31;color:#f8f7f3;padding:11px 18px;border-radius:9px;text-decoration:none;font-size:14px;font-weight:600;">Ver e aceitar convite</a></p>
          <p style="color:#62756a;font-size:13px;margin:0 0 16px;">Este convite expira em 7 dias.</p>
          <div style="padding-top:12px;border-top:1px solid #e6ece8;font-size:11px;color:#62756a;">VernaPsi &middot; ${safeHost} &middot; Suporte: <a href="mailto:${safeSupportEmail}" style="color:#134a31;text-decoration:none;">${safeSupportEmail}</a></div>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`,
        });
        emailSent = Boolean(sendResult.sent);
        if (emailSent) {
          this.logger?.info?.(
            {
              provider: this.emailProvider.name,
              kind: 'clinic_invite',
              clinicId: membership.clinicId,
              inviteId: invite.id,
              recipientHint,
              messageId: sendResult.messageId,
            },
            'E-mail de convite do consultório enviado com sucesso.',
          );
        } else {
          this.logger?.warn?.(
            {
              provider: this.emailProvider.name,
              kind: 'clinic_invite',
              clinicId: membership.clinicId,
              inviteId: invite.id,
              recipientHint,
              skippedReason: sendResult.skippedReason ?? 'provider_not_sent',
            },
            'E-mail de convite do consultório não enviado pelo provedor.',
          );
        }
      } catch (error) {
        emailSent = false;
        this.logger?.error(
          {
            err: error,
            provider: this.emailProvider.name,
            kind: 'clinic_invite',
            clinicId: membership.clinicId,
            inviteId: invite.id,
            recipientHint,
          },
          'Falha ao enviar e-mail de convite do consultório.',
        );
      }
    }

    return {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt.toISOString(),
        createdAt: invite.createdAt.toISOString(),
      },
      invitePath,
      inviteUrl,
      emailSent,
    };
  }

  async revokeInvite(professionalId: string, inviteId: string) {
    const membership = await this.requireOwnerMembership(professionalId);
    const updated = await this.prisma.clinicInvite.updateMany({
      where: {
        id: inviteId,
        clinicId: membership.clinicId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
    if (updated.count === 0) {
      throw new ClinicError('Convite não encontrado ou já encerrado.', 404);
    }
    return { ok: true };
  }

  async getInvitePreview(rawToken: string) {
    if (!this.hasClinicModels() || !rawToken || rawToken.length < 16) {
      return { status: 'not_found' as const, clinicName: null, inviterFirstName: null, expiresAt: null };
    }
    const tokenHash = hashInviteToken(rawToken);
    const invite = await this.prisma.clinicInvite.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        clinic: {
          select: {
            name: true,
            isActive: true,
          },
        },
        invitedBy: {
          select: {
            displayName: true,
            name: true,
          },
        },
      },
    });

    if (!invite || !invite.clinic?.isActive) {
      return { status: 'not_found' as const, clinicName: null, inviterFirstName: null, expiresAt: null };
    }

    const inviterFirstName = extractFirstName(
      resolveProfessionalDisplayName(invite.invitedBy),
    );
    const base = {
      clinicName: invite.clinic.name,
      inviterFirstName,
      expiresAt: invite.expiresAt.toISOString(),
    };

    if (invite.revokedAt) {
      return { status: 'revoked' as const, ...base };
    }
    if (invite.acceptedAt) {
      return { status: 'accepted' as const, ...base };
    }
    if (invite.expiresAt.getTime() <= Date.now()) {
      return { status: 'expired' as const, ...base };
    }
    return { status: 'valid' as const, ...base };
  }

  async acceptInvite(professionalId: string, rawToken: string) {
    if (!rawToken || rawToken.length < 16) {
      throw new ClinicError('Convite inválido.', 404);
    }
    const tokenHash = hashInviteToken(rawToken);
    const now = new Date();

    const accepted = await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as ClinicTx;
      const invite = await tx.clinicInvite.findUnique({
        where: { tokenHash },
        include: { clinic: true },
      });
      if (!invite || !invite.clinic || !invite.clinic.isActive) {
        throw new ClinicError('Convite não encontrado.', 404);
      }
      if (invite.revokedAt) {
        throw new ClinicError('Este convite foi revogado pelo responsável.', 410);
      }
      if (invite.acceptedAt) {
        throw new ClinicError('Este convite já foi utilizado.', 409);
      }
      if (invite.expiresAt.getTime() <= now.getTime()) {
        throw new ClinicError('Este convite expirou.', 410);
      }

      await lockClinicRowForUpdate(tx, invite.clinicId);

      const otherActive = await tx.clinicMember.findFirst({
        where: {
          professionalId,
          status: 'active',
          clinicId: { not: invite.clinicId },
          clinic: { isActive: true },
        },
        select: { id: true },
      });
      if (otherActive) {
        throw new ClinicError(
          'Você já participa de outro consultório ativo. Saia dele antes de aceitar este convite.',
          409,
          'ALREADY_IN_CLINIC',
        );
      }

      const existingSameClinic = await tx.clinicMember.findUnique({
        where: {
          clinicId_professionalId: {
            clinicId: invite.clinicId,
            professionalId,
          },
        },
      });

      const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
        invite.clinicId,
        now,
        tx,
      );
      assertSubscriptionOperational(clinicLicense.access);

      const invRole = normalizeClinicRole(invite.role);
      const invFlags = invite as { canManageFinance?: boolean; canManageAllAgendas?: boolean };
      const invIsReceptionist = invRole === 'receptionist';

      if (!existingSameClinic || existingSameClinic.status !== 'active') {
        if (invIsReceptionist) {
          assertCapability(
            clinicLicense.entitlements,
            'canUseReception',
            'O papel de recepção não está disponível na licença atual da clínica.',
          );
          const activeRecCount = await tx.clinicMember.count({
            where: { clinicId: invite.clinicId, status: 'active', role: 'receptionist' },
          });
          assertLimit(
            clinicLicense.entitlements,
            'maxReceptionists',
            activeRecCount,
            `Limite de recepcionistas da clínica atingido (${activeRecCount}/${clinicLicense.entitlements.maxReceptionists}).`,
          );
        } else {
          const activeMembersCount = await tx.clinicMember.count({
            where: {
              clinicId: invite.clinicId,
              status: 'active',
              role: { not: 'receptionist' },
            },
          });
          assertLimit(
            clinicLicense.entitlements,
            'maxMembers',
            activeMembersCount,
            `Limite de profissionais do consultório atingido (${activeMembersCount}/${clinicLicense.entitlements.maxMembers}).`,
          );
        }
      }

      const firstRoom = await tx.clinicRoom.findFirst({
        where: { clinicId: invite.clinicId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });

      if (typeof tx.clinicInvite.updateMany === 'function') {
        const consumed = await tx.clinicInvite.updateMany({
          where: {
            id: invite.id,
            clinicId: invite.clinicId,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: { acceptedAt: now },
        });
        if (consumed.count !== 1) {
          throw new ClinicError(
            'Este convite já foi utilizado ou não está mais válido.',
            409,
          );
        }
      } else {
        const recheck = await tx.clinicInvite.findUnique({
          where: { tokenHash },
        });
        if (!recheck || recheck.revokedAt || recheck.acceptedAt || recheck.expiresAt.getTime() <= now.getTime()) {
          throw new ClinicError(
            'Este convite já foi utilizado ou não está mais válido.',
            409,
          );
        }
        await tx.clinicInvite.update({
          where: { id: invite.id },
          data: { acceptedAt: now },
        });
      }

      const savedMember = await tx.clinicMember.upsert({
        where: {
          clinicId_professionalId: {
            clinicId: invite.clinicId,
            professionalId,
          },
        },
        update: {
          status: 'active',
          role: invRole,
          canManageFinance: Boolean(invFlags.canManageFinance),
          canManageAllAgendas: Boolean(invFlags.canManageAllAgendas),
          defaultRoomId: invIsReceptionist ? null : (firstRoom?.id ?? null),
          joinedAt: now,
        },
        create: {
          clinicId: invite.clinicId,
          professionalId,
          role: invRole,
          canManageFinance: Boolean(invFlags.canManageFinance),
          canManageAllAgendas: Boolean(invFlags.canManageAllAgendas),
          defaultRoomId: invIsReceptionist ? null : (firstRoom?.id ?? null),
          status: 'active',
          joinedAt: now,
        },
      });

      await recordClinicAuditLog(tx, {
        clinicId: invite.clinicId,
        actorUserId: professionalId,
        targetProfessionalId: professionalId,
        entityType: 'member',
        entityId: (savedMember as { id?: string })?.id ?? invite.id,
        action: 'member_joined',
        metadata: { role: invRole },
      });

      return {
        clinicId: invite.clinic.id,
        clinicName: invite.clinic.name,
      };
    });

    return accepted;
  }

  async removeMember(ownerProfessionalId: string, memberId: string) {
    const ownerMembership = await this.requireOwnerMembership(ownerProfessionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      ownerMembership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    const target = await this.prisma.clinicMember.findFirst({
      where: {
        id: memberId,
        clinicId: ownerMembership.clinicId,
        status: 'active',
      },
      select: { id: true, professionalId: true, role: true },
    });
    if (!target) {
      throw new ClinicError('Membro não encontrado neste consultório.', 404);
    }
    if (
      normalizeClinicRole(target.role) === 'owner' ||
      target.professionalId === ownerMembership.clinic.ownerProfessionalId
    ) {
      throw new ClinicError(
        'Não é possível remover o proprietário do consultório.',
        403,
        'FORBIDDEN',
      );
    }
    if (target.professionalId === ownerProfessionalId) {
      throw new ClinicError('Você não pode remover a própria conta responsável.', 400);
    }

    await this.prisma.clinicMember.update({
      where: { id: target.id },
      data: { status: 'inactive' },
    });

    return { ok: true };
  }

  async leaveClinic(professionalId: string) {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership) {
      throw new ClinicError('Você não participa de nenhum consultório ativo.', 404);
    }

    if (membership.role === 'owner') {
      const otherActiveCount = await this.prisma.clinicMember.count({
        where: {
          clinicId: membership.clinicId,
          status: 'active',
          professionalId: { not: professionalId },
        },
      });
      if (otherActiveCount > 0) {
        throw new ClinicError(
          'Remova os outros colegas antes de encerrar o espaço compartilhado.',
          400,
        );
      }

      await this.prisma.$transaction(async (rawTx) => {
        const tx = rawTx as PrismaClient;
        await tx.clinicMember.update({
          where: { id: membership.id },
          data: { status: 'inactive' },
        });
        await tx.clinic.update({
          where: { id: membership.clinicId },
          data: { isActive: false },
        });
      });

      return { ok: true, clinicClosed: true };
    }

    await this.prisma.clinicMember.update({
      where: { id: membership.id },
      data: { status: 'inactive' },
    });

    return { ok: true, clinicClosed: false };
  }

  /**
   * STRICT CFP/LGPD PRIVACY FIREWALL:
   * Returns ONLY active IN_PERSON room intervals of OTHER members in the clinic.
   * Zero patientId, patientName, phone, CPF, price, notes, or ONLINE sessions.
   */
  async getRoomOccupancy(
    professionalId: string,
    start: Date,
    end: Date,
  ): Promise<{
    hasClinic: boolean;
    turnaroundMinutes: number;
    occupancy: RoomOccupancyItem[];
  }> {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) {
      return { hasClinic: false, turnaroundMinutes: 0, occupancy: [] };
    }

    const showColleagueName = membership.clinic.showColleagueNameOnBusy === true;

    const rows = await this.prisma.appointment.findMany({
      where: {
        clinicId: membership.clinicId,
        roomId: { not: null },
        professionalId: { not: professionalId },
        modality: AppointmentModality.IN_PERSON,
        status: { in: ACTIVE_ROOM_APPOINTMENT_STATUSES },
        endsAt: { gt: start },
        startsAt: { lt: end },
      },
      orderBy: { startsAt: 'asc' },
      select: {
        id: true,
        roomId: true,
        startsAt: true,
        endsAt: true,
        room: {
          select: {
            name: true,
            colorHex: true,
          },
        },
        ...(showColleagueName
          ? {
              professional: {
                select: {
                  displayName: true,
                  name: true,
                },
              },
            }
          : {}),
      },
    });

    const occupancy: RoomOccupancyItem[] = rows
      .filter((row): row is typeof row & { roomId: string } => Boolean(row.roomId))
      .map((row) => {
        const prof = (row as { professional?: { displayName?: string | null; name?: string | null } }).professional;
        return {
          id: row.id,
          roomId: row.roomId,
          roomName: row.room?.name ?? 'Sala',
          roomColor: row.room?.colorHex ?? '#134a31',
          startAt: row.startsAt.toISOString(),
          endAt: row.endsAt.toISOString(),
          colleagueLabel: showColleagueName
            ? extractFirstName(prof?.displayName || prof?.name)
            : null,
        };
      });

    return {
      hasClinic: true,
      turnaroundMinutes: membership.clinic.turnaroundMinutes ?? 0,
      occupancy,
    };
  }

  /**
   * Resolves clinicId/roomId for an appointment mutation and validates room availability
   * including clinic turnaround_minutes. Half-open [) interval matching PostgreSQL constraint.
   */
  async resolveAppointmentRoom(params: {
    professionalId: string;
    modality: AppointmentModality;
    startsAt: Date;
    endsAt: Date;
    requestedRoomId?: string | null;
    useSharedRoom?: boolean;
    excludeAppointmentIds?: string[];
  }): Promise<ResolvedAppointmentRoom> {
    if (params.modality !== AppointmentModality.IN_PERSON) {
      return { clinicId: null, roomId: null };
    }

    if (params.useSharedRoom === false || params.requestedRoomId === null) {
      return { clinicId: null, roomId: null };
    }

    const membership = await this.getActiveMembership(params.professionalId);
    if (!membership || !membership.clinic) {
      if (params.requestedRoomId) {
        throw new ClinicError('Você não pertence a um consultório com salas compartilhadas.', 400);
      }
      return { clinicId: null, roomId: null };
    }

    const activeRooms = await this.prisma.clinicRoom.findMany({
      where: { clinicId: membership.clinicId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true },
    });

    if (activeRooms.length === 0) {
      if (params.requestedRoomId) {
        throw new ClinicError('Sala não encontrada ou inativa neste consultório.', 404);
      }
      return { clinicId: null, roomId: null };
    }

    let targetRoomId: string | null = null;
    if (params.requestedRoomId) {
      const found = activeRooms.find((r) => r.id === params.requestedRoomId);
      if (!found) {
        throw new ClinicError('Sala não encontrada ou inativa neste consultório.', 404);
      }
      targetRoomId = found.id;
    } else if (activeRooms.length === 1) {
      targetRoomId = activeRooms[0]!.id;
    } else {
      const preferred = membership.defaultRoomId
        ? activeRooms.find((r) => r.id === membership.defaultRoomId)
        : null;
      targetRoomId = preferred?.id ?? activeRooms[0]!.id;
    }

    const turnaroundMs = Math.max(0, membership.clinic.turnaroundMinutes ?? 0) * 60_000;
    const expandedStart = new Date(params.startsAt.getTime() - turnaroundMs);
    const expandedEnd = new Date(params.endsAt.getTime() + turnaroundMs);

    const conflict = await this.prisma.appointment.findFirst({
      where: {
        roomId: targetRoomId,
        status: { in: ACTIVE_ROOM_APPOINTMENT_STATUSES },
        ...(params.excludeAppointmentIds && params.excludeAppointmentIds.length > 0
          ? { id: { notIn: params.excludeAppointmentIds } }
          : {}),
        endsAt: { gt: expandedStart },
        startsAt: { lt: expandedEnd },
      },
      select: { id: true },
    });

    if (conflict) {
      throw new ClinicError(ROOM_CONFLICT_MESSAGE, 409, 'ROOM_CONFLICT');
    }

    return {
      clinicId: membership.clinicId,
      roomId: targetRoomId,
    };
  }

  /**
   * Used by public booking (/agendar/:slug) to annotate or filter IN_PERSON slots
   * by shared physical room availability. Personal Google Calendar events never block shared rooms.
   */
  async evaluatePublicSlotsRoomAvailability(
    professionalId: string,
    slots: PublicSlotLike[],
  ): Promise<{
    hasSharedRoomConstraint: boolean;
    availableFlags: boolean[];
  }> {
    if (slots.length === 0) {
      return { hasSharedRoomConstraint: false, availableFlags: [] };
    }

    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) {
      return {
        hasSharedRoomConstraint: false,
        availableFlags: slots.map(() => true),
      };
    }

    const activeRooms = await this.prisma.clinicRoom.findMany({
      where: { clinicId: membership.clinicId, isActive: true },
      select: { id: true },
    });

    if (activeRooms.length === 0) {
      return {
        hasSharedRoomConstraint: false,
        availableFlags: slots.map(() => true),
      };
    }

    const turnaroundMs = Math.max(0, membership.clinic.turnaroundMinutes ?? 0) * 60_000;
    const minStartMs = Math.min(...slots.map((s) => s.startsAt.getTime())) - turnaroundMs;
    const maxEndMs = Math.max(...slots.map((s) => s.endsAt.getTime())) + turnaroundMs;

    const busyRows = await this.prisma.appointment.findMany({
      where: {
        clinicId: membership.clinicId,
        roomId: { in: activeRooms.map((r) => r.id) },
        modality: AppointmentModality.IN_PERSON,
        status: { in: ACTIVE_ROOM_APPOINTMENT_STATUSES },
        endsAt: { gt: new Date(minStartMs) },
        startsAt: { lt: new Date(maxEndMs) },
      },
      select: {
        roomId: true,
        startsAt: true,
        endsAt: true,
      },
    });

    const roomIds = activeRooms.map((r) => r.id);
    const availableFlags = slots.map((slot) => {
      const sMs = slot.startsAt.getTime() - turnaroundMs;
      const eMs = slot.endsAt.getTime() + turnaroundMs;
      return roomIds.some(
        (rid) =>
          !busyRows.some(
            (b) =>
              b.roomId === rid &&
              sMs < b.endsAt.getTime() &&
              eMs > b.startsAt.getTime(),
          ),
      );
    });

    return {
      hasSharedRoomConstraint: true,
      availableFlags,
    };
  }

  async findFreeRoomForPublicInPerson(
    professionalId: string,
    startsAt: Date,
    endsAt: Date,
  ): Promise<ResolvedAppointmentRoom> {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) {
      return { clinicId: null, roomId: null };
    }

    const activeRooms = await this.prisma.clinicRoom.findMany({
      where: { clinicId: membership.clinicId, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: { id: true },
    });

    if (activeRooms.length === 0) {
      return { clinicId: null, roomId: null };
    }

    const turnaroundMs = Math.max(0, membership.clinic.turnaroundMinutes ?? 0) * 60_000;
    const expandedStart = new Date(startsAt.getTime() - turnaroundMs);
    const expandedEnd = new Date(endsAt.getTime() + turnaroundMs);

    const busyRows = await this.prisma.appointment.findMany({
      where: {
        clinicId: membership.clinicId,
        roomId: { in: activeRooms.map((r) => r.id) },
        modality: AppointmentModality.IN_PERSON,
        status: { in: ACTIVE_ROOM_APPOINTMENT_STATUSES },
        endsAt: { gt: expandedStart },
        startsAt: { lt: expandedEnd },
      },
      select: { roomId: true },
    });

    const busyRoomIds = new Set(busyRows.map((r) => r.roomId).filter(Boolean));
    const orderedCandidates = membership.defaultRoomId
      ? [
          ...activeRooms.filter((r) => r.id === membership.defaultRoomId),
          ...activeRooms.filter((r) => r.id !== membership.defaultRoomId),
        ]
      : activeRooms;

    const freeRoom = orderedCandidates.find((r) => !busyRoomIds.has(r.id));
    if (!freeRoom) {
      throw new ClinicError(ROOM_CONFLICT_MESSAGE, 409, 'ROOM_CONFLICT');
    }

    return {
      clinicId: membership.clinicId,
      roomId: freeRoom.id,
    };
  }

  async updateMemberPermissions(
    actorProfessionalId: string,
    memberId: string,
    input: {
      role?: 'admin' | 'psychologist' | 'receptionist';
      canManageFinance?: boolean;
      canManageAllAgendas?: boolean;
    },
  ) {
    const managerMembership = await this.requireOwnerMembership(actorProfessionalId);

    const runInTx = async (tx: ClinicTx) => {
      await lockClinicRowForUpdate(tx, managerMembership.clinicId);
      const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
        managerMembership.clinicId,
        new Date(),
        tx,
      );
      assertSubscriptionOperational(clinicLicense.access);

      const target = await tx.clinicMember.findFirst({
        where: {
          id: memberId,
          clinicId: managerMembership.clinicId,
          status: 'active',
        },
      });
      if (!target) {
        throw new ClinicError('Membro não encontrado neste consultório.', 404);
      }
      const currentRole = normalizeClinicRole(target.role);
      if (currentRole === 'owner') {
        throw new ClinicError(
          'Não é possível alterar as permissões do proprietário.',
          403,
          'FORBIDDEN',
        );
      }

      const nextRole = input.role ? normalizeClinicRole(input.role) : currentRole;
      const nextManager = isClinicManagerRole(nextRole);
      const nextFinance = nextManager
        ? true
        : input.canManageFinance !== undefined
          ? Boolean(input.canManageFinance)
          : Boolean((target as { canManageFinance?: boolean }).canManageFinance);
      const nextAllAgendas = nextManager
        ? true
        : input.canManageAllAgendas !== undefined
          ? Boolean(input.canManageAllAgendas)
          : Boolean((target as { canManageAllAgendas?: boolean }).canManageAllAgendas);

      if (nextRole === 'receptionist') {
        assertCapability(
          clinicLicense.entitlements,
          'canUseReception',
          'O papel de recepção não está disponível na licença atual da clínica.',
        );
        if (currentRole !== 'receptionist' && typeof tx.clinicMember.count === 'function') {
          const activeRecCount = await tx.clinicMember.count({
            where: {
              clinicId: managerMembership.clinicId,
              status: 'active',
              role: 'receptionist',
            },
          });
          assertLimit(
            clinicLicense.entitlements,
            'maxReceptionists',
            activeRecCount,
            `Limite de recepcionistas da clínica atingido (${activeRecCount}/${clinicLicense.entitlements.maxReceptionists}).`,
          );
        }
      } else if (currentRole === 'receptionist' && typeof tx.clinicMember.count === 'function') {
        const activeMembersCount = await tx.clinicMember.count({
          where: {
            clinicId: managerMembership.clinicId,
            status: 'active',
            role: { not: 'receptionist' },
          },
        });
        assertLimit(
          clinicLicense.entitlements,
          'maxMembers',
          activeMembersCount,
          `Limite de profissionais do consultório atingido (${activeMembersCount}/${clinicLicense.entitlements.maxMembers}).`,
        );
      }

      await tx.clinicMember.update({
        where: { id: target.id },
        data: {
          role: nextRole,
          canManageFinance: nextFinance,
          canManageAllAgendas: nextAllAgendas,
        },
      });

      await recordClinicAuditLog(tx, {
        clinicId: managerMembership.clinicId,
        actorUserId: actorProfessionalId,
        targetProfessionalId: target.professionalId,
        entityType: 'member',
        entityId: target.id,
        action: 'member_permissions_updated',
        metadata: {
          role: nextRole,
          canManageFinance: nextFinance,
          canManageAllAgendas: nextAllAgendas,
        },
      });
    };

    if (typeof this.prisma.$transaction === 'function') {
      await this.prisma.$transaction(async (rawTx) => {
        await runInTx(rawTx as ClinicTx);
      });
    } else {
      await runInTx(this.prisma as ClinicTx);
    }

    return this.getClinicWorkspace(actorProfessionalId);
  }

  async listAuditLogs(professionalId: string, limit = 50) {
    const managerMembership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      managerMembership.clinicId,
    );
    assertCapability(
      clinicLicense.entitlements,
      'canUseAuditLog',
      'O registro de atividades não está disponível na licença atual.',
    );

    const delegate = (
      this.prisma as unknown as {
        clinicAuditLog?: {
          findMany?: (args: unknown) => Promise<
            Array<{
              id: string;
              entityType: string;
              entityId: string;
              action: string;
              metadataJson: unknown;
              createdAt: Date;
              actor?: { displayName?: string | null; name?: string | null } | null;
              targetProfessional?: { displayName?: string | null; name?: string | null } | null;
            }>
          >;
        };
      }
    )?.clinicAuditLog;

    if (typeof delegate?.findMany !== 'function') {
      return { logs: [] };
    }

    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit || 50)));
    const rows = await delegate.findMany({
      where: { clinicId: managerMembership.clinicId },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
      include: {
        actor: { select: { displayName: true, name: true } },
        targetProfessional: { select: { displayName: true, name: true } },
      },
    });

    return {
      logs: rows.map((row) => ({
        id: row.id,
        entityType: row.entityType,
        entityId: row.entityId,
        action: row.action,
        metadata: row.metadataJson ?? {},
        actorName: row.actor ? resolveProfessionalDisplayName(row.actor) : 'Sistema',
        targetProfessionalName: row.targetProfessional
          ? resolveProfessionalDisplayName(row.targetProfessional)
          : null,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /**
   * Daily "Por sala" view (requires entitlements.canUseRoomView).
   * - For owner/admin/receptionist (with canManageAllAgendas): operational cards (NO clinical notes/evolutions/transcripts).
   * - For psychologist: full own appointments; colleagues' appointments strictly as neutral busyBlocks (ZERO PII).
   */
  async getRoomViewDay(
    ctx: OperationalContext,
    dateIso: string,
    filterProfessionalId?: string | null,
  ) {
    if (!ctx.clinicId) {
      throw new ClinicError('Você não pertence a uma clínica ativa.', 404);
    }
    assertCapability(
      ctx.entitlements,
      'canUseRoomView',
      'A visão por sala não está disponível na licença atual da sua conta.',
    );

    const clinic = await this.prisma.clinic.findUnique({
      where: { id: ctx.clinicId },
      select: { id: true, name: true, showColleagueNameOnBusy: true, turnaroundMinutes: true },
    });
    if (!clinic) {
      throw new ClinicError('Clínica não encontrada.', 404);
    }

    const canSeeOperational =
      isClinicManagerRole(ctx.clinicRole) ||
      (ctx.clinicRole === 'receptionist' && ctx.canManageAllAgendas);

    if (filterProfessionalId && filterProfessionalId !== 'ALL' && filterProfessionalId !== ctx.loggedProfessionalId && !canSeeOperational) {
      throw new RbacForbiddenError(
        'Você não tem permissão para filtrar a agenda de outro profissional.',
        'FORBIDDEN',
      );
    }

    const dayStart = new Date(`${dateIso}T00:00:00.000-03:00`);
    const dayEnd = new Date(`${dateIso}T23:59:59.999-03:00`);

    const [rooms, members, rows] = await Promise.all([
      this.prisma.clinicRoom.findMany({
        where: { clinicId: ctx.clinicId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, name: true, colorHex: true, sortOrder: true },
      }),
      this.prisma.clinicMember.findMany({
        where: {
          clinicId: ctx.clinicId,
          status: 'active',
          role: { in: ['owner', 'admin', 'psychologist'] },
        },
        include: {
          professional: { select: { id: true, name: true, displayName: true } },
        },
        orderBy: { joinedAt: 'asc' },
      }),
      this.prisma.appointment.findMany({
        where: {
          clinicId: ctx.clinicId,
          roomId: { not: null },
          modality: AppointmentModality.IN_PERSON,
          status: { in: ACTIVE_ROOM_APPOINTMENT_STATUSES },
          endsAt: { gt: dayStart },
          startsAt: { lt: dayEnd },
        },
        orderBy: { startsAt: 'asc' },
        select: {
          id: true,
          professionalId: true,
          roomId: true,
          startsAt: true,
          endsAt: true,
          status: true,
          modality: true,
          paymentStatus: true,
          priceCents: true,
          room: { select: { id: true, name: true, colorHex: true } },
          professional: { select: { id: true, name: true, displayName: true } },
          patient: { select: { id: true, name: true } },
        },
      }),
    ]);

    const professionals = members.map((m) => ({
      id: m.professionalId,
      displayName: resolveProfessionalDisplayName(m.professional),
    }));

    const appointments: Array<Record<string, unknown>> = [];
    const busyBlocks: RoomOccupancyItem[] = [];

    for (const row of rows) {
      if (!row.roomId) continue;
      const isOwn = row.professionalId === ctx.loggedProfessionalId;
      const profName = row.professional
        ? resolveProfessionalDisplayName(row.professional)
        : 'Profissional';

      if (canSeeOperational) {
        if (filterProfessionalId && filterProfessionalId !== 'ALL' && row.professionalId !== filterProfessionalId) {
          continue;
        }
        appointments.push({
          id: row.id,
          roomId: row.roomId,
          roomName: row.room?.name ?? 'Sala',
          roomColor: row.room?.colorHex ?? '#134a31',
          professionalId: row.professionalId,
          professionalName: profName,
          patientName: row.patient?.name ?? 'Paciente',
          startAt: row.startsAt.toISOString(),
          endAt: row.endsAt.toISOString(),
          status: row.status,
          modality: row.modality,
          paymentStatus: ctx.canManageFinance ? row.paymentStatus : null,
          priceCents: ctx.canManageFinance ? row.priceCents : null,
        });
      } else if (isOwn) {
        appointments.push({
          id: row.id,
          roomId: row.roomId,
          roomName: row.room?.name ?? 'Sala',
          roomColor: row.room?.colorHex ?? '#134a31',
          professionalId: row.professionalId,
          professionalName: profName,
          patientName: row.patient?.name ?? 'Paciente',
          startAt: row.startsAt.toISOString(),
          endAt: row.endsAt.toISOString(),
          status: row.status,
          modality: row.modality,
          paymentStatus: row.paymentStatus,
          priceCents: row.priceCents,
        });
      } else {
        busyBlocks.push({
          id: row.id,
          roomId: row.roomId,
          roomName: row.room?.name ?? 'Sala',
          roomColor: row.room?.colorHex ?? '#134a31',
          startAt: row.startsAt.toISOString(),
          endAt: row.endsAt.toISOString(),
          colleagueLabel: clinic.showColleagueNameOnBusy
            ? extractFirstName(profName)
            : null,
        });
      }
    }

    return {
      date: dateIso,
      clinicId: clinic.id,
      clinicName: clinic.name,
      turnaroundMinutes: clinic.turnaroundMinutes ?? 0,
      rooms,
      professionals,
      appointments,
      busyBlocks,
    };
  }

  async getPublicClinicPageData(
    clinicSlug: string,
    schedulingService?: ClinicPublicSchedulingLike | null,
  ): Promise<PublicClinicPageData> {
    if (!this.hasClinicModels()) {
      throw new ClinicError('Página da clínica não encontrada.', 404);
    }
    const cleanSlug = clinicSlug.trim().toLowerCase();
    if (!cleanSlug) {
      throw new ClinicError('Página da clínica não encontrada.', 404);
    }
    const clinic = await this.prisma.clinic.findUnique({
      where: { slug: cleanSlug },
      include: {
        letterheadSettings: {
          select: {
            logoVersion: true,
            logoEtag: true,
          },
        },
        members: {
          where: {
            status: 'active',
            role: { in: ['owner', 'admin', 'psychologist'] },
          },
          orderBy: { joinedAt: 'asc' },
          include: {
            professional: true,
          },
        },
      },
    });

    if (!clinic || !clinic.isActive || !clinic.publicBookingEnabled) {
      throw new ClinicError('Página da clínica não encontrada.', 404);
    }

    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      clinic.id,
    );
    if (
      !clinicLicense.entitlements.canUseClinicPublicPage ||
      !clinicLicense.access.isOperationalActive
    ) {
      throw new ClinicError('Página da clínica não encontrada.', 404);
    }

    const now = new Date();
    const professionals: PublicClinicProfessionalCard[] = [];

    for (const member of clinic.members) {
      if ((member as { showInVitrine?: boolean }).showInVitrine === false) continue;
      const prof = member.professional;
      if (!prof || !prof.isActive || !prof.isBookingOpen) continue;
      if (prof.accountStatus && prof.accountStatus !== 'active') continue;

      const displayName = resolveProfessionalDisplayName(prof);
      const avatar = resolveProfessionalAvatar(prof);
      const nextSlots: PublicClinicSlotPreview[] = [];

      if (schedulingService) {
        try {
          const days = await schedulingService.getAvailableDays(prof, 14, now);
          for (const day of days.slice(0, 4)) {
            if (nextSlots.length >= 4) break;
            const daySlots = await schedulingService.getAvailableSlots(prof, day.dateIso, now);
            if (!daySlots.length) continue;

            const roomEval = prof.offersInPerson
              ? await this.evaluatePublicSlotsRoomAvailability(prof.id, daySlots)
              : {
                  hasSharedRoomConstraint: false,
                  availableFlags: daySlots.map(() => false),
                };

            const dt = DateTime.fromISO(day.dateIso, {
              zone: prof.timezone || 'America/Sao_Paulo',
            });
            const dateShort = dt.isValid ? dt.toFormat('dd/LL') : day.dateIso.slice(5);

            for (let i = 0; i < daySlots.length && nextSlots.length < 4; i += 1) {
              const s = daySlots[i]!;
              const inPersonOk = prof.offersInPerson && (roomEval.availableFlags[i] ?? true);
              const onlineOk = prof.offersOnline;
              if (!inPersonOk && !onlineOk) continue;

              const modalityHint: 'IN_PERSON' | 'ONLINE' | 'BOTH' =
                inPersonOk && onlineOk ? 'BOTH' : inPersonOk ? 'IN_PERSON' : 'ONLINE';
              nextSlots.push({
                date: day.dateIso,
                dateShort,
                time: s.label,
                modalityHint,
              });
            }
          }
        } catch {
          // Gracefully omit slot preview if provider has a transient error
        }
      }

      professionals.push({
        slug: prof.slug,
        displayName,
        crp: prof.crp?.trim() || null,
        headline: prof.headline?.trim() || null,
        bio: prof.bio?.trim() || null,
        avatarUrl: avatar.avatarUrl,
        initials: avatar.initials,
        sessionDurationMinutes: prof.sessionDurationMinutes,
        offersOnline: Boolean(prof.offersOnline),
        offersInPerson: Boolean(prof.offersInPerson),
        nextSlots,
      });
    }

    const lhLogoVersion = clinic.letterheadSettings?.logoEtag
      ? (clinic.letterheadSettings.logoVersion || 1)
      : 0;
    const ogVersion = computeOgVersionHash([
      clinic.slug,
      clinic.name,
      clinic.publicDescription ?? null,
      clinic.publicAddress ?? null,
      lhLogoVersion,
    ]);

    return {
      slug: clinic.slug,
      name: clinic.name,
      description: clinic.publicDescription ?? null,
      address: clinic.publicAddress ?? null,
      phone: clinic.publicPhone ? formatBrPhone(clinic.publicPhone) : null,
      website: clinic.publicWebsite ?? null,
      logoUrl:
        lhLogoVersion > 0
          ? `/api/public/clinics/${encodeURIComponent(clinic.slug)}/logo?v=${lhLogoVersion}`
          : null,
      ogVersion,
      professionals,
    };
  }

  async getPublicClinicOgImageData(clinicSlug: string): Promise<{
    slug: string;
    name: string;
    description: string | null;
    address: string | null;
    logoBuffer: Buffer | null;
    initials: string;
    ogVersion: string;
  } | null> {
    if (!this.hasClinicModels()) return null;
    const cleanSlug = clinicSlug.trim().toLowerCase();
    if (!cleanSlug) return null;

    const clinic = await this.prisma.clinic.findUnique({
      where: { slug: cleanSlug },
      select: {
        id: true,
        slug: true,
        name: true,
        publicDescription: true,
        publicAddress: true,
        isActive: true,
        publicBookingEnabled: true,
        letterheadSettings: {
          select: {
            logoData: true,
            logoEtag: true,
            logoVersion: true,
          },
        },
      },
    });
    if (!clinic || !clinic.isActive || !clinic.publicBookingEnabled) return null;

    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      clinic.id,
    );
    if (!clinicLicense.entitlements.canUseClinicPublicPage) return null;

    const lh = clinic.letterheadSettings;
    const logoVersion = lh?.logoEtag ? (lh.logoVersion || 1) : 0;
    const ogVersion = computeOgVersionHash([
      clinic.slug,
      clinic.name,
      clinic.publicDescription ?? null,
      clinic.publicAddress ?? null,
      logoVersion,
    ]);

    return {
      slug: clinic.slug,
      name: clinic.name,
      description: clinic.publicDescription ?? null,
      address: clinic.publicAddress ?? null,
      logoBuffer: lh?.logoData && lh.logoEtag ? Buffer.from(lh.logoData) : null,
      initials: resolveProfessionalInitials(clinic.name),
      ogVersion,
    };
  }

  async getPublicClinicLogoBinary(clinicSlug: string): Promise<{
    imageData: Buffer;
    etag: string;
    contentType: string;
    version: number;
  } | null> {
    if (!this.hasClinicModels()) return null;
    const cleanSlug = clinicSlug.trim().toLowerCase();
    if (!cleanSlug) return null;

    const clinic = await this.prisma.clinic.findUnique({
      where: { slug: cleanSlug },
      select: {
        id: true,
        isActive: true,
        publicBookingEnabled: true,
        letterheadSettings: {
          select: {
            logoData: true,
            logoEtag: true,
            logoVersion: true,
          },
        },
      },
    });
    if (!clinic || !clinic.isActive || !clinic.publicBookingEnabled) return null;

    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      clinic.id,
    );
    if (!clinicLicense.entitlements.canUseClinicPublicPage) return null;

    const lh = clinic.letterheadSettings;
    if (!lh?.logoData || !lh.logoEtag) return null;

    return {
      imageData: Buffer.from(lh.logoData),
      etag: lh.logoEtag,
      contentType: 'image/webp',
      version: lh.logoVersion || 1,
    };
  }

  private mapClinicLetterheadDto(
    clinic: { id: string; name: string },
    row: {
      layout?: string | null;
      accentColor?: string | null;
      logoScale?: string | null;
      headerTitle?: string | null;
      headerContact?: string | null;
      headerAddress?: string | null;
      footerText?: string | null;
      logoWidth?: number | null;
      logoHeight?: number | null;
      logoEtag?: string | null;
      logoVersion?: number | null;
      updatedAt?: Date | null;
    } | null,
  ): ClinicLetterheadDto {
    const layout: LetterheadLayout =
      row?.layout === 'editorial' || row?.layout === 'minimal' ? row.layout : 'classic';
    const accentColor: LetterheadAccentColor =
      row?.accentColor === 'graphite' || row?.accentColor === 'navy'
        ? row.accentColor
        : 'green';
    const logoScale: LetterheadLogoScale =
      row?.logoScale === 'sm' || row?.logoScale === 'lg' ? row.logoScale : 'md';
    const hasLogo = Boolean(row?.logoEtag && (row?.logoVersion ?? 0) > 0);
    const logoVersion = hasLogo ? (row?.logoVersion ?? 1) : 0;

    return {
      clinicId: clinic.id,
      clinicName: clinic.name,
      layout,
      accentColor,
      accentHex: LETTERHEAD_ACCENT_HEX[accentColor],
      logoScale,
      headerTitle: (row?.headerTitle ?? clinic.name).trim() || clinic.name,
      headerContact: row?.headerContact ? formatBrPhone(row.headerContact) : null,
      headerAddress: row?.headerAddress ?? null,
      footerText: row?.footerText ?? null,
      hasLogo,
      logoVersion,
      logoWidth: hasLogo ? (row?.logoWidth ?? null) : null,
      logoHeight: hasLogo ? (row?.logoHeight ?? null) : null,
      logoUrl: hasLogo ? `/api/clinic/letterhead/logo?v=${logoVersion}` : null,
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  }

  async getClinicLetterhead(professionalId: string): Promise<ClinicLetterheadDto> {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertCapability(
      clinicLicense.entitlements,
      'canUseClinicLetterhead',
      'O papel timbrado compartilhado não está disponível na licença atual da clínica.',
    );

    const row = await this.prisma.clinicLetterheadSetting.findUnique({
      where: { clinicId: membership.clinicId },
      select: {
        layout: true,
        accentColor: true,
        logoScale: true,
        headerTitle: true,
        headerContact: true,
        headerAddress: true,
        footerText: true,
        logoWidth: true,
        logoHeight: true,
        logoEtag: true,
        logoVersion: true,
        updatedAt: true,
      },
    });
    return this.mapClinicLetterheadDto(membership.clinic, row);
  }

  async updateClinicLetterhead(
    professionalId: string,
    input: {
      layout?: LetterheadLayout;
      accentColor?: LetterheadAccentColor;
      logoScale?: LetterheadLogoScale;
      headerTitle?: string;
      headerContact?: string | null;
      headerAddress?: string | null;
      footerText?: string | null;
    },
  ): Promise<ClinicLetterheadDto> {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    assertCapability(
      clinicLicense.entitlements,
      'canUseClinicLetterhead',
      'O papel timbrado compartilhado não está disponível na licença atual da clínica.',
    );

    const existing = await this.prisma.clinicLetterheadSetting.findUnique({
      where: { clinicId: membership.clinicId },
    });

    const layout: LetterheadLayout =
      input.layout ??
      (existing?.layout === 'editorial' || existing?.layout === 'minimal'
        ? existing.layout
        : 'classic');
    const accentColor: LetterheadAccentColor =
      input.accentColor ??
      (existing?.accentColor === 'graphite' || existing?.accentColor === 'navy'
        ? existing.accentColor
        : 'green');
    const logoScale: LetterheadLogoScale =
      input.logoScale ??
      (existing?.logoScale === 'sm' || existing?.logoScale === 'lg'
        ? existing.logoScale
        : 'md');
    const headerTitle =
      input.headerTitle !== undefined
        ? sanitizeLetterheadPlainText(input.headerTitle, 120) || membership.clinic.name
        : existing?.headerTitle || membership.clinic.name;
    const headerContact =
      input.headerContact !== undefined
        ? (() => {
            const clean = sanitizeLetterheadPlainText(input.headerContact, 200);
            return clean ? formatBrPhone(clean) : null;
          })()
        : (existing?.headerContact ?? null);
    const headerAddress =
      input.headerAddress !== undefined
        ? sanitizeLetterheadPlainText(input.headerAddress, 240)
        : (existing?.headerAddress ?? null);
    const footerText =
      input.footerText !== undefined
        ? sanitizeLetterheadPlainText(input.footerText, 240)
        : (existing?.footerText ?? null);

    const saved = await this.prisma.clinicLetterheadSetting.upsert({
      where: { clinicId: membership.clinicId },
      create: {
        clinicId: membership.clinicId,
        layout,
        accentColor,
        logoScale,
        headerTitle,
        headerContact,
        headerAddress,
        footerText,
      },
      update: {
        layout,
        accentColor,
        logoScale,
        headerTitle,
        headerContact,
        headerAddress,
        footerText,
      },
      select: {
        layout: true,
        accentColor: true,
        logoScale: true,
        headerTitle: true,
        headerContact: true,
        headerAddress: true,
        footerText: true,
        logoWidth: true,
        logoHeight: true,
        logoEtag: true,
        logoVersion: true,
        updatedAt: true,
      },
    });

    return this.mapClinicLetterheadDto(membership.clinic, saved);
  }

  async saveClinicLetterheadLogo(
    professionalId: string,
    processed: ProcessedLetterheadAsset,
  ): Promise<ClinicLetterheadDto> {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    assertCapability(
      clinicLicense.entitlements,
      'canUseClinicLetterhead',
      'O papel timbrado compartilhado não está disponível na licença atual da clínica.',
    );

    const imageBytes = new Uint8Array(processed.imageData);
    const saved = await this.prisma.clinicLetterheadSetting.upsert({
      where: { clinicId: membership.clinicId },
      create: {
        clinicId: membership.clinicId,
        headerTitle: membership.clinic.name,
        logoData: imageBytes,
        logoWidth: processed.width,
        logoHeight: processed.height,
        logoEtag: processed.etag,
        logoVersion: 1,
      },
      update: {
        logoData: imageBytes,
        logoWidth: processed.width,
        logoHeight: processed.height,
        logoEtag: processed.etag,
        logoVersion: { increment: 1 },
      },
      select: {
        layout: true,
        accentColor: true,
        logoScale: true,
        headerTitle: true,
        headerContact: true,
        headerAddress: true,
        footerText: true,
        logoWidth: true,
        logoHeight: true,
        logoEtag: true,
        logoVersion: true,
        updatedAt: true,
      },
    });

    return this.mapClinicLetterheadDto(membership.clinic, saved);
  }

  async deleteClinicLetterheadLogo(professionalId: string): Promise<ClinicLetterheadDto> {
    const membership = await this.requireOwnerMembership(professionalId);
    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    assertSubscriptionOperational(clinicLicense.access);
    assertCapability(
      clinicLicense.entitlements,
      'canUseClinicLetterhead',
      'O papel timbrado compartilhado não está disponível na licença atual da clínica.',
    );

    const existing = await this.prisma.clinicLetterheadSetting.findUnique({
      where: { clinicId: membership.clinicId },
      select: { clinicId: true },
    });
    if (!existing) {
      return this.mapClinicLetterheadDto(membership.clinic, null);
    }

    const saved = await this.prisma.clinicLetterheadSetting.update({
      where: { clinicId: membership.clinicId },
      data: {
        logoData: null,
        logoWidth: null,
        logoHeight: null,
        logoEtag: null,
        logoVersion: { increment: 1 },
      },
      select: {
        layout: true,
        accentColor: true,
        logoScale: true,
        headerTitle: true,
        headerContact: true,
        headerAddress: true,
        footerText: true,
        logoWidth: true,
        logoHeight: true,
        logoEtag: true,
        logoVersion: true,
        updatedAt: true,
      },
    });

    return this.mapClinicLetterheadDto(membership.clinic, saved);
  }

  async getClinicLetterheadLogoBinary(professionalId: string): Promise<{
    imageData: Buffer;
    etag: string;
    contentType: string;
    version: number;
  } | null> {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) return null;

    const clinicLicense = await this.entitlementsService.getClinicLicenseSnapshot(
      membership.clinicId,
    );
    if (!clinicLicense.entitlements.canUseClinicLetterhead) return null;

    const row = await this.prisma.clinicLetterheadSetting.findUnique({
      where: { clinicId: membership.clinicId },
      select: {
        logoData: true,
        logoEtag: true,
        logoVersion: true,
      },
    });
    if (!row?.logoData || !row.logoEtag) return null;

    return {
      imageData: Buffer.from(row.logoData),
      etag: row.logoEtag,
      contentType: 'image/webp',
      version: row.logoVersion || 1,
    };
  }

  async getClinicPulse(professionalId: string, now = new Date()) {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) {
      return {
        hasClinic: false,
        todayTeamSessionsCount: 0,
        activeRoomsCount: 0,
        occupiedRoomsNowCount: 0,
        pendingRequestsCount: 0,
        activeMembersCount: 0,
        colleagueBlocksTodayCount: 0,
        hasLetterheadLogo: false,
        hasPayoutRules: false,
        publicBookingEnabled: false,
      };
    }

    const clinicId = membership.clinicId;
    const profRow = await this.prisma.professional
      ?.findUnique?.({
        where: { id: professionalId },
        select: { timezone: true },
      })
      .catch(() => null);
    const zone = profRow?.timezone || 'America/Sao_Paulo';
    const todayStart = DateTime.fromJSDate(now, { zone }).startOf('day').toJSDate();
    const todayEnd = DateTime.fromJSDate(now, { zone }).endOf('day').toJSDate();

    const [activeMembers, activeRooms, letterheadRow, payoutRuleCount] = await Promise.all([
      this.prisma.clinicMember?.findMany?.({
        where: { clinicId, status: 'active' },
        select: { professionalId: true },
      }) ?? Promise.resolve([]),
      this.prisma.clinicRoom?.findMany?.({
        where: { clinicId, isActive: true },
        select: { id: true },
      }) ?? Promise.resolve([]),
      typeof this.prisma.clinicLetterheadSetting?.findUnique === 'function'
        ? this.prisma.clinicLetterheadSetting
            .findUnique({
              where: { clinicId },
              select: { logoEtag: true, logoVersion: true },
            })
            .catch(() => null)
        : Promise.resolve(null),
      typeof this.prisma.clinicFinanceRule?.count === 'function'
        ? this.prisma.clinicFinanceRule
            .count({ where: { clinicId } })
            .catch(() => 0)
        : Promise.resolve(0),
    ]);

    const memberIds = activeMembers.map((m) => m.professionalId);
    let todayTeamSessionsCount = 0;
    let pendingRequestsCount = 0;
    let occupiedRoomsNowCount = 0;
    let colleagueBlocksTodayCount = 0;

    if (typeof this.prisma.appointment?.count === 'function' && memberIds.length > 0) {
      const [sessionsCnt, pendingCnt, colleagueCnt, occNowRows] = await Promise.all([
        this.prisma.appointment
          .count({
            where: {
              professionalId: { in: memberIds },
              status: { in: ['CONFIRMED', 'COMPLETED'] },
              startsAt: { gte: todayStart, lte: todayEnd },
            },
          })
          .catch(() => 0),
        this.prisma.appointment
          .count({
            where: {
              professionalId: { in: memberIds },
              status: 'PENDING',
            },
          })
          .catch(() => 0),
        this.prisma.appointment
          .count({
            where: {
              clinicId,
              roomId: { not: null },
              professionalId: { not: professionalId },
              status: { in: ['PENDING', 'CONFIRMED', 'COMPLETED'] },
              startsAt: { lt: todayEnd },
              endsAt: { gt: todayStart },
            },
          })
          .catch(() => 0),
        typeof this.prisma.appointment?.findMany === 'function'
          ? this.prisma.appointment
              .findMany({
                where: {
                  clinicId,
                  roomId: { not: null },
                  status: { in: ['CONFIRMED'] },
                  startsAt: { lte: now },
                  endsAt: { gt: now },
                },
                select: { roomId: true },
              })
              .catch(() => [])
          : Promise.resolve([]),
      ]);
      todayTeamSessionsCount = sessionsCnt;
      pendingRequestsCount = pendingCnt;
      colleagueBlocksTodayCount = colleagueCnt;
      occupiedRoomsNowCount = new Set(
        occNowRows.map((r) => r.roomId).filter(Boolean),
      ).size;
    }

    return {
      hasClinic: true,
      todayTeamSessionsCount,
      activeRoomsCount: activeRooms.length,
      occupiedRoomsNowCount,
      pendingRequestsCount,
      activeMembersCount: activeMembers.length,
      colleagueBlocksTodayCount,
      hasLetterheadLogo: Boolean(letterheadRow?.logoEtag),
      hasPayoutRules: Number(payoutRuleCount || 0) > 0,
      publicBookingEnabled: Boolean(membership.clinic.publicBookingEnabled),
    };
  }

  private async requireOwnerMembership(professionalId: string) {
    const membership = await this.getActiveMembership(professionalId);
    if (!membership || !membership.clinic) {
      throw new ClinicError('Consultório ou sala compartilhada não encontrada.', 404);
    }
    if (!isClinicManagerRole(normalizeClinicRole(membership.role))) {
      throw new ClinicError(
        'Apenas o responsável ou gestor da clínica pode realizar esta ação.',
        403,
        'FORBIDDEN',
      );
    }
    return membership;
  }
}
