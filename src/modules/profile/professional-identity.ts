export type ProfessionalAvatarMode = 'custom' | 'google' | 'initials';

export interface ProfessionalIdentitySource {
  name?: string | null;
  displayName?: string | null;
  headline?: string | null;
  bio?: string | null;
  email?: string | null;
  publicEmail?: string | null;
  slug?: string | null;
  avatarUrl?: string | null;
  avatarMode?: string | null;
  avatarVersion?: number | null;
  profileCustomized?: boolean | null;
}

const HONORIFIC_PREFIXES = new Set([
  'dr',
  'dr.',
  'dra',
  'dra.',
  'psi',
  'psi.',
  'prof',
  'prof.',
  'profa',
  'profa.',
]);

export function resolveProfessionalDisplayName(
  prof: Pick<ProfessionalIdentitySource, 'name' | 'displayName'>,
): string {
  const display = prof.displayName?.trim();
  if (display && display.length > 0) {
    return display;
  }
  const accountName = prof.name?.trim();
  if (accountName && accountName.length > 0) {
    return accountName;
  }
  return 'Profissional';
}

export function resolveProfessionalPublicEmail(
  prof: Pick<ProfessionalIdentitySource, 'email' | 'publicEmail'>,
): string | null {
  const custom = prof.publicEmail?.trim();
  if (custom && custom.length > 0) {
    return custom;
  }
  const fallback = prof.email?.trim();
  if (fallback && fallback.length > 0) {
    return fallback;
  }
  return null;
}

export function resolveProfessionalInitials(name?: string | null): string {
  const raw = (name ?? '').trim();
  if (!raw) return 'VP';

  const parts = raw
    .split(/\s+/)
    .map((p) => p.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ0-9.]/g, ''))
    .filter(Boolean);

  if (parts.length === 0) return 'VP';

  const meaningful =
    parts.length > 1 && HONORIFIC_PREFIXES.has(parts[0]!.toLowerCase())
      ? parts.slice(1)
      : parts;

  const cleanLetters = (word: string): string =>
    word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '').toUpperCase();

  if (meaningful.length >= 2) {
    const first = cleanLetters(meaningful[0]!)[0] ?? '';
    const last = cleanLetters(meaningful[meaningful.length - 1]!)[0] ?? '';
    const combined = (first + last).trim();
    if (combined.length === 2) return combined;
  }

  const single = cleanLetters(meaningful[0] ?? parts[0] ?? '');
  if (single.length >= 2) return single.slice(0, 2);
  if (single.length === 1) return single;
  return 'VP';
}

export function normalizeAvatarMode(
  rawMode: string | null | undefined,
  googleAvatarUrl: string | null | undefined,
): ProfessionalAvatarMode {
  if (rawMode === 'custom' || rawMode === 'google' || rawMode === 'initials') {
    return rawMode;
  }
  return googleAvatarUrl && googleAvatarUrl.trim().length > 0
    ? 'google'
    : 'initials';
}

export interface ResolvedProfessionalAvatar {
  avatarMode: ProfessionalAvatarMode;
  avatarUrl: string | null;
  googleAvatarUrl: string | null;
  avatarVersion: number;
  initials: string;
}

export function resolveProfessionalAvatar(
  prof: ProfessionalIdentitySource,
): ResolvedProfessionalAvatar {
  const displayName = resolveProfessionalDisplayName(prof);
  const googleAvatarUrl = prof.avatarUrl?.trim() || null;
  const avatarMode = normalizeAvatarMode(prof.avatarMode, googleAvatarUrl);
  const avatarVersion =
    typeof prof.avatarVersion === 'number' && Number.isFinite(prof.avatarVersion)
      ? Math.max(0, Math.trunc(prof.avatarVersion))
      : 0;
  const slug = prof.slug?.trim() || '';

  let resolvedUrl: string | null = null;
  if (avatarMode === 'custom' && slug) {
    resolvedUrl = `/avatars/${encodeURIComponent(slug)}?v=${avatarVersion}`;
  } else if (avatarMode === 'google' && googleAvatarUrl) {
    resolvedUrl = googleAvatarUrl;
  } else {
    resolvedUrl = null;
  }

  return {
    avatarMode,
    avatarUrl: resolvedUrl,
    googleAvatarUrl,
    avatarVersion,
    initials: resolveProfessionalInitials(displayName),
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Shared SSR helper to render a circular avatar image or typographic initials monogram
 * (#134a31 on #e6efe9 with hairline border). Zero inline event handlers (CSP-safe).
 */
export function renderProfessionalAvatarMarkup(options: {
  displayName: string;
  avatarUrl: string | null;
  initials?: string;
  sizePx?: number;
  imgId?: string;
  initialsId?: string;
  imgClass?: string;
  initialsClass?: string;
}): string {
  const size = options.sizePx ?? 48;
  const initials = escapeHtmlAttr(
    options.initials ?? resolveProfessionalInitials(options.displayName),
  );
  const safeAlt = escapeHtmlAttr(`Foto de ${options.displayName}`);
  const imgIdAttr = options.imgId ? ` id="${escapeHtmlAttr(options.imgId)}"` : '';
  const initIdAttr = options.initialsId
    ? ` id="${escapeHtmlAttr(options.initialsId)}"`
    : '';
  const imgClass = escapeHtmlAttr(options.imgClass ?? 'vp-avatar-img');
  const initClass = escapeHtmlAttr(options.initialsClass ?? 'vp-avatar-initials');

  if (options.avatarUrl) {
    return (
      `<img${imgIdAttr} src="${escapeHtmlAttr(options.avatarUrl)}" class="${imgClass}" width="${size}" height="${size}" decoding="async" referrerpolicy="no-referrer" alt="${safeAlt}" />` +
      `<span${initIdAttr} class="${initClass} hidden" aria-hidden="true">${initials}</span>`
    );
  }

  return (
    `<img${imgIdAttr} src="" class="${imgClass} hidden" width="${size}" height="${size}" decoding="async" referrerpolicy="no-referrer" alt="${safeAlt}" />` +
    `<span${initIdAttr} class="${initClass}" aria-label="${safeAlt}">${initials}</span>`
  );
}
