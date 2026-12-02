import { IMAGE_UPLOAD } from '@/config/constants.ts';
import { apiRequest } from '@/shared/api/httpClient.ts';

import type { Vocabulary } from '../types.ts';

/**
 * Image endpoints (Backend/AI/Features/images.md). They sit outside the Refine data provider
 * because they are not CRUD on a resource: multipart upload and removal of a sub-resource.
 */
const imagePath = (id: string) => `/vocabularies/${encodeURIComponent(id)}/image`;

export async function uploadVocabularyImage(id: string, file: File): Promise<Vocabulary> {
  const form = new FormData();
  form.append(IMAGE_UPLOAD.field, file);
  return (await apiRequest<Vocabulary>(imagePath(id), { method: 'PUT', body: form })).data;
}

export async function deleteVocabularyImage(id: string): Promise<Vocabulary> {
  return (await apiRequest<Vocabulary>(imagePath(id), { method: 'DELETE' })).data;
}
