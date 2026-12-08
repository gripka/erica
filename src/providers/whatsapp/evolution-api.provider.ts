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

interface EvolutionMessageContent {
  conversation?: string;
  extendedTextMessage?: {
    text?: string;
  };
  buttonsResponseMessage?: {
    selectedDisplayText?: string;
    selectedButtonId?: string;
  };
  templateButtonReplyMessage?: {
    selectedDisplayText?: string;
    selectedId?: string;
  };
  listResponseMessage?: {
    title?: string;
    singleSelectReply?: {
      selectedRowId?: string;
    };
  };
  ephemeralMessage?: {
    message?: EvolutionMessageContent;
  };
  viewOnceMessage?: {
    message?: EvolutionMessageContent;
  };
  viewOnceMessageV2?: {
    message?: EvolutionMessageContent;
  };
}

interface EvolutionWebhookPayload {
  event?: string;
  instance?: string;
  data?: {
    key?: {
      remoteJid?: string;
      remoteJidAlt?: string;
      fromMe?: boolean;
      id?: string;
    };
    message?: EvolutionMessageContent;
  };
}

function unwrapMessageContent(
  message: EvolutionMessageContent | undefined,
): EvolutionMessageContent | undefined {
  let current = message;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const nested =
      current.ephemeralMessage?.message ??
      current.viewOnceMessage?.message ??
      current.viewOnceMessageV2?.message;
    if (!nested) {
      break;
    }
    current = nested;
  }
  return current;
}

function extractTextFromMessage(message: EvolutionMessageContent | undefined): string {
  const unwrapped = unwrapMessageContent(message);
  if (!unwrapped) {
    return '';
  }

  return (
    unwrapped.conversation ??
    unwrapped.extendedTextMessage?.text ??
    unwrapped.buttonsResponseMessage?.selectedDisplayText ??
    unwrapped.buttonsResponseMessage?.selectedButtonId ??
    unwrapped.templateButtonReplyMessage?.selectedDisplayText ??
    unwrapped.templateButtonReplyMessage?.selectedId ??
    unwrapped.listResponseMessage?.title ??
    unwrapped.listResponseMessage?.singleSelectReply?.selectedRowId ??
    ''
  );
}

function isIgnoredJid(jid: string): boolean {
  const normalized = jid.trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'status@broadcast' ||
    normalized.endsWith('@g.us') ||
    normalized.endsWith('@broadcast') ||
    normalized.endsWith('@newsletter')
  );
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

    const candidateJid =
      key.remoteJid && key.remoteJid.toLowerCase().endsWith('@lid') && key.remoteJidAlt
        ? key.remoteJidAlt
        : key.remoteJid;

    if (!candidateJid || isIgnoredJid(candidateJid)) {
      return null;
    }

    // Only accept individual WhatsApp user JIDs (or plain numbers)
    if (candidateJid.includes('@') && !candidateJid.toLowerCase().endsWith('@s.whatsapp.net')) {
      return null;
    }

    const text = extractTextFromMessage(body.data?.message).trim();
    if (!text) {
      return null;
    }

    const phone = normalizePhone(candidateJid);
    if (!phone) {
      return null;
    }

    return {
      phone,
      text,
      instance: body.instance,
      rawMessageId: key.id,
    };
  }
}
