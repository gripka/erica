export const PANEL_SUBROUTES = [
  '/painel',
  '/painel/nova-consulta',
  '/painel/agenda',
  '/painel/pedidos',
  '/painel/pacientes',
  '/painel/financeiro',
  '/painel/horarios',
  '/painel/sala',
  '/painel/clinica',
  '/painel/configuracoes',
] as const;

export type PanelSubroute = (typeof PANEL_SUBROUTES)[number];

export interface PublicSiteConfig {
  baseUrl: string;
  host: string;
  contactEmail: string;
  privacyEmail: string;
  supportEmail: string;
  generalContactEmail: string;
}

const DEFAULT_PUBLIC_BASE_URL = 'https://vernapsi.com.br';
const DEFAULT_PRIVACY_EMAIL = 'privacidade@vernapsi.com.br';
const DEFAULT_SUPPORT_EMAIL = 'suporte@vernapsi.com.br';
const DEFAULT_GENERAL_CONTACT_EMAIL = 'contato@vernapsi.com.br';

function isLocalOrIpHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (!lower || lower === 'localhost' || lower.endsWith('.local')) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    return true;
  }
  if (lower.includes(':') || lower.startsWith('[')) {
    return true;
  }
  return false;
}

/**
 * Prevents open redirects by accepting only known panel sub-routes or clinic invite links.
 */
export function sanitizePanelReturnPath(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return '/painel';
  }
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/painel';
  }
  const pathOnly = (trimmed.split('?')[0] ?? '').split('#')[0] ?? '';
  const normalized =
    pathOnly.length > 1 ? pathOnly.replace(/\/+$/, '') : pathOnly;
  if (/^\/convite-consultorio\/[A-Za-z0-9_-]{16,128}$/.test(normalized)) {
    return normalized;
  }
  if (normalized === '/acesso') {
    const qIdx = trimmed.indexOf('?');
    if (qIdx !== -1) {
      const params = new URLSearchParams(trimmed.slice(qIdx + 1).split('#')[0] ?? '');
      const codigo = (params.get('codigo') ?? '').trim();
      if (/^[A-Za-z0-9-]{4,40}$/.test(codigo)) {
        return `/acesso?codigo=${encodeURIComponent(codigo)}`;
      }
    }
    return '/acesso';
  }
  return (PANEL_SUBROUTES as readonly string[]).includes(normalized)
    ? (normalized as PanelSubroute)
    : '/painel';
}

/**
 * Resolves public base URL, display host, and privacy contact email from APP_BASE_URL.
 */
export function resolvePublicSiteConfig(
  appBaseUrl?: string,
  contactEmailOverride?: string,
): PublicSiteConfig {
  const candidate = (appBaseUrl ?? '').trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(candidate || DEFAULT_PUBLIC_BASE_URL);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      parsed = new URL(DEFAULT_PUBLIC_BASE_URL);
    }
  } catch {
    parsed = new URL(DEFAULT_PUBLIC_BASE_URL);
  }

  const baseUrl = `${parsed.protocol}//${parsed.host}`;
  const customEmail = contactEmailOverride?.trim();
  const isLocal = isLocalOrIpHost(parsed.hostname);
  const rootDomain = parsed.hostname
    .toLowerCase()
    .replace(/^(www|agenda)\./, '');
  const privacyEmail = customEmail
    ? customEmail
    : isLocal
      ? DEFAULT_PRIVACY_EMAIL
      : `privacidade@${rootDomain}`;
  const supportEmail = isLocal
    ? DEFAULT_SUPPORT_EMAIL
    : `suporte@${rootDomain}`;
  const generalContactEmail = isLocal
    ? DEFAULT_GENERAL_CONTACT_EMAIL
    : `contato@${rootDomain}`;

  return {
    baseUrl,
    host: parsed.host,
    contactEmail: privacyEmail,
    privacyEmail,
    supportEmail,
    generalContactEmail,
  };
}

/**
 * Resolves Google OAuth callback URI respecting an explicit GOOGLE_REDIRECT_URI override.
 */
export function resolveGoogleRedirectUri(env: {
  APP_BASE_URL: string;
  GOOGLE_REDIRECT_URI?: string;
}): string {
  const override = env.GOOGLE_REDIRECT_URI?.trim();
  if (override) {
    return override.replace(/\/+$/, '');
  }
  const base = env.APP_BASE_URL.trim().replace(/\/+$/, '');
  return `${base}/auth/google/callback`;
}

/**
 * Computes allowed CORS origins for transition between existing domain and vernapsi.com.br.
 */
export function resolveAllowedOrigins(appBaseUrl?: string): Set<string> {
  const allowed = new Set<string>([
    'https://vernapsi.com.br',
    'https://www.vernapsi.com.br',
  ]);
  const candidate = (appBaseUrl ?? '').trim();
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        allowed.add(parsed.origin);
      }
    } catch {
      // ignore invalid URL
    }
  }
  return allowed;
}
