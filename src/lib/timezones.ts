import { DateTime } from 'luxon';

const FRIENDLY_TIMEZONE_LABELS: Record<string, string> = {
  'America/Sao_Paulo': 'Horário de Brasília',
  'America/Fortaleza': 'Horário de Brasília',
  'America/Recife': 'Horário de Brasília',
  'America/Bahia': 'Horário de Brasília',
  'America/Belem': 'Horário de Brasília',
  'America/Maceio': 'Horário de Brasília',
  'America/Araguaina': 'Horário de Brasília',
  'America/Santarem': 'Horário de Brasília',
  'America/Manaus': 'Horário de Manaus',
  'America/Porto_Velho': 'Horário de Manaus',
  'America/Boa_Vista': 'Horário de Manaus',
  'America/Cuiaba': 'Horário de Mato Grosso',
  'America/Campo_Grande': 'Horário de Mato Grosso',
  'America/Rio_Branco': 'Horário do Acre',
  'America/Eirunepe': 'Horário do Acre',
  'America/Noronha': 'Horário de Fernando de Noronha',
};

export function formatFriendlyTimezoneLabel(
  tz?: string | null,
  referenceDate = new Date(),
): string {
  const clean = (tz ?? '').trim();
  if (!clean) {
    return 'Horário de Brasília';
  }

  const mapped = FRIENDLY_TIMEZONE_LABELS[clean];
  if (mapped) {
    return mapped;
  }

  const dt = DateTime.fromJSDate(referenceDate, { zone: clean });
  if (!dt.isValid) {
    return 'Horário de Brasília';
  }

  return `${clean} (UTC${dt.toFormat('ZZ')})`;
}
