import { DASHBOARD_LIST_LIMIT } from '../../config/constants.js';

import type { StatisticsOverviewRecord, StatisticsRepository } from './statistics.repository.js';

export interface StatisticsOverview extends StatisticsOverviewRecord {
  /** Never reviewed ("New"): derived as total − reviewed. */
  unreviewedWords: number;
}

export interface StatisticsService {
  overview(userId: string): Promise<StatisticsOverview>;
}

/** Home dashboard numbers (Backend/AI/Features/statistics.md). */
export function createStatisticsService(repository: StatisticsRepository): StatisticsService {
  return {
    async overview(userId) {
      const record = await repository.overview(userId, DASHBOARD_LIST_LIMIT);
      return { ...record, unreviewedWords: record.totalWords - record.reviewedWords };
    },
  };
}
