/**
 * Normalizes WhatsApp / phone numbers into digits-only format.
 * Removes JID suffixes (e.g. @s.whatsapp.net) and prepends Brazil DDI (55)
 * when receiving a standard 10 or 11 digit local number.
 */
export function normalizePhone(raw: string): string {
  const withoutJid = raw.split('@')[0] ?? raw;
  const digits = withoutJid.replace(/\D/g, '');

  if (!digits) {
    return '';
  }

  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    return `55${digits}`;
  }

  return digits;
}

/**
 * Masks phone number for LGPD-safe operational logging (keeps country/DDD + last 4 digits).
 */
export function maskPhone(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length <= 4) {
    return '****';
  }
  const prefix = digits.slice(0, Math.min(4, digits.length - 4));
  const suffix = digits.slice(-4);
  return `${prefix}***${suffix}`;
}
