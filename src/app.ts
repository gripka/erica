import { PrismaClient } from '@prisma/client';
import Fastify, { FastifyInstance } from 'fastify';
import { DEFAULT_TIMEZONE } from './config/constants';
import { AppEnv } from './config/env';
import { BotService } from './modules/bot/bot.service';
import { registerDevRoutes } from './modules/dev/dev.routes';
import { registerHealthRoutes } from './modules/health/health.routes';
import { registerPublicBookingRoutes } from './modules/public-booking/public-booking.routes';
import { PublicBookingService } from './modules/public-booking/public-booking.service';
import { ReminderScheduler } from './modules/reminders/reminder.scheduler';
import { ReminderService } from './modules/reminders/reminder.service';
import { registerScheduleAdminRoutes } from './modules/schedule-admin/schedule-admin.routes';
import { ScheduleAdminService } from './modules/schedule-admin/schedule-admin.service';
import { SchedulingService } from './modules/scheduling/scheduling.service';
import { registerWebhookRoutes } from './modules/webhook/webhook.routes';
import { CalendarProviderFactory } from './providers/calendar/calendar.factory';
import { GoogleCalendarClient } from './providers/calendar/google-calendar.client';
import { createWhatsAppProvider } from './providers/whatsapp/whatsapp.factory';
import { WhatsAppProvider } from './providers/whatsapp/whatsapp.provider';

export interface AppDependencies {
  env: AppEnv;
  prisma: PrismaClient;
  whatsappProvider?: WhatsAppProvider;
  googleCalendarClient?: GoogleCalendarClient;
}

export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: deps.env.NODE_ENV === 'test' ? 'silent' : 'info',
    },
  });

  const whatsappProvider =
    deps.whatsappProvider ?? createWhatsAppProvider(deps.env);
  const calendarFactory = new CalendarProviderFactory(
    deps.prisma,
    deps.env,
    deps.googleCalendarClient,
  );
  const schedulingService = new SchedulingService(deps.prisma, calendarFactory);
  const botService = new BotService(
    deps.prisma,
    schedulingService,
    whatsappProvider,
  );
  const scheduleAdminService = new ScheduleAdminService(deps.prisma);
  const reminderService = new ReminderService(deps.prisma, whatsappProvider, {
    hoursBefore: deps.env.REMINDER_HOURS_BEFORE,
    logger: app.log,
  });

  const reminderScheduler =
    deps.env.REMINDER_ENABLED &&
    deps.env.NODE_ENV !== 'test' &&
    deps.env.WHATSAPP_PROVIDER !== 'disabled'
      ? new ReminderScheduler(reminderService, {
          cronExpression: deps.env.REMINDER_CRON_EXPRESSION,
          timezone: deps.env.TZ || DEFAULT_TIMEZONE,
          logger: app.log,
        })
      : null;

  const publicBookingService = new PublicBookingService(
    deps.prisma,
    schedulingService,
  );

  await registerHealthRoutes(app, deps.prisma);
  await registerPublicBookingRoutes(app, { publicBookingService });
  await registerWebhookRoutes(app, {
    env: deps.env,
    whatsappProvider,
    schedulingService,
    botService,
  });
  await registerScheduleAdminRoutes(app, {
    env: deps.env,
    scheduleAdminService,
  });

  if (deps.env.ENABLE_DEV_ROUTES) {
    await registerDevRoutes(app, {
      whatsappProvider,
      schedulingService,
      botService,
      reminderService,
    });
  }

  if (reminderScheduler) {
    app.addHook('onReady', async () => {
      reminderScheduler.start();
    });

    app.addHook('onClose', async () => {
      reminderScheduler.stop();
    });
  }

  return app;
}
