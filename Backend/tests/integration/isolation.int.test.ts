import { randomUUID } from 'node:crypto';

import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { TEST_IMAGE_BYTES } from '../fixtures/testImages.js';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

interface WordBody {
  id: string;
  word: string;
  image: string | null;
}

interface ErrorBody {
  error: { code: string };
}

/**
 * Two accounts side by side: nothing one user owns may be readable, changeable or countable by
 * the other. A foreign id must behave exactly like an id that does not exist (404, not 403), so
 * ids cannot be probed across accounts.
 */
describe('data isolation between accounts', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let ann: TestUser;
  let bob: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    context.clearImages();
    ann = await signIn(app, 'ann@example.test');
    bob = await signIn(app, 'bob@example.test');
  });

  afterAll(async () => {
    await context.dispose();
  });

  async function addWord(user: TestUser, word: string): Promise<WordBody> {
    const response = await user.agent
      .post('/api/v1/vocabularies')
      .send({
        word,
        vietnameseMeaning: `nghĩa của ${word}`,
        englishMeaning: `meaning of ${word}`,
        wordClass: 'noun',
      })
      .expect(201);
    return (response.body as { data: WordBody }).data;
  }

  async function addImage(user: TestUser, id: string): Promise<string> {
    const response = await user.agent
      .put(`/api/v1/vocabularies/${id}/image`)
      .attach('image', TEST_IMAGE_BYTES.png, { filename: 'a.png', contentType: 'image/png' })
      .expect(200);
    const image = (response.body as { data: WordBody }).data.image ?? '';
    return new URL(image).pathname; // /api/v1/images/<key>
  }

  describe('vocabulary', () => {
    it('lists, searches and counts only the own words', async () => {
      await addWord(ann, 'apple');
      await addWord(bob, 'banana');

      const annList = await ann.agent.get('/api/v1/vocabularies').expect(200);
      const bobList = await bob.agent.get('/api/v1/vocabularies').expect(200);
      const annSearch = await ann.agent.get('/api/v1/vocabularies?q=banana').expect(200);

      expect((annList.body as { data: WordBody[] }).data.map((w) => w.word)).toEqual(['apple']);
      expect((annList.body as { meta: { total: number } }).meta.total).toBe(1);
      expect((bobList.body as { data: WordBody[] }).data.map((w) => w.word)).toEqual(['banana']);
      expect((annSearch.body as { data: unknown[] }).data).toEqual([]);
    });

    it("answers 404 VOCABULARY_NOT_FOUND when reading, editing or deleting another user's word", async () => {
      const annWord = await addWord(ann, 'apple');
      const url = `/api/v1/vocabularies/${annWord.id}`;
      const patch = {
        word: 'hacked',
        vietnameseMeaning: 'x',
        englishMeaning: 'y',
        wordClass: 'noun',
      };

      const responses = [
        await bob.agent.get(url).expect(404),
        await bob.agent.patch(url).send(patch).expect(404),
        await bob.agent.delete(url).expect(404),
      ];

      for (const response of responses) {
        expect((response.body as ErrorBody).error.code).toBe('VOCABULARY_NOT_FOUND');
      }
      expect(
        await prisma.vocabulary.findUniqueOrThrow({ where: { id: annWord.id } }),
      ).toMatchObject({
        word: 'apple',
        userId: ann.id,
      });
    });

    it('allows the same word text in two accounts', async () => {
      await addWord(ann, 'apple');
      await addWord(bob, 'apple');

      expect(await prisma.vocabulary.count({ where: { word: 'apple' } })).toBe(2);
    });
  });

  describe('images', () => {
    it('serves an image to its owner only; everyone else gets the same 404', async () => {
      const annWord = await addWord(ann, 'apple');
      const imagePath = await addImage(ann, annWord.id);

      const own = await ann.agent.get(imagePath).expect(200);
      const foreign = await bob.agent.get(imagePath).expect(404);
      const unknown = await bob.agent
        .get('/api/v1/images/0193b1c2-0000-7000-8000-000000000001.png')
        .expect(404);

      expect(own.headers['content-type']).toBe('image/png');
      expect(own.headers['cache-control']).toBe('private, max-age=31536000, immutable');
      expect(foreign.body).toEqual(unknown.body);
      expect((foreign.body as ErrorBody).error.code).toBe('IMAGE_NOT_FOUND');
    });

    it('does not let another user replace or remove the image of a word', async () => {
      const annWord = await addWord(ann, 'apple');
      await addImage(ann, annWord.id);

      await bob.agent
        .put(`/api/v1/vocabularies/${annWord.id}/image`)
        .attach('image', TEST_IMAGE_BYTES.png, { filename: 'b.png', contentType: 'image/png' })
        .expect(404);
      await bob.agent.delete(`/api/v1/vocabularies/${annWord.id}/image`).expect(404);

      expect(context.storedImages()).toHaveLength(1); // the rejected upload left no orphan file
      expect(
        (await prisma.vocabulary.findUniqueOrThrow({ where: { id: annWord.id } })).imageKey,
      ).not.toBeNull();
    });

    it('stops serving the image once the word is deleted', async () => {
      const annWord = await addWord(ann, 'apple');
      const imagePath = await addImage(ann, annWord.id);

      await ann.agent.delete(`/api/v1/vocabularies/${annWord.id}`).expect(204);

      await ann.agent.get(imagePath).expect(404);
    });
  });

  describe('settings', () => {
    it('keeps a separate settings row per user', async () => {
      await ann.agent
        .patch('/api/v1/settings')
        .send({ language: 'vi', reviewGroupSize: 10 })
        .expect(200);

      const annSettings = await ann.agent.get('/api/v1/settings').expect(200);
      const bobSettings = await bob.agent.get('/api/v1/settings').expect(200);

      expect((annSettings.body as { data: unknown }).data).toMatchObject({
        language: 'vi',
        reviewGroupSize: 10,
      });
      expect((bobSettings.body as { data: unknown }).data).toMatchObject({
        language: 'en',
        reviewGroupSize: 30,
      });
      expect(await prisma.appSettings.count()).toBe(2);
    });
  });

  describe('statistics and review', () => {
    it('counts only the own words on the dashboard', async () => {
      await addWord(ann, 'apple');
      await addWord(ann, 'pear');
      await addWord(bob, 'banana');

      const annStats = await ann.agent.get('/api/v1/statistics/overview').expect(200);
      const bobStats = await bob.agent.get('/api/v1/statistics/overview').expect(200);

      expect((annStats.body as { data: unknown }).data).toMatchObject({
        totalWords: 2,
        unreviewedWords: 2,
      });
      expect((bobStats.body as { data: unknown }).data).toMatchObject({ totalWords: 1 });
    });

    it('selects review words from the own words only', async () => {
      await addWord(ann, 'apple');
      await addWord(ann, 'pear');
      await addWord(bob, 'banana');

      const options = await bob.agent.get('/api/v1/review/options').expect(200);
      const tooMany = await bob.agent
        .post('/api/v1/review/selections')
        .send({ mode: 'random', quantity: 2 });

      expect((options.body as { data: { totalWords: number } }).data.totalWords).toBe(1);
      expect(tooMany.status).toBe(422);
      expect((tooMany.body as ErrorBody).error.code).toBe('REVIEW_QUANTITY_EXCEEDS_AVAILABLE');
    });

    it("does not score or count another user's word as the submitter's own", async () => {
      const annWord = await addWord(ann, 'apple');

      const response = await bob.agent
        .post('/api/v1/review/submissions')
        .send({
          submissionId: randomUUID(),
          answers: [{ vocabularyId: annWord.id, answer: 'apple' }],
        })
        .expect(201);

      expect((response.body as { data: { removedVocabularyIds: string[] } }).data).toMatchObject({
        removedVocabularyIds: [annWord.id],
      });
      expect(
        await prisma.vocabulary.findUniqueOrThrow({ where: { id: annWord.id } }),
      ).toMatchObject({
        reviewCount: 0,
        correctCount: 0,
        lastReviewedAt: null,
      });
    });

    it('keeps stored submission results private: another user cannot replay a submissionId', async () => {
      const annWord = await addWord(ann, 'apple');
      const submissionId = randomUUID();
      await ann.agent
        .post('/api/v1/review/submissions')
        .send({ submissionId, answers: [{ vocabularyId: annWord.id, answer: 'apple' }] })
        .expect(201);

      const attempt = await bob.agent
        .post('/api/v1/review/submissions')
        .send({ submissionId, answers: [{ vocabularyId: annWord.id, answer: 'apple' }] });

      expect(attempt.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(attempt.body)).not.toContain('apple');
      expect(await prisma.reviewSubmission.count({ where: { userId: bob.id } })).toBe(0);
      // Ann's own retry still replays her stored result.
      const replay = await ann.agent
        .post('/api/v1/review/submissions')
        .send({ submissionId, answers: [{ vocabularyId: annWord.id, answer: 'apple' }] })
        .expect(200);
      expect((replay.body as { meta: { replayed: boolean } }).meta.replayed).toBe(true);
    });
  });

  describe('backup', () => {
    async function exportOf(user: TestUser): Promise<Buffer> {
      const response = await user.agent
        .get('/api/v1/backup/export')
        .buffer(true)
        .parse((res, callback) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            callback(null, Buffer.concat(chunks));
          });
        })
        .expect(200);
      return response.body as Buffer;
    }

    it('exports only the own words', async () => {
      await addWord(ann, 'apple');
      await addWord(bob, 'banana');

      const exported = JSON.parse((await exportOf(ann)).toString('utf8')) as {
        vocabularies: { word: string }[];
      };

      expect(exported.vocabularies.map((w) => w.word)).toEqual(['apple']);
    });

    it('imports the same backup into a second account: ids taken by another account are replaced', async () => {
      const annWord = await addWord(ann, 'apple');
      const backup = await exportOf(ann);

      const report = await bob.agent
        .post('/api/v1/backup/import')
        .attach('file', backup, { filename: 'backup.json', contentType: 'application/json' })
        .expect(200);
      const bobList = await bob.agent.get('/api/v1/vocabularies').expect(200);
      const bobWords = (bobList.body as { data: WordBody[] }).data;

      expect((report.body as { data: unknown }).data).toMatchObject({
        imported: 1,
        duplicates: 0,
        invalid: 0,
      });
      expect(bobWords.map((w) => w.word)).toEqual(['apple']);
      expect(bobWords[0]?.id).not.toBe(annWord.id);
      expect(
        await prisma.vocabulary.findUniqueOrThrow({ where: { id: annWord.id } }),
      ).toMatchObject({
        userId: ann.id,
      });
    });

    it('still reports a word the same user already has as a duplicate', async () => {
      await addWord(ann, 'apple');
      const backup = await exportOf(ann);

      const report = await ann.agent
        .post('/api/v1/backup/import')
        .attach('file', backup, { filename: 'backup.json', contentType: 'application/json' })
        .expect(200);

      expect((report.body as { data: unknown }).data).toMatchObject({
        imported: 0,
        duplicates: 1,
        issues: [{ index: 0, reason: 'DUPLICATE_ID' }],
      });
      expect(await prisma.vocabulary.count({ where: { userId: ann.id } })).toBe(1);
    });
  });

  describe('account deletion', () => {
    it("removes only that account's data", async () => {
      await addWord(ann, 'apple');
      await addWord(bob, 'banana');
      await ann.agent.get('/api/v1/settings').expect(200);

      await prisma.user.delete({ where: { id: ann.id } });

      expect(await prisma.vocabulary.findMany({ select: { word: true } })).toEqual([
        { word: 'banana' },
      ]);
      expect(await prisma.appSettings.count({ where: { userId: ann.id } })).toBe(0);
    });
  });
});
