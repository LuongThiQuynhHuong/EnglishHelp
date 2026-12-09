import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { QUERY_KEYS } from '@/shared/api/queryKeys';

/**
 * Refreshes everything derived from the word list: lists and details, the Home statistics and
 * the review options (counts and groups). Used after create, edit, delete, image changes,
 * review submissions and imports (MobileApp/AI/Rules/state-and-data.md).
 */
export function useInvalidateUserData() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vocabulary.all }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.statisticsOverview }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviewOptions }),
    ]);
  }, [queryClient]);
}
