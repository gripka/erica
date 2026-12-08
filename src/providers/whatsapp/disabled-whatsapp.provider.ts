import {
  IncomingWhatsAppMessage,
  SendTextOptions,
  WhatsAppProvider,
} from './whatsapp.provider';

/**
 * No-op WhatsApp provider used when automated messaging (Evolution API) is disabled.
 */
export class DisabledWhatsAppProvider implements WhatsAppProvider {
  async sendText(
    _to: string,
    _message: string,
    _options?: SendTextOptions,
  ): Promise<void> {
    return;
  }

  parseWebhook(_payload: unknown): IncomingWhatsAppMessage | null {
    return null;
  }
}
