import QRCode from 'qrcode';

export type PixKeyType = 'CPF' | 'CNPJ' | 'EMAIL' | 'PHONE' | 'RANDOM';

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

export function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizePixText(
  value: string,
  maxLength: number,
  fallback: string,
): string {
  const cleaned = stripAccents(value)
    .toUpperCase()
    .replace(/[^A-Z0-9 .\-/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const effective = cleaned.length > 0 ? cleaned : fallback;
  return effective.slice(0, maxLength);
}

export function normalizePixKey(
  rawKey: string,
  keyType?: string | null,
): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '';

  const type = (keyType || '').toUpperCase();
  if (type === 'CPF' || type === 'CNPJ') {
    return trimmed.replace(/\D/g, '');
  }
  if (type === 'PHONE') {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
      return `+${digits}`;
    }
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
    return trimmed.startsWith('+') ? `+${digits}` : digits;
  }
  if (type === 'EMAIL') {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

export function normalizePixTxId(rawTxId?: string | null): string {
  const cleaned = stripAccents(rawTxId ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 25);
  return cleaned.length > 0 ? cleaned : 'SESSAO';
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function formatBrlCents(cents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(cents / 100);
}

export interface GeneratePixBrCodeInput {
  pixKey: string;
  pixKeyType?: string | null;
  recipientName: string;
  recipientCity?: string | null;
  amountCents: number;
  txId?: string | null;
}

export function generatePixBrCode(input: GeneratePixBrCodeInput): string {
  const normalizedKey = normalizePixKey(input.pixKey, input.pixKeyType);
  if (!normalizedKey) {
    throw new Error('Chave Pix inválida ou não configurada.');
  }
  if (!Number.isFinite(input.amountCents) || input.amountCents <= 0) {
    throw new Error('O valor da sessão deve ser maior que zero para gerar o Pix.');
  }

  const merchantAccountInfo = tlv(
    '26',
    tlv('00', 'br.gov.bcb.pix') + tlv('01', normalizedKey),
  );
  const amountStr = (Math.round(input.amountCents) / 100).toFixed(2);
  const merchantName = normalizePixText(input.recipientName, 25, 'CONSULTORIO');
  const merchantCity = normalizePixText(
    input.recipientCity || 'SAO PAULO',
    15,
    'SAO PAULO',
  );
  const additionalData = tlv('62', tlv('05', normalizePixTxId(input.txId)));

  const bodyWithoutCrc =
    tlv('00', '01') +
    merchantAccountInfo +
    tlv('52', '0000') +
    tlv('53', '986') +
    tlv('54', amountStr) +
    tlv('58', 'BR') +
    tlv('59', merchantName) +
    tlv('60', merchantCity) +
    additionalData +
    '6304';

  return bodyWithoutCrc + crc16Ccitt(bodyWithoutCrc);
}

export async function generatePixQrCodeDataUrl(brCode: string): Promise<string> {
  return QRCode.toDataURL(brCode, {
    errorCorrectionLevel: 'M',
    width: 280,
    margin: 1,
  });
}
