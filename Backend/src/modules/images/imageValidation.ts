import { IMAGE_TYPES, type ImageExtension } from '../../config/constants.js';

/**
 * Pure upload validation (Backend/AI/Features/images.md → Validation).
 *
 * Three independent claims must agree: the MIME type the client sent, the file name's
 * extension, and the file's actual first bytes (its "magic number"). Checking only the MIME
 * type or the name would let any file in by renaming it. The image is not decoded; the
 * browser displays it, and Content-Type is always taken from the verified signature.
 */

export interface ImageUploadInput {
  data: Uint8Array;
  mimeType: string;
  fileName: string;
  maxBytes: number;
}

export type ImageValidationResult =
  | { ok: true; extension: ImageExtension }
  | { ok: false; code: 'IMAGE_TOO_LARGE' | 'IMAGE_INVALID_TYPE' };

export function validateImage({
  data,
  mimeType,
  fileName,
  maxBytes,
}: ImageUploadInput): ImageValidationResult {
  if (data.byteLength > maxBytes) return { ok: false, code: 'IMAGE_TOO_LARGE' };

  const detected = detectImageExtension(data);
  const fromName = extensionFromFileName(fileName);
  if (
    detected === null ||
    fromName !== detected ||
    mimeType.toLowerCase() !== IMAGE_TYPES[detected]
  ) {
    return { ok: false, code: 'IMAGE_INVALID_TYPE' };
  }
  return { ok: true, extension: detected };
}

/** Identifies JPEG, PNG, GIF and WebP by their leading bytes; null for anything else. */
export function detectImageExtension(data: Uint8Array): ImageExtension | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWithAscii(data, 'GIF87a') || startsWithAscii(data, 'GIF89a')) return 'gif';
  // RIFF container: "RIFF" + 4-byte size + "WEBP"
  if (startsWithAscii(data, 'RIFF') && asciiAt(data, 8, 4) === 'WEBP') return 'webp';
  return null;
}

/** "photo.JPEG" → "jpg"; unknown or missing extension → null. */
export function extensionFromFileName(fileName: string): ImageExtension | null {
  const extension = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase();
  if (extension === 'jpeg' || extension === 'jpg') return 'jpg';
  if (extension === 'png' || extension === 'gif' || extension === 'webp') return extension;
  return null;
}

function startsWith(data: Uint8Array, bytes: number[]): boolean {
  return data.byteLength >= bytes.length && bytes.every((byte, index) => data[index] === byte);
}

function startsWithAscii(data: Uint8Array, text: string): boolean {
  return asciiAt(data, 0, text.length) === text;
}

function asciiAt(data: Uint8Array, offset: number, length: number): string {
  if (data.byteLength < offset + length) return '';
  return String.fromCharCode(...data.subarray(offset, offset + length));
}
