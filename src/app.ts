import { PrismaClient } from '@prisma/client';
import Fastify, { FastifyInstance } from 'fastify';
import { randomBytes } from 'node:crypto';
import { DEFAULT_TIMEZONE } from './config/constants';
import { AppEnv } from './config/env';
import { resolveAllowedOrigins } from './config/public-url';
import { isTrustedProxyAddress } from './lib/client-ip';
import { resolveClinicalEncryptionKeys } from './lib/crypto';
import { registerAdminRoutes } from './modules/admin/admin.routes';
import { AdminService } from './modules/admin/admin.service';
import { registerAuthRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { GoogleOAuthClient } from './modules/auth/google-oauth.client';
import { registerBriefingRoutes } from './modules/briefing/briefing.routes';
import { BotService } from './modules/bot/bot.service';
import { ClinicalRoutineService } from './modules/clinical/clinical-routine.service';
import { registerClinicRoutes } from './modules/clinic/clinic.routes';
import { ClinicFinanceService } from './modules/clinic/clinic-finance.service';
import { ClinicService } from './modules/clinic/clinic.service';
import { registerDevRoutes } from './modules/dev/dev.routes';
import { EntitlementsService } from './modules/entitlements/entitlements.service';
import { registerHealthRoutes } from './modules/health/health.routes';
import { registerInsightsRoutes } from './modules/insights/insights.routes';
import { InsightsService } from './modules/insights/insights.service';
import { registerIntakeRoutes } from './modules/intake/intake.routes';
import { registerAccessCodeRoutes } from './modules/invites/access-codes.routes';
import { AccessCodesService } from './modules/invites/access-codes.service';
import { registerLegalRoutes } from './modules/legal/legal.routes';
import { registerLetterheadRoutes } from './modules/letterhead/letterhead.routes';
import { registerPanelRoutes } from './modules/panel/panel.routes';
import { PanelService } from './modules/panel/panel.service';
import { ReceiptsService } from './modules/finance/receipts.service';
import { registerProfileRoutes } from './modules/profile/profile.routes';
import { registerPublicBookingRoutes } from './modules/public-booking/public-booking.routes';
import { PublicBookingService } from './modules/public-booking/public-booking.service';
import {
  ReminderScheduler,
  shouldStartReminderScheduler,
} from './modules/reminders/reminder.scheduler';
import { ReminderService } from './modules/reminders/reminder.service';
import { registerSelfServiceRoutes } from './modules/self-service/self-service.routes';
import { SelfServiceService } from './modules/self-service/self-service.service';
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
import {
  IntegrationOutboxService,
  PermanentOutboxError,
} from './lib/integration-outbox';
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
  outboxService?: IntegrationOutboxService;
  insightsFetch?: typeof fetch;
}

declare module 'fastify' {
  interface FastifyRequest {
    cspNonce?: string;
  }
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
  '*.cpf',
  '*.financialResponsibleCpf',
  '*.guardianCpf',
  '*.initialAnamnesis',
  '*.emergencyContactPhone',
  '*.googleAccessTokenEnc',
  '*.googleRefreshTokenEnc',
  '*.access_token',
  '*.refresh_token',
  '*.token',
  '*.password',
  '*.passwordHash',
  '*.plainCode',
  '*.apiKey',
  '*.RESEND_API_KEY',
  '*.AI_INSIGHTS_API_KEY',
  '*.SESSION_SECRET',
  '*.TOKEN_ENCRYPTION_KEY',
  '*.CLINICAL_DATA_ENCRYPTION_KEY',
];

function isSensitiveNoStorePath(url: string): boolean {
  const pathOnly = url.split('?')[0] ?? '';
  return (
    pathOnly === '/login' ||
    pathOnly === '/painel' ||
    pathOnly.startsWith('/painel/') ||
    pathOnly === '/api/panel' ||
    pathOnly.startsWith('/api/panel/') ||
    pathOnly === '/api/appointments' ||
    pathOnly.startsWith('/api/appointments/') ||
    pathOnly === '/api/patients' ||
    pathOnly.startsWith('/api/patients/') ||
    pathOnly === '/api/packages' ||
    pathOnly.startsWith('/api/packages/') ||
    pathOnly === '/api/anamnesis-templates' ||
    pathOnly.startsWith('/api/anamnesis-templates/') ||
    pathOnly === '/api/finance' ||
    pathOnly.startsWith('/api/finance/') ||
    pathOnly === '/api/profile' ||
    pathOnly.startsWith('/api/profile/') ||
    pathOnly === '/api/letterhead' ||
    pathOnly === '/api/letterhead/logo' ||
    pathOnly === '/api/letterhead/signature' ||
    pathOnly === '/api/insights' ||
    pathOnly.startsWith('/api/insights/') ||
    pathOnly.startsWith('/anamnese/') ||
    pathOnly.startsWith('/api/public/intake/') ||
    pathOnly === '/consulta' ||
    pathOnly.startsWith('/consulta/') ||
    pathOnly.startsWith('/api/public/appointments/action/') ||
    pathOnly === '/auth' ||
    pathOnly.startsWith('/auth/') ||
    pathOnly === '/admin' ||
    pathOnly.startsWith('/admin/') ||
    pathOnly === '/api/admin' ||
    pathOnly.startsWith('/api/admin/') ||
    pathOnly === '/api/clinic' ||
    pathOnly.startsWith('/api/clinic/') ||
    pathOnly === '/acesso' ||
    pathOnly.startsWith('/acesso/') ||
    pathOnly === '/aguardando-ativacao' ||
    pathOnly.startsWith('/api/access-codes/') ||
    pathOnly === '/api/access-requests' ||
    pathOnly === '/auth/password-login' ||
    pathOnly === '/api/auth/logout' ||
    pathOnly.startsWith('/convite-consultorio/') ||
    pathOnly === '/briefing' ||
    pathOnly.startsWith('/briefing/')
  );
}

export async function buildApp(deps: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: (address, hop) => hop < 1 && isTrustedProxyAddress(address),
    logger: {
      level: deps.env.NODE_ENV === 'test' ? 'silent' : 'info',
      redact: {
        paths: LOG_REDACT_PATHS,
        censor: '[REDACTED]',
      },
    },
  });

  const allowedOrigins = resolveAllowedOrigins(deps.env.APP_BASE_URL);

  app.addHook('onRequest', async (request, reply) => {
    request.cspNonce = randomBytes(16).toString('base64');

    const originHeader = request.headers.origin;
    if (
      request.method === 'OPTIONS' &&
      typeof originHeader === 'string' &&
      allowedOrigins.has(originHeader)
    ) {
      reply.header('access-control-allow-origin', originHeader);
      reply.header('access-control-allow-credentials', 'true');
      reply.header(
        'access-control-allow-methods',
        'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      );
      reply.header(
        'access-control-allow-headers',
        'Content-Type,Authorization,X-API-Key,X-Webhook-Secret,Idempotency-Key',
      );
      reply.header('vary', 'Origin');
      return reply.status(204).send();
    }
  });

  app.addHook('onSend', async (request, reply, payload) => {
    const reqPathOnly = (request.url.split('?')[0] ?? '');
    const isBriefingPath =
      reqPathOnly === '/briefing' || reqPathOnly.startsWith('/briefing/');
    const isConsultaPath =
      reqPathOnly === '/consulta' ||
      reqPathOnly.startsWith('/consulta/') ||
      reqPathOnly.startsWith('/api/public/appointments/action/');
    const isStrictSelfAssetPath = isBriefingPath || isConsultaPath;

    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header(
      'referrer-policy',
      isStrictSelfAssetPath ? 'no-referrer' : 'strict-origin-when-cross-origin',
    );
    reply.header('permissions-policy', 'camera=(), microphone=(), geolocation=()');
    if (deps.env.NODE_ENV === 'production') {
      reply.header(
        'strict-transport-security',
        'max-age=31536000; includeSubDomains',
      );
    }

    const originHeader = request.headers.origin;
    const isAllowedOrigin =
      typeof originHeader === 'string' && allowedOrigins.has(originHeader);
    if (isAllowedOrigin) {
      reply.header('access-control-allow-origin', originHeader);
      reply.header('access-control-allow-credentials', 'true');
    }

    if (isStrictSelfAssetPath) {
      reply.header('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet');
      reply.header('cache-control', 'no-store, no-cache, must-revalidate');
      reply.header('pragma', 'no-cache');
      reply.header('vary', isAllowedOrigin ? 'Cookie, Origin' : 'Cookie');
    } else if (isSensitiveNoStorePath(request.url)) {
      reply.header('cache-control', 'no-store');
      reply.header('pragma', 'no-cache');
      reply.header('vary', isAllowedOrigin ? 'Cookie, Origin' : 'Cookie');
    } else if (isAllowedOrigin) {
      reply.header('vary', 'Origin');
    }

    const contentType = String(reply.getHeader('content-type') ?? '').toLowerCase();
    if (contentType.includes('text/html')) {
      reply.header('content-language', 'pt-BR');
      if (isStrictSelfAssetPath) {
        reply.header(
          'content-security-policy',
          [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self'",
            "font-src 'self'",
            "img-src 'self' data:",
            "connect-src 'self'",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join('; '),
        );
        return payload;
      }
      const nonce = request.cspNonce || randomBytes(16).toString('base64');
      reply.header(
        'content-security-policy',
        [
          "default-src 'self'",
          `script-src 'self' 'nonce-${nonce}'`,
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: https:",
          "connect-src 'self' https://viacep.com.br",
          "frame-ancestors 'none'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join('; '),
      );
      if (typeof payload === 'string') {
        return payload.replace(
          /<script(?![^>]*\bnonce=)(\s[^>]*)?>/gi,
          (_match, attrs = '') => `<script nonce="${nonce}"${attrs}>`,
        );
      }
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
  const outboxService =
    deps.outboxService ?? new IntegrationOutboxService(deps.prisma, app.log);
  const confirmationEmailService = new AppointmentConfirmationEmailService(
    emailProvider,
    app.log,
    deps.env.APP_BASE_URL,
    outboxService,
    {
      prisma: deps.prisma,
      useDynamicInitialConfirmationOutbox: true,
    },
  );
  const holidaysService =
    deps.holidaysService ??
    new HolidaysService({
      prisma: deps.prisma,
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
      outbox: outboxService,
    },
  );
  const reminderService = new ReminderService(deps.prisma, whatsappProvider, {
    hoursBefore: deps.env.REMINDER_HOURS_BEFORE,
    logger: app.log,
    outbox: outboxService,
    emailProvider,
    appBaseUrl: deps.env.APP_BASE_URL,
    enableEmail: deps.env.EMAIL_PROVIDER !== 'disabled',
    enableWhatsapp: deps.env.WHATSAPP_PROVIDER !== 'disabled',
  });

  const clinicalCrypto = resolveClinicalEncryptionKeys(deps.env);
  const receiptsService = new ReceiptsService(deps.prisma, {
    clinicalEncryptionKey: clinicalCrypto?.primaryKey,
    clinicalEncryptionPreviousKeys: clinicalCrypto?.fallbackKeys,
    outbox: outboxService,
    emailProvider,
    logger: app.log,
  });

  outboxService.registerHandler('EMAIL_SEND', async (job) => {
    if (job.action === 'APPOINTMENT_REMINDER_EMAIL') {
      await reminderService.processReminderEmailOutboxJob(job);
      return;
    }
    if (job.action === 'APPOINTMENT_INITIAL_CONFIRMATION_EMAIL') {
      await confirmationEmailService.processInitialConfirmationOutboxJob(deps.prisma, job);
      return;
    }
    if (job.action === 'RECEIPT_PDF_EMAIL') {
      await receiptsService.processReceiptPdfEmailOutboxJob(job);
      return;
    }
    const payload = job.payload as {
      to?: string;
      replyTo?: string;
      fromName?: string;
      subject?: string;
      text?: string;
      html?: string;
    };
    if (!payload.to || !payload.subject || !payload.text) {
      throw new PermanentOutboxError('invalid_email_payload');
    }
    const result = await emailProvider.sendEmail({
      to: payload.to,
      replyTo: payload.replyTo,
      fromName: payload.fromName,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
    });
    if (
      !result.sent &&
      emailProvider.name !== 'disabled' &&
      result.skippedReason !== 'disabled'
    ) {
      throw new Error(result.skippedReason || 'email_provider_not_sent');
    }
  });
  outboxService.registerHandler('GOOGLE_SYNC', async (job) => {
    const oauthProvider = calendarFactory.getOAuthGoogleProvider();
    if (!oauthProvider) {
      throw new PermanentOutboxError('google_provider_unavailable');
    }
    await oauthProvider.processOutboxSyncJob(job);
  });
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
  const entitlementsService = new EntitlementsService(deps.prisma);
  const clinicService = new ClinicService(
    deps.prisma,
    entitlementsService,
    emailProvider,
    deps.env.APP_BASE_URL,
    app.log,
  );
  const clinicFinanceService = new ClinicFinanceService(
    deps.prisma,
    entitlementsService,
  );
  const adminService = new AdminService(deps.prisma, deps.env, entitlementsService, {
    emailProvider,
    logger: app.log,
  });
  const accessCodesService = new AccessCodesService(
    deps.prisma,
    deps.env,
    authService,
  );
  const clinicalRoutineService = new ClinicalRoutineService(
    deps.prisma,
    clinicalCrypto,
  );
  const panelService = new PanelService(
    deps.prisma,
    schedulingService,
    confirmationEmailService,
    clinicalCrypto,
    holidaysService,
    deps.env.APP_BASE_URL,
    clinicService,
    receiptsService,
  );
  const insightsService = new InsightsService(deps.prisma, {
    env: deps.env,
    holidaysService,
    fetchImpl: deps.insightsFetch,
  });
  const reminderScheduler = shouldStartReminderScheduler(deps.env)
    ? new ReminderScheduler(reminderService, {
        cronExpression: deps.env.REMINDER_CRON_EXPRESSION,
        timezone: deps.env.TZ || DEFAULT_TIMEZONE,
        logger: app.log,
      })
    : null;

  const selfService = new SelfServiceService(
    deps.prisma,
    schedulingService,
    confirmationEmailService,
    clinicService,
    deps.env.APP_BASE_URL,
  );

  const publicBookingService = new PublicBookingService(
    deps.prisma,
    schedulingService,
    confirmationEmailService,
    clinicService,
    entitlementsService,
  );

  await registerHealthRoutes(app, deps.prisma);
  await registerLegalRoutes(app, deps.env, { prisma: deps.prisma });
  await registerAuthRoutes(app, {
    env: deps.env,
    authService,
    allowedOrigins,
  });
  await registerPanelRoutes(app, {
    authService,
    panelService,
    clinicalRoutineService,
    insightsService,
    entitlementsService,
    clinicService,
    prisma: deps.prisma,
    env: deps.env,
    allowedOrigins,
  });
  await registerClinicRoutes(app, {
    authService,
    clinicService,
    clinicFinanceService,
    schedulingService,
    entitlementsService,
    prisma: deps.prisma,
    env: deps.env,
    allowedOrigins,
  });
  await registerInsightsRoutes(app, {
    authService,
    insightsService,
    env: deps.env,
    allowedOrigins,
  });
  await registerProfileRoutes(app, {
    env: deps.env,
    prisma: deps.prisma,
    authService,
    panelService,
    allowedOrigins,
  });
  await registerLetterheadRoutes(app, {
    env: deps.env,
    prisma: deps.prisma,
    authService,
    entitlementsService,
    allowedOrigins,
  });
  await registerAdminRoutes(app, {
    env: deps.env,
    prisma: deps.prisma,
    authService,
    adminService,
    accessCodesService,
    allowedOrigins,
  });
  await registerBriefingRoutes(app, {
    env: deps.env,
    prisma: deps.prisma,
    allowedOrigins,
  });
  await registerAccessCodeRoutes(app, {
    env: deps.env,
    authService,
    accessCodesService,
    allowedOrigins,
  });
  await registerPublicBookingRoutes(app, {
    publicBookingService,
    prisma: deps.prisma,
    env: deps.env,
  });
  await registerSelfServiceRoutes(app, {
    selfService,
    allowedOrigins,
  });
  await registerIntakeRoutes(app, {
    env: deps.env,
    panelService,
  });
  await registerWebhookRoutes(app, {
    env: deps.env,
    whatsappProvider,
    schedulingService,
    botService,
  });
  if (deps.env.ENABLE_LEGACY_SCHEDULE_ADMIN) {
    await registerScheduleAdminRoutes(app, {
      env: deps.env,
      scheduleAdminService,
    });
  }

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

  if (deps.env.NODE_ENV !== 'test') {
    app.addHook('onReady', async () => {
      outboxService.start(20_000);
    });

    app.addHook('onClose', async () => {
      outboxService.stop();
    });
  }

  return app;
}
