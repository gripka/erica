import { CalendarProviderType, PrismaClient, Professional } from '@prisma/client';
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
import {
  GoogleApisOAuthClient,
  GoogleOAuthClient,
} from './google-oauth.client';

export const SESSION_COOKIE_NAME = 'agenda_session';
export const OAUTH_STATE_COOKIE_NAME = 'agenda_oauth_state';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const STATE_TTL_SECONDS = 10 * 60;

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
    const safeReturnTo = sanitizePanelReturnPath(returnTo);
    const stateCookieValue = signToken(
      {
        state,
        returnTo: safeReturnTo,
        exp: Date.now() + STATE_TTL_SECONDS * 1000,
      },
      this.getSessionSecret(),
    );

    const authUrl = this.oauthClient.generateAuthUrl(state);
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

  async handleGoogleCallback(params: {
    code: string;
    state: string;
    stateCookieValue?: string;
  }): Promise<{ professional: Professional; sessionToken: string; returnTo: string }> {
    if (!this.oauthClient || !this.env.SESSION_SECRET || !this.env.TOKEN_ENCRYPTION_KEY) {
      throw new AuthError('Login com Google não configurado neste servidor.', 503);
    }

    const sessionSecret = this.getSessionSecret();
    const encryptionKey = this.getEncryptionKey();

    if (!params.stateCookieValue) {
      throw new AuthError('Estado OAuth ausente. Tente entrar novamente.', 400);
    }

    const verifiedState = verifySignedToken<{ state?: string; returnTo?: string }>(
      params.stateCookieValue,
      sessionSecret,
    );
    if (!verifiedState || verifiedState.state !== params.state) {
      throw new AuthError('Validação anti-CSRF (state) inválida ou expirada.', 400);
    }
    const returnTo = sanitizePanelReturnPath(verifiedState.returnTo);

    const exchange = await this.oauthClient.exchangeCode(params.code);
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

    let professional: Professional;

    if (existing) {
      professional = await this.prisma.professional.update({
        where: { id: existing.id },
        data: {
          googleSub: exchange.user.sub,
          email: normalizedEmail,
          avatarUrl: exchange.user.avatarUrl ?? existing.avatarUrl,
          googleAccessTokenEnc: accessTokenEnc,
          // Preserve previously saved refresh token if Google did not return a new one
          ...(refreshTokenEnc !== undefined
            ? { googleRefreshTokenEnc: refreshTokenEnc }
            : {}),
          googleTokenExpiresAt: exchange.expiresAt,
          googleCalendarConnected: true,
          calendarProvider: CalendarProviderType.GOOGLE,
          googleCalendarId: existing.googleCalendarId ?? 'primary',
        },
      });
    } else {
      const slug = await this.generateUniqueSlug(
        exchange.user.name || normalizedEmail.split('@')[0] || 'psicologo',
      );
      professional = await this.prisma.professional.create({
        data: {
          name: exchange.user.name,
          slug,
          email: normalizedEmail,
          googleSub: exchange.user.sub,
          avatarUrl: exchange.user.avatarUrl ?? null,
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
          isActive: true,
        },
      });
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

    const sessionToken = signToken(
      {
        pid: professional.id,
        exp: Date.now() + SESSION_TTL_SECONDS * 1000,
      },
      sessionSecret,
    );

    return { professional, sessionToken, returnTo };
  }

  async getAuthenticatedProfessional(
    sessionToken?: string,
  ): Promise<Professional | null> {
    if (!sessionToken || !this.env.SESSION_SECRET) {
      return null;
    }

    const payload = verifySignedToken<{ pid?: string }>(
      sessionToken,
      this.env.SESSION_SECRET,
    );
    if (!payload?.pid) {
      return null;
    }

    return this.prisma.professional.findFirst({
      where: {
        id: payload.pid,
        isActive: true,
      },
    });
  }
}
