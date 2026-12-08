/**
 * Normalizes WhatsApp / phone numbers into digits-only format.
 * Removes JID and device suffixes (e.g. :12@s.whatsapp.net), prepends Brazil DDI (55)
 * for 10/11-digit local numbers, and normalizes the Brazilian 9th mobile digit
 * (e.g. 551199998888 -> 5511999998888) while keeping landlines at 12 digits.
 */
export function normalizePhone(raw: string): string {
  const withoutJid = raw.split('@')[0] ?? raw;
  const withoutDevice = withoutJid.split(':')[0] ?? withoutJid;
  let digits = withoutDevice.replace(/\D/g, '');

  if (!digits) {
    return '';
  }

  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }

  // Brazilian mobile numbers without the 9th digit have 12 digits (55 + 2-digit DDD + [6-9]XXXXXXX)
  if (
    digits.length === 12 &&
    digits.startsWith('55') &&
    ['6', '7', '8', '9'].includes(digits[4] ?? '')
  ) {
    digits = `${digits.slice(0, 4)}9${digits.slice(4)}`;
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
