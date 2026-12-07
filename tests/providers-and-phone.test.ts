import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone } from '../src/lib/phone';
import { EvolutionApiProvider } from '../src/providers/whatsapp/evolution-api.provider';

describe('phone helpers', () => {
  it('normalizes JID, device suffix, and BR 9th digit consistently', () => {
    expect(normalizePhone('11999998888')).toBe('5511999998888');
    expect(normalizePhone('5511999998888@s.whatsapp.net')).toBe('5511999998888');
    expect(normalizePhone('551199998888:12@s.whatsapp.net')).toBe('5511999998888');
    expect(normalizePhone('1199998888')).toBe('5511999998888');
    expect(normalizePhone('551132324455@s.whatsapp.net')).toBe('551132324455');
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

    expect(
      provider.parseWebhook({
        event: 'messages.upsert',
        data: {
          key: {
            remoteJid: 'status@broadcast',
            fromMe: false,
          },
          message: { conversation: 'status' },
        },
      }),
    ).toBeNull();

    expect(
      provider.parseWebhook({
        event: 'messages.upsert',
        data: {
          key: {
            remoteJid: '120363000000000@newsletter',
            fromMe: false,
          },
          message: { conversation: 'canal' },
        },
      }),
    ).toBeNull();

    expect(
      provider.parseWebhook({
        event: 'CONNECTION_UPDATE',
        data: {},
      }),
    ).toBeNull();

    expect(
      provider.parseWebhook({
        event: 'messages.upsert',
        data: {
          key: {
            remoteJid: '5511988887777@s.whatsapp.net',
            fromMe: false,
          },
          message: { audioMessage: { seconds: 5 } },
        },
      }),
    ).toBeNull();
  });

  it('parses button/list/ephemeral replies and normalizes missing BR 9th digit', () => {
    const buttonRes = provider.parseWebhook({
      event: 'MESSAGES_UPSERT',
      instance: 'psicologo-principal',
      data: {
        key: {
          remoteJid: '551198887777@s.whatsapp.net',
          fromMe: false,
        },
        message: {
          ephemeralMessage: {
            message: {
              buttonsResponseMessage: {
                selectedDisplayText: '1',
              },
            },
          },
        },
      },
    });

    expect(buttonRes).toEqual({
      phone: '5511998887777',
      text: '1',
      instance: 'psicologo-principal',
      rawMessageId: undefined,
    });

    const listRes = provider.parseWebhook({
      event: 'messages.upsert',
      data: {
        key: {
          remoteJid: '123456@lid',
          remoteJidAlt: '5511999998888@s.whatsapp.net',
          fromMe: false,
        },
        message: {
          listResponseMessage: {
            title: '2',
          },
        },
      },
    });

    expect(listRes?.phone).toBe('5511999998888');
    expect(listRes?.text).toBe('2');
  });
});
