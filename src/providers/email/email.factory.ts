import { AppEnv } from '../../config/env';
import { DisabledEmailProvider } from './disabled-email.provider';
import { EmailLogger, EmailProvider } from './email.provider';
import { LogEmailProvider } from './log-email.provider';
import { ResendEmailProvider } from './resend-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

export function createEmailProvider(
  env: AppEnv,
  logger?: EmailLogger,
): EmailProvider {
  if (env.EMAIL_PROVIDER === 'log') {
    return new LogEmailProvider(logger);
  }

  if (env.EMAIL_PROVIDER === 'resend') {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
      logger?.warn(
        {
          provider: 'resend',
          hasApiKey: Boolean(env.RESEND_API_KEY),
          hasFrom: Boolean(env.EMAIL_FROM),
        },
        'EMAIL_PROVIDER=resend configurado sem RESEND_API_KEY ou EMAIL_FROM; envio por e-mail ficará desativado até configurar as credenciais.',
      );
      return new DisabledEmailProvider(
        'Configuração Resend incompleta (RESEND_API_KEY ou EMAIL_FROM não definidos)',
        logger,
      );
    }

    return new ResendEmailProvider({
      apiKey: env.RESEND_API_KEY,
      from: env.EMAIL_FROM,
    });
  }

  if (env.EMAIL_PROVIDER === 'smtp') {
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
      logger?.warn(
        {
          provider: 'smtp',
          hasHost: Boolean(env.SMTP_HOST),
          hasUser: Boolean(env.SMTP_USER),
          hasPass: Boolean(env.SMTP_PASS),
        },
        'EMAIL_PROVIDER=smtp configurado sem SMTP_HOST, SMTP_USER ou SMTP_PASS; envio por e-mail ficará desativado até configurar as credenciais.',
      );
      return new DisabledEmailProvider(
        'Configuração SMTP incompleta (SMTP_HOST, SMTP_USER ou SMTP_PASS não definidos)',
        logger,
      );
    }

    return new SmtpEmailProvider({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.EMAIL_FROM || env.SMTP_USER,
    });
  }

  return new DisabledEmailProvider('EMAIL_PROVIDER=disabled', logger);
}
