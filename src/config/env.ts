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
    WEBHOOK_SECRET: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),
    WHATSAPP_PROVIDER: z.enum(['mock', 'evolution']).default('mock'),
    ENABLE_DEV_ROUTES: booleanFromEnv.default(false),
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
  })
  .superRefine((data, ctx) => {
    if (data.WHATSAPP_PROVIDER === 'evolution') {
      if (!data.EVOLUTION_API_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EVOLUTION_API_URL'],
          message: 'EVOLUTION_API_URL é obrigatório quando WHATSAPP_PROVIDER=evolution',
        });
      }
      if (!data.EVOLUTION_API_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['EVOLUTION_API_KEY'],
          message: 'EVOLUTION_API_KEY é obrigatório quando WHATSAPP_PROVIDER=evolution',
        });
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  return envSchema.parse(source);
}
