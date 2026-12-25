import { PrismaClient } from '@prisma/client';
import { FastifyRequest } from 'fastify';
import { Entitlements, resolveEntitlements } from '../entitlements/entitlements';
import { EntitlementsService } from '../entitlements/entitlements.service';

export const CLINIC_ROLES = ['owner', 'admin', 'psychologist', 'receptionist'] as const;
export type ClinicRole = (typeof CLINIC_ROLES)[number];

export const CLINIC_AUDIT_ENTITY_TYPES = [
  'appointment',
  'booking_request',
  'payment',
  'room',
  'member',
] as const;
export type ClinicAuditEntityType = (typeof CLINIC_AUDIT_ENTITY_TYPES)[number];

export function normalizeClinicRole(raw: unknown): ClinicRole {
  if (typeof raw === 'string' && (CLINIC_ROLES as readonly string[]).includes(raw)) {
    return raw as ClinicRole;
  }
  return 'psychologist';
}

export function isClinicManagerRole(role: ClinicRole | null | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

export type RbacErrorCode = 'CLINICAL_FIREWALL' | 'FORBIDDEN';

export class RbacForbiddenError extends Error {
  readonly statusCode = 403;
  readonly code: RbacErrorCode;

  constructor(
    message = 'Você não tem permissão para realizar esta ação.',
    code: RbacErrorCode = 'FORBIDDEN',
  ) {
    super(message);
    this.name = 'RbacForbiddenError';
    this.code = code;
  }
}

export interface OperationalContext {
  loggedProfessionalId: string;
  clinicId: string | null;
  clinicRole: ClinicRole | null;
  canManageFinance: boolean;
  canManageAllAgendas: boolean;
  entitlements: Entitlements;
  actingProfessionalId: string;
  isActingOnBehalf: boolean;
  isAllClinicScope: boolean;
}

const ALLOWED_AUDIT_METADATA_KEYS = new Set([
  'startsAt',
  'endsAt',
  'roomId',
  'roomName',
  'previousRoomId',
  'modality',
  'status',
  'paymentStatus',
  'paymentMethod',
  'role',
  'canManageFinance',
  'canManageAllAgendas',
  'count',
  'dateIso',
]);

/**
 * Strict allowlist sanitizer ensuring clinic_audit_logs NEVER persist patient PII or clinical content.
 */
export function sanitizeClinicAuditMetadata(
  raw?: Record<string, unknown> | null,
): Record<string, string | number | boolean | null> {
  const safe: Record<string, string | number | boolean | null> = {};
  if (!raw || typeof raw !== 'object') {
    return safe;
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!ALLOWED_AUDIT_METADATA_KEYS.has(key)) continue;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      value === null
    ) {
      safe[key] = typeof value === 'string' ? value.slice(0, 120) : value;
    } else if (value instanceof Date && !Number.isNaN(value.getTime())) {
      safe[key] = value.toISOString();
    }
  }
  return safe;
}

export async function recordClinicAuditLog(
  prisma: PrismaClient,
  input: {
    clinicId: string | null | undefined;
    actorUserId: string | null | undefined;
    targetProfessionalId?: string | null;
    entityType: ClinicAuditEntityType;
    entityId: string;
    action: string;
    metadata?: Record<string, unknown> | null;
  },
): Promise<void> {
  if (!input.clinicId) return;
  const delegate = (
    prisma as unknown as {
      clinicAuditLog?: {
        create?: (args: {
          data: {
            clinicId: string;
            actorUserId: string | null;
            targetProfessionalId: string | null;
            entityType: ClinicAuditEntityType;
            entityId: string;
            action: string;
            metadataJson: Record<string, string | number | boolean | null>;
          };
        }) => Promise<unknown>;
      };
    }
  )?.clinicAuditLog;

  if (typeof delegate?.create !== 'function') return;

  try {
    await delegate.create({
      data: {
        clinicId: input.clinicId,
        actorUserId: input.actorUserId ?? null,
        targetProfessionalId: input.targetProfessionalId ?? null,
        entityType: input.entityType,
        entityId: String(input.entityId).slice(0, 120),
        action: String(input.action).slice(0, 80),
        metadataJson: sanitizeClinicAuditMetadata(input.metadata),
      },
    });
  } catch {
    // Non-blocking audit write so partial mocks or transient telemetry issues never break clinical operations
  }
}

function readRequestedTargetProfessionalId(
  request: FastifyRequest,
  explicit?: string | null,
): string | null {
  if (typeof explicit === 'string' && explicit.trim().length > 0) {
    return explicit.trim();
  }
  const headerVal = request.headers['x-acting-professional-id'];
  if (typeof headerVal === 'string' && headerVal.trim().length > 0) {
    return headerVal.trim();
  }
  const query = request.query as { professionalId?: unknown } | undefined;
  if (typeof query?.professionalId === 'string' && query.professionalId.trim().length > 0) {
    return query.professionalId.trim();
  }
  const body = request.body as { professionalId?: unknown } | undefined;
  if (body && typeof body === 'object' && typeof body.professionalId === 'string' && body.professionalId.trim().length > 0) {
    return body.professionalId.trim();
  }
  return null;
}

export async function getActiveClinicMemberForUser(
  prisma: PrismaClient,
  professionalId: string,
): Promise<{
  id: string;
  clinicId: string;
  professionalId: string;
  role: ClinicRole;
  canManageFinance: boolean;
  canManageAllAgendas: boolean;
  defaultRoomId: string | null;
} | null> {
  const delegate = (
    prisma as unknown as {
      clinicMember?: {
        findFirst?: (args: {
          where: {
            professionalId: string;
            status: string;
            clinic: { isActive: boolean };
          };
          include?: { clinic?: boolean };
        }) => Promise<{
          id: string;
          clinicId: string;
          professionalId: string;
          role: string;
          canManageFinance?: boolean;
          canManageAllAgendas?: boolean;
          defaultRoomId?: string | null;
        } | null>;
      };
    }
  )?.clinicMember;

  if (typeof delegate?.findFirst !== 'function') {
    return null;
  }

  const row = await delegate
    .findFirst({
      where: {
        professionalId,
        status: 'active',
        clinic: { isActive: true },
      },
      include: { clinic: true },
    })
    .catch(() => null);

  if (!row) return null;
  const role = normalizeClinicRole(row.role);
  const manager = isClinicManagerRole(role);
  return {
    id: row.id,
    clinicId: row.clinicId,
    professionalId: row.professionalId,
    role,
    canManageFinance: manager ? true : Boolean(row.canManageFinance),
    canManageAllAgendas: manager ? true : Boolean(row.canManageAllAgendas),
    defaultRoomId: row.defaultRoomId ?? null,
  };
}

/**
 * Resolves the caller's operational context including clinic membership, role, entitlements,
 * and optional delegated actingProfessionalId strictly validated within the SAME active clinic.
 */
export async function resolveOperationalContext(
  prisma: PrismaClient,
  entitlementsService: EntitlementsService | null,
  request: FastifyRequest,
  explicitTargetProfessionalId?: string | null,
): Promise<OperationalContext> {
  const loggedProfessionalId = request.professional!.id;

  const [licenseSnapshot, member] = await Promise.all([
    entitlementsService
      ? entitlementsService.getProfessionalLicenseSnapshot(loggedProfessionalId).catch(() => null)
      : Promise.resolve(null),
    getActiveClinicMemberForUser(prisma, loggedProfessionalId),
  ]);

  const entitlements = licenseSnapshot?.entitlements ?? resolveEntitlements('solo', {});
  const clinicId = member?.clinicId ?? null;
  const clinicRole = member?.role ?? null;
  const canManageFinance = member ? member.canManageFinance : true;
  const canManageAllAgendas = member ? member.canManageAllAgendas : false;

  const rawRequested = readRequestedTargetProfessionalId(request, explicitTargetProfessionalId);
  const isAllClinicScope = rawRequested === 'ALL' && canManageAllAgendas && Boolean(clinicId);
  const requestedTargetId =
    rawRequested && rawRequested !== 'ALL' ? rawRequested : null;

  let actingProfessionalId = loggedProfessionalId;

  if (requestedTargetId && requestedTargetId !== loggedProfessionalId) {
    if (!clinicId || !canManageAllAgendas) {
      throw new RbacForbiddenError(
        'Você não tem permissão para operar na agenda de outro profissional.',
        'FORBIDDEN',
      );
    }

    const targetMember = await (
      prisma as unknown as {
        clinicMember?: {
          findFirst?: (args: {
            where: {
              clinicId: string;
              professionalId: string;
              status: string;
              clinic: { isActive: boolean };
            };
          }) => Promise<{ id: string; role: string } | null>;
        };
      }
    )?.clinicMember?.findFirst?.({
      where: {
        clinicId,
        professionalId: requestedTargetId,
        status: 'active',
        clinic: { isActive: true },
      },
    });

    if (!targetMember || normalizeClinicRole(targetMember.role) === 'receptionist') {
      throw new RbacForbiddenError(
        'Profissional não pertence à sua clínica ativa.',
        'FORBIDDEN',
      );
    }

    actingProfessionalId = requestedTargetId;
  }

  return {
    loggedProfessionalId,
    clinicId,
    clinicRole,
    canManageFinance,
    canManageAllAgendas,
    entitlements,
    actingProfessionalId,
    isActingOnBehalf: actingProfessionalId !== loggedProfessionalId,
    isAllClinicScope,
  };
}

/**
 * HARD CLINICAL FIREWALL (CFP/LGPD):
 * Receptionists NEVER access clinical data. Managers/Owners/Colleagues NEVER access
 * another psychologist's clinical records, evolutions, CFP documents, transcripts,
 * clinical exports, or digitized signature.
 */
export function assertClinicalOwner(
  loggedProfessionalId: string,
  targetProfessionalId: string,
  role: ClinicRole | null | undefined,
): void {
  if (role === 'receptionist' || loggedProfessionalId !== targetProfessionalId) {
    throw new RbacForbiddenError(
      'Acesso restrito ao psicólogo titular do prontuário (Sigilo CFP/LGPD).',
      'CLINICAL_FIREWALL',
    );
  }
}

/**
 * Blocks receptionist unconditionally and returns 403 CLINICAL_FIREWALL when a clinic
 * member (including owner/admin) attempts to access a clinical resource owned by another
 * member of the same clinic. Unrelated solo accounts continue receiving 404 from services.
 */
export async function assertClinicalResourceAccess(
  prisma: PrismaClient,
  ctx: OperationalContext,
  resourceLookup?: {
    kind: 'patient' | 'appointment' | 'evolution' | 'document';
    id: string;
  },
): Promise<void> {
  assertClinicalOwner(ctx.loggedProfessionalId, ctx.actingProfessionalId, ctx.clinicRole);

  if (!ctx.clinicId || !resourceLookup?.id) {
    return;
  }

  let ownerProfessionalId: string | null = null;
  try {
    if (resourceLookup.kind === 'patient') {
      const row = await prisma.patient?.findUnique?.({
        where: { id: resourceLookup.id },
        select: { professionalId: true },
      });
      ownerProfessionalId = row?.professionalId ?? null;
    } else if (resourceLookup.kind === 'appointment') {
      const row = await prisma.appointment?.findUnique?.({
        where: { id: resourceLookup.id },
        select: { professionalId: true },
      });
      ownerProfessionalId = row?.professionalId ?? null;
    } else if (resourceLookup.kind === 'evolution') {
      const row = await prisma.clinicalEvolution?.findUnique?.({
        where: { id: resourceLookup.id },
        select: { professionalId: true },
      });
      ownerProfessionalId = row?.professionalId ?? null;
    } else if (resourceLookup.kind === 'document') {
      const row = await prisma.issuedDocument?.findUnique?.({
        where: { id: resourceLookup.id },
        select: { professionalId: true },
      });
      ownerProfessionalId = row?.professionalId ?? null;
    }
  } catch {
    return;
  }

  if (ownerProfessionalId && ownerProfessionalId !== ctx.loggedProfessionalId) {
    const sameClinicMember = await prisma.clinicMember
      ?.findFirst?.({
        where: {
          clinicId: ctx.clinicId,
          professionalId: ownerProfessionalId,
          status: 'active',
        },
        select: { id: true },
      })
      .catch(() => null);

    if (sameClinicMember) {
      throw new RbacForbiddenError(
        'Acesso restrito ao psicólogo titular do prontuário (Sigilo CFP/LGPD).',
        'CLINICAL_FIREWALL',
      );
    }
  }
}

export function assertFinanceAccess(ctx: OperationalContext): void {
  if (ctx.clinicRole === 'receptionist' && !ctx.canManageFinance) {
    throw new RbacForbiddenError(
      'Acesso ao financeiro não habilitado para esta conta de recepção.',
      'FORBIDDEN',
    );
  }
}

export async function listClinicClinicalMemberIds(
  prisma: PrismaClient,
  clinicId: string,
): Promise<Array<{ professionalId: string; displayName: string }>> {
  const delegate = prisma.clinicMember;
  if (typeof delegate?.findMany !== 'function') return [];
  const rows = await delegate
    .findMany({
      where: {
        clinicId,
        status: 'active',
        role: { in: ['owner', 'admin', 'psychologist'] },
      },
      include: {
        professional: {
          select: {
            id: true,
            name: true,
            displayName: true,
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    })
    .catch(() => []);

  return rows.map((r) => ({
    professionalId: r.professionalId,
    displayName: (r.professional?.displayName || r.professional?.name || 'Profissional').trim(),
  }));
}
