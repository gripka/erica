import { CalendarProviderType, PrismaClient } from '@prisma/client';
import { CalendarProvider } from './calendar.provider';
import { LocalCalendarProvider } from './local-calendar.provider';

export class CalendarProviderFactory {
  private readonly localProvider: LocalCalendarProvider;

  constructor(prisma: PrismaClient) {
    this.localProvider = new LocalCalendarProvider(prisma);
  }

  getProvider(type: CalendarProviderType): CalendarProvider {
    switch (type) {
      case CalendarProviderType.LOCAL:
        return this.localProvider;
      case CalendarProviderType.GOOGLE:
        throw new Error('GoogleCalendarProvider not yet implemented (Phase 2)');
      default:
        return this.localProvider;
    }
  }
}
