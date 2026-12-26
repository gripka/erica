import { CalendarProviderType, PrismaClient, Professional } from '@prisma/client';
import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { AppEnv } from '../../config/env';
import {
  AuthService,
  SESSION_TTL_SECONDS,
  hashSessionToken,
  maskIpAddress,
  parseDeviceLabel,
} from '../auth/auth.service';
import {
  PLAN_TIER_LABELS,
  PlanTier,
  normalizePlanTier,
  serializeSubscriptionSnapshot,
} from '../entitlements/entitlements';

const scryptAsync = promisify(scryptCb);

export const INVALID_ACCESS_CODE_MESSAGE =
  'Código de convite inválido, expirado ou já utilizado.';

const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const INVITE_RANDOM_LENGTH = 16;
const INVITE_PREFIX = 'VPSI';
const MAX_REJECTION_BYTE = Math.floor(256 / INVITE_ALPHABET.length) * INVITE_ALPHABET.length; // 240

const DEFAULT_WEEKLY_RULES = [1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
  { dayOfWeek, startTime: '08:00', endTime: '12:00', isActive: true },
  { dayOfWeek, startTime: '14:00', endTime: '18:00', isActive: true },
]);

export type AccessCodeStatus = 'ativo' | 'esgotado' | 'expirado' | 'revogado';

export type WaitlistRequestStatus = 'pending' | 'invited' | 'dismissed';

export interface WaitlistRequestDto {
  id: string;
  name: string;
  email: string;
  desiredPlanTier: PlanTier;
  desiredPlanLabel: string;
  note: string | null;
  status: WaitlistRequestStatus;
  createdAt: string;
}

export class AccessCodeError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'AccessCodeError';
  }
}

export function generateAccessInviteCode(): string {
  const chars: string[] = [];
  while (chars.length < INVITE_RANDOM_LENGTH) {
    const buf = randomBytes(INVITE_RANDOM_LENGTH * 2);
    for (let i = 0; i < buf.length && chars.length < INVITE_RANDOM_LENGTH; i += 1) {
      const byte = buf[i]!;
      if (byte < MAX_REJECTION_BYTE) {
        chars.push(INVITE_ALPHABET[byte % INVITE_ALPHABET.length]!);
      }
    }
  }
  const body = chars.join('');
  return `${INVITE_PREFIX}-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

export function normalizeAccessInviteCode(raw: string): string {
  return String(raw ?? '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function hashAccessInviteCode(raw: string): string {
  const normalized = normalizeAccessInviteCode(raw);
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export function buildAccessCodeHint(plainCode: string): string {
  const normalized = normalizeAccessInviteCode(plainCode);
  const body = normalized.startsWith(INVITE_PREFIX)
    ? normalized.slice(INVITE_PREFIX.length)
    : normalized;
  const first4 = body.slice(0, 4) || 'XXXX';
  return `${INVITE_PREFIX}-${first4}-••••`;
}

export function hashClientIp(ip: string | null | undefined, secret?: string): string | null {
  const clean = (ip ?? '').split(',')[0]?.trim() ?? '';
  if (!clean) return null;
  const h = createHash('sha256');
  h.update(`${secret ?? 'vernapsi-ip-salt'}:${clean}`, 'utf8');
  return h.digest('hex').slice(0, 32);
}

export function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'A senha precisa ter pelo menos 8 caracteres.';
  }
  if (password.length > 128) {
    return 'A senha deve ter no máximo 128 caracteres.';
  }
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) {
    return 'A senha precisa conter pelo menos uma letra e um número.';
  }
  return null;
}

export async function hashPasswordScrypt(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export async function verifyPasswordScrypt(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  try {
    const keyBuf = Buffer.from(hexKey, 'hex');
    const derived = (await scryptAsync(password, salt, keyBuf.length)) as Buffer;
    if (derived.length !== keyBuf.length) return false;
    return timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function computeAccessCodeStatus(
  row: {
    revokedAt: Date | null;
    expiresAt: Date | null;
    usedCount: number;
    maxUses: number;
  },
  now: Date = new Date(),
): AccessCodeStatus {
  if (row.revokedAt) return 'revogado';
  if (row.usedCount >= row.maxUses) return 'esgotado';
  if (row.expiresAt && row.expiresAt.getTime() <= now.getTime()) return 'expirado';
  return 'ativo';
}

export interface AccessCodeSummaryDto {
  id: string;
  codeHint: string;
  label: string | null;
  planTier: PlanTier;
  planLabel: string;
  boundEmail: string | null;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  status: AccessCodeStatus;
  redemptions: Array<{
    redeemedEmail: string;
    redeemedAt: string;
    professionalName: string | null;
  }>;
}

interface ConsumedCodeRow {
  id: string;
  code_hint: string;
  plan_tier: string;
  bound_email: string | null;
  max_uses: number;
  used_count: number;
  expires_at: Date | null;
  revoked_at: Date | null;
}

export class AccessCodesService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly env: AppEnv,
    private readonly authService: AuthService,
  ) {}

  private getAppBaseUrl(): string {
    return (this.env.APP_BASE_URL || 'https://vernapsi.com.br').replace(/\/+$/, '');
  }

  private async recordAdminAudit(params: {
    actorId: string;
    action: string;
    targetEmail?: string | null;
    metadata?: Record<string, unknown>;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const delegate = (
      this.prisma as unknown as {
        adminAuditLog?: { create?: (args: unknown) => Promise<unknown> };
      }
    )?.adminAuditLog;
    if (typeof delegate?.create !== 'function') return;
    try {
      await delegate.create({
        data: {
          adminUserId: params.actorId,
          action: params.action,
          targetEmail: params.targetEmail ?? null,
          metadata: params.metadata ?? {},
          ipMasked: maskIpAddress(params.ip),
          userAgentSummary: parseDeviceLabel(params.userAgent),
        },
      });
    } catch {
      // Non-blocking audit telemetry
    }
  }

  private mapCodeSummary(
    row: {
      id: string;
      codeHint: string;
      label: string | null;
      planTier: string;
      boundEmail: string | null;
      maxUses: number;
      usedCount: number;
      expiresAt: Date | null;
      revokedAt: Date | null;
      createdAt: Date;
      redemptions?: Array<{
        redeemedEmail: string;
        redeemedAt: Date;
        professional?: { name?: string | null; displayName?: string | null } | null;
      }>;
    },
    now = new Date(),
  ): AccessCodeSummaryDto {
    const planTier = normalizePlanTier(row.planTier);
    return {
      id: row.id,
      codeHint: row.codeHint,
      label: row.label ?? null,
      planTier,
      planLabel: PLAN_TIER_LABELS[planTier],
      boundEmail: row.boundEmail ?? null,
      maxUses: row.maxUses,
      usedCount: row.usedCount,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      status: computeAccessCodeStatus(row, now),
      redemptions: (row.redemptions ?? []).map((r) => ({
        redeemedEmail: r.redeemedEmail,
        redeemedAt: r.redeemedAt.toISOString(),
        professionalName:
          r.professional?.displayName?.trim() || r.professional?.name?.trim() || null,
      })),
    };
  }

  async listAccessCodes(): Promise<{ codes: AccessCodeSummaryDto[] }> {
    const now = new Date();
    const rows = await this.prisma.accessInviteCode.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        redemptions: {
          orderBy: { redeemedAt: 'desc' },
          take: 20,
          include: {
            professional: {
              select: { name: true, displayName: true },
            },
          },
        },
      },
    });
    return {
      codes: rows.map((row) => this.mapCodeSummary(row, now)),
    };
  }

  async createAccessCode(
    actorId: string,
    input: {
      planTier: PlanTier;
      boundEmail?: string | null;
      maxUses?: number;
      expiresInDays?: number | null;
      label?: string | null;
      waitlistRequestId?: string | null;
    },
    meta?: { ip?: string | null; userAgent?: string | null },
  ): Promise<{
    code: AccessCodeSummaryDto;
    plainCode: string;
    redeemUrl: string;
    waitlistUpdated?: boolean;
  }> {
    const planTier = normalizePlanTier(input.planTier);
    const maxUses = Math.min(100, Math.max(1, Math.trunc(input.maxUses ?? 1)));
    const boundEmail =
      input.boundEmail && input.boundEmail.trim().length > 0
        ? input.boundEmail.trim().toLowerCase()
        : null;
    const label =
      input.label && input.label.trim().length > 0
        ? input.label.trim().slice(0, 120)
        : null;
    const waitlistRequestId =
      input.waitlistRequestId && input.waitlistRequestId.trim().length > 0
        ? input.waitlistRequestId.trim()
        : null;
    const now = new Date();
    const expiresAt =
      typeof input.expiresInDays === 'number' && input.expiresInDays > 0
        ? new Date(now.getTime() + Math.min(365, Math.trunc(input.expiresInDays)) * 86_400_000)
        : null;

    const plainCode = generateAccessInviteCode();
    const codeHash = hashAccessInviteCode(plainCode);
    const codeHint = buildAccessCodeHint(plainCode);

    const runCreate = async (tx: any) => {
      const createdRow = await tx.accessInviteCode.create({
        data: {
          codeHash,
          codeHint,
          label,
          planTier,
          boundEmail,
          maxUses,
          usedCount: 0,
          expiresAt,
          createdById: actorId,
        },
        include: {
          redemptions: {
            include: {
              professional: { select: { name: true, displayName: true } },
            },
          },
        },
      });
      let waitlistUpdated = false;
      if (
        waitlistRequestId &&
        tx.accessWaitlistRequest &&
        typeof tx.accessWaitlistRequest.update === 'function'
      ) {
        try {
          await tx.accessWaitlistRequest.update({
            where: { id: waitlistRequestId },
            data: { status: 'invited' },
          });
          waitlistUpdated = true;
        } catch {
          waitlistUpdated = false;
        }
      }
      return { createdRow, waitlistUpdated };
    };

    const { createdRow: created, waitlistUpdated } =
      waitlistRequestId &&
      typeof (this.prisma as unknown as { $transaction?: unknown }).$transaction ===
        'function'
        ? await (this.prisma as any).$transaction(runCreate)
        : await runCreate(this.prisma);

    await this.recordAdminAudit({
      actorId,
      action: 'create_access_code',
      targetEmail: boundEmail,
      metadata: {
        codeHint,
        planTier,
        maxUses,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        ...(waitlistRequestId ? { waitlistRequestId, waitlistUpdated } : {}),
      },
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    });

    const redeemUrl = `${this.getAppBaseUrl()}/acesso?codigo=${encodeURIComponent(plainCode)}`;
    return {
      code: this.mapCodeSummary(created, now),
      plainCode,
      redeemUrl,
      ...(waitlistRequestId ? { waitlistUpdated } : {}),
    };
  }

  async revokeAccessCode(
    actorId: string,
    id: string,
    meta?: { ip?: string | null; userAgent?: string | null },
  ): Promise<{ ok: true; code: AccessCodeSummaryDto }> {
    const existing = await this.prisma.accessInviteCode.findUnique({
      where: { id },
      include: {
        redemptions: {
          include: {
            professional: { select: { name: true, displayName: true } },
          },
        },
      },
    });
    if (!existing) {
      throw new AccessCodeError('Código de convite não encontrado.', 404);
    }

    const now = new Date();
    const updated = existing.revokedAt
      ? existing
      : await this.prisma.accessInviteCode.update({
          where: { id },
          data: { revokedAt: now },
          include: {
            redemptions: {
              include: {
                professional: { select: { name: true, displayName: true } },
              },
            },
          },
        });

    if (!existing.revokedAt) {
      await this.recordAdminAudit({
        actorId,
        action: 'revoke_access_code',
        targetEmail: existing.boundEmail,
        metadata: { codeHint: existing.codeHint, id: existing.id },
        ip: meta?.ip,
        userAgent: meta?.userAgent,
      });
    }

    return {
      ok: true,
      code: this.mapCodeSummary(updated, now),
    };
  }

  /**
   * Anti-enumeration: ANY failure (missing, expired, revoked, exhausted) returns the exact
   * same HTTP 400 message and never leaks bound_email, internal label, or used_count.
   */
  async validateAccessCode(
    rawCode: string,
    now = new Date(),
  ): Promise<{
    valid: true;
    planTier: PlanTier;
    planLabel: string;
    requiresSpecificEmail: boolean;
  }> {
    const normalized = normalizeAccessInviteCode(rawCode);
    if (normalized.length < 8) {
      throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
    }

    const codeHash = hashAccessInviteCode(normalized);
    const row = await this.prisma.accessInviteCode.findUnique({
      where: { codeHash },
      select: {
        planTier: true,
        boundEmail: true,
        maxUses: true,
        usedCount: true,
        expiresAt: true,
        revokedAt: true,
      },
    });

    if (
      !row ||
      row.revokedAt !== null ||
      row.usedCount >= row.maxUses ||
      (row.expiresAt && row.expiresAt.getTime() <= now.getTime())
    ) {
      throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
    }

    const planTier = normalizePlanTier(row.planTier);
    return {
      valid: true,
      planTier,
      planLabel: PLAN_TIER_LABELS[planTier],
      requiresSpecificEmail: Boolean(row.boundEmail && row.boundEmail.trim().length > 0),
    };
  }

  private async applySubscriptionPlan(
    tx: PrismaClient,
    params: {
      professionalId: string;
      planTier: PlanTier;
      codeHint: string;
    },
  ): Promise<void> {
    const subDelegate = (
      tx as unknown as {
        subscription?: {
          findUnique?: (args: unknown) => Promise<Record<string, unknown> | null>;
          create?: (args: unknown) => Promise<Record<string, unknown>>;
          update?: (args: unknown) => Promise<Record<string, unknown>>;
        };
      }
    )?.subscription;
    if (!subDelegate || typeof subDelegate.findUnique !== 'function') {
      return;
    }

    const existing = await subDelegate.findUnique({
      where: { professionalId: params.professionalId },
    });

    const reason = `Resgate de código de convite (${params.codeHint})`;
    let subId: string | null = null;
    let beforeJson: Record<string, unknown> = {};
    let afterJson: Record<string, unknown> = {};

    if (existing && typeof subDelegate.update === 'function') {
      beforeJson = serializeSubscriptionSnapshot(existing);
      const updated = await subDelegate.update({
        where: { id: existing.id },
        data: {
          planTier: params.planTier,
          status: 'active',
          billingSource: 'manual',
          graceUntil: null,
        },
      });
      subId = String(updated.id ?? existing.id ?? '');
      afterJson = serializeSubscriptionSnapshot(updated);
    } else if (typeof subDelegate.create === 'function') {
      const created = await subDelegate.create({
        data: {
          professionalId: params.professionalId,
          planTier: params.planTier,
          status: 'active',
          billingSource: 'manual',
          entitlementOverrides: {},
        },
      });
      subId = String(created.id ?? '');
      beforeJson = {};
      afterJson = serializeSubscriptionSnapshot(created);
    }

    const auditDelegate = (
      tx as unknown as {
        subscriptionAuditLog?: { create?: (args: unknown) => Promise<unknown> };
      }
    )?.subscriptionAuditLog;
    if (subId && typeof auditDelegate?.create === 'function') {
      await auditDelegate.create({
        data: {
          subscriptionId: subId,
          actorSource: 'system',
          actorUserId: params.professionalId,
          reason,
          beforeJson,
          afterJson,
        },
      });
    }
  }

  async redeemAccessCode(input: {
    code: string;
    ip?: string | null;
    userAgent?: string | null;
    authenticatedProfessional?: Professional | null;
    registration?: {
      name: string;
      email: string;
      password: string;
      crp?: string | null;
    } | null;
    now?: Date;
  }): Promise<{
    mode: 'authenticated' | 'registered';
    professional: {
      id: string;
      name: string;
      email: string | null;
      accountStatus: string;
    };
    planTier: PlanTier;
    planLabel: string;
    sessionToken: string | null;
  }> {
    const normalized = normalizeAccessInviteCode(input.code);
    if (normalized.length < 8) {
      throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
    }

    const codeHash = hashAccessInviteCode(normalized);
    const now = input.now ?? new Date();
    const ipHash = hashClientIp(input.ip, this.env.SESSION_SECRET);

    if (input.authenticatedProfessional) {
      const authProf = input.authenticatedProfessional;
      if (authProf.accountStatus === 'suspended' || !authProf.isActive) {
        throw new AccessCodeError(
          'Sua conta está suspensa. Entre em contato com o suporte.',
          403,
          'ACCOUNT_SUSPENDED',
        );
      }

      const result = await this.prisma.$transaction(async (rawTx) => {
        const tx = rawTx as PrismaClient & {
          $queryRaw: <T = unknown>(
            strings: TemplateStringsArray,
            ...values: unknown[]
          ) => Promise<T>;
        };
        const rows = await tx.$queryRaw<ConsumedCodeRow[]>`
          UPDATE access_invite_codes
          SET used_count = used_count + 1
          WHERE code_hash = ${codeHash}
            AND revoked_at IS NULL
            AND (expires_at IS NULL OR expires_at > ${now})
            AND used_count < max_uses
          RETURNING id, code_hint, plan_tier, bound_email, max_uses, used_count, expires_at, revoked_at
        `;
        const consumed = Array.isArray(rows) ? rows[0] : null;
        if (!consumed) {
          throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
        }

        const userEmail = (authProf.email ?? '').trim().toLowerCase();
        if (consumed.bound_email && consumed.bound_email.trim().toLowerCase() !== userEmail) {
          throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
        }

        const alreadyRedeemed = await tx.accessInviteRedemption.findUnique({
          where: {
            inviteCodeId_professionalId: {
              inviteCodeId: consumed.id,
              professionalId: authProf.id,
            },
          },
          select: { id: true },
        });
        if (alreadyRedeemed) {
          throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
        }

        const planTier = normalizePlanTier(consumed.plan_tier);
        const updatedProf =
          authProf.accountStatus !== 'active'
            ? await tx.professional.update({
                where: { id: authProf.id },
                data: {
                  accountStatus: 'active',
                  approvedAt: authProf.approvedAt ?? now,
                },
              })
            : authProf;

        await this.applySubscriptionPlan(tx, {
          professionalId: updatedProf.id,
          planTier,
          codeHint: consumed.code_hint,
        });

        await tx.accessInviteRedemption.create({
          data: {
            inviteCodeId: consumed.id,
            professionalId: updatedProf.id,
            redeemedEmail: userEmail || `${updatedProf.id}@local`,
            ipHash,
          },
        });

        return {
          mode: 'authenticated' as const,
          professional: {
            id: updatedProf.id,
            name: updatedProf.name,
            email: updatedProf.email ?? null,
            accountStatus: updatedProf.accountStatus,
          },
          planTier,
          planLabel: PLAN_TIER_LABELS[planTier],
          sessionToken: null,
        };
      });

      return result;
    }

    // Flow B: New account registration with invite code
    const reg = input.registration;
    if (!reg) {
      throw new AccessCodeError(
        'Informe os dados de cadastro ou entre na sua conta para ativar o convite.',
        400,
      );
    }
    const cleanName = reg.name.trim();
    const cleanEmail = reg.email.trim().toLowerCase();
    const cleanCrp = reg.crp && reg.crp.trim().length > 0 ? reg.crp.trim().slice(0, 40) : null;
    if (cleanName.length < 2 || cleanName.length > 120) {
      throw new AccessCodeError('Informe seu nome completo.', 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AccessCodeError('Informe um e-mail válido.', 400);
    }
    const pwdErr = validateStrongPassword(reg.password);
    if (pwdErr) {
      throw new AccessCodeError(pwdErr, 400);
    }

    const passwordHash = await hashPasswordScrypt(reg.password);
    const slug = await this.authService.generateUniqueSlug(
      cleanName || cleanEmail.split('@')[0] || 'psicologo',
    );
    const rawSessionToken = randomBytes(32).toString('base64url');

    const result = await this.prisma.$transaction(async (rawTx) => {
      const tx = rawTx as PrismaClient & {
        $queryRaw: <T = unknown>(
          strings: TemplateStringsArray,
          ...values: unknown[]
        ) => Promise<T>;
      };
      const rows = await tx.$queryRaw<ConsumedCodeRow[]>`
        UPDATE access_invite_codes
        SET used_count = used_count + 1
        WHERE code_hash = ${codeHash}
          AND revoked_at IS NULL
          AND (expires_at IS NULL OR expires_at > ${now})
          AND used_count < max_uses
        RETURNING id, code_hint, plan_tier, bound_email, max_uses, used_count, expires_at, revoked_at
      `;
      const consumed = Array.isArray(rows) ? rows[0] : null;
      if (!consumed) {
        throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
      }

      if (consumed.bound_email && consumed.bound_email.trim().toLowerCase() !== cleanEmail) {
        throw new AccessCodeError(INVALID_ACCESS_CODE_MESSAGE, 400, 'INVALID_CODE');
      }

      const existingProf = await tx.professional.findFirst({
        where: { email: cleanEmail },
        select: { id: true },
      });
      if (existingProf) {
        throw new AccessCodeError(
          'Já existe uma conta cadastrada com este e-mail. Entre na sua conta para ativar o convite.',
          409,
          'EMAIL_EXISTS',
        );
      }

      const planTier = normalizePlanTier(consumed.plan_tier);
      const createdProf = await tx.professional.create({
        data: {
          name: cleanName,
          displayName: cleanName.slice(0, 120),
          slug,
          email: cleanEmail,
          crp: cleanCrp,
          avatarMode: 'initials',
          avatarVersion: 0,
          profileCustomized: false,
          timezone: 'America/Sao_Paulo',
          sessionDurationMinutes: 50,
          bufferMinutes: 10,
          minAdvanceHours: 2,
          isBookingOpen: true,
          bookingWindowDays: 30,
          calendarProvider: CalendarProviderType.LOCAL,
          googleCalendarConnected: false,
          autoCreateGoogleMeet: false,
          role: 'professional',
          accountStatus: 'active',
          approvedAt: now,
          isActive: true,
        },
      });

      await tx.professionalCredential.create({
        data: {
          professionalId: createdProf.id,
          passwordHash,
        },
      });

      if (typeof tx.availabilityRule?.createMany === 'function') {
        await tx.availabilityRule.createMany({
          data: DEFAULT_WEEKLY_RULES.map((rule) => ({
            professionalId: createdProf.id,
            ...rule,
          })),
        });
      }

      await this.applySubscriptionPlan(tx, {
        professionalId: createdProf.id,
        planTier,
        codeHint: consumed.code_hint,
      });

      await tx.accessInviteRedemption.create({
        data: {
          inviteCodeId: consumed.id,
          professionalId: createdProf.id,
          redeemedEmail: cleanEmail,
          ipHash,
        },
      });

      await tx.session.create({
        data: {
          professionalId: createdProf.id,
          tokenHash: hashSessionToken(rawSessionToken),
          deviceLabel: parseDeviceLabel(input.userAgent),
          ipMasked: maskIpAddress(input.ip),
          lastSeenAt: now,
          expiresAt: new Date(now.getTime() + SESSION_TTL_SECONDS * 1000),
        },
      });

      return {
        mode: 'registered' as const,
        professional: {
          id: createdProf.id,
          name: createdProf.name,
          email: createdProf.email ?? null,
          accountStatus: createdProf.accountStatus,
        },
        planTier,
        planLabel: PLAN_TIER_LABELS[planTier],
        sessionToken: rawSessionToken,
      };
    });

    return result;
  }

  async loginWithPassword(
    emailRaw: string,
    password: string,
    meta?: { ip?: string | null; userAgent?: string | null; now?: Date },
  ): Promise<{ professional: Professional; sessionToken: string }> {
    const cleanEmail = emailRaw.trim().toLowerCase();
    const invalidMsg = 'E-mail ou senha inválidos.';
    if (!cleanEmail || !password) {
      throw new AccessCodeError(invalidMsg, 401, 'INVALID_CREDENTIALS');
    }

    const prof = await this.prisma.professional.findUnique({
      where: { email: cleanEmail },
      include: { credential: true },
    });

    if (!prof || !prof.isActive || !prof.credential?.passwordHash) {
      // Constant-time work to reduce timing side-channel
      await verifyPasswordScrypt(password, 'scrypt:00000000000000000000000000000000:00');
      throw new AccessCodeError(invalidMsg, 401, 'INVALID_CREDENTIALS');
    }

    const ok = await verifyPasswordScrypt(password, prof.credential.passwordHash);
    if (!ok) {
      throw new AccessCodeError(invalidMsg, 401, 'INVALID_CREDENTIALS');
    }

    if (prof.accountStatus === 'suspended') {
      throw new AccessCodeError(
        'Sua conta está suspensa. Entre em contato com o suporte.',
        403,
        'ACCOUNT_SUSPENDED',
      );
    }

    const now = meta?.now ?? new Date();
    const rawSessionToken = randomBytes(32).toString('base64url');
    await this.prisma.session.create({
      data: {
        professionalId: prof.id,
        tokenHash: hashSessionToken(rawSessionToken),
        deviceLabel: parseDeviceLabel(meta?.userAgent),
        ipMasked: maskIpAddress(meta?.ip),
        lastSeenAt: now,
        expiresAt: new Date(now.getTime() + SESSION_TTL_SECONDS * 1000),
      },
    });

    return { professional: prof, sessionToken: rawSessionToken };
  }

  private mapWaitlistRow(row: {
    id: string;
    name: string;
    email: string;
    desiredPlanTier: string;
    note: string | null;
    status: string;
    createdAt: Date | string;
  }): WaitlistRequestDto {
    const desiredPlanTier = normalizePlanTier(row.desiredPlanTier);
    const status: WaitlistRequestStatus =
      row.status === 'invited' || row.status === 'dismissed' ? row.status : 'pending';
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      desiredPlanTier,
      desiredPlanLabel: PLAN_TIER_LABELS[desiredPlanTier],
      note: row.note ?? null,
      status,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    };
  }

  async createWaitlistRequest(input: {
    name: string;
    email: string;
    desiredPlanTier?: PlanTier;
    note?: string | null;
  }): Promise<WaitlistRequestDto> {
    const cleanName = input.name.trim().slice(0, 120);
    const cleanEmail = input.email.trim().toLowerCase().slice(0, 160);
    const desiredPlanTier = normalizePlanTier(input.desiredPlanTier ?? 'solo');
    const cleanNote =
      input.note && input.note.trim().length > 0 ? input.note.trim().slice(0, 400) : null;

    if (cleanName.length < 2) {
      throw new AccessCodeError('Informe seu nome.', 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AccessCodeError('Informe um e-mail válido.', 400);
    }

    const row = await this.prisma.accessWaitlistRequest.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        desiredPlanTier,
        note: cleanNote,
        status: 'pending',
      },
    });
    return this.mapWaitlistRow(row);
  }

  async listWaitlistRequests(
    statusFilter?: 'all' | WaitlistRequestStatus,
  ): Promise<{ requests: WaitlistRequestDto[] }> {
    const delegate = (
      this.prisma as unknown as {
        accessWaitlistRequest?: { findMany?: (args: unknown) => Promise<Array<any>> };
      }
    )?.accessWaitlistRequest;
    if (!delegate || typeof delegate.findMany !== 'function') {
      return { requests: [] };
    }

    const where =
      statusFilter && statusFilter !== 'all' ? { status: statusFilter } : undefined;
    const rows = await delegate.findMany({
      ...(where ? { where } : {}),
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return {
      requests: rows.map((row) => this.mapWaitlistRow(row)),
    };
  }

  async updateWaitlistStatus(
    actorId: string,
    id: string,
    status: WaitlistRequestStatus,
    meta?: { ip?: string | null; userAgent?: string | null },
  ): Promise<{ request: WaitlistRequestDto }> {
    const existing = await this.prisma.accessWaitlistRequest.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new AccessCodeError('Pedido de acesso não encontrado.', 404);
    }
    const updated = await this.prisma.accessWaitlistRequest.update({
      where: { id },
      data: { status },
    });
    await this.recordAdminAudit({
      actorId,
      action: 'update_waitlist_status',
      targetEmail: updated.email,
      metadata: { waitlistId: updated.id, previousStatus: existing.status, status },
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    });
    return { request: this.mapWaitlistRow(updated) };
  }
}
