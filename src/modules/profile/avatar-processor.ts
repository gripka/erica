import { createHash } from 'node:crypto';
import sharp from 'sharp';

export const MAX_AVATAR_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const AVATAR_OUTPUT_SIZE_PX = 320;
export const AVATAR_WEBP_QUALITY = 84;
const MAX_INPUT_PIXELS = 25_000_000;

export type AllowedAvatarInputFormat = 'jpeg' | 'png' | 'webp';

export interface AvatarCropParams {
  /** Normalized left offset [0..1] on oriented image */
  cropX?: number;
  /** Normalized top offset [0..1] on oriented image */
  cropY?: number;
  /** Normalized square side relative to min(width, height) or image width [0.05..1] */
  cropSize?: number;
}

export interface ProcessedAvatarResult {
  imageData: Buffer;
  contentType: 'image/webp';
  etag: string;
  width: number;
  height: number;
}

export class AvatarProcessingError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'AvatarProcessingError';
  }
}

/**
 * Inspects file magic bytes strictly to reject SVG, HTML, scripts, and spoofed extensions/MIME types.
 */
export function detectAllowedImageFormat(
  buffer: Buffer,
): AllowedAvatarInputFormat | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // Reject markup/script payloads explicitly (SVG, XML, HTML)
  const headText = buffer
    .subarray(0, Math.min(buffer.length, 256))
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script')
  ) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

export async function processProfessionalAvatar(
  rawBuffer: Buffer,
  crop?: AvatarCropParams,
): Promise<ProcessedAvatarResult> {
  if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
    throw new AvatarProcessingError('Nenhuma imagem foi enviada.', 400);
  }
  if (rawBuffer.length > MAX_AVATAR_UPLOAD_BYTES) {
    throw new AvatarProcessingError(
      'A imagem excede o limite máximo de 5 MB.',
      413,
    );
  }

  const detected = detectAllowedImageFormat(rawBuffer);
  if (!detected) {
    throw new AvatarProcessingError(
      'Formato de imagem não suportado. Envie apenas arquivos JPEG, PNG ou WebP válidos.',
      400,
    );
  }

  try {
    // Auto-orient according to EXIF orientation first, then strip all EXIF/IPTC/XMP/GPS metadata.
    const oriented = await sharp(rawBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .toBuffer({ resolveWithObject: true });

    const imgW = oriented.info.width;
    const imgH = oriented.info.height;
    if (!imgW || !imgH || imgW < 16 || imgH < 16) {
      throw new AvatarProcessingError(
        'A imagem é muito pequena. Envie uma foto com pelo menos 16×16 pixels.',
        400,
      );
    }

    let pipeline = sharp(oriented.data, { limitInputPixels: MAX_INPUT_PIXELS });

    const hasValidCrop =
      crop &&
      typeof crop.cropX === 'number' &&
      typeof crop.cropY === 'number' &&
      typeof crop.cropSize === 'number' &&
      Number.isFinite(crop.cropX) &&
      Number.isFinite(crop.cropY) &&
      Number.isFinite(crop.cropSize) &&
      crop.cropSize >= 0.05 &&
      crop.cropSize <= 1;

    if (hasValidCrop) {
      const minSide = Math.min(imgW, imgH);
      const sidePx = Math.max(
        16,
        Math.min(minSide, Math.round(minSide * crop.cropSize!)),
      );
      const maxLeft = Math.max(0, imgW - sidePx);
      const maxTop = Math.max(0, imgH - sidePx);
      const leftPx = Math.max(
        0,
        Math.min(maxLeft, Math.round(crop.cropX! * imgW)),
      );
      const topPx = Math.max(
        0,
        Math.min(maxTop, Math.round(crop.cropY! * imgH)),
      );
      pipeline = pipeline.extract({
        left: leftPx,
        top: topPx,
        width: sidePx,
        height: sidePx,
      });
    }

    // By default sharp strips all EXIF, ICC, XMP, and GPS metadata unless .keepMetadata() is called.
    const webpBuffer = await pipeline
      .resize(AVATAR_OUTPUT_SIZE_PX, AVATAR_OUTPUT_SIZE_PX, {
        fit: 'cover',
        position: 'centre',
      })
      .webp({
        quality: AVATAR_WEBP_QUALITY,
        effort: 4,
      })
      .toBuffer();

    const digest = createHash('sha256')
      .update(webpBuffer)
      .digest('hex')
      .slice(0, 20);

    return {
      imageData: webpBuffer,
      contentType: 'image/webp',
      etag: `"av-${digest}"`,
      width: AVATAR_OUTPUT_SIZE_PX,
      height: AVATAR_OUTPUT_SIZE_PX,
    };
  } catch (error) {
    if (error instanceof AvatarProcessingError) {
      throw error;
    }
    throw new AvatarProcessingError(
      'Não foi possível processar a imagem enviada. Verifique se o arquivo é uma foto JPEG, PNG ou WebP válida.',
      400,
    );
  }
}
