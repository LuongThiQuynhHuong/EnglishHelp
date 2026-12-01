/**
 * Optional development seed: a small vocabulary set so the UI has something to show.
 * Run with `npm run db:seed`. Idempotent: does nothing if any vocabulary exists.
 *
 * The set is chosen to exercise later features: words added on different days (groups,
 * newest), a mix of reviewed and never-reviewed words (New badge, most-mistaken tiers), and
 * a duplicate English word with two meanings ("bank"), which the app allows.
 * Statistics satisfy the DB invariant: correct + incorrect = reviewCount.
 */
import { createLogger } from '../src/lib/logger.js';
import { createPrismaClient } from '../src/lib/prisma.js';

const DAY_MS = 24 * 60 * 60 * 1000;

interface SeedWord {
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** Review stats; omitted = never reviewed. */
  stats?: { correct: number; incorrect: number; lastReviewedDaysAgo: number };
}

const SEED_WORDS: SeedWord[] = [
  {
    word: 'apple',
    vietnameseMeaning: 'quả táo',
    englishMeaning: 'a round fruit with red, green or yellow skin and firm white flesh',
    stats: { correct: 3, incorrect: 0, lastReviewedDaysAgo: 2 },
  },
  {
    word: 'borrow',
    vietnameseMeaning: 'mượn, vay',
    englishMeaning: 'to take something from someone, intending to give it back later',
    stats: { correct: 1, incorrect: 2, lastReviewedDaysAgo: 5 },
  },
  {
    word: 'curious',
    vietnameseMeaning: 'tò mò',
    englishMeaning: 'eager to know or learn something',
    stats: { correct: 2, incorrect: 1, lastReviewedDaysAgo: 1 },
  },
  {
    word: 'deadline',
    vietnameseMeaning: 'hạn chót',
    englishMeaning: 'the latest time or date by which something must be finished',
  },
  {
    word: 'environment',
    vietnameseMeaning: 'môi trường',
    englishMeaning: 'the natural world, including the land, water, air, plants and animals',
    stats: { correct: 0, incorrect: 3, lastReviewedDaysAgo: 3 },
  },
  {
    word: 'frequently',
    vietnameseMeaning: 'thường xuyên',
    englishMeaning: 'often; many times',
  },
  {
    word: 'generous',
    vietnameseMeaning: 'hào phóng, rộng lượng',
    englishMeaning: 'willing to give more money, time or help than is usual or expected',
    stats: { correct: 2, incorrect: 0, lastReviewedDaysAgo: 4 },
  },
  {
    word: 'habit',
    vietnameseMeaning: 'thói quen',
    englishMeaning: 'something that you do often and regularly, sometimes without knowing it',
  },
  {
    word: 'improve',
    vietnameseMeaning: 'cải thiện',
    englishMeaning: 'to become better than before, or to make something better',
    stats: { correct: 1, incorrect: 1, lastReviewedDaysAgo: 6 },
  },
  {
    word: 'journey',
    vietnameseMeaning: 'chuyến đi, hành trình',
    englishMeaning: 'an act of travelling from one place to another, especially over a distance',
  },
  {
    word: 'look after',
    vietnameseMeaning: 'chăm sóc, trông nom',
    englishMeaning: 'to take care of somebody or something',
  },
  {
    word: 'bank',
    vietnameseMeaning: 'ngân hàng',
    englishMeaning: 'an organization that keeps and lends money and provides financial services',
  },
  {
    word: 'bank',
    vietnameseMeaning: 'bờ (sông, hồ)',
    englishMeaning: 'the side of a river or lake, and the land near it',
  },
];

async function main(): Promise<void> {
  const logger = createLogger('development');
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl === undefined || databaseUrl === '') {
    throw new Error('DATABASE_URL is not set (copy .env.example to .env).');
  }
  // Never seed production or the integration-test database (tests expect empty tables).
  if (process.env.NODE_ENV === 'production' || new URL(databaseUrl).pathname.endsWith('_test')) {
    throw new Error('Refusing to seed: production or *_test database.');
  }

  const prisma = createPrismaClient(databaseUrl);
  try {
    const existing = await prisma.vocabulary.count();
    if (existing > 0) {
      logger.info(`Seed skipped: ${String(existing)} vocabulary entries already exist.`);
      return;
    }

    const now = Date.now();
    // Oldest first, one day apart, so creation order is meaningful for groups and "newest".
    await prisma.vocabulary.createMany({
      data: SEED_WORDS.map((entry, index) => {
        const createdAt = new Date(now - (SEED_WORDS.length - index) * DAY_MS);
        const { stats } = entry;
        return {
          word: entry.word,
          vietnameseMeaning: entry.vietnameseMeaning,
          englishMeaning: entry.englishMeaning,
          createdAt,
          reviewCount: stats ? stats.correct + stats.incorrect : 0,
          correctCount: stats?.correct ?? 0,
          incorrectCount: stats?.incorrect ?? 0,
          lastReviewedAt: stats ? new Date(now - stats.lastReviewedDaysAgo * DAY_MS) : null,
        };
      }),
    });
    logger.info(`Seeded ${String(SEED_WORDS.length)} vocabulary entries.`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
