import { PrismaClient } from '@prisma/client';
import Fastify, { FastifyInstance } from 'fastify';
import { DEFAULT_TIMEZONE } from './config/constants';
import { AppEnv } from './config/env';
import { resolveClinicalEncryptionKeys } from './lib/crypto';
import { registerAuthRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { GoogleOAuthClient } from './modules/auth/google-oauth.client';
import { BotService } from './modules/bot/bot.service';
import { registerDevRoutes } from './modules/dev/dev.routes';
import { registerHealthRoutes } from './modules/health/health.routes';
import { registerLegalRoutes } from './modules/legal/legal.routes';
import { registerPanelRoutes } from './modules/panel/panel.routes';
import { PanelService } from './modules/panel/panel.service';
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
import { OAuthCalendarApiFactory } from './providers/calendar/oauth-google-calendar.provider';
import { AppointmentConfirmationEmailService } from './providers/email/appointment-confirmation-email';
import { createEmailProvider } from './providers/email/email.factory';
import { EmailProvider } from './providers/email/email.provider';
import { createWhatsAppProvider } from './providers/whatsapp/whatsapp.factory';
import { WhatsAppProvider } from './providers/whatsapp/whatsapp.provider';
import { HolidaysService } from './services/holidays.service';

export interface AppDependencies {
  env: AppEnv;
  prisma: PrismaClient;
  whatsappProvider?: WhatsAppProvider;
  emailProvider?: EmailProvider;
  googleCalendarClient?: GoogleCalendarClient;
  googleOAuthClient?: GoogleOAuthClient;
  oauthCalendarApiFactory?: OAuthCalendarApiFactory;
  holidaysService?: HolidaysService;
}

const LOG_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'req.headers["x-webhook-secret"]',
  'res.headers["set-cookie"]',
  '*.anamnesisNotes',
  '*.clinicalHistory',
  '*.sessionTranscript',
  '*.transcript',
  '*.content',
  '*.body',
  '*.googleAccessTokenEnc',
  '*.googleRefreshTokenEnc',
  '*.access_token',
  '*.refresh_token',
  '*.token',
  '*.password',
  '*.apiKey',
  '*.RESEND_API_KEY',
  '*.SESSION_SECRET',
  '*.TOKEN_ENCRYPTION_KEY',
  '*.CLINICAL_DATA_ENCRYPTION_KEY',
];

function isSensitiveNoStorePath(url: string): boolean {
  const pathOnly = url.split('?')[0] ?? '';
  return (
    pathOnly === '/painel' ||
    pathOnly.startsWith('/painel/') ||
    pathOnly === '/api/panel' ||
    pathOnly.startsWith('/api/panel/') ||
    pathOnly === '/auth' ||
    pathOnly.startsWith('/auth/') ||
    pathOnly === '/api/admin' ||
    pathOnly.startsWith('/api/admin/')
  );
}

export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: true,
    logger: {
      level: deps.env.NODE_ENV === 'test' ? 'silent' : 'info',
      redact: {
        paths: LOG_REDACT_PATHS,
        censor: '[REDACTED]',
      },
    },
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header('referrer-policy', 'strict-origin-when-cross-origin');
    reply.header('permissions-policy', 'camera=(), microphone=(), geolocation=()');

    if (isSensitiveNoStorePath(request.url)) {
      reply.header('cache-control', 'no-store');
      reply.header('pragma', 'no-cache');
      reply.header('vary', 'Cookie');
    }

    return payload;
  });

  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? ((error as { statusCode: number }).statusCode)
        : 500;
    const safePath = (request.url.split('?')[0] ?? '/').slice(0, 120);
    const errName = error instanceof Error ? error.name : 'UnknownError';
    const errCode =
      typeof (error as { code?: unknown }).code === 'string'
        ? ((error as { code: string }).code)
        : undefined;

    if (statusCode >= 500) {
      request.log.error(
        {
          method: request.method,
          path: safePath,
          statusCode: 500,
          errName,
          ...(errCode ? { errCode } : {}),
        },
        'Erro interno não tratado na requisição',
      );
      return reply.status(500).send({ error: 'Erro interno do servidor.' });
    }

    if (statusCode === 413) {
      return reply.status(413).send({ error: 'Conteúdo enviado excede o limite permitido.' });
    }

    return reply.status(statusCode).send({ error: 'Requisição inválida.' });
  });

  const whatsappProvider =
    deps.whatsappProvider ?? createWhatsAppProvider(deps.env);
  const emailProvider =
    deps.emailProvider ?? createEmailProvider(deps.env, app.log);
  const confirmationEmailService = new AppointmentConfirmationEmailService(
    emailProvider,
    app.log,
  );
  const holidaysService =
    deps.holidaysService ??
    new HolidaysService({
      disableExternalFetch: deps.env.NODE_ENV === 'test',
    });
  const calendarFactory = new CalendarProviderFactory(
    deps.prisma,
    deps.env,
    deps.googleCalendarClient,
    {
      oauthCalendarApiFactory: deps.oauthCalendarApiFactory,
      logger: app.log,
      holidaysService,
    },
  );
  const schedulingService = new SchedulingService(deps.prisma, calendarFactory);
  const botService = new BotService(
    deps.prisma,
    schedulingService,
    whatsappProvider,
  );
  const scheduleAdminService = new ScheduleAdminService(deps.prisma);
  const authService = new AuthService(
    deps.prisma,
    deps.env,
    deps.googleOAuthClient,
  );
  const clinicalCrypto = resolveClinicalEncryptionKeys(deps.env);
  const panelService = new PanelService(
    deps.prisma,
    schedulingService,
    confirmationEmailService,
    clinicalCrypto,
    holidaysService,
  );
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
    confirmationEmailService,
  );

  await registerHealthRoutes(app, deps.prisma);
  await registerLegalRoutes(app);
  await registerAuthRoutes(app, {
    env: deps.env,
    authService,
  });
  await registerPanelRoutes(app, {
    authService,
    panelService,
  });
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
