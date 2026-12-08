import { CalendarProviderType, PrismaClient } from '@prisma/client';
import { AppEnv } from '../../config/env';
import { CalendarProvider } from './calendar.provider';
import {
  GoogleApisCalendarClient,
  GoogleCalendarClient,
} from './google-calendar.client';
import { GoogleCalendarProvider } from './google-calendar.provider';
import { LocalCalendarProvider } from './local-calendar.provider';

export class CalendarProviderFactory {
  private readonly localProvider: LocalCalendarProvider;
  private readonly googleProvider: GoogleCalendarProvider | null;
  private readonly calendarMode: 'local' | 'google';

  constructor(
    prisma: PrismaClient,
    env: AppEnv,
    injectedGoogleClient?: GoogleCalendarClient,
  ) {
    this.localProvider = new LocalCalendarProvider(prisma);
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
      );
    } else {
      this.googleProvider = null;
    }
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
