import { AppEnv } from '../config/env';

export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'Lax' | 'Strict' | 'None';
  path?: string;
  maxAgeSeconds?: number;
}

export function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) {
    return result;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      continue;
    }
    const name = part.slice(0, eqIdx).trim();
    const rawValue = part.slice(eqIdx + 1).trim();
    if (!name) {
      continue;
    }
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }

  return result;
}

export function serializeCookie(
  name: string,
  value: string,
  options: CookieOptions = {},
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path ?? '/'}`);
  if (options.maxAgeSeconds !== undefined) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSeconds))}`);
  }
  if (options.httpOnly !== false) {
    parts.push('HttpOnly');
  }
  if (options.sameSite) {
    parts.push(`SameSite=${options.sameSite}`);
  }
  if (options.secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function isSecureCookieEnv(
  env: Pick<AppEnv, 'NODE_ENV' | 'APP_BASE_URL'>,
): boolean {
  return env.NODE_ENV === 'production' || env.APP_BASE_URL.startsWith('https://');
}

export function isSecureCookieRequest(
  env: Pick<AppEnv, 'NODE_ENV' | 'APP_BASE_URL'>,
  request?: {
    protocol?: string;
    headers?: Record<string, string | string[] | undefined>;
  },
): boolean {
  if (isSecureCookieEnv(env)) {
    return true;
  }
  if (!request) {
    return false;
  }
  if (request.protocol === 'https') {
    return true;
  }
  const forwardedProto = request.headers?.['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0]?.trim().toLowerCase() === 'https';
  }
  if (Array.isArray(forwardedProto)) {
    return forwardedProto[0]?.trim().toLowerCase() === 'https';
  }
  return false;
}
