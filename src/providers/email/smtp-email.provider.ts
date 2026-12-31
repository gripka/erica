import nodemailer from 'nodemailer';
import {
  EmailProvider,
  SendEmailInput,
  SendEmailResult,
  formatEmailFromAddress,
} from './email.provider';

export interface SmtpEmailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface SmtpTransporterLike {
  sendMail(options: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    text: string;
    html?: string;
    attachments?: Array<{
      filename: string;
      content: Buffer | string;
      contentType?: string;
    }>;
  }): Promise<{ messageId?: string }>;
}

export class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp';
  private readonly transporter: SmtpTransporterLike;

  constructor(
    private readonly config: SmtpEmailConfig,
    transporter?: SmtpTransporterLike,
  ) {
    this.transporter =
      transporter ??
      nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
          user: config.user,
          pass: config.pass,
        },
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 7000,
      });
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const info = await this.transporter.sendMail({
      from: formatEmailFromAddress(this.config.from, input.fromName),
      to: input.to,
      replyTo: input.replyTo,
      subject: input.subject,
      text: input.text,
      html: input.html,
      ...(Array.isArray(input.attachments) && input.attachments.length > 0
        ? { attachments: input.attachments }
        : {}),
    });

    return {
      sent: true,
      messageId: info.messageId,
    };
  }
}
