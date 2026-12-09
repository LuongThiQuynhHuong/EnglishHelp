import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/shared/api/queryKeys';

import { getVocabulary, listVocabularies } from '../api/vocabularyApi';
import type { VocabularyListQuery } from '../types';

const FIRST_PAGE = 1;

/**
 * Pages of `GET /vocabularies` for infinite scrolling. The next page exists while fewer rows
 * than `meta.total` are loaded. `enabled: false` keeps an idle search from querying.
 */
export function useVocabularyList(query: VocabularyListQuery, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.vocabulary.list(query),
    queryFn: ({ pageParam, signal }) => listVocabularies(query, pageParam, signal),
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total && lastPage.items.length > 0 ? lastPage.page + 1 : undefined;
    },
    enabled,
  });
}

export function useVocabulary(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.vocabulary.detail(id),
    queryFn: ({ signal }) => getVocabulary(id, signal),
  });
}
