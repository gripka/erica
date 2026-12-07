import { PrismaClient } from '@prisma/client';
import Fastify, { FastifyInstance } from 'fastify';
import { AppEnv } from './config/env';
import { BotService } from './modules/bot/bot.service';
import { registerDevRoutes } from './modules/dev/dev.routes';
import { registerHealthRoutes } from './modules/health/health.routes';
import { registerScheduleAdminRoutes } from './modules/schedule-admin/schedule-admin.routes';
import { ScheduleAdminService } from './modules/schedule-admin/schedule-admin.service';
import { SchedulingService } from './modules/scheduling/scheduling.service';
import { registerWebhookRoutes } from './modules/webhook/webhook.routes';
import { CalendarProviderFactory } from './providers/calendar/calendar.factory';
import { createWhatsAppProvider } from './providers/whatsapp/whatsapp.factory';
import { WhatsAppProvider } from './providers/whatsapp/whatsapp.provider';

export interface AppDependencies {
  env: AppEnv;
  prisma: PrismaClient;
  whatsappProvider?: WhatsAppProvider;
}

export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: deps.env.NODE_ENV === 'test' ? 'silent' : 'info',
    },
  });

  const whatsappProvider =
    deps.whatsappProvider ?? createWhatsAppProvider(deps.env);
  const calendarFactory = new CalendarProviderFactory(deps.prisma);
  const schedulingService = new SchedulingService(deps.prisma, calendarFactory);
  const botService = new BotService(
    deps.prisma,
    schedulingService,
    whatsappProvider,
  );
  const scheduleAdminService = new ScheduleAdminService(deps.prisma);

  await registerHealthRoutes(app, deps.prisma);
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
    });
  }

  return app;
}
