import { apiRequest } from '@/shared/api/httpClient.ts';

/** GET /statistics/overview (Backend/AI/Features/statistics.md). Dates are ISO strings. */
export interface StatisticsOverview {
  totalWords: number;
  reviewedWords: number;
  unreviewedWords: number;
  mostMistaken: { id: string; word: string; incorrectCount: number; lastReviewedAt: string }[];
  recentlyAdded: { id: string; word: string; createdAt: string }[];
}

export async function getStatisticsOverview(signal?: AbortSignal): Promise<StatisticsOverview> {
  return (await apiRequest<StatisticsOverview>('/statistics/overview', { signal })).data;
}
