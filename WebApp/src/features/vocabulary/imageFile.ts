import { IMAGE_UPLOAD } from '@/config/constants.ts';

export type ImageFileProblem = 'invalidType' | 'tooLarge';

/**
 * Quick client-side check before uploading, so users get instant feedback instead of waiting
 * for the upload to be rejected. The backend still verifies the real file signature.
 */
export function validateImageFile(file: { type: string; size: number }): ImageFileProblem | null {
  if (!(IMAGE_UPLOAD.acceptedTypes as readonly string[]).includes(file.type)) return 'invalidType';
  if (file.size > IMAGE_UPLOAD.maxBytes) return 'tooLarge';
  return null;
}

/** The limit in whole megabytes, for messages ("up to 5 MB"). */
export const IMAGE_MAX_MB = Math.round(IMAGE_UPLOAD.maxBytes / (1024 * 1024));
