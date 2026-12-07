import { normalizePhone } from '../../lib/phone';
import {
  IncomingWhatsAppMessage,
  SendTextOptions,
  WhatsAppProvider,
} from './whatsapp.provider';

export interface EvolutionApiProviderConfig {
  apiUrl: string;
  apiKey: string;
  defaultInstance: string;
}

interface EvolutionWebhookPayload {
  event?: string;
  instance?: string;
  data?: {
    key?: {
      remoteJid?: string;
      fromMe?: boolean;
      id?: string;
    };
    message?: {
      conversation?: string;
      extendedTextMessage?: {
        text?: string;
      };
      ephemeralMessage?: {
        message?: {
          conversation?: string;
          extendedTextMessage?: {
            text?: string;
          };
        };
      };
    };
  };
}

export class EvolutionApiProvider implements WhatsAppProvider {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly defaultInstance: string;

  constructor(config: EvolutionApiProviderConfig) {
    this.apiUrl = config.apiUrl.replace(/\/+$/, '');
    this.apiKey = config.apiKey;
    this.defaultInstance = config.defaultInstance;
  }

  async sendText(to: string, message: string, options?: SendTextOptions): Promise<void> {
    const instance = options?.instance || this.defaultInstance;
    const targetNumber = normalizePhone(to);
    if (!targetNumber) {
      throw new Error('Número de destino inválido para envio via WhatsApp.');
    }

    const endpoint = `${this.apiUrl}/message/sendText/${encodeURIComponent(instance)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: this.apiKey,
      },
      body: JSON.stringify({
        number: targetNumber,
        text: message,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(
        `Evolution API error (${response.status}): ${errorBody || response.statusText}`,
      );
    }
  }

  parseWebhook(payload: unknown): IncomingWhatsAppMessage | null {
    if (!payload || typeof payload !== 'object') {
      return null;
    }

    const body = payload as EvolutionWebhookPayload;
    const event = body.event?.toUpperCase();
    if (event && event !== 'MESSAGES_UPSERT' && event !== 'MESSAGES.UPSERT') {
      return null;
    }

    const key = body.data?.key;
    if (!key || key.fromMe === true) {
      return null;
    }

    const remoteJid = key.remoteJid;
    if (
      !remoteJid ||
      remoteJid.endsWith('@g.us') ||
      remoteJid === 'status@broadcast'
    ) {
      return null;
    }

    const msg = body.data?.message;
    const unwrapped = msg?.ephemeralMessage?.message ?? msg;
    const text =
      unwrapped?.conversation ?? unwrapped?.extendedTextMessage?.text ?? '';

    const trimmedText = text.trim();
    if (!trimmedText) {
      return null;
    }

    const phone = normalizePhone(remoteJid);
    if (!phone) {
      return null;
    }

    return {
      phone,
      text: trimmedText,
      instance: body.instance,
      rawMessageId: key.id,
    };
  }
}
