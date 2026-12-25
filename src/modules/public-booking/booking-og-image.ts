import { createHash } from 'node:crypto';
import sharp from 'sharp';

export const BOOKING_OG_WIDTH = 1200;
export const BOOKING_OG_HEIGHT = 630;
export const BOOKING_OG_CACHE_CONTROL =
  'public, max-age=3600, stale-while-revalidate=86400';

const OG_FONT_FAMILY = 'Inter, DejaVu Sans, Liberation Sans, sans-serif';
const SAFE_GOOGLE_AVATAR_RE = /^https:\/\/lh[3-6]\.googleusercontent\.com\//i;
const MAX_AVATAR_FETCH_BYTES = 2_000_000;
const MAX_AVATAR_REDIRECTS = 2;
const OG_IMAGE_LRU_MAX_ENTRIES = 60;

class OgImageLruCache {
  private readonly entries = new Map<string, Buffer>();

  constructor(private readonly maxEntries = OG_IMAGE_LRU_MAX_ENTRIES) {}

  get(key: string): Buffer | null {
    const existing = this.entries.get(key);
    if (!existing) return null;
    // Refresh recency order
    this.entries.delete(key);
    this.entries.set(key, existing);
    return existing;
  }

  set(key: string, value: Buffer): void {
    if (this.entries.has(key)) {
      this.entries.delete(key);
    }
    this.entries.set(key, value);
    while (this.entries.size > this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) break;
      this.entries.delete(oldestKey);
    }
  }

  clear(): void {
    this.entries.clear();
  }

  get size(): number {
    return this.entries.size;
  }
}

const ogImageCache = new OgImageLruCache(OG_IMAGE_LRU_MAX_ENTRIES);

export function getCachedOgImage(key: string): Buffer | null {
  return ogImageCache.get(key);
}

export function setCachedOgImage(key: string, png: Buffer): void {
  ogImageCache.set(key, png);
}

export function clearOgImageCache(): void {
  ogImageCache.clear();
}

export function getOgImageCacheSize(): number {
  return ogImageCache.size;
}

export function escapeSvgXml(value: string): string {
  return String(value ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncateText(value: string, maxChars: number): string {
  const normalized = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length <= maxChars) return normalized;
  if (maxChars <= 1) return normalized.slice(0, maxChars);
  return `${normalized.slice(0, maxChars - 1).trimEnd()}…`;
}

export function wrapSvgLines(
  value: string,
  maxCharsPerLine: number,
  maxLines: number,
): string[] {
  const normalized = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized || maxLines <= 0) return [];

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i]!;
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      if (lines.length === maxLines) {
        const rest = [word, ...words.slice(i + 1)].join(' ');
        lines[maxLines - 1] = truncateText(
          `${lines[maxLines - 1]} ${rest}`,
          maxCharsPerLine,
        );
        return lines;
      }
      current = word.length > maxCharsPerLine ? truncateText(word, maxCharsPerLine) : word;
    } else {
      lines.push(truncateText(word, maxCharsPerLine));
      if (lines.length === maxLines) {
        return lines;
      }
      current = '';
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

export function computeOgVersionHash(
  parts: Array<string | number | boolean | null | undefined>,
): string {
  const payload = parts.map((p) => (p === null || p === undefined ? '' : String(p))).join('|');
  return createHash('sha256').update(payload, 'utf8').digest('hex').slice(0, 10);
}

export function buildModalitySentence(
  offersOnline?: boolean,
  offersInPerson?: boolean,
): string | null {
  const online = Boolean(offersOnline);
  const inPerson = Boolean(offersInPerson);
  if (online && inPerson) return 'Atendimento online e presencial';
  if (online) return 'Atendimento online';
  if (inPerson) return 'Atendimento presencial';
  return null;
}

export function buildModalityBadgeLabel(
  offersOnline?: boolean,
  offersInPerson?: boolean,
): string | null {
  const online = Boolean(offersOnline);
  const inPerson = Boolean(offersInPerson);
  if (online && inPerson) return 'Atendimento online · Presencial';
  if (online) return 'Atendimento online';
  if (inPerson) return 'Atendimento presencial';
  return null;
}

export function buildProfessionalBookingDescription(params: {
  name: string;
  crp?: string | null;
  offersOnline?: boolean;
  offersInPerson?: boolean;
}): string {
  const cleanName = params.name.replace(/\s+/g, ' ').trim();
  const cleanCrp = (params.crp ?? '').replace(/\s+/g, ' ').trim();
  const crpSuffix = cleanCrp ? ` (CRP ${cleanCrp})` : '';
  const modalitySentence = buildModalitySentence(
    params.offersOnline,
    params.offersInPerson,
  );
  const base = `Escolha o melhor horário para sua consulta com ${cleanName}${crpSuffix}.`;
  return modalitySentence ? `${base} ${modalitySentence}.` : base;
}

export function buildClinicBookingDescription(params: {
  name: string;
  description?: string | null;
}): string {
  const cleanDesc = (params.description ?? '').replace(/\s+/g, ' ').trim();
  if (cleanDesc) {
    return truncateText(cleanDesc, 160);
  }
  const cleanName = params.name.replace(/\s+/g, ' ').trim();
  return `Escolha o profissional e o melhor horário para sua consulta em ${cleanName}.`;
}

export function resolveOgDisplayHost(baseUrl?: string | null): string {
  const raw = (baseUrl ?? '').trim();
  if (!raw) return 'vernapsi.com.br';
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host.includes(':') ||
      host.startsWith('[')
    ) {
      return 'vernapsi.com.br';
    }
    return parsed.host;
  } catch {
    return 'vernapsi.com.br';
  }
}

export async function fetchSafeGoogleAvatarBuffer(
  url: string | null | undefined,
  fetchFn: typeof fetch = globalThis.fetch,
): Promise<Buffer | null> {
  if (process.env.NODE_ENV === 'test' && fetchFn === globalThis.fetch) return null;
  let currentUrl = (url ?? '').trim();
  if (!currentUrl || !SAFE_GOOGLE_AVATAR_RE.test(currentUrl)) return null;

  try {
    for (let redirectCount = 0; redirectCount <= MAX_AVATAR_REDIRECTS; redirectCount += 1) {
      const response = await fetchFn(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(1800),
        headers: { Accept: 'image/webp,image/png,image/jpeg' },
      });

      if (
        response.status === 301 ||
        response.status === 302 ||
        response.status === 303 ||
        response.status === 307 ||
        response.status === 308
      ) {
        if (redirectCount >= MAX_AVATAR_REDIRECTS) {
          return null;
        }
        const location = response.headers.get('location')?.trim();
        if (!location) return null;
        let resolved: string;
        try {
          resolved = new URL(location, currentUrl).toString();
        } catch {
          return null;
        }
        if (!SAFE_GOOGLE_AVATAR_RE.test(resolved)) {
          return null;
        }
        currentUrl = resolved;
        continue;
      }

      if (!response.ok) return null;
      const lenHeader = Number(response.headers.get('content-length') ?? '0');
      if (Number.isFinite(lenHeader) && lenHeader > MAX_AVATAR_FETCH_BYTES) {
        return null;
      }
      const arrayBuffer = await response.arrayBuffer();
      if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_AVATAR_FETCH_BYTES) {
        return null;
      }
      return Buffer.from(arrayBuffer);
    }
    return null;
  } catch {
    return null;
  }
}

async function prepareCircularAvatar(
  avatarBuffer: Buffer,
  size: number,
): Promise<Buffer | null> {
  try {
    const maskSvg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#ffffff"/></svg>`,
    );
    return await sharp(avatarBuffer)
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .ensureAlpha()
      .composite([{ input: maskSvg, blend: 'dest-in' }])
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}

async function prepareLogoContain(
  logoBuffer: Buffer,
  boxSize: number,
): Promise<Buffer | null> {
  try {
    const inner = Math.max(48, boxSize - 32);
    return await sharp(logoBuffer)
      .resize(inner, inner, {
        fit: 'inside',
        withoutEnlargement: false,
      })
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}

function formatPillWidth(label: string): number {
  return Math.min(720, Math.max(180, Math.round(label.length * 10.2 + 54)));
}

export async function renderProfessionalOgCardPng(input: {
  slug: string;
  name: string;
  crp?: string | null;
  headline?: string | null;
  offersOnline?: boolean;
  offersInPerson?: boolean;
  initials: string;
  avatarBuffer?: Buffer | null;
  siteHost?: string;
}): Promise<Buffer> {
  const host = (input.siteHost ?? 'vernapsi.com.br').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const cleanInitials = truncateText(input.initials || 'VP', 3).toUpperCase();
  const nameLines = wrapSvgLines(input.name || 'Profissional', 24, 2);
  const nameFontSize = nameLines.length > 1 ? 46 : nameLines[0] && nameLines[0].length > 20 ? 46 : 54;
  const nameLineHeight = nameLines.length > 1 ? 56 : 62;

  const cleanCrp = (input.crp ?? '').replace(/\s+/g, ' ').trim();
  const crpText = cleanCrp ? `CRP ${truncateText(cleanCrp, 32)}` : '';
  const headlineLines = input.headline
    ? wrapSvgLines(input.headline, 44, 2)
    : [];
  const modalityBadge = buildModalityBadgeLabel(
    input.offersOnline,
    input.offersInPerson,
  );
  const pathText = truncateText(`${host}/agendar/${input.slug}`, 68);

  const circleSize = 200;
  const circleX = 106;
  const circleY = 196;
  const circleCx = circleX + circleSize / 2;
  const circleCy = circleY + circleSize / 2;

  const preparedAvatar = input.avatarBuffer
    ? await prepareCircularAvatar(input.avatarBuffer, circleSize)
    : null;

  const rightX = 360;
  const eyebrowY = nameLines.length > 1 ? 182 : 200;
  const nameStartY = eyebrowY + 58;
  let cursorY = nameStartY + (nameLines.length - 1) * nameLineHeight;

  const nameSvg = nameLines
    .map(
      (line, idx) =>
        `<text x="${rightX}" y="${nameStartY + idx * nameLineHeight}" font-family="${OG_FONT_FAMILY}" font-size="${nameFontSize}" font-weight="700" fill="#112a1f" letter-spacing="-0.8">${escapeSvgXml(line)}</text>`,
    )
    .join('\n  ');

  let crpSvg = '';
  if (crpText) {
    cursorY += 42;
    crpSvg = `<text x="${rightX}" y="${cursorY}" font-family="${OG_FONT_FAMILY}" font-size="24" font-weight="600" fill="#134a31">${escapeSvgXml(crpText)}</text>`;
  }

  let headlineSvg = '';
  if (headlineLines.length > 0) {
    const hlStart = cursorY + (crpText ? 36 : 42);
    headlineSvg = headlineLines
      .map(
        (line, idx) =>
          `<text x="${rightX}" y="${hlStart + idx * 32}" font-family="${OG_FONT_FAMILY}" font-size="22" font-weight="400" fill="#475c50">${escapeSvgXml(line)}</text>`,
      )
      .join('\n  ');
    cursorY = hlStart + (headlineLines.length - 1) * 32;
  }

  let badgeSvg = '';
  if (modalityBadge) {
    const pillY = Math.min(448, cursorY + 28);
    const pillW = formatPillWidth(modalityBadge);
    badgeSvg = `
  <rect x="${rightX}" y="${pillY}" width="${pillW}" height="44" rx="22" fill="#e7f1ec" stroke="#c4dcd0" stroke-width="1.5" />
  <circle cx="${rightX + 24}" cy="${pillY + 22}" r="5" fill="#134a31" />
  <text x="${rightX + 40}" y="${pillY + 29}" font-family="${OG_FONT_FAMILY}" font-size="19" font-weight="600" fill="#134a31">${escapeSvgXml(modalityBadge)}</text>`;
  }

  const avatarFallbackSvg = preparedAvatar
    ? `<circle cx="${circleCx}" cy="${circleCy}" r="${circleSize / 2 + 5}" fill="none" stroke="#dce5df" stroke-width="3" />`
    : `<circle cx="${circleCx}" cy="${circleCy}" r="${circleSize / 2}" fill="#134a31" />
  <circle cx="${circleCx}" cy="${circleCy}" r="${circleSize / 2 + 6}" fill="none" stroke="#c4dcd0" stroke-width="2" />
  <text x="${circleCx}" y="${circleCy + 26}" text-anchor="middle" font-family="${OG_FONT_FAMILY}" font-size="74" font-weight="700" fill="#f8f7f3" letter-spacing="2">${escapeSvgXml(cleanInitials)}</text>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOOKING_OG_WIDTH}" height="${BOOKING_OG_HEIGHT}" viewBox="0 0 ${BOOKING_OG_WIDTH} ${BOOKING_OG_HEIGHT}">
  <rect width="${BOOKING_OG_WIDTH}" height="${BOOKING_OG_HEIGHT}" fill="#f8f7f3" />
  <rect x="34" y="34" width="${BOOKING_OG_WIDTH - 68}" height="${BOOKING_OG_HEIGHT - 68}" rx="28" fill="#ffffff" stroke="#dce5df" stroke-width="2" />
  <clipPath id="card-accent-clip"><rect x="34" y="34" width="12" height="562" rx="6" /></clipPath>
  <rect x="34" y="34" width="12" height="562" fill="#134a31" clip-path="url(#card-accent-clip)" />

  ${avatarFallbackSvg}

  <text x="${rightX}" y="${eyebrowY}" font-family="${OG_FONT_FAMILY}" font-size="16" font-weight="700" fill="#134a31" letter-spacing="2.4">AGENDAMENTO DE CONSULTA</text>
  ${nameSvg}
  ${crpSvg}
  ${headlineSvg}
  ${badgeSvg}

  <line x1="106" y1="528" x2="1094" y2="528" stroke="#e5eae6" stroke-width="1.5" />
  <text x="106" y="562" font-family="${OG_FONT_FAMILY}" font-size="18" font-weight="500" fill="#5c6e63">${escapeSvgXml(pathText)}</text>
</svg>`;

  const base = sharp(Buffer.from(svg));
  if (preparedAvatar) {
    base.composite([
      {
        input: preparedAvatar,
        left: circleX,
        top: circleY,
      },
    ]);
  }
  return base
    .png({ compressionLevel: 9, adaptiveFiltering: true, palette: false })
    .toBuffer();
}

export async function renderClinicOgCardPng(input: {
  slug: string;
  name: string;
  description?: string | null;
  address?: string | null;
  logoBuffer?: Buffer | null;
  initials: string;
  siteHost?: string;
}): Promise<Buffer> {
  const host = (input.siteHost ?? 'vernapsi.com.br').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const cleanInitials = truncateText(input.initials || 'CL', 3).toUpperCase();
  const nameLines = wrapSvgLines(input.name || 'Clínica', 24, 2);
  const nameFontSize = nameLines.length > 1 ? 46 : nameLines[0] && nameLines[0].length > 20 ? 46 : 54;
  const nameLineHeight = nameLines.length > 1 ? 56 : 62;

  const subSource = (input.description ?? '').trim() || (input.address ?? '').trim();
  const subLines = subSource ? wrapSvgLines(subSource, 44, 2) : [];
  const pathText = truncateText(`${host}/agendar/clinica/${input.slug}`, 68);

  const boxSize = 208;
  const boxX = 102;
  const boxY = 192;

  const preparedLogo = input.logoBuffer
    ? await prepareLogoContain(input.logoBuffer, boxSize)
    : null;

  let logoLeft = boxX;
  let logoTop = boxY;
  if (preparedLogo) {
    const meta = await sharp(preparedLogo).metadata().catch(() => null);
    if (meta?.width && meta?.height) {
      logoLeft = boxX + Math.round((boxSize - meta.width) / 2);
      logoTop = boxY + Math.round((boxSize - meta.height) / 2);
    }
  }

  const rightX = 360;
  const eyebrowY = nameLines.length > 1 ? 196 : 214;
  const nameStartY = eyebrowY + 58;
  let cursorY = nameStartY + (nameLines.length - 1) * nameLineHeight;

  const nameSvg = nameLines
    .map(
      (line, idx) =>
        `<text x="${rightX}" y="${nameStartY + idx * nameLineHeight}" font-family="${OG_FONT_FAMILY}" font-size="${nameFontSize}" font-weight="700" fill="#112a1f" letter-spacing="-0.8">${escapeSvgXml(line)}</text>`,
    )
    .join('\n  ');

  let subSvg = '';
  if (subLines.length > 0) {
    const subStart = cursorY + 42;
    subSvg = subLines
      .map(
        (line, idx) =>
          `<text x="${rightX}" y="${subStart + idx * 32}" font-family="${OG_FONT_FAMILY}" font-size="22" font-weight="400" fill="#475c50">${escapeSvgXml(line)}</text>`,
      )
      .join('\n  ');
    cursorY = subStart + (subLines.length - 1) * 32;
  }

  const frameSvg = preparedLogo
    ? `<rect x="${boxX}" y="${boxY}" width="${boxSize}" height="${boxSize}" rx="28" fill="#f8f7f3" stroke="#dce5df" stroke-width="2" />`
    : `<rect x="${boxX}" y="${boxY}" width="${boxSize}" height="${boxSize}" rx="28" fill="#134a31" />
  <text x="${boxX + boxSize / 2}" y="${boxY + boxSize / 2 + 24}" text-anchor="middle" font-family="${OG_FONT_FAMILY}" font-size="72" font-weight="700" fill="#f8f7f3" letter-spacing="2">${escapeSvgXml(cleanInitials)}</text>`;

  const pillY = Math.min(448, cursorY + 34);
  const badgeText = 'Agendamento online';
  const pillW = formatPillWidth(badgeText);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BOOKING_OG_WIDTH}" height="${BOOKING_OG_HEIGHT}" viewBox="0 0 ${BOOKING_OG_WIDTH} ${BOOKING_OG_HEIGHT}">
  <rect width="${BOOKING_OG_WIDTH}" height="${BOOKING_OG_HEIGHT}" fill="#f8f7f3" />
  <rect x="34" y="34" width="${BOOKING_OG_WIDTH - 68}" height="${BOOKING_OG_HEIGHT - 68}" rx="28" fill="#ffffff" stroke="#dce5df" stroke-width="2" />
  <clipPath id="clinic-accent-clip"><rect x="34" y="34" width="12" height="562" rx="6" /></clipPath>
  <rect x="34" y="34" width="12" height="562" fill="#134a31" clip-path="url(#clinic-accent-clip)" />

  ${frameSvg}

  <text x="${rightX}" y="${eyebrowY}" font-family="${OG_FONT_FAMILY}" font-size="16" font-weight="700" fill="#134a31" letter-spacing="2.4">AGENDAMENTO</text>
  ${nameSvg}
  ${subSvg}

  <rect x="${rightX}" y="${pillY}" width="${pillW}" height="44" rx="22" fill="#e7f1ec" stroke="#c4dcd0" stroke-width="1.5" />
  <circle cx="${rightX + 24}" cy="${pillY + 22}" r="5" fill="#134a31" />
  <text x="${rightX + 40}" y="${pillY + 29}" font-family="${OG_FONT_FAMILY}" font-size="19" font-weight="600" fill="#134a31">${badgeText}</text>

  <line x1="106" y1="528" x2="1094" y2="528" stroke="#e5eae6" stroke-width="1.5" />
  <text x="106" y="562" font-family="${OG_FONT_FAMILY}" font-size="18" font-weight="500" fill="#5c6e63">${escapeSvgXml(pathText)}</text>
</svg>`;

  const base = sharp(Buffer.from(svg));
  if (preparedLogo) {
    base.composite([
      {
        input: preparedLogo,
        left: logoLeft,
        top: logoTop,
      },
    ]);
  }
  return base
    .png({ compressionLevel: 9, adaptiveFiltering: true, palette: false })
    .toBuffer();
}
