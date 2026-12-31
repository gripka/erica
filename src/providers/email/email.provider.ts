export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  fromName?: string;
  attachments?: EmailAttachment[];
}

export function formatEmailFromAddress(
  configuredFrom: string,
  fromName?: string | null,
): string {
  const safeName = (fromName ?? '')
    .replace(/[\r\n"<>\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  if (!safeName) {
    return configuredFrom;
  }
  const bracketMatch = configuredFrom.match(/<([^<>\s]+@[^<>\s]+)>/);
  const address = bracketMatch?.[1] ?? configuredFrom.trim();
  if (!address.includes('@')) {
    return configuredFrom;
  }
  return `${safeName} <${address}>`;
}

export interface SendEmailResult {
  sent: boolean;
  skippedReason?: string;
  messageId?: string;
}

export interface EmailLogger {
  info?: (obj: unknown, msg?: string) => void;
  warn: (obj: unknown, msg?: string) => void;
  error: (obj: unknown, msg?: string) => void;
}

export interface EmailProvider {
  readonly name: string;
  sendEmail(input: SendEmailInput): Promise<SendEmailResult>;
}
