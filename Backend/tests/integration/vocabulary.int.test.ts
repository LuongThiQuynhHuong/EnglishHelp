import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { WORD_CLASSES } from '../../src/config/constants.js';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

interface VocabularyBody {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: string | null;
  ipa: string | null;
  image: string | null;
  createdAt: string;
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}

const UNKNOWN_ID = '0193b1c2-0000-7000-8000-00000000abcd';

describe('/api/v1/vocabularies', () => {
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

  const apple = {
    word: 'apple',
    vietnameseMeaning: 'quả táo',
    englishMeaning: 'a round fruit',
    wordClass: 'noun',
    ipa: '/ˈæp.əl/',
  };

  async function create(body: Record<string, unknown> = apple): Promise<VocabularyBody> {
    const response = await user.agent.post('/api/v1/vocabularies').send(body).expect(201);
    return (response.body as { data: VocabularyBody }).data;
  }

  /** Inserts rows with explicit, distinct creation times (oldest first). */
  async function insertWords(words: string[], vietnamese = 'nghĩa', english = 'meaning') {
    const base = Date.parse('2026-01-01T00:00:00.000Z');
    await prisma.vocabulary.createMany({
      data: words.map((word, index) => ({
        userId: user.id,
        word,
        vietnameseMeaning: `${vietnamese} ${word}`,
        englishMeaning: `${english} ${word}`,
        createdAt: new Date(base + index * 60_000),
      })),
    });
  }

  describe('authentication', () => {
    it.each([
      ['get', '/api/v1/vocabularies'],
      ['post', '/api/v1/vocabularies'],
      ['get', `/api/v1/vocabularies/${UNKNOWN_ID}`],
      ['patch', `/api/v1/vocabularies/${UNKNOWN_ID}`],
      ['delete', `/api/v1/vocabularies/${UNKNOWN_ID}`],
    ] as const)('%s %s requires a session', async (method, path) => {
      const response = await request(app)[method](path);

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('POST /', () => {
    it('creates a word with trimmed fields, zero counters and no image', async () => {
      const created = await create({
        word: '  apple ',
        vietnameseMeaning: ' quả táo ',
        englishMeaning: ' a round fruit ',
        wordClass: 'noun',
        ipa: ' /ˈæp.əl/ ',
      });

      expect(created).toMatchObject({
        ...apple,
        image: null,
        reviewCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        lastReviewedAt: null,
      });
      expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
      expect(new Date(created.createdAt).toISOString()).toBe(created.createdAt);
    });

    it('ignores review counters sent by the client', async () => {
      const created = await create({ ...apple, reviewCount: 9, correctCount: 9 });

      expect([created.reviewCount, created.correctCount]).toEqual([0, 0]);
    });

    it('requires a word class but not an IPA', async () => {
      const withoutBoth = {
        word: apple.word,
        vietnameseMeaning: apple.vietnameseMeaning,
        englishMeaning: apple.englishMeaning,
      };

      const missingClass = await user.agent.post('/api/v1/vocabularies').send(withoutBoth);
      const created = await create({ ...withoutBoth, wordClass: 'verb' });

      expect(missingClass.status).toBe(400);
      expect(missingClass.body).toMatchObject({
        error: { details: { issues: [{ location: 'body', path: 'wordClass' }] } },
      });
      expect(created).toMatchObject({ wordClass: 'verb', ipa: null });
    });

    it('stores a blank IPA as null', async () => {
      const created = await create({ ...apple, ipa: '   ' });

      expect(created.ipa).toBeNull();
      const stored = await prisma.vocabulary.findUniqueOrThrow({ where: { id: created.id } });
      expect(stored.ipa).toBeNull();
    });

    it('allows the same word twice with different meanings', async () => {
      await create({ ...apple, word: 'bank', vietnameseMeaning: 'ngân hàng' });
      await create({ ...apple, word: 'bank', vietnameseMeaning: 'bờ sông' });

      expect(await prisma.vocabulary.count({ where: { word: 'bank' } })).toBe(2);
    });

    it('reports every invalid field at once', async () => {
      const response = await user.agent.post('/api/v1/vocabularies').send({
        word: '   ',
        englishMeaning: 'x'.repeat(1001),
        wordClass: 'Noun',
        ipa: 'x'.repeat(101),
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Request validation failed',
          details: {
            issues: [
              {
                location: 'body',
                path: 'word',
                code: 'too_small',
                params: { minimum: 1, inclusive: true, origin: 'string' },
              },
              {
                location: 'body',
                path: 'vietnameseMeaning',
                code: 'invalid_type',
                params: { expected: 'string' },
              },
              {
                location: 'body',
                path: 'englishMeaning',
                code: 'too_big',
                params: { maximum: 1000, inclusive: true, origin: 'string' },
              },
              {
                location: 'body',
                path: 'wordClass',
                code: 'invalid_value',
                params: { values: [...WORD_CLASSES] },
              },
              {
                location: 'body',
                path: 'ipa',
                code: 'too_big',
                params: { maximum: 100, inclusive: true, origin: 'string' },
              },
            ],
          },
        },
      });
    });
  });

  describe('GET /:id', () => {
    it('returns the word', async () => {
      const created = await create();

      const response = await user.agent.get(`/api/v1/vocabularies/${created.id}`).expect(200);

      expect((response.body as { data: VocabularyBody }).data).toEqual(created);
    });

    it('returns 404 VOCABULARY_NOT_FOUND for an unknown id', async () => {
      const response = await user.agent.get(`/api/v1/vocabularies/${UNKNOWN_ID}`);

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ error: { code: 'VOCABULARY_NOT_FOUND' } });
    });

    it('returns 400 for a malformed id', async () => {
      const response = await user.agent.get('/api/v1/vocabularies/not-a-uuid');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: {
          code: 'VALIDATION_FAILED',
          details: { issues: [{ location: 'params', path: 'id' }] },
        },
      });
    });
  });

  describe('PATCH /:id', () => {
    it('updates only the given field and bumps updatedAt', async () => {
      const created = await create();

      const response = await user.agent
        .patch(`/api/v1/vocabularies/${created.id}`)
        .send({ englishMeaning: '  a sweet fruit  ' })
        .expect(200);
      const updated = (response.body as { data: VocabularyBody }).data;

      expect(updated).toMatchObject({ ...apple, englishMeaning: 'a sweet fruit' });
      expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(created.updatedAt));
      expect(updated.createdAt).toBe(created.createdAt);
    });

    it('changes the word class and sets then clears the IPA without touching other fields', async () => {
      const created = await create();
      const patch = (body: Record<string, unknown>) =>
        user.agent.patch(`/api/v1/vocabularies/${created.id}`).send(body).expect(200);

      const reclassified = (await patch({ wordClass: 'verb' })).body as { data: VocabularyBody };
      const cleared = (await patch({ ipa: '' })).body as { data: VocabularyBody };

      expect(reclassified.data).toMatchObject({
        wordClass: 'verb',
        ipa: '/ˈæp.əl/',
        word: 'apple',
      });
      expect(cleared.data).toMatchObject({ wordClass: 'verb', ipa: null, word: 'apple' });
    });

    it('rejects a word class outside the list', async () => {
      const created = await create();

      await user.agent
        .patch(`/api/v1/vocabularies/${created.id}`)
        .send({ wordClass: 'Noun' })
        .expect(400);
    });

    it('reads a word stored before word classes existed as null/null', async () => {
      await insertWords(['legacy']);
      const stored = await prisma.vocabulary.findFirstOrThrow({ where: { word: 'legacy' } });

      const response = await user.agent.get(`/api/v1/vocabularies/${stored.id}`).expect(200);

      expect((response.body as { data: VocabularyBody }).data).toMatchObject({
        wordClass: null,
        ipa: null,
      });
    });

    it('never changes review counters, even when sent', async () => {
      const created = await create();

      await user.agent
        .patch(`/api/v1/vocabularies/${created.id}`)
        .send({ word: 'pear', reviewCount: 5, incorrectCount: 5 })
        .expect(200);

      const stored = await prisma.vocabulary.findUniqueOrThrow({ where: { id: created.id } });
      expect([stored.word, stored.reviewCount, stored.incorrectCount]).toEqual(['pear', 0, 0]);
    });

    it('rejects an update with nothing to change', async () => {
      const created = await create();

      const response = await user.agent.patch(`/api/v1/vocabularies/${created.id}`).send({});

      expect(response.status).toBe(400);
    });

    it('returns 404 for an unknown id', async () => {
      const response = await user.agent
        .patch(`/api/v1/vocabularies/${UNKNOWN_ID}`)
        .send({ word: 'x' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /:id', () => {
    it('deletes the word (204) so it can no longer be read', async () => {
      const created = await create();

      await user.agent.delete(`/api/v1/vocabularies/${created.id}`).expect(204);
      await user.agent.get(`/api/v1/vocabularies/${created.id}`).expect(404);
    });

    it('returns 404 for an unknown id', async () => {
      await user.agent.delete(`/api/v1/vocabularies/${UNKNOWN_ID}`).expect(404);
    });
  });

  describe('GET / (list)', () => {
    it('returns newest first by default with pagination meta', async () => {
      await insertWords(['alpha', 'beta', 'gamma']);

      const response = await user.agent.get('/api/v1/vocabularies?pageSize=2').expect(200);
      const body = response.body as { data: VocabularyBody[]; meta: unknown };

      expect(body.data.map((item) => item.word)).toEqual(['gamma', 'beta']);
      expect(body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    });

    it('returns the next page and an empty page past the end', async () => {
      await insertWords(['alpha', 'beta', 'gamma']);

      const page2 = await user.agent.get('/api/v1/vocabularies?pageSize=2&page=2');
      const page9 = await user.agent.get('/api/v1/vocabularies?pageSize=2&page=9');

      expect((page2.body as { data: VocabularyBody[] }).data.map((item) => item.word)).toEqual([
        'alpha',
      ]);
      expect(page9.body).toEqual({ data: [], meta: { page: 9, pageSize: 2, total: 3 } });
    });

    it('sorts by word ascending', async () => {
      await insertWords(['cherry', 'apple', 'banana']);

      const response = await user.agent.get('/api/v1/vocabularies?sortBy=word&sortOrder=asc');

      expect((response.body as { data: VocabularyBody[] }).data.map((item) => item.word)).toEqual([
        'apple',
        'banana',
        'cherry',
      ]);
    });

    it('breaks ties deterministically by id', async () => {
      const sameTime = new Date('2026-01-01T00:00:00.000Z');
      await prisma.vocabulary.createMany({
        data: ['one', 'two', 'three'].map((word) => ({
          userId: user.id,
          word,
          vietnameseMeaning: 'v',
          englishMeaning: 'e',
          createdAt: sameTime,
        })),
      });

      const first = await user.agent.get('/api/v1/vocabularies');
      const second = await user.agent.get('/api/v1/vocabularies');
      const ids = (first.body as { data: VocabularyBody[] }).data.map((item) => item.id);

      expect(ids).toEqual([...ids].sort().reverse()); // createdAt desc → id desc
      expect((second.body as { data: VocabularyBody[] }).data.map((item) => item.id)).toEqual(ids);
    });

    it('rejects a page size above 100', async () => {
      await user.agent.get('/api/v1/vocabularies?pageSize=101').expect(400);
    });
  });

  describe('GET /?q= (search)', () => {
    beforeEach(async () => {
      await create({
        word: 'bank',
        vietnameseMeaning: 'Ngân hàng',
        englishMeaning: 'keeps money',
        wordClass: 'noun',
        ipa: '/bæŋk/',
      });
      await create({
        word: 'river',
        vietnameseMeaning: 'con sông',
        englishMeaning: 'flowing water',
        wordClass: 'noun',
        ipa: '/ˈrɪv.ər/',
      });
      await create({
        word: 'discount',
        vietnameseMeaning: 'giảm 50%',
        englishMeaning: 'a_b deal',
        wordClass: 'verb',
      });
    });

    async function search(q: string): Promise<string[]> {
      const response = await user.agent.get('/api/v1/vocabularies').query({ q }).expect(200);
      return (response.body as { data: VocabularyBody[] }).data.map((item) => item.word).sort();
    }

    it.each([
      ['the English word', 'RIV', ['river']],
      ['the Vietnamese meaning, case-insensitively', 'NGÂN', ['bank']],
      ['the English meaning', 'water', ['river']],
      ['a substring present in several words', 'n', ['bank', 'discount', 'river']],
      ['the IPA', 'ˈrɪv', ['river']],
      ['an IPA fragment with special symbols', 'bæŋ', ['bank']],
      ['the word class key', 'VERB', ['discount']],
    ])('matches %s', async (_name, q, expected) => {
      expect(await search(q)).toEqual(expected);
    });

    it('matches % and _ literally, not as wildcards', async () => {
      expect(await search('50%')).toEqual(['discount']);
      expect(await search('a_b')).toEqual(['discount']);
      expect(await search('m%y')).toEqual([]);
    });

    it('treats a blank search as no filter', async () => {
      expect(await search('   ')).toHaveLength(3);
    });

    it('reports the matching total in meta', async () => {
      const response = await user.agent.get('/api/v1/vocabularies').query({ q: 'n', pageSize: 1 });

      expect((response.body as { meta: { total: number } }).meta.total).toBe(3);
    });
  });
});
