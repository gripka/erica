import { CalendarProviderType, PrismaClient, Professional } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { AppEnv } from '../../config/env';
import {
  resolveGoogleRedirectUri,
  sanitizePanelReturnPath,
} from '../../config/public-url';
import {
  encryptSecret,
  generateRandomState,
  signToken,
  verifySignedToken,
} from '../../lib/crypto';
import { ensureProfessionalSubscription } from '../entitlements/entitlements.service';
import {
  GoogleApisOAuthClient,
  GoogleOAuthClient,
} from './google-oauth.client';

export const SESSION_COOKIE_NAME = 'agenda_session';
export const OAUTH_STATE_COOKIE_NAME = 'agenda_oauth_state';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const SESSION_IDLE_TTL_SECONDS = 24 * 60 * 60;
export const SESSION_LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;
export const STATE_TTL_SECONDS = 10 * 60;

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function parseDeviceLabel(userAgent?: string | null): string {
  const ua = (userAgent ?? '').trim();
  if (!ua) {
    return 'Navegador desconhecido';
  }

  let browser = 'Navegador';
  if (/Edg\//i.test(ua) || /Edge\//i.test(ua)) {
    browser = 'Edge';
  } else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/Firefox\/|FxiOS\//i.test(ua)) {
    browser = 'Firefox';
  } else if (/Chrome\/|CriOS\//i.test(ua)) {
    browser = 'Chrome';
  } else if (/Safari\//i.test(ua)) {
    browser = 'Safari';
  }

  let os: string | null = null;
  if (/iPhone/i.test(ua)) {
    os = 'iPhone';
  } else if (/iPad/i.test(ua)) {
    os = 'iPad';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = 'macOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  if (browser === 'Navegador' && !os) {
    return 'Navegador desconhecido';
  }
  const label = os ? `${browser} no ${os}` : browser;
  return label.slice(0, 120);
}

export function maskIpAddress(rawIp?: string | null): string {
  const firstHop = (rawIp ?? '').split(',')[0]?.trim() ?? '';
  if (!firstHop) {
    return 'IP indisponível';
  }

  const stripped = firstHop.startsWith('::ffff:')
    ? firstHop.slice('::ffff:'.length)
    : firstHop;

  const ipv4Match = stripped.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    return `${ipv4Match[1]}.${ipv4Match[2]}.x.x`;
  }

  if (stripped.includes(':')) {
    if (stripped === '::1') {
      return '::1 (local)';
    }
    const groups = stripped.split(':').filter((part) => part.length > 0);
    if (groups.length >= 2) {
      return `${groups[0]}:${groups[1]}:xxxx:xxxx`;
    }
    if (groups.length === 1) {
      return `${groups[0]}:xxxx:xxxx`;
    }
  }

  return 'IP mascarado';
}

const DEFAULT_WEEKLY_RULES = [1, 2, 3, 4, 5].flatMap((dayOfWeek) => [
  { dayOfWeek, startTime: '08:00', endTime: '12:00', isActive: true },
  { dayOfWeek, startTime: '14:00', endTime: '18:00', isActive: true },
]);

export class AuthError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

export function slugifyName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);

  return normalized.length >= 3 ? normalized : 'psicologo';
}

export class AuthService {
  private readonly oauthClient: GoogleOAuthClient | null;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly env: AppEnv,
    injectedOAuthClient?: GoogleOAuthClient,
  ) {
    if (injectedOAuthClient) {
      this.oauthClient = injectedOAuthClient;
    } else if (env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET) {
      this.oauthClient = new GoogleApisOAuthClient({
        clientId: env.GOOGLE_OAUTH_CLIENT_ID,
        clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        redirectUri: resolveGoogleRedirectUri(env),
      });
    } else {
      this.oauthClient = null;
    }
  }

  isOAuthConfigured(): boolean {
    return Boolean(
      this.oauthClient &&
        this.env.SESSION_SECRET &&
        this.env.TOKEN_ENCRYPTION_KEY,
    );
  }

  private getSessionSecret(): string {
    if (!this.env.SESSION_SECRET) {
      throw new AuthError('SESSION_SECRET não configurado.', 500);
    }
    return this.env.SESSION_SECRET;
  }

  private getEncryptionKey(): string {
    if (!this.env.TOKEN_ENCRYPTION_KEY) {
      throw new AuthError('TOKEN_ENCRYPTION_KEY não configurada.', 500);
    }
    return this.env.TOKEN_ENCRYPTION_KEY;
  }

  startGoogleLogin(returnTo?: string): { authUrl: string; stateCookieValue: string } {
    if (!this.oauthClient || !this.env.SESSION_SECRET || !this.env.TOKEN_ENCRYPTION_KEY) {
      throw new AuthError('Login com Google não configurado neste servidor.', 503);
    }

    const state = generateRandomState();
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    const safeReturnTo = sanitizePanelReturnPath(returnTo);
    const stateCookieValue = signToken(
      {
        state,
        codeVerifier,
        returnTo: safeReturnTo,
        exp: Date.now() + STATE_TTL_SECONDS * 1000,
      },
      this.getSessionSecret(),
    );

    const authUrl = this.oauthClient.generateAuthUrl(state, {
      codeChallenge,
      codeChallengeMethod: 'S256',
    });
    return { authUrl, stateCookieValue };
  }

  async generateUniqueSlug(baseName: string): Promise<string> {
    const base = slugifyName(baseName);
    let candidate = base;
    let suffix = 2;

    for (let attempt = 0; attempt < 100; attempt += 1) {
      const existing = await this.prisma.professional.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return `${base}-${Date.now().toString(36)}`;
  }

  private hasSessionStore(): boolean {
    const delegate = (
      this.prisma as unknown as {
        session?: { findUnique?: unknown; create?: unknown; updateMany?: unknown };
      }
    ).session;
    return Boolean(
      delegate &&
        typeof delegate.findUnique === 'function' &&
        typeof delegate.create === 'function',
    );
  }

  private async isManualApprovalRequired(): Promise<boolean> {
    const delegate = (
      this.prisma as unknown as {
        platformSetting?: {
          findUnique?: (args: {
            where: { key: string };
            select: { boolValue: true };
          }) => Promise<{ boolValue: boolean } | null>;
        };
      }
    ).platformSetting;
    if (!delegate || typeof delegate.findUnique !== 'function') {
      return false;
    }
    const row = await delegate.findUnique({
      where: { key: 'require_manual_approval' },
      select: { boolValue: true },
    });
    return row?.boolValue === true;
  }

  private async shouldBootstrapFirstAdmin(normalizedEmail: string): Promise<boolean> {
    const bootstrapEmail = this.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
    if (!bootstrapEmail || normalizedEmail !== bootstrapEmail) {
      return false;
    }
    if (typeof this.prisma.professional?.count !== 'function') {
      return false;
    }
    const adminCount = await this.prisma.professional.count({
      where: { role: 'admin' },
    });
    return adminCount === 0;
  }

  private async recordBootstrapAdminAudit(params: {
    professionalId: string;
    email: string;
    ip?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const delegate = (
      this.prisma as unknown as {
        adminAuditLog?: { create?: (args: Record<string, unknown>) => Promise<unknown> };
      }
    ).adminAuditLog;
    if (!delegate || typeof delegate.create !== 'function') {
      return;
    }
    await delegate.create({
      data: {
        adminUserId: params.professionalId,
        action: 'grant_admin',
        targetProfessionalId: params.professionalId,
        targetEmail: params.email,
        metadata: { via: 'env_bootstrap' },
        ipMasked: maskIpAddress(params.ip),
        userAgentSummary: parseDeviceLabel(params.userAgent),
      },
    });
  }

  async handleGoogleCallback(params: {
    code: string;
    state: string;
    stateCookieValue?: string;
    userAgent?: string | null;
    ip?: string | null;
    now?: Date;
  }): Promise<{ professional: Professional; sessionToken: string; returnTo: string }> {
    if (!this.oauthClient || !this.env.SESSION_SECRET || !this.env.TOKEN_ENCRYPTION_KEY) {
      throw new AuthError('Login com Google não configurado neste servidor.', 503);
    }

    const sessionSecret = this.getSessionSecret();
    const encryptionKey = this.getEncryptionKey();

    if (!params.stateCookieValue) {
      throw new AuthError('Estado OAuth ausente. Tente entrar novamente.', 400);
    }

    const verifiedState = verifySignedToken<{
      state?: string;
      codeVerifier?: string;
      returnTo?: string;
    }>(params.stateCookieValue, sessionSecret);
    if (
      !verifiedState ||
      verifiedState.state !== params.state ||
      typeof verifiedState.codeVerifier !== 'string' ||
      verifiedState.codeVerifier.length < 16
    ) {
      throw new AuthError('Validação anti-CSRF (state) inválida ou expirada.', 400);
    }
    const returnTo = sanitizePanelReturnPath(verifiedState.returnTo);

    const exchange = await this.oauthClient.exchangeCode(params.code, {
      codeVerifier: verifiedState.codeVerifier,
    });
    if (exchange.user.emailVerified !== true) {
      throw new AuthError(
        'A conta Google precisa ter um e-mail verificado para acessar.',
        403,
      );
    }
    const normalizedEmail = exchange.user.email.trim().toLowerCase();

    const accessTokenEnc = encryptSecret(exchange.accessToken, encryptionKey);
    const refreshTokenEnc =
      exchange.refreshToken && exchange.refreshToken.trim().length > 0
        ? encryptSecret(exchange.refreshToken.trim(), encryptionKey)
        : undefined;

    const existing = await this.prisma.professional.findFirst({
      where: {
        OR: [{ googleSub: exchange.user.sub }, { email: normalizedEmail }],
      },
    });

    if (existing && !existing.isActive) {
      throw new AuthError('Esta conta de profissional está desativada.', 403);
    }

    const now = params.now ?? new Date();
    let professional: Professional;

    if (existing) {
      const promoteViaBootstrap =
        existing.role !== 'admin' &&
        (await this.shouldBootstrapFirstAdmin(normalizedEmail));

      const existingAvatarMode =
        (existing.avatarMode as string | undefined) ??
        (existing.avatarUrl ? 'google' : 'initials');
      const shouldRefreshGoogleAvatar = existingAvatarMode === 'google';

      professional = await this.prisma.professional.update({
        where: { id: existing.id },
        data: {
          googleSub: exchange.user.sub,
          email: normalizedEmail,
          // Never overwrite customized display_name or avatar_mode on OAuth re-login;
          // only refresh the backup Google avatar URL when avatar_mode is 'google'.
          ...(shouldRefreshGoogleAvatar
            ? { avatarUrl: exchange.user.avatarUrl ?? existing.avatarUrl }
            : {}),
          googleAccessTokenEnc: accessTokenEnc,
          // Preserve previously saved refresh token if Google did not return a new one
          ...(refreshTokenEnc !== undefined
            ? { googleRefreshTokenEnc: refreshTokenEnc }
            : {}),
          googleTokenExpiresAt: exchange.expiresAt,
          googleCalendarConnected: true,
          googleNeedsReconnect: false,
          googleLastSyncError: null,
          calendarProvider: CalendarProviderType.GOOGLE,
          googleCalendarId: existing.googleCalendarId ?? 'primary',
          ...(promoteViaBootstrap
            ? {
                role: 'admin',
                accountStatus: 'active',
                approvedAt: existing.approvedAt ?? now,
              }
            : {}),
        },
      });

      if (promoteViaBootstrap) {
        await this.recordBootstrapAdminAudit({
          professionalId: professional.id,
          email: normalizedEmail,
          ip: params.ip,
          userAgent: params.userAgent,
        });
      }
    } else {
      const promoteViaBootstrap = await this.shouldBootstrapFirstAdmin(normalizedEmail);
      const manualApproval = promoteViaBootstrap
        ? false
        : await this.isManualApprovalRequired();
      const slug = await this.generateUniqueSlug(
        exchange.user.name || normalizedEmail.split('@')[0] || 'psicologo',
      );
      const initialGoogleAvatar = exchange.user.avatarUrl ?? null;
      professional = await this.prisma.professional.create({
        data: {
          name: exchange.user.name,
          displayName: exchange.user.name.slice(0, 120),
          slug,
          email: normalizedEmail,
          googleSub: exchange.user.sub,
          avatarUrl: initialGoogleAvatar,
          avatarMode: initialGoogleAvatar ? 'google' : 'initials',
          avatarVersion: 0,
          profileCustomized: false,
          timezone: 'America/Sao_Paulo',
          sessionDurationMinutes: 50,
          bufferMinutes: 10,
          minAdvanceHours: 2,
          isBookingOpen: true,
          bookingWindowDays: 30,
          calendarProvider: CalendarProviderType.GOOGLE,
          googleCalendarId: 'primary',
          googleAccessTokenEnc: accessTokenEnc,
          googleRefreshTokenEnc: refreshTokenEnc ?? null,
          googleTokenExpiresAt: exchange.expiresAt,
          googleCalendarConnected: true,
          autoCreateGoogleMeet: false,
          role: promoteViaBootstrap ? 'admin' : 'professional',
          accountStatus: manualApproval ? 'pending_approval' : 'active',
          approvedAt: manualApproval ? null : now,
          isActive: true,
        },
      });

      await ensureProfessionalSubscription(this.prisma, professional.id);

      if (promoteViaBootstrap) {
        await this.recordBootstrapAdminAudit({
          professionalId: professional.id,
          email: normalizedEmail,
          ip: params.ip,
          userAgent: params.userAgent,
        });
      }
    }

    const rulesCount = await this.prisma.availabilityRule.count({
      where: { professionalId: professional.id },
    });
    if (rulesCount === 0) {
      await this.prisma.availabilityRule.createMany({
        data: DEFAULT_WEEKLY_RULES.map((rule) => ({
          professionalId: professional.id,
          ...rule,
        })),
      });
    }

    if (this.hasSessionStore()) {
      const now = params.now ?? new Date();
      const rawSessionToken = randomBytes(32).toString('base64url');
      await this.prisma.session.create({
        data: {
          professionalId: professional.id,
          tokenHash: hashSessionToken(rawSessionToken),
          deviceLabel: parseDeviceLabel(params.userAgent),
          ipMasked: maskIpAddress(params.ip),
          lastSeenAt: now,
          expiresAt: new Date(now.getTime() + SESSION_TTL_SECONDS * 1000),
        },
      });
      return { professional, sessionToken: rawSessionToken, returnTo };
    }

    if (this.env.NODE_ENV !== 'test') {
      throw new AuthError('Armazenamento de sessões indisponível.', 500);
    }

    const sessionToken = signToken(
      {
        pid: professional.id,
        exp: Date.now() + SESSION_TTL_SECONDS * 1000,
      },
      sessionSecret,
    );

    return { professional, sessionToken, returnTo };
  }

  async getAuthenticatedSession(
    sessionToken?: string,
    now = new Date(),
  ): Promise<{ professional: Professional; sessionId: string | null } | null> {
    if (!sessionToken) {
      return null;
    }

    if (this.hasSessionStore()) {
      const tokenHash = hashSessionToken(sessionToken);
      const session = await this.prisma.session.findUnique({
        where: { tokenHash },
        include: { professional: true },
      });

      if (!session || !session.professional || !session.professional.isActive) {
        return null;
      }
      if (session.revokedAt !== null) {
        return null;
      }
      if (session.expiresAt.getTime() <= now.getTime()) {
        return null;
      }
      if (
        now.getTime() - session.lastSeenAt.getTime() >
        SESSION_IDLE_TTL_SECONDS * 1000
      ) {
        return null;
      }

      if (
        now.getTime() - session.lastSeenAt.getTime() >=
          SESSION_LAST_SEEN_THROTTLE_MS &&
        typeof this.prisma.session.updateMany === 'function'
      ) {
        await this.prisma.session.updateMany({
          where: {
            id: session.id,
            professionalId: session.professionalId,
            revokedAt: null,
          },
          data: { lastSeenAt: now },
        });
      }

      return { professional: session.professional, sessionId: session.id };
    }

    if (this.env.NODE_ENV !== 'test' || !this.env.SESSION_SECRET) {
      return null;
    }

    const payload = verifySignedToken<{ pid?: string }>(
      sessionToken,
      this.env.SESSION_SECRET,
    );
    if (!payload?.pid) {
      return null;
    }

    const professional = await this.prisma.professional.findFirst({
      where: {
        id: payload.pid,
        isActive: true,
      },
    });
    if (!professional) {
      return null;
    }

    return { professional, sessionId: null };
  }

  async getAuthenticatedProfessional(
    sessionToken?: string,
    now = new Date(),
  ): Promise<Professional | null> {
    const resolved = await this.getAuthenticatedSession(sessionToken, now);
    return resolved?.professional ?? null;
  }

  async revokeSessionByToken(
    sessionToken?: string,
    now = new Date(),
  ): Promise<void> {
    if (
      !sessionToken ||
      !this.hasSessionStore() ||
      typeof this.prisma.session.updateMany !== 'function'
    ) {
      return;
    }

    await this.prisma.session.updateMany({
      where: {
        tokenHash: hashSessionToken(sessionToken),
        revokedAt: null,
      },
      data: { revokedAt: now },
    });
  }

  async listActiveSessions(
    professionalId: string,
    currentSessionId: string | null,
    now = new Date(),
  ) {
    if (!this.hasSessionStore() || typeof this.prisma.session.findMany !== 'function') {
      return {
        idleTimeoutHours: 24,
        maxLifetimeDays: 7,
        sessions: [],
      };
    }

    const idleCutoff = new Date(
      now.getTime() - SESSION_IDLE_TTL_SECONDS * 1000,
    );
    const rows = await this.prisma.session.findMany({
      where: {
        professionalId,
        revokedAt: null,
        expiresAt: { gt: now },
        lastSeenAt: { gte: idleCutoff },
      },
      select: {
        id: true,
        deviceLabel: true,
        ipMasked: true,
        createdAt: true,
        lastSeenAt: true,
        expiresAt: true,
      },
      orderBy: { lastSeenAt: 'desc' },
    });

    return {
      idleTimeoutHours: 24,
      maxLifetimeDays: 7,
      sessions: rows.map((row) => ({
        id: row.id,
        deviceLabel: row.deviceLabel,
        ipMasked: row.ipMasked,
        createdAt: row.createdAt.toISOString(),
        lastSeenAt: row.lastSeenAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        isCurrent: Boolean(currentSessionId && row.id === currentSessionId),
      })),
    };
  }

  async revokeSessionById(
    professionalId: string,
    sessionId: string,
    now = new Date(),
  ): Promise<{ revoked: true; sessionId: string }> {
    if (
      !this.hasSessionStore() ||
      typeof this.prisma.session.updateMany !== 'function'
    ) {
      throw new AuthError('Sessão não encontrada.', 404);
    }

    const result = await this.prisma.session.updateMany({
      where: {
        id: sessionId,
        professionalId,
        revokedAt: null,
      },
      data: { revokedAt: now },
    });

    if (result.count === 0) {
      throw new AuthError('Sessão não encontrada ou já encerrada.', 404);
    }

    return { revoked: true, sessionId };
  }

  async revokeOtherSessions(
    professionalId: string,
    currentSessionId: string | null,
    now = new Date(),
  ): Promise<{ revokedCount: number }> {
    if (
      !this.hasSessionStore() ||
      typeof this.prisma.session.updateMany !== 'function'
    ) {
      return { revokedCount: 0 };
    }

    const result = await this.prisma.session.updateMany({
      where: {
        professionalId,
        revokedAt: null,
        ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
      data: { revokedAt: now },
    });

    return { revokedCount: result.count };
  }
}
