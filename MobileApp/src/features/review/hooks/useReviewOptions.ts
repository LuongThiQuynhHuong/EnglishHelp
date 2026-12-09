import { useQuery } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/shared/api/queryKeys';

import { getReviewOptions } from '../api/reviewApi';

/** Modes, eligible counts and groups for the setup screen (GET /review/options). */
export function useReviewOptions() {
  return useQuery({
    queryKey: QUERY_KEYS.reviewOptions,
    queryFn: ({ signal }) => getReviewOptions(signal),
  });
}
