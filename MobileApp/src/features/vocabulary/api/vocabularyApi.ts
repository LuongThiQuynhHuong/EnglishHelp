import { DEFAULT_PAGE_SIZE } from '@/config/constants';
import { apiRequest } from '@/shared/api/httpClient';

import type { Vocabulary, VocabularyFormValues, VocabularyListQuery } from '../types';

/** Vocabulary CRUD endpoints (contract: Backend/AI/Features/vocabulary.md). */

export interface VocabularyPage {
  items: Vocabulary[];
  page: number;
  total: number;
}

const vocabularyPath = (id: string) => `/vocabularies/${encodeURIComponent(id)}`;

export async function listVocabularies(
  query: VocabularyListQuery,
  page: number,
  signal?: AbortSignal,
): Promise<VocabularyPage> {
  const response = await apiRequest<Vocabulary[]>('/vocabularies', {
    query: { ...query, page, pageSize: DEFAULT_PAGE_SIZE },
    signal,
  });
  const total = response.meta?.total;
  return {
    items: response.data,
    page,
    total: typeof total === 'number' ? total : response.data.length,
  };
}

export async function getVocabulary(id: string, signal?: AbortSignal): Promise<Vocabulary> {
  return (await apiRequest<Vocabulary>(vocabularyPath(id), { signal })).data;
}

export async function createVocabulary(values: VocabularyFormValues): Promise<Vocabulary> {
  return (await apiRequest<Vocabulary>('/vocabularies', { method: 'POST', body: values })).data;
}

export async function updateVocabulary(
  id: string,
  values: VocabularyFormValues,
): Promise<Vocabulary> {
  return (await apiRequest<Vocabulary>(vocabularyPath(id), { method: 'PATCH', body: values })).data;
}

export async function deleteVocabulary(id: string): Promise<void> {
  await apiRequest(vocabularyPath(id), { method: 'DELETE' });
}
