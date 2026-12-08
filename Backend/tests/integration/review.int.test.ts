import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

interface QuestionBody {
  id: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: string | null;
  image: string | null;
  isNew: boolean;
}

interface ResultBody {
  submissionId: string;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  percentage: number;
  items: {
    vocabularyId: string;
    word: string;
    wordClass: string | null;
    ipa: string | null;
    image: string | null;
    submittedAnswer: string | null;
    status: string;
  }[];
  removedVocabularyIds: string[];
}

const BASE = Date.parse('2026-01-01T00:00:00.000Z');
const MINUTE = 60_000;

describe('/api/v1/review', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    user = await signIn(app);
  });

  /** Settings rows are created on first use, so write the user's row with upsert. */
  const setGroupSize = (reviewGroupSize: number) =>
    prisma.appSettings.upsert({
      where: { userId: user.id },
      create: { userId: user.id, reviewGroupSize },
      update: { reviewGroupSize },
    });

  afterAll(async () => {
    await context.dispose();
  });

  /** Inserts words oldest first (one minute apart) and returns their ids in that order. */
  async function insertWords(
    words: {
      word: string;
      incorrect?: number;
      correct?: number;
      imageKey?: string;
      wordClass?: string;
      ipa?: string;
    }[],
  ): Promise<string[]> {
    const ids: string[] = [];
    for (const [index, entry] of words.entries()) {
      const incorrect = entry.incorrect ?? 0;
      const correct = entry.correct ?? 0;
      const reviewed = incorrect + correct > 0;
      const created = await prisma.vocabulary.create({
        data: {
          userId: user.id,
          word: entry.word,
          vietnameseMeaning: `nghĩa ${entry.word}`,
          englishMeaning: `meaning of ${entry.word}`,
          wordClass: entry.wordClass ?? null,
          ipa: entry.ipa ?? null,
          imageKey: entry.imageKey ?? null,
          reviewCount: incorrect + correct,
          correctCount: correct,
          incorrectCount: incorrect,
          lastReviewedAt: reviewed ? new Date(BASE + 1_000 * MINUTE) : null,
          createdAt: new Date(BASE + index * MINUTE),
        },
      });
      ids.push(created.id);
    }
    return ids;
  }

  const select = (body: Record<string, unknown>) =>
    user.agent.post('/api/v1/review/selections').send(body);
  // Fixed Host: Supertest gives every request its own port, and image URLs follow the origin.
  const submit = (body: Record<string, unknown>) =>
    user.agent.post('/api/v1/review/submissions').set('Host', 'localhost:3000').send(body);

  describe('authentication', () => {
    it.each([
      ['get', '/api/v1/review/options'],
      ['post', '/api/v1/review/selections'],
      ['post', '/api/v1/review/submissions'],
    ] as const)('%s %s requires a session', async (method, path) => {
      const response = await request(app)[method](path);

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('GET /options', () => {
    it('reports an empty vocabulary with the default group size', async () => {
      const response = await user.agent.get('/api/v1/review/options').expect(200);

      expect(response.body).toEqual({
        data: {
          groupSize: 30,
          totalWords: 0,
          eligible: { random: 0, newest: 0, mostMistaken: 0 },
          groups: [],
        },
      });
    });

    it('groups words by the configured size with createdAt ranges, without revealing words', async () => {
      await setGroupSize(5);
      await insertWords(
        Array.from({ length: 7 }, (_, i) => ({ word: `w${String(i)}`, correct: i === 0 ? 1 : 0 })),
      );

      const response = await user.agent.get('/api/v1/review/options').expect(200);

      expect(response.body).toEqual({
        data: {
          groupSize: 5,
          totalWords: 7,
          eligible: { random: 7, newest: 7, mostMistaken: 6 },
          groups: [
            {
              index: 1,
              size: 5,
              from: new Date(BASE).toISOString(),
              to: new Date(BASE + 4 * MINUTE).toISOString(),
            },
            {
              index: 2,
              size: 2,
              from: new Date(BASE + 5 * MINUTE).toISOString(),
              to: new Date(BASE + 6 * MINUTE).toISOString(),
            },
          ],
        },
      });
    });
  });

  describe('POST /selections', () => {
    it('returns questions WITHOUT the English word, with image URL and New flag', async () => {
      const [appleId] = await insertWords([
        { word: 'apple', imageKey: 'abc.png', wordClass: 'noun', ipa: '/ˈæp.əl/' },
      ]);

      const response = await select({ mode: 'newest', quantity: 1 }).expect(200);
      const data = (response.body as { data: { mode: string; items: QuestionBody[] } }).data;

      expect(data.mode).toBe('newest');
      expect(data.items).toEqual([
        {
          id: appleId,
          vietnameseMeaning: 'nghĩa apple',
          englishMeaning: 'meaning of apple',
          wordClass: 'noun',
          image: data.items[0]?.image,
          isNew: true,
        },
      ]);
      expect(data.items[0]?.image).toMatch(
        /^http:\/\/127\.0\.0\.1:\d+\/api\/v1\/images\/abc\.png$/,
      );
      expect(JSON.stringify(response.body)).not.toContain('"word"');
      // The IPA would give the word away, so a question never carries it.
      expect(JSON.stringify(response.body)).not.toContain('ipa');
      expect(JSON.stringify(response.body)).not.toContain('ˈæp');
    });

    it('returns a group in createdAt order', async () => {
      await setGroupSize(5);
      const ids = await insertWords(
        Array.from({ length: 7 }, (_, i) => ({ word: `w${String(i)}` })),
      );

      const response = await select({ mode: 'group', groupIndex: 2 }).expect(200);

      expect(
        (response.body as { data: { items: QuestionBody[] } }).data.items.map((i) => i.id),
      ).toEqual(ids.slice(5));
    });

    it('orders mostMistaken by mistakes, then New words, and skips mastered words', async () => {
      const [newA, mastered, oneMistake, threeMistakes, newB] = await insertWords([
        { word: 'newA' },
        { word: 'mastered', correct: 4 },
        { word: 'oneMistake', incorrect: 1, correct: 2 },
        { word: 'threeMistakes', incorrect: 3 },
        { word: 'newB' },
      ]);

      const response = await select({ mode: 'mostMistaken', quantity: 4 }).expect(200);
      const items = (response.body as { data: { items: QuestionBody[] } }).data.items;

      expect(items.map((item) => item.id)).toEqual([threeMistakes, oneMistake, newA, newB]);
      expect(items.map((item) => item.isNew)).toEqual([false, false, true, true]);
      expect(items.map((item) => item.id)).not.toContain(mastered);
    });

    it('returns N distinct random words', async () => {
      await insertWords(Array.from({ length: 10 }, (_, i) => ({ word: `w${String(i)}` })));

      const response = await select({ mode: 'random', quantity: 6 }).expect(200);
      const ids = (response.body as { data: { items: QuestionBody[] } }).data.items.map(
        (i) => i.id,
      );

      expect(new Set(ids).size).toBe(6);
    });

    it.each([
      [
        'a quantity above the eligible count',
        { mode: 'newest', quantity: 3 },
        'REVIEW_QUANTITY_EXCEEDS_AVAILABLE',
        { available: 2 },
      ],
      [
        'a group past the last one',
        { mode: 'group', groupIndex: 2 },
        'REVIEW_GROUP_NOT_FOUND',
        { groupCount: 1 },
      ],
    ])('rejects %s with 422', async (_name, body, code, details) => {
      await insertWords([{ word: 'a' }, { word: 'b' }]);

      const response = await select(body);

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ error: { code, details } });
    });

    it('rejects every mode with 422 REVIEW_NO_WORDS_AVAILABLE on an empty vocabulary', async () => {
      const response = await select({ mode: 'random', quantity: 1 });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({
        error: { code: 'REVIEW_NO_WORDS_AVAILABLE', details: { mode: 'random' } },
      });
    });

    it('rejects an invalid body with 400 VALIDATION_FAILED', async () => {
      const response = await select({ mode: 'random', quantity: 0 });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code: 'VALIDATION_FAILED' } });
    });
  });

  describe('POST /submissions', () => {
    async function setup() {
      const [apple, bank, cat] = await insertWords([
        { word: 'apple', imageKey: 'k.png', wordClass: 'noun', ipa: '/ˈæp.əl/' },
        { word: 'bank', incorrect: 1, correct: 1 },
        { word: 'look after' },
      ]);
      if (apple === undefined || bank === undefined || cat === undefined) throw new Error('setup');
      const body = {
        submissionId: randomUUID(),
        answers: [
          { vocabularyId: apple, answer: ' Apple ' },
          { vocabularyId: bank, answer: 'bunk' },
          { vocabularyId: cat, answer: null },
        ],
      };
      return { apple, bank, cat, body };
    }

    const counters = (id: string) =>
      prisma.vocabulary.findUniqueOrThrow({
        where: { id },
        select: {
          reviewCount: true,
          correctCount: true,
          incorrectCount: true,
          lastReviewedAt: true,
          updatedAt: true,
        },
      });

    it('scores the answers, returns the correct words and persists statistics (201)', async () => {
      const { apple, bank, cat, body } = await setup();
      const bankBefore = await counters(bank);

      const response = await submit(body).expect(201);
      const { data, meta } = response.body as { data: ResultBody; meta: unknown };

      expect(meta).toEqual({ replayed: false });
      expect(data).toMatchObject({
        submissionId: body.submissionId,
        totalQuestions: 3,
        correctCount: 1,
        incorrectCount: 1,
        skippedCount: 1,
        percentage: 33.3,
        removedVocabularyIds: [],
      });
      expect(data.items.map((item) => [item.word, item.submittedAnswer, item.status])).toEqual([
        ['apple', 'Apple', 'correct'],
        ['bank', 'bunk', 'incorrect'],
        ['look after', null, 'skipped'],
      ]);
      expect(data.items[0]?.image).toMatch(/\/api\/v1\/images\/k\.png$/);
      // The word is revealed in the result, so its class and IPA are too (null when never set).
      expect(data.items.map((item) => [item.wordClass, item.ipa])).toEqual([
        ['noun', '/ˈæp.əl/'],
        [null, null],
        [null, null],
      ]);

      const submittedAt = new Date(data.submittedAt);
      expect(await counters(apple)).toMatchObject({
        reviewCount: 1,
        correctCount: 1,
        incorrectCount: 0,
        lastReviewedAt: submittedAt,
      });
      expect(await counters(bank)).toMatchObject({
        reviewCount: 3,
        correctCount: 1,
        incorrectCount: 2,
        lastReviewedAt: submittedAt,
      });
      expect(await counters(cat)).toMatchObject({ reviewCount: 0, lastReviewedAt: null });
      // Reviewing is not editing: updatedAt is unchanged.
      expect((await counters(bank)).updatedAt).toEqual(bankBefore.updatedAt);

      const stored = await prisma.reviewSubmission.findUniqueOrThrow({
        where: { id: body.submissionId },
      });
      expect(stored).toMatchObject({
        totalQuestions: 3,
        correctCount: 1,
        incorrectCount: 1,
        skippedCount: 1,
      });
    });

    it('replays a repeated submissionId (200, meta.replayed) without counting again', async () => {
      const { apple, body } = await setup();
      const first = await submit(body).expect(201);

      const second = await submit({
        ...body,
        answers: [{ vocabularyId: apple, answer: 'wrong' }],
      }).expect(200);

      expect(second.body).toEqual({
        data: (first.body as { data: unknown }).data,
        meta: { replayed: true },
      });
      expect(await counters(apple)).toMatchObject({
        reviewCount: 1,
        correctCount: 1,
        incorrectCount: 0,
      });
      expect(await prisma.reviewSubmission.count()).toBe(1);
    });

    it('applies exactly one of several concurrent identical submissions', async () => {
      const { apple, bank, body } = await setup();

      const responses = await Promise.all(Array.from({ length: 5 }, () => submit(body)));

      expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
      const results = responses.map((r) => (r.body as { data: ResultBody }).data);
      expect(new Set(results.map((r) => JSON.stringify(r))).size).toBe(1);
      expect(await counters(apple)).toMatchObject({ reviewCount: 1, correctCount: 1 });
      expect(await counters(bank)).toMatchObject({ reviewCount: 3, incorrectCount: 2 });
      expect(await prisma.reviewSubmission.count()).toBe(1);
    });

    it('replays via the unique constraint when a duplicate passes the pre-check', async () => {
      const { apple, body } = await setup();
      // Hold a lock on one answered word, so both requests pass the "already submitted?"
      // pre-check and then wait inside their transactions. When released, one commits and the
      // other must fail on the primary key and replay the stored result.
      let release = (): void => undefined;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let lockTaken = (): void => undefined;
      const lockReady = new Promise<void>((resolve) => {
        lockTaken = resolve;
      });
      const locker = prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM vocabularies WHERE id = ${apple}::uuid FOR UPDATE`;
          lockTaken();
          await held;
        },
        { timeout: 10_000 },
      );
      await lockReady;

      const pending = [submit(body), submit(body)].map((call) => call.then((r) => r));
      await waitForLockWaiters(2);
      release();
      await locker;
      const responses = await Promise.all(pending);

      expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
      expect(await counters(apple)).toMatchObject({ reviewCount: 1, correctCount: 1 });
    });

    /** Polls PostgreSQL until `count` sessions are blocked waiting for a lock. */
    async function waitForLockWaiters(count: number): Promise<void> {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        const [row] = await prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if ((row?.waiting ?? 0) >= count) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Expected ${String(count)} sessions waiting for a lock`);
    }

    it('applies concurrent DIFFERENT submissions over the same words without deadlock', async () => {
      const { apple, body } = await setup();

      const responses = await Promise.all(
        Array.from({ length: 4 }, () => submit({ ...body, submissionId: randomUUID() })),
      );

      expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201]);
      expect(await counters(apple)).toMatchObject({ reviewCount: 4, correctCount: 4 });
    });

    it('excludes words deleted before submission and reports them', async () => {
      const { apple, bank, body } = await setup();
      await prisma.vocabulary.delete({ where: { id: bank } });

      const response = await submit(body).expect(201);
      const data = (response.body as { data: ResultBody }).data;

      expect(data.removedVocabularyIds).toEqual([bank]);
      expect(data).toMatchObject({
        totalQuestions: 2,
        correctCount: 1,
        incorrectCount: 0,
        skippedCount: 1,
        percentage: 50,
      });
      expect(await counters(apple)).toMatchObject({ reviewCount: 1 });
    });

    it('records a submission whose words were all deleted, with nothing to count', async () => {
      const body = {
        submissionId: randomUUID(),
        answers: [{ vocabularyId: randomUUID(), answer: 'x' }],
      };

      const response = await submit(body).expect(201);

      expect((response.body as { data: ResultBody }).data).toMatchObject({
        totalQuestions: 0,
        percentage: 0,
        removedVocabularyIds: [body.answers[0]?.vocabularyId],
      });
    });

    it('rejects duplicate vocabularyIds with 400 and changes nothing', async () => {
      const { apple, body } = await setup();

      const response = await submit({
        ...body,
        answers: [
          { vocabularyId: apple, answer: 'apple' },
          { vocabularyId: apple, answer: 'apple' },
        ],
      });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: {
          code: 'VALIDATION_FAILED',
          details: {
            issues: [{ location: 'body', path: 'answers.1.vocabularyId', code: 'custom' }],
          },
        },
      });
      expect(await counters(apple)).toMatchObject({ reviewCount: 0 });
      expect(await prisma.reviewSubmission.count()).toBe(0);
    });
  });
});
