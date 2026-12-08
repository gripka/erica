import { EmailLogger, EmailProvider, SendEmailInput, SendEmailResult } from './email.provider';

export class DisabledEmailProvider implements EmailProvider {
  readonly name = 'disabled';

  constructor(
    private readonly reason = 'EMAIL_PROVIDER=disabled',
    private readonly logger?: EmailLogger,
  ) {}

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    this.logger?.warn(
      {
        provider: this.name,
        reason: this.reason,
        to: input.to,
        subject: input.subject,
      },
      'E-mail de confirmação inicial não enviado: configuração SMTP desativada ou incompleta.',
    );

    return {
      sent: false,
      skippedReason: this.reason,
    };
  }
}
