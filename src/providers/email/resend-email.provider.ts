import {
  EmailProvider,
  SendEmailInput,
  SendEmailResult,
  formatEmailFromAddress,
} from './email.provider';

export interface ResendEmailConfig {
  apiKey: string;
  from: string;
  apiUrl?: string;
  timeoutMs?: number;
}

export class ResendEmailProvider implements EmailProvider {
  readonly name = 'resend';

  constructor(
    private readonly config: ResendEmailConfig,
    private readonly fetchFn: typeof fetch = globalThis.fetch,
  ) {}

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const controller = new AbortController();
    const timeoutMs = this.config.timeoutMs ?? 8000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await this.fetchFn(
        this.config.apiUrl ?? 'https://api.resend.com/emails',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: formatEmailFromAddress(this.config.from, input.fromName),
            to: [input.to],
            ...(input.replyTo ? { reply_to: input.replyTo } : {}),
            subject: input.subject,
            ...(input.html ? { html: input.html } : {}),
            text: input.text,
            ...(Array.isArray(input.attachments) && input.attachments.length > 0
              ? {
                  attachments: input.attachments.map((att) => ({
                    filename: att.filename,
                    content: Buffer.isBuffer(att.content)
                      ? att.content.toString('base64')
                      : att.content,
                  })),
                }
              : {}),
          }),
          signal: controller.signal,
        },
      );

      if (!response.ok) {
        const rawBody = await response.text().catch(() => '');
        const detail = rawBody.slice(0, 300) || response.statusText;
        throw new Error(`Resend HTTP ${response.status}: ${detail}`);
      }

      const data = (await response.json().catch(() => ({}))) as { id?: string };
      return {
        sent: true,
        messageId: data.id,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
