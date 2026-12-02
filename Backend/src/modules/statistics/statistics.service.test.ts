import { describe, expect, it, vi } from 'vitest';

import { DASHBOARD_LIST_LIMIT } from '../../config/constants.js';

import { createStatisticsService } from './statistics.service.js';

describe('statistics service', () => {
  it('derives unreviewed (New) words and asks for the dashboard list length', async () => {
    const overview = vi.fn(() =>
      Promise.resolve({ totalWords: 10, reviewedWords: 7, mostMistaken: [], recentlyAdded: [] }),
    );

    const result = await createStatisticsService({ overview }).overview();

    expect(result.unreviewedWords).toBe(3);
    expect(overview).toHaveBeenCalledWith(DASHBOARD_LIST_LIMIT);
  });
});
