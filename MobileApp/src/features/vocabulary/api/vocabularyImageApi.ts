import { IMAGE_UPLOAD } from '@/config/constants';
import { apiRequest } from '@/shared/api/httpClient';

import type { PickedImage, Vocabulary } from '../types';

/** Image endpoints (Backend/AI/Features/images.md): multipart upload and removal. */
const imagePath = (id: string) => `/vocabularies/${encodeURIComponent(id)}/image`;

export async function uploadVocabularyImage(id: string, image: PickedImage): Promise<Vocabulary> {
  const form = new FormData();
  // React Native's FormData sends a `{ uri, name, type }` object as a file part read from disk;
  // its TypeScript type only knows web Blobs, hence the cast.
  form.append(IMAGE_UPLOAD.field, {
    uri: image.uri,
    name: image.name,
    type: image.type,
  } as unknown as Blob);
  return (await apiRequest<Vocabulary>(imagePath(id), { method: 'PUT', body: form })).data;
}

export async function deleteVocabularyImage(id: string): Promise<Vocabulary> {
  return (await apiRequest<Vocabulary>(imagePath(id), { method: 'DELETE' })).data;
}
