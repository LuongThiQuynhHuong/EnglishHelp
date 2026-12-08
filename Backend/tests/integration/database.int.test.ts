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

  async function createUser(email = 'ann@example.test') {
    return prisma.user.create({ data: { email, passwordHash: 'scrypt$salt$hash' } });
  }

  describe('app_settings (one row per user)', () => {
    it('applies the defaults (language en, group size 30) and generates ids', async () => {
      const ann = await createUser();
      const bob = await createUser('bob@example.test');

      const annRow = await prisma.appSettings.create({ data: { userId: ann.id } });
      const bobRow = await prisma.appSettings.create({ data: { userId: bob.id } });

      expect(annRow).toEqual({
        id: expect.any(Number) as unknown,
        userId: ann.id,
        language: 'en',
        reviewGroupSize: 30,
        updatedAt: expect.any(Date) as unknown,
      });
      expect(bobRow.id).not.toBe(annRow.id);
    });

    it('rejects a second settings row for the same user', async () => {
      const ann = await createUser();
      await prisma.appSettings.create({ data: { userId: ann.id } });

      await expect(prisma.appSettings.create({ data: { userId: ann.id } })).rejects.toThrow();
    });

    it.each([4, 201])('rejects review group size %i (allowed 5–200)', async (size) => {
      const ann = await createUser();
      await prisma.appSettings.create({ data: { userId: ann.id } });

      await expect(
        prisma.appSettings.update({ where: { userId: ann.id }, data: { reviewGroupSize: size } }),
      ).rejects.toThrow();
      await expect(
        prisma.appSettings.create({ data: { userId: null, reviewGroupSize: size } }),
      ).rejects.toThrow();
    });

    it.each([5, 200])('accepts review group size %i (the bounds)', async (size) => {
      const ann = await createUser();

      const row = await prisma.appSettings.create({
        data: { userId: ann.id, reviewGroupSize: size },
      });

      expect(row.reviewGroupSize).toBe(size);
    });
  });

  describe('accounts and ownership', () => {
    it('stores a unique email per user', async () => {
      await createUser('ann@example.test');

      await expect(createUser('ann@example.test')).rejects.toThrow();
    });

    it('gives users a UUIDv7 id and a creation time', async () => {
      const ann = await createUser();

      expect(ann.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(ann.createdAt).toBeInstanceOf(Date);
    });

    it('keeps the ownership columns nullable so pre-account rows survive until adopted', async () => {
      const word = await prisma.vocabulary.create({ data: newWord });
      const settings = await prisma.appSettings.create({ data: {} });
      const submission = await prisma.reviewSubmission.create({
        data: {
          id: '0193b1c2-0000-7000-8000-000000000002',
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          skippedCount: 0,
          result: {},
        },
      });

      expect([word.userId, settings.userId, submission.userId]).toEqual([null, null, null]);
    });

    it('rejects an owner that is not an existing user', async () => {
      await expect(
        prisma.vocabulary.create({
          data: { ...newWord, userId: '0193b1c2-0000-7000-8000-00000000dead' },
        }),
      ).rejects.toThrow();
    });

    it('deletes everything a user owns when the user is deleted, and nothing else', async () => {
      const ann = await createUser();
      const bob = await createUser('bob@example.test');
      const submission = (userId: string, id: string) => ({
        id,
        userId,
        totalQuestions: 0,
        correctCount: 0,
        incorrectCount: 0,
        skippedCount: 0,
        result: {},
      });
      for (const owner of [ann, bob]) {
        await prisma.vocabulary.create({ data: { ...newWord, userId: owner.id } });
        await prisma.appSettings.create({ data: { userId: owner.id } });
        await prisma.session.create({
          data: {
            userId: owner.id,
            tokenHash: `hash-${owner.email}`,
            expiresAt: new Date(Date.now() + 60_000),
          },
        });
      }
      await prisma.reviewSubmission.create({
        data: submission(ann.id, '0193b1c2-0000-7000-8000-000000000011'),
      });
      await prisma.reviewSubmission.create({
        data: submission(bob.id, '0193b1c2-0000-7000-8000-000000000012'),
      });

      await prisma.user.delete({ where: { id: ann.id } });

      const remaining = {
        vocabularies: await prisma.vocabulary.findMany({ select: { userId: true } }),
        settings: await prisma.appSettings.findMany({ select: { userId: true } }),
        submissions: await prisma.reviewSubmission.findMany({ select: { userId: true } }),
        sessions: await prisma.session.findMany({ select: { userId: true } }),
      };
      expect(remaining).toEqual({
        vocabularies: [{ userId: bob.id }],
        settings: [{ userId: bob.id }],
        submissions: [{ userId: bob.id }],
        sessions: [{ userId: bob.id }],
      });
    });

    it('rejects a duplicate session token hash', async () => {
      const ann = await createUser();
      const session = {
        userId: ann.id,
        tokenHash: 'same-hash',
        expiresAt: new Date(Date.now() + 60_000),
      };
      await prisma.session.create({ data: session });

      await expect(prisma.session.create({ data: session })).rejects.toThrow();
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
