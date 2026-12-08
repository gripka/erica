export interface IncomingWhatsAppMessage {
  phone: string;
  text: string;
  instance?: string;
  rawMessageId?: string;
}

export interface SendTextOptions {
  instance?: string;
}

export interface WhatsAppProvider {
  sendText(to: string, message: string, options?: SendTextOptions): Promise<void>;
  parseWebhook(payload: unknown): IncomingWhatsAppMessage | null;
}
