import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase } from './support/testContext.js';

/**
 * Verifies the migrated schema itself: defaults, ID format, and the CHECK constraints that
 * protect review statistics even if application code has a bug.
 */
describe('database schema (migrations applied to the test database)', () => {
  const context = createTestContext();
  const { prisma } = context;

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await context.dispose();
  });

  const newWord = { word: 'apple', vietnameseMeaning: 'quả táo', englishMeaning: 'a fruit' };

  it('creates vocabulary with UUIDv7 id, zero counters and UTC timestamps', async () => {
    const before = Date.now();
    const created = await prisma.vocabulary.create({ data: newWord });

    // UUID version is the first hex digit of the third group.
    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(created).toMatchObject({
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      lastReviewedAt: null,
      imageKey: null,
    });
    expect(created.createdAt.getTime()).toBeGreaterThanOrEqual(before - 1_000);
  });

  it('persists data across separate client connections', async () => {
    const created = await prisma.vocabulary.create({ data: newWord });
    const other = createTestContext();
    try {
      const found = await other.prisma.vocabulary.findUnique({ where: { id: created.id } });
      expect(found?.word).toBe('apple');
    } finally {
      await other.dispose();
    }
  });

  it('allows the same word twice (duplicates are a business rule decision)', async () => {
    await prisma.vocabulary.create({ data: newWord });
    await prisma.vocabulary.create({ data: { ...newWord, vietnameseMeaning: 'táo (khác)' } });

    expect(await prisma.vocabulary.count({ where: { word: 'apple' } })).toBe(2);
  });

  describe('statistics CHECK constraints', () => {
    it('accepts consistent statistics', async () => {
      const created = await prisma.vocabulary.create({
        data: {
          ...newWord,
          reviewCount: 3,
          correctCount: 2,
          incorrectCount: 1,
          lastReviewedAt: new Date(),
        },
      });
      expect(created.reviewCount).toBe(3);
    });

    it.each([
      ['correct + incorrect ≠ reviewCount', { reviewCount: 2, correctCount: 2, incorrectCount: 1 }],
      ['negative counter', { reviewCount: -1, correctCount: 0, incorrectCount: -1 }],
      ['reviewed but no lastReviewedAt', { reviewCount: 1, correctCount: 1, incorrectCount: 0 }],
    ])('rejects %s', async (_name, stats) => {
      await expect(
        prisma.vocabulary.create({ data: { ...newWord, ...stats, lastReviewedAt: null } }),
      ).rejects.toThrow();
    });

    it('rejects lastReviewedAt on a never-reviewed word', async () => {
      await expect(
        prisma.vocabulary.create({ data: { ...newWord, lastReviewedAt: new Date() } }),
      ).rejects.toThrow();
    });
  });

  describe('app_settings', () => {
    it('has exactly one default row', async () => {
      const rows = await prisma.appSettings.findMany();

      expect(rows).toEqual([
        { id: 1, language: 'en', reviewGroupSize: 30, updatedAt: expect.any(Date) as unknown },
      ]);
    });

    it('rejects a second settings row', async () => {
      await expect(prisma.appSettings.create({ data: { id: 2 } })).rejects.toThrow();
    });

    it.each([4, 201])('rejects review group size %i (allowed 5–200)', async (size) => {
      await expect(
        prisma.appSettings.update({ where: { id: 1 }, data: { reviewGroupSize: size } }),
      ).rejects.toThrow();
    });
  });

  it('rejects review submissions whose totals do not add up', async () => {
    await expect(
      prisma.reviewSubmission.create({
        data: {
          id: '0193b1c2-0000-7000-8000-000000000001',
          totalQuestions: 5,
          correctCount: 2,
          incorrectCount: 1,
          skippedCount: 1,
          result: {},
        },
      }),
    ).rejects.toThrow();
  });
});
