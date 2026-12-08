import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { TEST_IMAGE_BYTES } from '../fixtures/testImages.js';

import {
  createTestContext,
  resetDatabase,
  signIn,
  TEST_ALLOWED_ORIGIN,
  TEST_BACKUP_MAX_BYTES,
  type TestUser,
} from './support/testContext.js';

interface BackupFile {
  version: number;
  exportedAt: string;
  vocabularies: {
    id: string;
    word: string;
    image: { fileName: string; mimeType: string; dataBase64: string } | null;
  }[];
}

interface ImportReport {
  imported: number;
  duplicates: number;
  invalid: number;
  issues: { index: number; reason: string; field?: string }[];
}

describe('/api/v1/backup', () => {
  const context = createTestContext();
  const { app, prisma } = context;

  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase(prisma);
    context.clearImages();
    user = await signIn(app);
  });

  afterAll(async () => {
    await context.dispose();
  });

  /** apple (with image and statistics), bank (New). Returns apple's id. */
  async function seed(): Promise<string> {
    const apple = await prisma.vocabulary.create({
      data: {
        userId: user.id,
        word: 'apple',
        vietnameseMeaning: 'quả táo',
        englishMeaning: 'a round fruit',
        wordClass: 'noun',
        ipa: '/ˈæp.əl/',
        reviewCount: 3,
        correctCount: 2,
        incorrectCount: 1,
        lastReviewedAt: new Date('2026-11-20T08:00:00.000Z'),
        createdAt: new Date('2026-11-01T08:00:00.000Z'),
      },
    });
    await prisma.vocabulary.create({
      data: {
        userId: user.id,
        word: 'bank',
        vietnameseMeaning: 'ngân hàng',
        englishMeaning: 'keeps money',
        wordClass: 'noun',
        createdAt: new Date('2026-11-02T08:00:00.000Z'),
      },
    });
    await user.agent
      .put(`/api/v1/vocabularies/${apple.id}/image`)
      .attach('image', TEST_IMAGE_BYTES.png, { filename: 'apple.png', contentType: 'image/png' })
      .expect(200);
    return apple.id;
  }

  const exportBackup = () =>
    user.agent.get('/api/v1/backup/export').set('Origin', TEST_ALLOWED_ORIGIN).expect(200);

  const importBackup = (content: Buffer | string, fileName = 'backup.json') =>
    user.agent.post('/api/v1/backup/import').attach('file', Buffer.from(content), {
      filename: fileName,
      contentType: 'application/json',
    });

  /** Everything that must survive a round trip, independent of the storage key. */
  async function snapshot() {
    const rows = await prisma.vocabulary.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(({ imageKey, ...row }) => ({
      ...row,
      image: imageKey === null ? null : readFileSync(join(context.imageDir, imageKey)),
    }));
  }

  describe('authentication', () => {
    it('requires a session for export and import', async () => {
      const exported = await request(app).get('/api/v1/backup/export');
      const imported = await request(app)
        .post('/api/v1/backup/import')
        .attach('file', Buffer.from('{"version":1,"vocabularies":[]}'), 'backup.json');

      expect(exported.status).toBe(401);
      expect(exported.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
      expect(imported.status).toBe(401);
      expect(imported.body).toMatchObject({ error: { code: 'UNAUTHENTICATED' } });
    });
  });

  describe('GET /export', () => {
    it('downloads a v1 file with every word, its statistics and its image', async () => {
      const appleId = await seed();

      const response = await exportBackup();
      const file = response.body as BackupFile;

      expect(response.headers['content-type']).toBe('application/json; charset=utf-8');
      expect(response.headers['content-disposition']).toMatch(
        /^attachment; filename="english-helper-backup-\d{8}-\d{6}\.json"$/,
      );
      expect(response.headers['x-backup-record-count']).toBe('2');
      // The WebApp (another origin) must be allowed to read the file name and count.
      expect(response.headers['access-control-expose-headers']).toContain('X-Backup-Record-Count');
      expect(file.version).toBe(1);
      expect(file.vocabularies.map((v) => v.word)).toEqual(['apple', 'bank']);
      expect(file.vocabularies[0]).toMatchObject({
        id: appleId,
        wordClass: 'noun',
        ipa: '/ˈæp.əl/',
        reviewCount: 3,
        correctCount: 2,
        incorrectCount: 1,
        lastReviewedAt: '2026-11-20T08:00:00.000Z',
        createdAt: '2026-11-01T08:00:00.000Z',
        image: { mimeType: 'image/png', dataBase64: TEST_IMAGE_BYTES.png.toString('base64') },
      });
      expect(file.vocabularies[1]?.image).toBeNull();
      expect(file.vocabularies[1]).toMatchObject({ wordClass: 'noun', ipa: null });
    });

    it('exports an empty vocabulary', async () => {
      const response = await exportBackup();

      expect((response.body as BackupFile).vocabularies).toEqual([]);
      expect(response.headers['x-backup-record-count']).toBe('0');
    });
  });

  describe('POST /import', () => {
    it('restores words, ids, timestamps, statistics and images after a wipe', async () => {
      await seed();
      const before = await snapshot();
      const backup = JSON.stringify((await exportBackup()).body);
      // Wipe the account's words but keep the account (and its session) so the import can run.
      await prisma.vocabulary.deleteMany({ where: { userId: user.id } });
      context.clearImages();

      const response = await importBackup(backup).expect(200);

      expect((response.body as { data: ImportReport }).data).toEqual({
        imported: 2,
        duplicates: 0,
        invalid: 0,
        issues: [],
      });
      expect(await snapshot()).toEqual(before);
      expect(context.storedImages()).toHaveLength(1);
    });

    it('reports every record as a duplicate when imported again, and changes nothing', async () => {
      await seed();
      const backup = JSON.stringify((await exportBackup()).body);
      const before = await snapshot();

      const response = await importBackup(backup).expect(200);

      expect((response.body as { data: ImportReport }).data).toEqual({
        imported: 0,
        duplicates: 2,
        invalid: 0,
        issues: [
          { index: 0, reason: 'DUPLICATE_ID' },
          { index: 1, reason: 'DUPLICATE_ID' },
        ],
      });
      expect(await snapshot()).toEqual(before);
      expect(context.storedImages()).toHaveLength(1);
    });

    it('imports word class and IPA, accepts a file from before they existed, rejects a bad class', async () => {
      const record = (id: string, word: string, extra: Record<string, unknown> = {}) => ({
        id,
        word,
        vietnameseMeaning: `nghĩa ${word}`,
        englishMeaning: `meaning of ${word}`,
        createdAt: '2026-11-05T00:00:00.000Z',
        updatedAt: '2026-11-05T00:00:00.000Z',
        reviewCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        lastReviewedAt: null,
        image: null,
        ...extra,
      });
      const file = {
        version: 1,
        vocabularies: [
          record('0193b1c2-0000-7000-8000-000000000201', 'river', {
            wordClass: 'noun',
            ipa: ' /ˈrɪv.ər/ ',
          }),
          record('0193b1c2-0000-7000-8000-000000000202', 'old'),
          record('0193b1c2-0000-7000-8000-000000000203', 'odd', { wordClass: 'Noun' }),
        ],
      };

      const response = await importBackup(JSON.stringify(file)).expect(200);

      expect(response.body).toMatchObject({
        data: {
          imported: 2,
          invalid: 1,
          issues: [{ index: 2, reason: 'INVALID_FIELD', field: 'wordClass' }],
        },
      });
      const stored = await prisma.vocabulary.findMany({
        where: { userId: user.id },
        orderBy: { word: 'asc' },
        select: { word: true, wordClass: true, ipa: true },
      });
      expect(stored).toEqual([
        { word: 'old', wordClass: null, ipa: null },
        { word: 'river', wordClass: 'noun', ipa: '/ˈrɪv.ər/' },
      ]);
    });

    it('imports the valid records of a file and reports the rest', async () => {
      await seed();
      const record = (id: string, word: string, extra: Record<string, unknown> = {}) => ({
        id,
        word,
        vietnameseMeaning: `nghĩa ${word}`,
        englishMeaning: `meaning of ${word}`,
        createdAt: '2026-11-05T00:00:00.000Z',
        updatedAt: '2026-11-05T00:00:00.000Z',
        reviewCount: 0,
        correctCount: 0,
        incorrectCount: 0,
        lastReviewedAt: null,
        image: null,
        ...extra,
      });
      const file = {
        version: 1,
        vocabularies: [
          record('0193b1c2-0000-7000-8000-000000000101', 'river'),
          record('0193b1c2-0000-7000-8000-000000000102', ' APPLE ', {
            vietnameseMeaning: 'Quả  táo',
          }),
          record('0193b1c2-0000-7000-8000-000000000103', 'cloud', { reviewCount: 2 }),
          record('0193b1c2-0000-7000-8000-000000000104', 'tree', {
            image: { fileName: 'x.png', mimeType: 'image/png', dataBase64: 'aGVsbG8=' },
          }),
        ],
      };

      const response = await importBackup(JSON.stringify(file)).expect(200);

      expect((response.body as { data: ImportReport }).data).toEqual({
        imported: 1,
        duplicates: 1,
        invalid: 2,
        issues: [
          { index: 1, reason: 'DUPLICATE_WORD' },
          { index: 2, reason: 'INCONSISTENT_STATISTICS', field: 'reviewCount' },
          { index: 3, reason: 'INVALID_IMAGE', field: 'image' },
        ],
      });
      expect(
        (
          await prisma.vocabulary.findMany({ where: { userId: user.id }, select: { word: true } })
        ).map((v) => v.word),
      ).toEqual(expect.arrayContaining(['apple', 'bank', 'river']));
      expect(await prisma.vocabulary.count({ where: { userId: user.id } })).toBe(3);
    });

    it.each([
      ['malformed JSON', '{"version":1,', 'IMPORT_MALFORMED_JSON'],
      ['an unsupported version', '{"version":2,"vocabularies":[]}', 'IMPORT_UNSUPPORTED_VERSION'],
      ['a missing vocabularies array', '{"version":1}', 'IMPORT_INVALID_STRUCTURE'],
    ])('rejects %s with 400 and leaves the database untouched', async (_name, content, code) => {
      await seed();
      const before = await snapshot();

      const response = await importBackup(content);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ error: { code } });
      expect(await snapshot()).toEqual(before);
    });

    it('rejects a file over BACKUP_MAX_BYTES with 413', async () => {
      const response = await importBackup(Buffer.alloc(TEST_BACKUP_MAX_BYTES + 1, ' '));

      expect(response.status).toBe(413);
      expect(response.body).toMatchObject({ error: { code: 'PAYLOAD_TOO_LARGE' } });
    });

    it('gives a record a fresh id when its id exists under another account', async () => {
      const other = await signIn(app, 'bob@example.test');
      const foreignId = '0193b1c2-0000-7000-8000-000000000301';
      await prisma.vocabulary.create({
        data: {
          id: foreignId,
          userId: other.id,
          word: 'river',
          vietnameseMeaning: 'sông',
          englishMeaning: 'flowing water',
        },
      });
      const file = {
        version: 1,
        vocabularies: [
          {
            id: foreignId,
            word: 'cloud',
            vietnameseMeaning: 'mây',
            englishMeaning: 'in the sky',
            createdAt: '2026-11-05T00:00:00.000Z',
            updatedAt: '2026-11-05T00:00:00.000Z',
            reviewCount: 0,
            correctCount: 0,
            incorrectCount: 0,
            lastReviewedAt: null,
            image: null,
          },
        ],
      };

      const response = await importBackup(JSON.stringify(file)).expect(200);

      expect((response.body as { data: ImportReport }).data).toEqual({
        imported: 1,
        duplicates: 0,
        invalid: 0,
        issues: [],
      });
      const mine = await prisma.vocabulary.findMany({ where: { userId: user.id } });
      expect(mine).toHaveLength(1);
      expect(mine[0]?.word).toBe('cloud');
      expect(mine[0]?.id).not.toBe(foreignId);
      // The other account's word keeps its id and content.
      expect(await prisma.vocabulary.findUniqueOrThrow({ where: { id: foreignId } })).toMatchObject(
        { userId: other.id, word: 'river' },
      );
    });

    it('rejects a request without a file', async () => {
      const response = await user.agent.post('/api/v1/backup/import');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        error: { code: 'VALIDATION_FAILED', details: { issues: [{ path: 'file' }] } },
      });
    });
  });
});
