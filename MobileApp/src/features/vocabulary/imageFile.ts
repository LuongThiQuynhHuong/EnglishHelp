import { BYTES_PER_MB, IMAGE_UPLOAD } from '@/config/constants';

import type { PickedImage } from './types';

export type ImageFileProblem = 'invalidType' | 'tooLarge';

type AcceptedImageType = keyof typeof IMAGE_UPLOAD.extensions;

function isAcceptedType(type: string): type is AcceptedImageType {
  return (IMAGE_UPLOAD.acceptedTypes as readonly string[]).includes(type);
}

/**
 * Quick client-side check before uploading, so users get instant feedback instead of waiting
 * for the upload to be rejected. The backend still verifies the real file signature.
 * An unknown size (some pickers do not report it) is left to the backend.
 */
export function validateImageFile(file: { type: string; size?: number }): ImageFileProblem | null {
  if (!isAcceptedType(file.type)) return 'invalidType';
  if (file.size !== undefined && file.size > IMAGE_UPLOAD.maxBytes) return 'tooLarge';
  return null;
}

/** The limit in whole megabytes, for messages ("up to 5 MB"). */
export const IMAGE_MAX_MB = Math.round(IMAGE_UPLOAD.maxBytes / BYTES_PER_MB);

/** What the image picker returned for one asset (a subset of expo-image-picker's asset). */
export interface PickerAsset {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
}

/**
 * Turns a picker asset into an upload part, or explains why it cannot be uploaded. The file name
 * is built from the MIME type so its extension always matches (the backend checks both).
 */
export function toPickedImage(
  asset: PickerAsset,
  fallbackType: string,
): { image: PickedImage } | { problem: ImageFileProblem } {
  const type = asset.mimeType ?? fallbackType;
  const size = asset.fileSize ?? undefined;
  const problem = validateImageFile({ type, size });
  if (problem !== null || !isAcceptedType(type)) return { problem: problem ?? 'invalidType' };
  return {
    image: {
      uri: asset.uri,
      type,
      name: `${IMAGE_UPLOAD.uploadBaseName}.${IMAGE_UPLOAD.extensions[type]}`,
      ...(size !== undefined && { size }),
    },
  };
}
