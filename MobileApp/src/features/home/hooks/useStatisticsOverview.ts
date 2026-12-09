import { useQuery } from '@tanstack/react-query';

import { QUERY_KEYS } from '@/shared/api/queryKeys';

import { getStatisticsOverview } from '../api/statisticsApi';

/** Dashboard numbers and short word lists (GET /statistics/overview). */
export function useStatisticsOverview() {
  return useQuery({
    queryKey: QUERY_KEYS.statisticsOverview,
    queryFn: ({ signal }) => getStatisticsOverview(signal),
  });
}
