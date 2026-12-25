import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const CIPHER_PREFIX = 'v1';

function parseAesKey(hexKey: string): Buffer {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error('TOKEN_ENCRYPTION_KEY inválida (esperados 64 dígitos hexadecimais).');
  }
  return Buffer.from(hexKey, 'hex');
}

export function encryptSecret(plaintext: string, hexKey: string): string {
  const key = parseAesKey(hexKey);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [
    CIPHER_PREFIX,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptSecret(encoded: string, hexKey: string): string {
  const key = parseAesKey(hexKey);
  const parts = encoded.split('.');
  if (parts.length !== 4 || parts[0] !== CIPHER_PREFIX) {
    throw new Error('Formato de token criptografado inválido.');
  }

  const [, ivB64, tagB64, cipherB64] = parts;
  if (!ivB64 || !tagB64 || !cipherB64) {
    throw new Error('Token criptografado incompleto.');
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function signToken(
  payload: Record<string, unknown>,
  secret: string,
): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySignedToken<T extends Record<string, unknown>>(
  token: string,
  secret: string,
): T | null {
  if (!token || !secret) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as T & { exp?: unknown };
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateRandomState(): string {
  return randomBytes(24).toString('base64url');
}

export const CLINICAL_CIPHER_PREFIX = 'enc:v1:';

export class ClinicalCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClinicalCryptoError';
  }
}

export function isEncryptedClinicalText(value: string): boolean {
  return value.startsWith(CLINICAL_CIPHER_PREFIX);
}

export function deriveClinicalKeyFromSecret(secret: string): string {
  return createHmac('sha256', secret)
    .update('agenda-psicologia:clinical-data:v1')
    .digest('hex');
}

export interface ClinicalEncryptionKeySet {
  primaryKey: string;
  fallbackKeys: string[];
}

export function resolveClinicalEncryptionKeys(env: {
  NODE_ENV?: string;
  CLINICAL_DATA_ENCRYPTION_KEY?: string;
  TOKEN_ENCRYPTION_KEY?: string;
  SESSION_SECRET?: string;
  ADMIN_API_KEY: string;
}): ClinicalEncryptionKeySet {
  if (env.NODE_ENV === 'production' && !env.CLINICAL_DATA_ENCRYPTION_KEY) {
    throw new ClinicalCryptoError(
      'CLINICAL_DATA_ENCRYPTION_KEY é obrigatória em produção.',
    );
  }

  const candidates = [
    env.CLINICAL_DATA_ENCRYPTION_KEY,
    env.TOKEN_ENCRYPTION_KEY
      ? deriveClinicalKeyFromSecret(env.TOKEN_ENCRYPTION_KEY)
      : undefined,
    env.SESSION_SECRET
      ? deriveClinicalKeyFromSecret(env.SESSION_SECRET)
      : undefined,
    deriveClinicalKeyFromSecret(env.ADMIN_API_KEY),
  ].filter((value): value is string => Boolean(value));

  const deduplicated: string[] = [];
  for (const key of candidates) {
    if (!deduplicated.includes(key)) {
      deduplicated.push(key);
    }
  }

  return {
    primaryKey: deduplicated[0]!,
    fallbackKeys: deduplicated.slice(1),
  };
}

export function encryptClinicalText(
  plaintext: string,
  hexKey: string,
  aad?: string,
): string {
  const key = parseAesKey(hexKey);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${CLINICAL_CIPHER_PREFIX}${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptClinicalText(
  stored: string,
  primaryHexKey: string,
  options: { aad?: string; fallbackKeys?: string[] } = {},
): string {
  if (!isEncryptedClinicalText(stored)) {
    return stored;
  }

  const rawPayload = stored.slice(CLINICAL_CIPHER_PREFIX.length);
  const parts = rawPayload.split('.');
  if (parts.length !== 3) {
    throw new ClinicalCryptoError('Falha ao descriptografar dado clínico.');
  }

  const [ivB64, tagB64, cipherB64] = parts;
  if (!ivB64 || !tagB64 || cipherB64 === undefined) {
    throw new ClinicalCryptoError('Falha ao descriptografar dado clínico.');
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');

  if (iv.length !== 12 || tag.length !== 16) {
    throw new ClinicalCryptoError('Falha ao descriptografar dado clínico.');
  }

  const keysToTry = [primaryHexKey, ...(options.fallbackKeys ?? [])];
  const seenKeys = new Set<string>();

  for (const candidateKey of keysToTry) {
    if (!candidateKey || seenKeys.has(candidateKey)) {
      continue;
    }
    seenKeys.add(candidateKey);

    try {
      const key = parseAesKey(candidateKey);
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      if (options.aad) {
        decipher.setAAD(Buffer.from(options.aad, 'utf8'));
      }
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      // Try next key in rotation chain
    }
  }

  throw new ClinicalCryptoError('Falha ao descriptografar dado clínico.');
}

export interface ClinicalCipherEnvelope {
  ciphertext: string;
  iv: string;
  tag: string;
}

/**
 * Encrypts clinical plaintext into separate ciphertext/iv/tag columns using AES-256-GCM + AAD.
 */
export function encryptClinicalEnvelope(
  plaintext: string,
  hexKey: string,
  aad?: string,
): ClinicalCipherEnvelope {
  const key = parseAesKey(hexKey);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  if (aad) {
    cipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64url'),
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
  };
}

/**
 * Decrypts clinical ciphertext/iv/tag columns with key-rotation fallback and AAD verification.
 */
export function decryptClinicalEnvelope(
  envelope: ClinicalCipherEnvelope,
  primaryHexKey: string,
  options: { aad?: string; fallbackKeys?: string[] } = {},
): string {
  const iv = Buffer.from(envelope.iv, 'base64url');
  const tag = Buffer.from(envelope.tag, 'base64url');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64url');
  if (iv.length !== 12 || tag.length !== 16) {
    throw new ClinicalCryptoError('Falha ao descriptografar envelope clínico.');
  }

  const keysToTry = [primaryHexKey, ...(options.fallbackKeys ?? [])];
  const seenKeys = new Set<string>();
  for (const candidateKey of keysToTry) {
    if (!candidateKey || seenKeys.has(candidateKey)) continue;
    seenKeys.add(candidateKey);
    try {
      const key = parseAesKey(candidateKey);
      const decipher = createDecipheriv('aes-256-gcm', key, iv);
      if (options.aad) {
        decipher.setAAD(Buffer.from(options.aad, 'utf8'));
      }
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      // Try next key in rotation chain
    }
  }
  throw new ClinicalCryptoError('Falha ao descriptografar envelope clínico.');
}
