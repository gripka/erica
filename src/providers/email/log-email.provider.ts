import { EmailLogger, EmailProvider, SendEmailInput, SendEmailResult } from './email.provider';

export class LogEmailProvider implements EmailProvider {
  readonly name = 'log';

  constructor(private readonly logger?: EmailLogger) {}

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const messageId = `log-${Date.now()}`;
    this.logger?.info?.(
      {
        provider: this.name,
        messageId,
        to: input.to,
        replyTo: input.replyTo,
        subject: input.subject,
      },
      'E-mail de confirmação inicial registrado em modo log.',
    );

    return {
      sent: true,
      messageId,
    };
  }
}
