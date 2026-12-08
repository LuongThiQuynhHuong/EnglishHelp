import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { TEST_IMAGE_BYTES } from '../fixtures/testImages.js';

import { createTestContext, resetDatabase, signIn, type TestUser } from './support/testContext.js';

interface Envelope<T> {
  data: T;
}

/**
 * One user journey across every module, through HTTP only (as the WebApp uses the API):
 * add words with an image → change settings → review → statistics → export → wipe → import.
 * The per-feature files test each rule; this file proves the features fit together.
 * The steps share state on purpose and run in order.
 */
describe('user journey across all features', () => {
  const context = createTestContext();
  const { app, prisma } = context;
  // A fixed Host keeps image URLs identical across requests (Supertest varies the port).
  // The journey is one signed-in user; `api` sends that user's session cookie.
  let user: TestUser;
  const api = {
    get: (path: string) => user.agent.get(`/api/v1${path}`).set('Host', 'localhost:3000'),
    post: (path: string) => user.agent.post(`/api/v1${path}`).set('Host', 'localhost:3000'),
    patch: (path: string) => user.agent.patch(`/api/v1${path}`).set('Host', 'localhost:3000'),
    put: (path: string) => user.agent.put(`/api/v1${path}`).set('Host', 'localhost:3000'),
  };
  const ids: Record<string, string> = {};
  let backup = '';
  let statisticsBeforeWipe: unknown;

  beforeAll(async () => {
    await resetDatabase(prisma);
    context.clearImages();
    user = await signIn(app);
  });

  afterAll(async () => {
    await context.dispose();
  });

  it('1. adds words (one with an image) and finds them by search', async () => {
    const words = [
      {
        word: 'apple',
        vietnameseMeaning: 'quả táo',
        englishMeaning: 'a round fruit',
        wordClass: 'noun',
      },
      {
        word: 'bank',
        vietnameseMeaning: 'ngân hàng',
        englishMeaning: 'keeps money',
        wordClass: 'noun',
      },
      {
        word: 'bank',
        vietnameseMeaning: 'bờ sông',
        englishMeaning: 'the side of a river',
        wordClass: 'noun',
      },
      {
        word: 'look after',
        vietnameseMeaning: 'chăm sóc',
        englishMeaning: 'take care of',
        wordClass: 'phrasal_verb',
      },
      {
        word: 'journey',
        vietnameseMeaning: 'chuyến đi',
        englishMeaning: 'a long trip',
        wordClass: 'noun',
      },
      {
        word: 'curious',
        vietnameseMeaning: 'tò mò',
        englishMeaning: 'wanting to know',
        wordClass: 'adjective',
      },
    ];
    for (const body of words) {
      const created = (await api.post('/vocabularies').send(body).expect(201)).body as Envelope<{
        id: string;
      }>;
      ids[`${body.word}:${body.vietnameseMeaning}`] = created.data.id;
    }
    await api
      .put(`/vocabularies/${ids['apple:quả táo'] ?? ''}/image`)
      .attach('image', TEST_IMAGE_BYTES.png, { filename: 'apple.png', contentType: 'image/png' })
      .expect(200);

    const search = (await api.get('/vocabularies?q=BANK').expect(200)).body as Envelope<unknown[]>;
    expect(search.data).toHaveLength(2);
  });

  it('2. changes the group size, which regroups the review options', async () => {
    await api.patch('/settings').send({ reviewGroupSize: 5 }).expect(200);

    const options = (await api.get('/review/options').expect(200)).body as Envelope<{
      groups: { size: number }[];
      eligible: { mostMistaken: number };
    }>;

    expect(options.data.groups.map((group) => group.size)).toEqual([5, 1]);
    expect(options.data.eligible.mostMistaken).toBe(6); // all New
  });

  it('3. reviews a group without seeing the words, and statistics update once', async () => {
    const selection = (await api.post('/review/selections').send({ mode: 'group', groupIndex: 1 }))
      .body as Envelope<{ items: { id: string; englishMeaning: string }[] }>;
    expect(JSON.stringify(selection)).not.toContain('"word"');

    // Answer the first two correctly (case and spacing ignored), the third wrongly, skip the rest.
    const answerFor: Record<string, string> = {
      [ids['apple:quả táo'] ?? '']: ' APPLE ',
      [ids['bank:ngân hàng'] ?? '']: 'bank',
      [ids['bank:bờ sông'] ?? '']: 'shore',
    };
    const submission = {
      submissionId: randomUUID(),
      answers: selection.data.items.map((item) => ({
        vocabularyId: item.id,
        answer: answerFor[item.id] ?? null,
      })),
    };
    const result = (await api.post('/review/submissions').send(submission).expect(201))
      .body as Envelope<{ correctCount: number; incorrectCount: number; skippedCount: number }>;
    // The WebApp retries with the same id after a network error: nothing is counted twice.
    await api.post('/review/submissions').send(submission).expect(200);

    expect(result.data).toMatchObject({ correctCount: 2, incorrectCount: 1, skippedCount: 2 });
  });

  it('4. shows the review on the dashboard and in Most Mistaken', async () => {
    const overview = (await api.get('/statistics/overview').expect(200)).body as Envelope<{
      totalWords: number;
      reviewedWords: number;
      mostMistaken: { word: string }[];
    }>;
    const mistaken = (
      await api.post('/review/selections').send({ mode: 'mostMistaken', quantity: 4 }).expect(200)
    ).body as Envelope<{ items: { id: string; isNew: boolean }[] }>;

    expect(overview.data).toMatchObject({ totalWords: 6, reviewedWords: 3 });
    expect(overview.data.mostMistaken.map((item) => item.word)).toEqual(['bank']);
    // Tier 1 (the mistaken "bank: bờ sông") first, then New words; mastered words excluded.
    expect(mistaken.data.items[0]?.id).toBe(ids['bank:bờ sông']);
    expect(mistaken.data.items.slice(1).every((item) => item.isNew)).toBe(true);
    statisticsBeforeWipe = overview.data;
  });

  it('5. exports, survives a full wipe, and imports everything back', async () => {
    backup = JSON.stringify((await api.get('/backup/export').expect(200)).body);
    // Wipe the account's data but keep the account, so the session stays valid for the import.
    await prisma.reviewSubmission.deleteMany({ where: { userId: user.id } });
    await prisma.vocabulary.deleteMany({ where: { userId: user.id } });
    context.clearImages();
    expect((await api.get('/statistics/overview').expect(200)).body).toMatchObject({
      data: { totalWords: 0 },
    });

    const report = (
      await api
        .post('/backup/import')
        .attach('file', Buffer.from(backup), { filename: 'backup.json' })
        .expect(200)
    ).body as Envelope<{ imported: number }>;

    expect(report.data.imported).toBe(6);
    expect((await api.get('/statistics/overview').expect(200)).body).toEqual({
      data: statisticsBeforeWipe,
    });
    expect(context.storedImages()).toHaveLength(1);
    const apple = (await api.get(`/vocabularies/${ids['apple:quả táo'] ?? ''}`).expect(200))
      .body as Envelope<{ image: string; reviewCount: number }>;
    expect(apple.data.reviewCount).toBe(1);
    const image = await api.get(new URL(apple.data.image).pathname.replace('/api/v1', ''));
    expect(image.status).toBe(200);
    expect(image.body).toEqual(TEST_IMAGE_BYTES.png);
  });

  it('6. treats a second import of the same file as duplicates only', async () => {
    const report = (
      await api
        .post('/backup/import')
        .attach('file', Buffer.from(backup), { filename: 'backup.json' })
        .expect(200)
    ).body as Envelope<{ imported: number; duplicates: number }>;

    expect(report.data).toMatchObject({ imported: 0, duplicates: 6 });
    expect(await prisma.vocabulary.count({ where: { userId: user.id } })).toBe(6);
  });
});
