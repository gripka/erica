import { CalendarProviderType, PrismaClient, Professional } from '@prisma/client';
import { AppEnv } from '../../config/env';
import { resolveGoogleRedirectUri } from '../../config/public-url';
import { IntegrationOutboxService } from '../../lib/integration-outbox';
import { HolidaysService } from '../../services/holidays.service';
import { CalendarProvider } from './calendar.provider';
import {
  GoogleApisCalendarClient,
  GoogleCalendarClient,
} from './google-calendar.client';
import { GoogleCalendarProvider } from './google-calendar.provider';
import { LocalCalendarProvider } from './local-calendar.provider';
import {
  CalendarLogger,
  createPrismaOAuthCalendarApiFactory,
  OAuthCalendarApiFactory,
  OAuthGoogleCalendarProvider,
} from './oauth-google-calendar.provider';

export class CalendarProviderFactory {
  private readonly localProvider: LocalCalendarProvider;
  private readonly googleProvider: GoogleCalendarProvider | null;
  private readonly oauthGoogleProvider: OAuthGoogleCalendarProvider | null;
  private readonly calendarMode: 'local' | 'google';

  constructor(
    prisma: PrismaClient,
    env: AppEnv,
    injectedGoogleClient?: GoogleCalendarClient,
    options?: {
      oauthCalendarApiFactory?: OAuthCalendarApiFactory;
      logger?: CalendarLogger;
      holidaysService?: HolidaysService;
      outbox?: IntegrationOutboxService;
    },
  ) {
    this.localProvider = new LocalCalendarProvider(
      prisma,
      options?.holidaysService,
    );
    this.calendarMode = env.CALENDAR_PROVIDER;

    if (env.CALENDAR_PROVIDER === 'google') {
      const client =
        injectedGoogleClient ??
        new GoogleApisCalendarClient({
          keyFile: env.GOOGLE_SERVICE_ACCOUNT_KEY_FILE,
          clientEmail: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
          privateKey: env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY,
        });
      this.googleProvider = new GoogleCalendarProvider(
        prisma,
        this.localProvider,
        client,
        options?.holidaysService,
      );
    } else {
      this.googleProvider = null;
    }

    if (options?.oauthCalendarApiFactory) {
      this.oauthGoogleProvider = new OAuthGoogleCalendarProvider(
        prisma,
        this.localProvider,
        options.oauthCalendarApiFactory,
        options.logger,
        options?.holidaysService,
        { outbox: options?.outbox },
      );
    } else if (
      env.GOOGLE_OAUTH_CLIENT_ID &&
      env.GOOGLE_OAUTH_CLIENT_SECRET &&
      env.TOKEN_ENCRYPTION_KEY
    ) {
      const apiFactory = createPrismaOAuthCalendarApiFactory({
        prisma,
        clientId: env.GOOGLE_OAUTH_CLIENT_ID,
        clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET,
        redirectUri: resolveGoogleRedirectUri(env),
        encryptionKey: env.TOKEN_ENCRYPTION_KEY,
      });
      this.oauthGoogleProvider = new OAuthGoogleCalendarProvider(
        prisma,
        this.localProvider,
        apiFactory,
        options?.logger,
        options?.holidaysService,
        { outbox: options?.outbox },
      );
    } else {
      this.oauthGoogleProvider = null;
    }
  }

  getOAuthGoogleProvider(): OAuthGoogleCalendarProvider | null {
    return this.oauthGoogleProvider;
  }

  getProviderForProfessional(professional: Professional): CalendarProvider {
    if (professional.googleCalendarConnected && this.oauthGoogleProvider) {
      return this.oauthGoogleProvider;
    }

    const requestedType =
      professional.calendarProvider === CalendarProviderType.GOOGLE ||
      Boolean(professional.googleCalendarId)
        ? CalendarProviderType.GOOGLE
        : CalendarProviderType.LOCAL;
    return this.getProvider(requestedType);
  }

  getProvider(type: CalendarProviderType): CalendarProvider {
    if (this.calendarMode === 'local' || !this.googleProvider) {
      return this.localProvider;
    }

    switch (type) {
      case CalendarProviderType.GOOGLE:
        return this.googleProvider;
      case CalendarProviderType.LOCAL:
      default:
        return this.localProvider;
    }
  }
}
