import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone } from '../src/lib/phone';
import { EvolutionApiProvider } from '../src/providers/whatsapp/evolution-api.provider';

describe('phone helpers', () => {
  it('normalizes JID and BR local numbers', () => {
    expect(normalizePhone('11999998888')).toBe('5511999998888');
    expect(normalizePhone('5511999998888@s.whatsapp.net')).toBe('5511999998888');
    expect(normalizePhone('(11) 99999-8888')).toBe('5511999998888');
  });

  it('masks phone numbers for LGPD-safe logging', () => {
    expect(maskPhone('5511999998888')).toBe('5511***8888');
  });
});

describe('EvolutionApiProvider.parseWebhook', () => {
  const provider = new EvolutionApiProvider({
    apiUrl: 'http://evolution-api:8080',
    apiKey: 'test-key',
    defaultInstance: 'psicologo-principal',
  });

  it('parses standard MESSAGES_UPSERT conversation text', () => {
    const parsed = provider.parseWebhook({
      event: 'messages.upsert',
      instance: 'psicologo-principal',
      data: {
        key: {
          remoteJid: '5511988887777@s.whatsapp.net',
          fromMe: false,
          id: 'MSG-1',
        },
        message: {
          conversation: '  Olá, quero agendar  ',
        },
      },
    });

    expect(parsed).toEqual({
      phone: '5511988887777',
      text: 'Olá, quero agendar',
      instance: 'psicologo-principal',
      rawMessageId: 'MSG-1',
    });
  });

  it('parses extendedTextMessage payloads', () => {
    const parsed = provider.parseWebhook({
      event: 'MESSAGES_UPSERT',
      instance: 'psicologo-principal',
      data: {
        key: {
          remoteJid: '5511988887777@s.whatsapp.net',
          fromMe: false,
        },
        message: {
          extendedTextMessage: {
            text: '1',
          },
        },
      },
    });

    expect(parsed?.text).toBe('1');
  });

  it('ignores fromMe messages and group messages', () => {
    expect(
      provider.parseWebhook({
        event: 'messages.upsert',
        data: {
          key: {
            remoteJid: '5511988887777@s.whatsapp.net',
            fromMe: true,
          },
          message: { conversation: 'oi' },
        },
      }),
    ).toBeNull();

    expect(
      provider.parseWebhook({
        event: 'messages.upsert',
        data: {
          key: {
            remoteJid: '120363000000000@g.us',
            fromMe: false,
          },
          message: { conversation: 'oi grupo' },
        },
      }),
    ).toBeNull();
  });
});
