import { PrismaClient } from '@prisma/client';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { resolveProfessionalDisplayName } from '../profile/professional-identity';
import {
  LetterheadAssetType,
  ProcessedLetterheadAsset,
} from './letterhead-processor';

export type LetterheadLayout = 'classic' | 'editorial' | 'minimal';
export type LetterheadAccentColor = 'green' | 'graphite' | 'navy';
export type LetterheadLogoScale = 'sm' | 'md' | 'lg';
export type LetterheadFontSize = '10pt' | '11pt' | '12pt' | '13pt';

export const LETTERHEAD_ACCENT_HEX: Record<LetterheadAccentColor, string> = {
  green: '#134a31',
  graphite: '#27272a',
  navy: '#1e3a5f',
};

export interface LetterheadUpdateInput {
  layout?: LetterheadLayout;
  accentColor?: LetterheadAccentColor;
  fontSize?: LetterheadFontSize;
  showLogo?: boolean;
  logoScale?: LetterheadLogoScale;
  showWatermark?: boolean;
  showSignature?: boolean;
  applyToReceipts?: boolean;
  headerName?: string | null;
  headerCrp?: string | null;
  headerSpecialty?: string | null;
  headerContact?: string | null;
  headerAddress?: string | null;
  footerText?: string | null;
  useClinicLetterhead?: boolean;
}

export interface LetterheadDto {
  layout: LetterheadLayout;
  accentColor: LetterheadAccentColor;
  accentHex: string;
  fontSize: LetterheadFontSize;
  showLogo: boolean;
  logoScale: LetterheadLogoScale;
  showWatermark: boolean;
  showSignature: boolean;
  applyToReceipts: boolean;
  useClinicLetterhead: boolean;
  canUseClinicLetterhead: boolean;
  clinicHeaderTitle: string | null;
  headerName: string | null;
  headerCrp: string | null;
  headerSpecialty: string | null;
  headerContact: string | null;
  headerAddress: string | null;
  footerText: string | null;
  resolved: {
    headerName: string;
    headerCrp: string;
    headerSpecialty: string;
    headerContact: string;
    headerAddress: string;
    footerText: string;
    accentHex: string;
    clinicHeaderTitle: string | null;
  };
  hasLogo: boolean;
  logoVersion: number;
  logoWidth: number | null;
  logoHeight: number | null;
  logoUrl: string | null;
  hasSignature: boolean;
  signatureVersion: number;
  signatureWidth: number | null;
  signatureHeight: number | null;
  signatureUrl: string | null;
  updatedAt: string | null;
}

export interface LetterheadAssetBinary {
  imageData: Buffer;
  contentType: string;
  etag: string;
  width: number;
  height: number;
  version: number;
}

export class LetterheadError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'LetterheadError';
  }
}

/**
 * Strips any HTML tags and control characters from letterhead plain-text fields.
 */
export function sanitizeLetterheadPlainText(
  value: string | null | undefined,
  maxLength: number,
): string | null {
  if (value === null || value === undefined) return null;
  const cleaned = String(value)
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeLayout(raw?: string | null): LetterheadLayout {
  if (raw === 'editorial' || raw === 'minimal') return raw;
  return 'classic';
}

function normalizeAccentColor(raw?: string | null): LetterheadAccentColor {
  if (raw === 'graphite' || raw === 'navy') return raw;
  return 'green';
}

function normalizeLogoScale(raw?: string | null): LetterheadLogoScale {
  if (raw === 'sm' || raw === 'lg') return raw;
  return 'md';
}

function normalizeFontSize(raw?: string | null): LetterheadFontSize {
  if (raw === '10pt' || raw === '12pt' || raw === '13pt') return raw;
  return '11pt';
}

/**
 * Formats Brazilian phone sequences (10/11 digits, or 55 + 10/11 digits) to (DD) 9XXXX-XXXX / (DD) XXXX-XXXX,
 * while preserving emails, URLs, and multi-segment contact strings separated by '·' or '|'.
 */
export function formatBrPhone(raw: string | null | undefined): string {
  const input = String(raw ?? '').trim();
  if (!input) return '';

  const formatSegment = (segment: string): string => {
    const trimmed = segment.trim();
    if (!trimmed) return '';
    // Keep emails, URLs, or text containing letters untouched unless it has a standalone raw digit run
    if (/[@/]/.test(trimmed) || /[a-zA-Z]/.test(trimmed)) {
      return trimmed.replace(/(?<![\d/.-])(?:\+?55)?(\d{10,11})(?!\d)/g, (_m, localDigits: string) => {
        if (localDigits.length === 11) {
          return `(${localDigits.slice(0, 2)}) ${localDigits.slice(2, 7)}-${localDigits.slice(7)}`;
        }
        return `(${localDigits.slice(0, 2)}) ${localDigits.slice(2, 6)}-${localDigits.slice(6)}`;
      });
    }
    let digits = trimmed.replace(/\D/g, '');
    if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
      digits = digits.slice(2);
    }
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return trimmed;
  };

  if (/[·|]/.test(input)) {
    const sep = input.includes('·') ? ' · ' : ' | ';
    return input
      .split(/\s*[·|]\s*/)
      .map(formatSegment)
      .filter(Boolean)
      .join(sep);
  }
  return formatSegment(input);
}

function buildFallbackContact(prof: {
  phone?: string | null;
  publicEmail?: string | null;
}): string {
  const parts: string[] = [];
  if (prof.phone && prof.phone.trim()) parts.push(formatBrPhone(prof.phone.trim()));
  if (prof.publicEmail && prof.publicEmail.trim()) {
    parts.push(prof.publicEmail.trim());
  }
  return parts.join(' · ');
}

export class LetterheadService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly entitlementsService?: EntitlementsService,
  ) {}

  private async resolveClinicLetterheadContext(professionalId: string): Promise<{
    canUseClinicLetterhead: boolean;
    clinicName: string | null;
    clinicLetterhead: {
      layout: string;
      accentColor: string;
      logoScale: string;
      headerTitle: string;
      headerContact: string | null;
      headerAddress: string | null;
      footerText: string | null;
      logoWidth: number | null;
      logoHeight: number | null;
      logoEtag: string | null;
      logoVersion: number;
    } | null;
  }> {
    const memberDelegate = (
      this.prisma as unknown as {
        clinicMember?: {
          findFirst?: (args: unknown) => Promise<{
            clinicId: string;
            clinic?: { name: string; isActive: boolean } | null;
          } | null>;
        };
      }
    )?.clinicMember;
    if (typeof memberDelegate?.findFirst !== 'function') {
      return { canUseClinicLetterhead: false, clinicName: null, clinicLetterhead: null };
    }
    const membership = await memberDelegate
      .findFirst({
        where: {
          professionalId,
          status: 'active',
          clinic: { isActive: true },
        },
        include: {
          clinic: { select: { name: true, isActive: true } },
        },
      })
      .catch(() => null);
    if (!membership || !membership.clinic) {
      return { canUseClinicLetterhead: false, clinicName: null, clinicLetterhead: null };
    }

    const entitlements = this.entitlementsService
      ? (await this.entitlementsService.getClinicLicenseSnapshot(membership.clinicId).catch(() => null))?.entitlements
      : null;
    if (!entitlements?.canUseClinicLetterhead) {
      return { canUseClinicLetterhead: false, clinicName: membership.clinic.name, clinicLetterhead: null };
    }

    const lhDelegate = (
      this.prisma as unknown as {
        clinicLetterheadSetting?: {
          findUnique?: (args: unknown) => Promise<{
            layout: string;
            accentColor: string;
            logoScale: string;
            headerTitle: string;
            headerContact: string | null;
            headerAddress: string | null;
            footerText: string | null;
            logoWidth: number | null;
            logoHeight: number | null;
            logoEtag: string | null;
            logoVersion: number;
          } | null>;
        };
      }
    )?.clinicLetterheadSetting;

    const row =
      typeof lhDelegate?.findUnique === 'function'
        ? await lhDelegate
            .findUnique({
              where: { clinicId: membership.clinicId },
              select: {
                layout: true,
                accentColor: true,
                logoScale: true,
                headerTitle: true,
                headerContact: true,
                headerAddress: true,
                footerText: true,
                logoWidth: true,
                logoHeight: true,
                logoEtag: true,
                logoVersion: true,
              },
            })
            .catch(() => null)
        : null;

    return {
      canUseClinicLetterhead: true,
      clinicName: membership.clinic.name,
      clinicLetterhead: row,
    };
  }

  async getLetterhead(professionalId: string): Promise<LetterheadDto> {
    const prof = await this.prisma.professional.findUnique({
      where: { id: professionalId },
      select: {
        id: true,
        name: true,
        displayName: true,
        crp: true,
        headline: true,
        phone: true,
        publicEmail: true,
        clinicAddress: true,
      },
    });
    if (!prof) {
      throw new LetterheadError('Profissional não encontrado.', 404);
    }

    const [setting, assets, clinicCtx] = await Promise.all([
      this.prisma.professionalLetterheadSetting.findUnique({
        where: { professionalId },
      }),
      this.prisma.professionalLetterheadAsset.findMany({
        where: { professionalId },
        select: {
          assetType: true,
          width: true,
          height: true,
          version: true,
          etag: true,
        },
      }),
      this.resolveClinicLetterheadContext(professionalId),
    ]);

    const logoAsset = assets.find((a) => a.assetType === 'logo') ?? null;
    const signatureAsset =
      assets.find((a) => a.assetType === 'signature') ?? null;

    const useClinicFlag = Boolean(
      (setting as { useClinicLetterhead?: boolean } | null)?.useClinicLetterhead,
    );
    const inheritingClinic =
      useClinicFlag && clinicCtx.canUseClinicLetterhead && Boolean(clinicCtx.clinicName);
    const clinicLh = inheritingClinic ? clinicCtx.clinicLetterhead : null;

    const layout = clinicLh
      ? normalizeLayout(clinicLh.layout)
      : normalizeLayout(setting?.layout);
    const accentColor = clinicLh
      ? normalizeAccentColor(clinicLh.accentColor)
      : normalizeAccentColor(setting?.accentColor);
    const accentHex = LETTERHEAD_ACCENT_HEX[accentColor];
    const fontSize = normalizeFontSize(setting?.fontSize);
    const logoScale = clinicLh
      ? normalizeLogoScale(clinicLh.logoScale)
      : normalizeLogoScale(setting?.logoScale);

    const headerName = setting?.headerName ?? null;
    const headerCrp = setting?.headerCrp ?? null;
    const headerSpecialty = setting?.headerSpecialty ?? null;
    const headerContact = setting?.headerContact
      ? formatBrPhone(setting.headerContact)
      : null;
    const headerAddress = setting?.headerAddress ?? null;
    const footerText = setting?.footerText ?? null;

    const fallbackName = resolveProfessionalDisplayName(prof);
    const fallbackCrp = (prof.crp ?? '').trim();
    const fallbackSpecialty = (prof.headline ?? '').trim();
    const fallbackContact = buildFallbackContact(prof);
    const fallbackAddress = (prof.clinicAddress ?? '').trim();

    const clinicHasLogo = Boolean(
      inheritingClinic && clinicLh?.logoEtag && (clinicLh.logoVersion ?? 0) > 0,
    );
    const clinicHeaderTitle = inheritingClinic
      ? ((clinicLh?.headerTitle ?? clinicCtx.clinicName ?? '').trim() || null)
      : null;

    const resolvedContact = inheritingClinic && clinicLh?.headerContact
      ? formatBrPhone(clinicLh.headerContact)
      : headerContact || fallbackContact;
    const resolvedAddress = inheritingClinic && clinicLh?.headerAddress
      ? clinicLh.headerAddress
      : headerAddress || fallbackAddress;
    const resolvedFooter = inheritingClinic && clinicLh?.footerText
      ? clinicLh.footerText
      : footerText || '';

    const finalHasLogo = clinicHasLogo || (!inheritingClinic && Boolean(logoAsset));
    const finalLogoVersion = clinicHasLogo
      ? (clinicLh?.logoVersion ?? 1)
      : !inheritingClinic
        ? (logoAsset?.version ?? 0)
        : 0;
    const finalLogoWidth = clinicHasLogo
      ? (clinicLh?.logoWidth ?? null)
      : !inheritingClinic
        ? (logoAsset?.width ?? null)
        : null;
    const finalLogoHeight = clinicHasLogo
      ? (clinicLh?.logoHeight ?? null)
      : !inheritingClinic
        ? (logoAsset?.height ?? null)
        : null;
    const finalLogoUrl = clinicHasLogo
      ? `/api/clinic/letterhead/logo?v=${clinicLh!.logoVersion}`
      : !inheritingClinic && logoAsset
        ? `/api/letterhead/assets/logo?v=${logoAsset.version}`
        : null;

    return {
      layout,
      accentColor,
      accentHex,
      fontSize,
      showLogo: setting?.showLogo ?? true,
      logoScale,
      showWatermark: setting?.showWatermark ?? false,
      showSignature: setting?.showSignature ?? true,
      applyToReceipts: setting?.applyToReceipts ?? true,
      useClinicLetterhead: useClinicFlag,
      canUseClinicLetterhead: clinicCtx.canUseClinicLetterhead,
      clinicHeaderTitle,
      headerName,
      headerCrp,
      headerSpecialty,
      headerContact,
      headerAddress,
      footerText,
      resolved: {
        headerName: headerName || fallbackName,
        headerCrp: headerCrp || fallbackCrp,
        headerSpecialty: headerSpecialty || fallbackSpecialty,
        headerContact: resolvedContact,
        headerAddress: resolvedAddress,
        footerText: resolvedFooter,
        accentHex,
        clinicHeaderTitle,
      },
      hasLogo: finalHasLogo,
      logoVersion: finalLogoVersion,
      logoWidth: finalLogoWidth,
      logoHeight: finalLogoHeight,
      logoUrl: finalLogoUrl,
      hasSignature: Boolean(signatureAsset),
      signatureVersion: signatureAsset?.version ?? 0,
      signatureWidth: signatureAsset?.width ?? null,
      signatureHeight: signatureAsset?.height ?? null,
      signatureUrl: signatureAsset
        ? `/api/letterhead/assets/signature?v=${signatureAsset.version}`
        : null,
      updatedAt: setting?.updatedAt ? setting.updatedAt.toISOString() : null,
    };
  }

  async updateLetterhead(
    professionalId: string,
    input: LetterheadUpdateInput,
  ): Promise<LetterheadDto> {
    const existing = await this.prisma.professionalLetterheadSetting.findUnique(
      {
        where: { professionalId },
      },
    );

    const layout =
      input.layout !== undefined
        ? normalizeLayout(input.layout)
        : normalizeLayout(existing?.layout);
    const accentColor =
      input.accentColor !== undefined
        ? normalizeAccentColor(input.accentColor)
        : normalizeAccentColor(existing?.accentColor);
    const fontSize =
      input.fontSize !== undefined
        ? normalizeFontSize(input.fontSize)
        : normalizeFontSize(existing?.fontSize);
    const logoScale =
      input.logoScale !== undefined
        ? normalizeLogoScale(input.logoScale)
        : normalizeLogoScale(existing?.logoScale);
    const showLogo =
      input.showLogo !== undefined
        ? Boolean(input.showLogo)
        : (existing?.showLogo ?? true);
    const showWatermark =
      input.showWatermark !== undefined
        ? Boolean(input.showWatermark)
        : (existing?.showWatermark ?? false);
    const showSignature =
      input.showSignature !== undefined
        ? Boolean(input.showSignature)
        : (existing?.showSignature ?? true);
    const applyToReceipts =
      input.applyToReceipts !== undefined
        ? Boolean(input.applyToReceipts)
        : (existing?.applyToReceipts ?? true);

    const headerName =
      input.headerName !== undefined
        ? sanitizeLetterheadPlainText(input.headerName, 120)
        : (existing?.headerName ?? null);
    const headerCrp =
      input.headerCrp !== undefined
        ? sanitizeLetterheadPlainText(input.headerCrp, 40)
        : (existing?.headerCrp ?? null);
    const headerSpecialty =
      input.headerSpecialty !== undefined
        ? sanitizeLetterheadPlainText(input.headerSpecialty, 160)
        : (existing?.headerSpecialty ?? null);
    const headerContact =
      input.headerContact !== undefined
        ? (() => {
            const clean = sanitizeLetterheadPlainText(input.headerContact, 200);
            return clean ? formatBrPhone(clean) : null;
          })()
        : (existing?.headerContact ?? null);
    const headerAddress =
      input.headerAddress !== undefined
        ? sanitizeLetterheadPlainText(input.headerAddress, 240)
        : (existing?.headerAddress ?? null);
    const footerText =
      input.footerText !== undefined
        ? sanitizeLetterheadPlainText(input.footerText, 240)
        : (existing?.footerText ?? null);
    const useClinicLetterhead =
      input.useClinicLetterhead !== undefined
        ? Boolean(input.useClinicLetterhead)
        : Boolean((existing as { useClinicLetterhead?: boolean } | null)?.useClinicLetterhead);

    await this.prisma.professionalLetterheadSetting.upsert({
      where: { professionalId },
      create: {
        professionalId,
        layout,
        accentColor,
        fontSize,
        showLogo,
        logoScale,
        showWatermark,
        showSignature,
        applyToReceipts,
        useClinicLetterhead,
        headerName,
        headerCrp,
        headerSpecialty,
        headerContact,
        headerAddress,
        footerText,
      },
      update: {
        layout,
        accentColor,
        fontSize,
        showLogo,
        logoScale,
        showWatermark,
        showSignature,
        applyToReceipts,
        useClinicLetterhead,
        headerName,
        headerCrp,
        headerSpecialty,
        headerContact,
        headerAddress,
        footerText,
      },
    });

    return this.getLetterhead(professionalId);
  }

  async saveAsset(
    professionalId: string,
    assetType: LetterheadAssetType,
    processed: ProcessedLetterheadAsset,
  ): Promise<LetterheadDto> {
    const imageBytes = new Uint8Array(processed.imageData);

    await this.prisma.professionalLetterheadAsset.upsert({
      where: {
        professionalId_assetType: { professionalId, assetType },
      },
      create: {
        professionalId,
        assetType,
        imageData: imageBytes,
        contentType: processed.contentType,
        width: processed.width,
        height: processed.height,
        etag: processed.etag,
        version: 1,
      },
      update: {
        imageData: imageBytes,
        contentType: processed.contentType,
        width: processed.width,
        height: processed.height,
        etag: processed.etag,
        version: { increment: 1 },
      },
    });

    return this.getLetterhead(professionalId);
  }

  async deleteAsset(
    professionalId: string,
    assetType: LetterheadAssetType,
  ): Promise<LetterheadDto> {
    await this.prisma.professionalLetterheadAsset.deleteMany({
      where: { professionalId, assetType },
    });
    return this.getLetterhead(professionalId);
  }

  async getAssetBinary(
    professionalId: string,
    assetType: LetterheadAssetType,
  ): Promise<LetterheadAssetBinary | null> {
    const row = await this.prisma.professionalLetterheadAsset.findUnique({
      where: {
        professionalId_assetType: { professionalId, assetType },
      },
      select: {
        imageData: true,
        contentType: true,
        etag: true,
        width: true,
        height: true,
        version: true,
      },
    });
    if (!row || !row.imageData) return null;
    return {
      imageData: Buffer.from(row.imageData),
      contentType: row.contentType || 'image/webp',
      etag: row.etag,
      width: row.width,
      height: row.height,
      version: row.version,
    };
  }
}
