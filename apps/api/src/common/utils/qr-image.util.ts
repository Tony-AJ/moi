import { BadRequestException } from '@nestjs/common';

/** Large enough for a phone screenshot of a UPI QR, small enough to keep rows light. */
export const MAX_QR_IMAGE_BYTES = 1024 * 1024;

const DATA_URL_REGEX = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/;

export interface DecodedQrImage {
  bytes: Buffer;
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
}

/**
 * Decodes the organizer's QR code, sent by the admin UI as a base64 data URL.
 * The declared type is not trusted: the file's own signature must match it,
 * so nothing but a real PNG, JPEG or WebP is ever served back to guests.
 */
export function decodeQrImage(dataUrl: string): DecodedQrImage {
  const match = DATA_URL_REGEX.exec(dataUrl.trim());
  if (!match) {
    throw new BadRequestException('The QR code must be a PNG, JPEG or WebP image');
  }
  const mime = match[1] as DecodedQrImage['mime'];
  const bytes = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');

  if (bytes.length === 0) {
    throw new BadRequestException('The QR code image is empty');
  }
  if (bytes.length > MAX_QR_IMAGE_BYTES) {
    throw new BadRequestException('The QR code image must be under 1 MB');
  }
  if (detectImageMime(bytes) !== mime) {
    throw new BadRequestException('The QR code file is not a valid image');
  }
  return { bytes, mime };
}

function detectImageMime(bytes: Buffer): DecodedQrImage['mime'] | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}
