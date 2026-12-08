import type { PrismaClient } from '../../lib/prisma.js';

export interface MistakenWordRecord {
  id: string;
  word: string;
  incorrectCount: number;
  lastReviewedAt: Date | null;
}

export interface RecentWordRecord {
  id: string;
  word: string;
  createdAt: Date;
}

export interface StatisticsOverviewRecord {
  totalWords: number;
  reviewedWords: number;
  mostMistaken: MistakenWordRecord[];
  recentlyAdded: RecentWordRecord[];
}

export interface StatisticsRepository {
  overview(userId: string, listLimit: number): Promise<StatisticsOverviewRecord>;
}

export function createStatisticsRepository(prisma: PrismaClient): StatisticsRepository {
  return {
    async overview(userId, listLimit) {
      // One snapshot, so the counts and lists agree with each other.
      const [totalWords, reviewedWords, mostMistaken, recentlyAdded] = await prisma.$transaction([
        prisma.vocabulary.count({ where: { userId } }),
        prisma.vocabulary.count({ where: { userId, reviewCount: { gt: 0 } } }),
        // Tier-1 order of the Most Mistaken review mode (review/selection.ts); New words are
        // deliberately absent: this is a "trouble words" list.
        // statistics.int.test.ts checks this order.
        prisma.vocabulary.findMany({
          where: { userId, incorrectCount: { gt: 0 } },
          orderBy: [
            { incorrectCount: 'desc' },
            { lastReviewedAt: { sort: 'asc', nulls: 'first' } }, // never null here (DB CHECK); matches selection.ts
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          take: listLimit,
          select: { id: true, word: true, incorrectCount: true, lastReviewedAt: true },
        }),
        prisma.vocabulary.findMany({
          where: { userId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: listLimit,
          select: { id: true, word: true, createdAt: true },
        }),
      ]);
      return { totalWords, reviewedWords, mostMistaken, recentlyAdded };
    },
  };
}
