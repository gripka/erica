import { normalizePhone } from '../../lib/phone';
import {
  IncomingWhatsAppMessage,
  SendTextOptions,
  WhatsAppProvider,
} from './whatsapp.provider';

export interface MockSentMessage {
  to: string;
  message: string;
  instance?: string;
  sentAt: Date;
}

export class MockWhatsAppProvider implements WhatsAppProvider {
  private readonly outbox = new Map<string, MockSentMessage[]>();

  async sendText(to: string, message: string, options?: SendTextOptions): Promise<void> {
    const normalized = normalizePhone(to);
    const entry: MockSentMessage = {
      to: normalized,
      message,
      instance: options?.instance,
      sentAt: new Date(),
    };
    const list = this.outbox.get(normalized) ?? [];
    list.push(entry);
    this.outbox.set(normalized, list);
  }

  parseWebhook(payload: unknown): IncomingWhatsAppMessage | null {
    if (!payload || typeof payload !== 'object') {
      return null;
    }

    const raw = payload as { phone?: unknown; message?: unknown; instance?: unknown };
    if (typeof raw.phone !== 'string' || typeof raw.message !== 'string') {
      return null;
    }

    const phone = normalizePhone(raw.phone);
    const text = raw.message.trim();
    if (!phone || !text) {
      return null;
    }

    return {
      phone,
      text,
      instance: typeof raw.instance === 'string' ? raw.instance : undefined,
    };
  }

  getOutbox(phone: string): MockSentMessage[] {
    const normalized = normalizePhone(phone);
    return [...(this.outbox.get(normalized) ?? [])];
  }

  consumeOutbox(phone: string): MockSentMessage[] {
    const normalized = normalizePhone(phone);
    const messages = this.outbox.get(normalized) ?? [];
    this.outbox.delete(normalized);
    return messages;
  }

  clearAll(): void {
    this.outbox.clear();
  }
}
