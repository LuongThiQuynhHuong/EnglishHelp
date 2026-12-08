import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

interface OverviewBody {
  totalWords: number;
  reviewedWords: number;
  unreviewedWords: number;
  mostMistaken: { id: string; word: string; incorrectCount: number; lastReviewedAt: string }[];
  recentlyAdded: { id: string; word: string; createdAt: string }[];
}

const BASE = Date.parse('2026-01-01T00:00:00.000Z');
const MINUTE = 60_000;

describe('GET /api/v1/statistics/overview', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    user = await signIn(app);
  });

  afterAll(async () => {
    await context.dispose();
  });

  async function overview(): Promise<OverviewBody> {
    const response = await user.agent.get('/api/v1/statistics/overview').expect(200);
    return (response.body as { data: OverviewBody }).data;
  }

  /** Words created one minute apart; `reviewedAt` in minutes after BASE. */
  async function insert(
    words: { word: string; incorrect?: number; correct?: number; reviewedAt?: number }[],
  ) {
    await prisma.vocabulary.createMany({
      data: words.map((entry, index) => {
        const incorrect = entry.incorrect ?? 0;
        const correct = entry.correct ?? 0;
        const reviewed = incorrect + correct > 0;
        return {
          userId: user.id,
          word: entry.word,
          vietnameseMeaning: 'v',
          englishMeaning: 'e',
          reviewCount: incorrect + correct,
          correctCount: correct,
          incorrectCount: incorrect,
          lastReviewedAt: reviewed ? new Date(BASE + (entry.reviewedAt ?? 1000) * MINUTE) : null,
          createdAt: new Date(BASE + index * MINUTE),
        };
      }),
    });
  }

  it('returns zeros and empty lists for an empty vocabulary', async () => {
    expect(await overview()).toEqual({
      totalWords: 0,
      reviewedWords: 0,
      unreviewedWords: 0,
      mostMistaken: [],
      recentlyAdded: [],
    });
  });

  it('counts reviewed and New words', async () => {
    await insert([{ word: 'a', correct: 1 }, { word: 'b', incorrect: 1 }, { word: 'c' }]);

    expect(await overview()).toMatchObject({ totalWords: 3, reviewedWords: 2, unreviewedWords: 1 });
  });

  it('lists up to 5 trouble words in most-mistaken order, without New or mastered words', async () => {
    await insert([
      { word: 'new' },
      { word: 'mastered', correct: 3 },
      { word: 'one-late', incorrect: 1, reviewedAt: 500 },
      { word: 'one-early', incorrect: 1, reviewedAt: 100 },
      { word: 'four', incorrect: 4 },
      { word: 'two', incorrect: 2 },
      { word: 'three', incorrect: 3 },
      { word: 'one-early-b', incorrect: 1, reviewedAt: 100 },
    ]);

    const { mostMistaken } = await overview();

    expect(mostMistaken.map((item) => item.word)).toEqual([
      'four',
      'three',
      'two',
      'one-early', // same mistakes and review time as one-early-b, but created first
      'one-early-b',
    ]);
    expect(mostMistaken[0]).toMatchObject({
      incorrectCount: 4,
      lastReviewedAt: new Date(BASE + 1000 * MINUTE).toISOString(),
    });
  });

  it('lists the 5 most recently added words, newest first', async () => {
    await insert(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((word) => ({ word })));

    const { recentlyAdded } = await overview();

    expect(recentlyAdded.map((item) => item.word)).toEqual(['g', 'f', 'e', 'd', 'c']);
    expect(recentlyAdded[0]?.createdAt).toBe(new Date(BASE + 6 * MINUTE).toISOString());
  });
});
