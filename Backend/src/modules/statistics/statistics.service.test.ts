import { describe, expect, it, vi } from 'vitest';

import { DASHBOARD_LIST_LIMIT } from '../../config/constants.js';

import type { StatisticsRepository } from './statistics.repository.js';
import { createStatisticsService } from './statistics.service.js';

const USER_ID = '00000000-0000-7000-8000-000000000001';

function fakeOverview(totalWords: number, reviewedWords: number) {
  return vi.fn<StatisticsRepository['overview']>(() =>
    Promise.resolve({ totalWords, reviewedWords, mostMistaken: [], recentlyAdded: [] }),
  );
}

describe('statistics service', () => {
  it('derives unreviewed (New) words and asks for the dashboard list length', async () => {
    const overview = fakeOverview(10, 7);

    const result = await createStatisticsService({ overview }).overview(USER_ID);

    expect(result.unreviewedWords).toBe(3);
    expect(overview).toHaveBeenCalledWith(USER_ID, DASHBOARD_LIST_LIMIT);
  });

  it('asks the repository for the given user only', async () => {
    const overview = fakeOverview(0, 0);
    const otherUser = '00000000-0000-7000-8000-000000000002';

    await createStatisticsService({ overview }).overview(otherUser);

    expect(overview).toHaveBeenCalledOnce();
    expect(overview.mock.calls[0]?.[0]).toBe(otherUser);
  });
});
