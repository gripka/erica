import { google } from 'googleapis';

export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
];

export interface GoogleOAuthUserProfile {
  sub: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}

export interface GoogleOAuthExchangeResult {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date | null;
  user: GoogleOAuthUserProfile;
}

export interface GoogleOAuthClient {
  generateAuthUrl(state: string): string;
  exchangeCode(code: string): Promise<GoogleOAuthExchangeResult>;
}

export class GoogleApisOAuthClient implements GoogleOAuthClient {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(config: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  }) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
  }

  private createOAuth2Client() {
    return new google.auth.OAuth2(
      this.clientId,
      this.clientSecret,
      this.redirectUri,
    );
  }

  generateAuthUrl(state: string): string {
    const oauth2Client = this.createOAuth2Client();
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: true,
      scope: GOOGLE_OAUTH_SCOPES,
      state,
    });
  }

  async exchangeCode(code: string): Promise<GoogleOAuthExchangeResult> {
    const oauth2Client = this.createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.access_token) {
      throw new Error('Google não retornou access_token.');
    }

    oauth2Client.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    if (!userInfo.id || !userInfo.email) {
      throw new Error('Perfil Google incompleto (id ou email ausente).');
    }

    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token ?? undefined,
      expiresAt:
        typeof tokens.expiry_date === 'number'
          ? new Date(tokens.expiry_date)
          : null,
      user: {
        sub: userInfo.id,
        email: userInfo.email.trim().toLowerCase(),
        name: userInfo.name?.trim() || userInfo.email.split('@')[0] || 'Psicólogo',
        avatarUrl: userInfo.picture ?? null,
      },
    };
  }
}
