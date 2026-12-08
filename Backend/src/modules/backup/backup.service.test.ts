import { Readable } from 'node:stream';

import { describe, expect, it, vi } from 'vitest';

import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';
import type { ImageStorage } from '../images/imageStorage.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

import type { BackupRepository } from './backup.repository.js';
import { backupFileName, createBackupService } from './backup.service.js';

const NOW = new Date('2026-12-02T09:30:05.123Z');
const USER_ID = '00000000-0000-7000-8000-000000000001';

function stored(id: string, word: string, imageKey: string | null = null): VocabularyRecord {
  return {
    id,
    userId: USER_ID,
    word,
    vietnameseMeaning: `vi ${word}`,
    englishMeaning: `en ${word}`,
    wordClass: 'noun',
    ipa: `/${word}/`,
    imageKey,
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    updatedAt: new Date('2026-11-01T00:00:00.000Z'),
  };
}

function backupRecord(id: string, word: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    word,
    vietnameseMeaning: `vi ${word}`,
    englishMeaning: `en ${word}`,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    image: null,
    ...extra,
  };
}

const fileOf = (vocabularies: unknown[]) =>
  Buffer.from(JSON.stringify({ version: 1, exportedAt: NOW.toISOString(), vocabularies }));

const ID = (n: number) => `0193b1c2-0000-7000-8000-${String(n).padStart(12, '0')}`;

function setup(overrides: Partial<BackupRepository> = {}, existing: VocabularyRecord[] = []) {
  // Standalone mocks (not object methods), so assertions never detach a method from `this`.
  const listForExport = vi.fn<BackupRepository['listForExport']>(() => Promise.resolve(existing));
  const listIdentities = vi.fn<BackupRepository['listIdentities']>(() => Promise.resolve(existing));
  const findUsedIds = vi.fn<BackupRepository['findUsedIds']>(() => Promise.resolve(new Set()));
  const insertMany = vi.fn<BackupRepository['insertMany']>(() => Promise.resolve());
  let saved = 0;
  const save = vi.fn<ImageStorage['save']>(() => Promise.resolve(`${ID(900 + ++saved)}.png`));
  const remove = vi.fn<ImageStorage['remove']>(() => Promise.resolve());
  const repository: BackupRepository = {
    listForExport,
    listIdentities,
    findUsedIds,
    insertMany,
    ...overrides,
  };
  const imageStorage: ImageStorage = {
    save,
    read: (key: string) =>
      Promise.resolve(
        key.startsWith('missing')
          ? null
          : { stream: Readable.from([TEST_IMAGE_BYTES.png]), size: 10, extension: 'png' as const },
      ),
    remove,
  };
  const logger = { warn: vi.fn() };
  const service = createBackupService({
    repository,
    imageStorage,
    maxImageBytes: 1024,
    now: () => NOW,
    logger,
  });
  return {
    service,
    logger,
    mocks: { listForExport, listIdentities, findUsedIds, insertMany, save, remove },
  };
}

async function collect(chunks: AsyncIterable<string>): Promise<string> {
  let text = '';
  for await (const chunk of chunks) text += chunk;
  return text;
}

describe('backup export', () => {
  it('produces a v1 document with every record and its image, plus a UTC file name', async () => {
    const { service } = setup({}, [
      stored(ID(1), 'apple', `${ID(100)}.png`),
      stored(ID(2), 'bank'),
    ]);

    const backup = await service.exportBackup(USER_ID);
    const document = JSON.parse(await collect(backup.chunks)) as {
      version: number;
      exportedAt: string;
      vocabularies: { id: string; image: unknown }[];
    };

    expect(backup).toMatchObject({
      fileName: 'english-helper-backup-20261202-093005.json',
      recordCount: 2,
    });
    expect(document.version).toBe(1);
    expect(document.exportedAt).toBe(NOW.toISOString());
    expect(document.vocabularies.map((v) => v.id)).toEqual([ID(1), ID(2)]);
    expect(document.vocabularies[0]?.image).toEqual({
      fileName: `${ID(100)}.png`,
      mimeType: 'image/png',
      dataBase64: TEST_IMAGE_BYTES.png.toString('base64'),
    });
    expect(document.vocabularies[1]?.image).toBeNull();
  });

  it('exports word class and IPA, with null for a word that has neither', async () => {
    const { service } = setup({}, [
      stored(ID(1), 'apple'),
      { ...stored(ID(2), 'bank'), wordClass: null, ipa: null },
    ]);

    const document = JSON.parse(await collect((await service.exportBackup(USER_ID)).chunks)) as {
      vocabularies: { wordClass: unknown; ipa: unknown }[];
    };

    expect(document.vocabularies.map(({ wordClass, ipa }) => ({ wordClass, ipa }))).toEqual([
      { wordClass: 'noun', ipa: '/apple/' },
      { wordClass: null, ipa: null },
    ]);
  });

  it('exports a word whose stored class is no longer in the list as null', async () => {
    const { service } = setup({}, [{ ...stored(ID(1), 'apple'), wordClass: 'legacy' }]);

    const document = JSON.parse(await collect((await service.exportBackup(USER_ID)).chunks)) as {
      vocabularies: { wordClass: unknown }[];
    };

    // A value the import would reject must not be written into a file meant for re-import.
    expect(document.vocabularies[0]?.wordClass).toBeNull();
  });

  it('exports an empty vocabulary as valid JSON', async () => {
    const { service } = setup();

    const text = await collect((await service.exportBackup(USER_ID)).chunks);

    expect(JSON.parse(text)).toEqual({
      version: 1,
      exportedAt: NOW.toISOString(),
      vocabularies: [],
    });
  });

  it('exports a word whose image file is missing without image, and logs it', async () => {
    const { service, logger } = setup({}, [stored(ID(1), 'apple', 'missing.png')]);

    const text = await collect((await service.exportBackup(USER_ID)).chunks);

    expect(
      (JSON.parse(text) as { vocabularies: { image: unknown }[] }).vocabularies[0]?.image,
    ).toBeNull();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('round-trips: its own output imports cleanly into an empty database', async () => {
    const source = setup({}, [stored(ID(1), 'apple', `${ID(100)}.png`), stored(ID(2), 'bank')]);
    const text = await collect((await source.service.exportBackup(USER_ID)).chunks);
    const target = setup();

    const report = await target.service.importBackup(USER_ID, Buffer.from(text));

    expect(report).toEqual({ imported: 2, duplicates: 0, invalid: 0, issues: [] });
  });
});

describe('backup import', () => {
  it('rejects malformed files before reading the database', async () => {
    const { service, mocks } = setup();

    await expect(service.importBackup(USER_ID, Buffer.from('{oops'))).rejects.toMatchObject({
      code: 'IMPORT_MALFORMED_JSON',
      status: 400,
    });
    await expect(
      service.importBackup(USER_ID, Buffer.from([0x7b, 0xff, 0x7d])), // invalid UTF-8
    ).rejects.toMatchObject({ code: 'IMPORT_MALFORMED_JSON' });
    await expect(
      service.importBackup(USER_ID, Buffer.from('{"version":9,"vocabularies":[]}')),
    ).rejects.toMatchObject({ code: 'IMPORT_UNSUPPORTED_VERSION' });
    expect(mocks.listIdentities).not.toHaveBeenCalled();
  });

  it('imports valid records, skips invalid and duplicate ones, and reports them in file order', async () => {
    const { service, mocks } = setup({}, [stored(ID(1), 'apple')]);

    const report = await service.importBackup(
      USER_ID,
      fileOf([
        backupRecord(ID(1), 'apple'), // 0: id exists
        backupRecord(ID(2), 'bank'), // 1: ok
        backupRecord(ID(3), ''), // 2: invalid
        backupRecord(ID(4), ' BANK '), // 3: same word + meaning as #1
        backupRecord(ID(5), 'cat', { reviewCount: 1 }), // 4: inconsistent statistics
      ]),
    );

    expect(report).toEqual({
      imported: 1,
      duplicates: 2,
      invalid: 2,
      issues: [
        { index: 0, reason: 'DUPLICATE_ID' },
        { index: 2, reason: 'INVALID_FIELD', field: 'word' },
        { index: 3, reason: 'DUPLICATE_WORD' },
        { index: 4, reason: 'INCONSISTENT_STATISTICS', field: 'reviewCount' },
      ],
    });
    expect(mocks.insertMany).toHaveBeenCalledWith(USER_ID, [
      expect.objectContaining({ id: ID(2), word: 'bank', imageKey: null }),
    ]);
  });

  it('stores images before inserting and links them to their records', async () => {
    const { service, mocks } = setup();
    const image = {
      fileName: 'a.png',
      mimeType: 'image/png',
      dataBase64: TEST_IMAGE_BYTES.png.toString('base64'),
    };

    await service.importBackup(USER_ID, fileOf([backupRecord(ID(1), 'apple', { image })]));

    expect(mocks.save).toHaveBeenCalledWith(TEST_IMAGE_BYTES.png, 'png');
    expect(mocks.insertMany).toHaveBeenCalledWith(USER_ID, [
      expect.objectContaining({ id: ID(1), imageKey: `${ID(901)}.png` }),
    ]);
  });

  it('removes the images it stored when the database insert fails', async () => {
    const failure = new Error('insert failed');
    const { service, mocks } = setup({ insertMany: () => Promise.reject(failure) });
    const image = {
      fileName: 'a.png',
      mimeType: 'image/png',
      dataBase64: TEST_IMAGE_BYTES.png.toString('base64'),
    };

    await expect(
      service.importBackup(
        USER_ID,
        fileOf([backupRecord(ID(1), 'apple', { image }), backupRecord(ID(2), 'bank', { image })]),
      ),
    ).rejects.toBe(failure);
    expect(mocks.remove).toHaveBeenCalledWith(`${ID(901)}.png`);
    expect(mocks.remove).toHaveBeenCalledWith(`${ID(902)}.png`);
  });

  it('caps the issue list at 100 but keeps exact counts', async () => {
    const { service } = setup();
    const records = Array.from({ length: 150 }, (_, i) => backupRecord(ID(i), ''));

    const report = await service.importBackup(USER_ID, fileOf(records));

    expect(report.invalid).toBe(150);
    expect(report.issues).toHaveLength(100);
    expect(report.issues[99]?.index).toBe(99);
  });
});

describe('backup per-user scoping', () => {
  it('exports only the words the repository returns for the given user', async () => {
    const { service, mocks } = setup({}, [stored(ID(1), 'apple')]);

    await service.exportBackup(USER_ID);

    expect(mocks.listForExport).toHaveBeenCalledWith(USER_ID);
  });

  it('reads the duplicate identities of the given user and inserts for that user', async () => {
    const { service, mocks } = setup();

    await service.importBackup(USER_ID, fileOf([backupRecord(ID(1), 'apple')]));

    expect(mocks.listIdentities).toHaveBeenCalledWith(USER_ID);
    expect(mocks.insertMany).toHaveBeenCalledWith(USER_ID, expect.any(Array));
  });

  it('asks which ids are used by any account only for the non-duplicate records', async () => {
    const { service, mocks } = setup({}, [stored(ID(1), 'apple')]);

    await service.importBackup(
      USER_ID,
      fileOf([
        backupRecord(ID(1), 'apple'),
        backupRecord(ID(2), 'bank'),
        backupRecord(ID(3), 'cat'),
      ]),
    );

    expect(mocks.findUsedIds).toHaveBeenCalledWith([ID(2), ID(3)]);
  });

  it('inserts a record with id null when its id belongs to another account, others keep theirs', async () => {
    const findUsedIds = vi.fn<BackupRepository['findUsedIds']>(() =>
      Promise.resolve(new Set([ID(2)])),
    );
    const { service, mocks } = setup({ findUsedIds });

    const report = await service.importBackup(
      USER_ID,
      fileOf([backupRecord(ID(1), 'apple'), backupRecord(ID(2), 'bank')]),
    );

    expect(report).toEqual({ imported: 2, duplicates: 0, invalid: 0, issues: [] });
    expect(mocks.insertMany).toHaveBeenCalledWith(USER_ID, [
      expect.objectContaining({ id: ID(1), word: 'apple' }),
      expect.objectContaining({ id: null, word: 'bank' }),
    ]);
  });

  it('still reports DUPLICATE_ID, and does not insert, an id the same user already has', async () => {
    const { service, mocks } = setup({}, [stored(ID(1), 'apple')]);

    const report = await service.importBackup(
      USER_ID,
      fileOf([backupRecord(ID(1), 'something else')]),
    );

    expect(report).toEqual({
      imported: 0,
      duplicates: 1,
      invalid: 0,
      issues: [{ index: 0, reason: 'DUPLICATE_ID' }],
    });
    expect(mocks.insertMany).toHaveBeenCalledWith(USER_ID, []);
  });
});

describe('backupFileName', () => {
  it('uses the UTC date and time', () => {
    expect(backupFileName(new Date('2026-01-05T23:04:09.000Z'))).toBe(
      'english-helper-backup-20260105-230409.json',
    );
  });
});
