import { AppEnv } from '../../config/env';
import { DisabledWhatsAppProvider } from './disabled-whatsapp.provider';
import { EvolutionApiProvider } from './evolution-api.provider';
import { MockWhatsAppProvider } from './mock-whatsapp.provider';
import { WhatsAppProvider } from './whatsapp.provider';

export function createWhatsAppProvider(env: AppEnv): WhatsAppProvider {
  if (env.WHATSAPP_PROVIDER === 'disabled') {
    return new DisabledWhatsAppProvider();
  }

  if (env.WHATSAPP_PROVIDER === 'evolution') {
    if (!env.EVOLUTION_API_URL || !env.EVOLUTION_API_KEY) {
      throw new Error(
        'EVOLUTION_API_URL e EVOLUTION_API_KEY são obrigatórios para WHATSAPP_PROVIDER=evolution',
      );
    }

    return new EvolutionApiProvider({
      apiUrl: env.EVOLUTION_API_URL,
      apiKey: env.EVOLUTION_API_KEY,
      defaultInstance: env.EVOLUTION_DEFAULT_INSTANCE ?? 'psicologo-principal',
    });
  }

  return new MockWhatsAppProvider();
}
