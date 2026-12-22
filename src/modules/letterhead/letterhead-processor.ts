import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { detectAllowedImageFormat } from '../profile/avatar-processor';

export const MAX_LETTERHEAD_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const LETTERHEAD_WEBP_QUALITY = 88;
const MAX_INPUT_PIXELS = 25_000_000;

export type LetterheadAssetType = 'logo' | 'signature';

export const LETTERHEAD_ASSET_DIMENSIONS: Record<
  LetterheadAssetType,
  { maxWidth: number; maxHeight: number; etagPrefix: string }
> = {
  logo: { maxWidth: 600, maxHeight: 240, etagPrefix: 'lh-logo' },
  signature: { maxWidth: 480, maxHeight: 160, etagPrefix: 'lh-sig' },
};

export interface ProcessedLetterheadAsset {
  imageData: Buffer;
  contentType: 'image/webp';
  width: number;
  height: number;
  etag: string;
}

export class LetterheadProcessingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'LetterheadProcessingError';
  }
}

export async function processLetterheadAsset(
  rawBuffer: Buffer,
  assetType: LetterheadAssetType,
): Promise<ProcessedLetterheadAsset> {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
    throw new LetterheadProcessingError('Nenhuma imagem foi enviada.', 400);
  }
  if (rawBuffer.length > MAX_LETTERHEAD_UPLOAD_BYTES) {
    throw new LetterheadProcessingError(
      'A imagem excede o limite máximo de 5 MB.',
      413,
    );
  }

  const detected = detectAllowedImageFormat(rawBuffer);
  if (!detected) {
    throw new LetterheadProcessingError(
      'Formato não suportado. Envie apenas arquivos PNG, JPEG ou WebP válidos.',
      400,
    );
  }

  const spec = LETTERHEAD_ASSET_DIMENSIONS[assetType];

  try {
    // Auto-orient according to EXIF orientation, then strip all EXIF/IPTC/XMP/GPS metadata by default.
    const metaCheck = await sharp(rawBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .toBuffer({ resolveWithObject: true });

    const inW = metaCheck.info.width;
    const inH = metaCheck.info.height;
    if (!inW || !inH || inW < 16 || inH < 16) {
      throw new LetterheadProcessingError(
        'A imagem é muito pequena. Envie uma imagem com pelo menos 16×16 pixels.',
        400,
      );
    }

    // Preserve alpha channel (transparency) cleanly and fit inside max dimensions without upscaling.
    const out = await sharp(metaCheck.data, {
      limitInputPixels: MAX_INPUT_PIXELS,
    })
      .resize(spec.maxWidth, spec.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: LETTERHEAD_WEBP_QUALITY,
        alphaQuality: 100,
        effort: 4,
      })
      .toBuffer({ resolveWithObject: true });

    const digest = createHash('sha256')
      .update(out.data)
      .digest('hex')
      .slice(0, 20);

    return {
      imageData: out.data,
      contentType: 'image/webp',
      width: out.info.width,
      height: out.info.height,
      etag: `"${spec.etagPrefix}-${digest}"`,
    };
  } catch (error) {
    if (error instanceof LetterheadProcessingError) {
      throw error;
    }
    throw new LetterheadProcessingError(
      'Não foi possível processar a imagem enviada. Verifique se o arquivo é PNG, JPEG ou WebP válido.',
      400,
    );
  }
}
