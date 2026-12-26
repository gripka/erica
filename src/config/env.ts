import { z } from 'zod';

const booleanFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((value) => {
    if (typeof value === 'boolean') return value;
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    TZ: z.string().default('America/Sao_Paulo'),
    HOST: z.string().default('0.0.0.0'),
    APP_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatório'),
    ADMIN_API_KEY: z.string().min(8, 'ADMIN_API_KEY deve ter ao menos 8 caracteres'),
    ADMIN_BOOTSTRAP_EMAIL: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim().toLowerCase() : undefined))
      .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
        message: 'ADMIN_BOOTSTRAP_EMAIL deve ser um e-mail válido',
      }),
    WEBHOOK_SECRET: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    WHATSAPP_PROVIDER: z.enum(['disabled', 'mock', 'evolution']).default('mock'),
    ENABLE_DEV_ROUTES: booleanFromEnv.default(false),
    ENABLE_LEGACY_SCHEDULE_ADMIN: booleanFromEnv.default(false),
    EVOLUTION_API_URL: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim().replace(/\/+$/, '') : undefined)),
    EVOLUTION_API_KEY: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    EVOLUTION_DEFAULT_INSTANCE: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : 'psicologo-principal')),
    CALENDAR_PROVIDER: z.enum(['local', 'google']).default('local'),
    GOOGLE_SERVICE_ACCOUNT_KEY_FILE: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    GOOGLE_SERVICE_ACCOUNT_EMAIL: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    APP_BASE_URL: z
      .string()
      .optional()
      .transform((val) =>
        val && val.trim().length > 0
          ? val.trim().replace(/\/+$/, '')
          : 'http://127.0.0.1:3010',
      ),
    GOOGLE_REDIRECT_URI: z
      .string()
      .optional()
      .transform((val) =>
        val && val.trim().length > 0 ? val.trim().replace(/\/+$/, '') : undefined,
      ),
    PRIVACY_CONTACT_EMAIL: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    GOOGLE_OAUTH_CLIENT_ID: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    GOOGLE_OAUTH_CLIENT_SECRET: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    SESSION_SECRET: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
      .refine((val) => !val || val.length >= 16, {
        message: 'SESSION_SECRET deve ter ao menos 16 caracteres',
      }),
    TOKEN_ENCRYPTION_KEY: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
      .refine((val) => !val || /^[0-9a-fA-F]{64}$/.test(val), {
        message: 'TOKEN_ENCRYPTION_KEY deve conter exatamente 64 caracteres hexadecimais (32 bytes)',
      }),
    CLINICAL_DATA_ENCRYPTION_KEY: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined))
      .refine((val) => !val || /^[0-9a-fA-F]{64}$/.test(val), {
        message:
          'CLINICAL_DATA_ENCRYPTION_KEY deve conter exatamente 64 caracteres hexadecimais (32 bytes)',
      }),
    REMINDER_ENABLED: booleanFromEnv.default(true),
    REMINDER_CRON_EXPRESSION: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : '*/15 * * * *')),
    REMINDER_HOURS_BEFORE: z.coerce.number().int().min(1).max(168).default(24),
    EMAIL_PROVIDER: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim().toLowerCase() : 'disabled'))
      .pipe(z.enum(['disabled', 'log', 'resend', 'smtp'])),
    RESEND_API_KEY: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
    SMTP_HOST: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    SMTP_PORT: z.preprocess(
      (val) => (val === '' || val === undefined || val === null ? undefined : val),
      z.coerce.number().int().min(1).max(65535).default(587),
    ),
    SMTP_SECURE: booleanFromEnv.default(false),
    SMTP_USER: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    SMTP_PASS: z
      .string()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    EMAIL_FROM: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
    AI_INSIGHTS_PROVIDER: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim().toLowerCase() : 'off'))
      .pipe(z.enum(['off', 'groq', 'gemini'])),
    AI_INSIGHTS_API_KEY: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
    AI_INSIGHTS_MODEL: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
    SECURITY_BRIEF_TOKEN: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
    SECURITY_BRIEF_EXPIRES_AT: z
      .string()
      .optional()
      .transform((val) => {
        const clean = val ? val.trim().replace(/^["']|["']$/g, '').trim() : '';
        return clean.length > 0 ? clean : undefined;
      }),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.CLINICAL_DATA_ENCRYPTION_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLINICAL_DATA_ENCRYPTION_KEY'],
        message:
          'CLINICAL_DATA_ENCRYPTION_KEY é obrigatória em produção (64 caracteres hexadecimais).',
      });
    }

    if (data.WHATSAPP_PROVIDER === 'evolution') {
      if (!data.EVOLUTION_API_URL) {
        ctx.addIssue({
          code: 'custom',
          path: ['EVOLUTION_API_URL'],
          message: 'EVOLUTION_API_URL é obrigatório quando WHATSAPP_PROVIDER=evolution',
        });
      }
      if (!data.EVOLUTION_API_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['EVOLUTION_API_KEY'],
          message: 'EVOLUTION_API_KEY é obrigatório quando WHATSAPP_PROVIDER=evolution',
        });
      }
    }

    if (data.CALENDAR_PROVIDER === 'google') {
      const hasKeyFile = Boolean(data.GOOGLE_SERVICE_ACCOUNT_KEY_FILE);
      const hasInlineCreds =
        Boolean(data.GOOGLE_SERVICE_ACCOUNT_EMAIL) &&
        Boolean(data.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);

      if (!hasKeyFile && !hasInlineCreds) {
        ctx.addIssue({
          code: 'custom',
          path: ['CALENDAR_PROVIDER'],
          message:
            'Configure GOOGLE_SERVICE_ACCOUNT_KEY_FILE ou GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY quando CALENDAR_PROVIDER=google',
        });
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  return envSchema.parse(source);
}
