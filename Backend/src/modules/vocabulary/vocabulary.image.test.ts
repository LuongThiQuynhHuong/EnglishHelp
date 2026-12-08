import { describe, expect, it, vi } from 'vitest';

import type { ImageStorage } from '../images/imageStorage.js';
import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';

import type { VocabularyRecord, VocabularyRepository } from './vocabulary.repository.js';
import { createVocabularyService } from './vocabulary.service.js';

/**
 * The image lifecycle ORDER is the business rule here (images.md → Lifecycle). These tests use
 * fakes that record every storage and repository call in one shared log.
 */
const ID = '0193b1c2-0000-7000-8000-000000000001';
const USER_ID = '00000000-0000-7000-8000-000000000001';
const OLD_KEY = '0193b1c2-0000-7000-8000-0000000000aa.png';
const NEW_KEY = '0193b1c2-0000-7000-8000-0000000000bb.png';

const record = (imageKey: string | null): VocabularyRecord => ({
  id: ID,
  userId: USER_ID,
  word: 'apple',
  vietnameseMeaning: 'quả táo',
  englishMeaning: 'a fruit',
  wordClass: 'noun',
  ipa: null,
  imageKey,
  reviewCount: 0,
  correctCount: 0,
  incorrectCount: 0,
  lastReviewedAt: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

const pngUpload = { data: TEST_IMAGE_BYTES.png, mimeType: 'image/png', fileName: 'a.png' };

interface SetupOptions {
  existingKey?: string | null;
  exists?: boolean;
  failDbUpdate?: boolean;
  failRemove?: boolean;
}

function setup({
  existingKey = OLD_KEY,
  exists = true,
  failDbUpdate = false,
  failRemove = false,
}: SetupOptions = {}) {
  const log: string[] = [];
  const storage: ImageStorage = {
    save: vi.fn(() => {
      log.push('storage.save');
      return Promise.resolve(NEW_KEY);
    }),
    read: vi.fn(() => Promise.resolve(null)),
    remove: vi.fn((key: string) => {
      log.push(`storage.remove ${key}`);
      return failRemove ? Promise.reject(new Error('EPERM')) : Promise.resolve();
    }),
  };
  const repository: VocabularyRepository = {
    list: vi.fn(),
    findById: vi.fn(() => Promise.resolve(exists ? record(existingKey) : null)),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(() => Promise.resolve(exists ? record(existingKey) : null)),
    replaceImageKey: vi.fn((_userId: string, _id: string, key: string | null) => {
      log.push(`db.replaceImageKey ${String(key)}`);
      if (failDbUpdate) return Promise.reject(new Error('db down'));
      return Promise.resolve(exists ? { record: record(key), previousKey: existingKey } : null);
    }),
    ownsImage: vi.fn(() => Promise.resolve(exists)),
  };
  const logger = { warn: vi.fn() };
  const service = createVocabularyService({
    repository,
    imageStorage: storage,
    maxImageBytes: 1024,
    logger,
  });
  return { service, log, logger };
}

describe('vocabulary image lifecycle', () => {
  it('replace: writes the new file, updates the DB, THEN deletes the old file', async () => {
    const { service, log } = setup();

    const result = await service.setImage(USER_ID, ID, pngUpload);

    expect(result.imageKey).toBe(NEW_KEY);
    expect(log).toEqual([
      'storage.save',
      `db.replaceImageKey ${NEW_KEY}`,
      `storage.remove ${OLD_KEY}`,
    ]);
  });

  it('first upload: nothing to delete', async () => {
    const { service, log } = setup({ existingKey: null });

    await service.setImage(USER_ID, ID, pngUpload);

    expect(log).toEqual(['storage.save', `db.replaceImageKey ${NEW_KEY}`]);
  });

  it('rejects an invalid file before touching storage or the DB', async () => {
    const { service, log } = setup();

    await expect(
      service.setImage(USER_ID, ID, { ...pngUpload, data: Buffer.from('not an image') }),
    ).rejects.toMatchObject({ code: 'IMAGE_INVALID_TYPE', status: 415 });
    expect(log).toEqual([]);
  });

  it('unknown word: removes the just-written file and reports 404', async () => {
    const { service, log } = setup({ exists: false });

    await expect(service.setImage(USER_ID, ID, pngUpload)).rejects.toMatchObject({
      code: 'VOCABULARY_NOT_FOUND',
    });
    expect(log).toEqual([
      'storage.save',
      `db.replaceImageKey ${NEW_KEY}`,
      `storage.remove ${NEW_KEY}`,
    ]);
  });

  it('DB failure: removes the just-written file and keeps the old one', async () => {
    const { service, log } = setup({ failDbUpdate: true });

    await expect(service.setImage(USER_ID, ID, pngUpload)).rejects.toThrow('db down');
    expect(log).toEqual([
      'storage.save',
      `db.replaceImageKey ${NEW_KEY}`,
      `storage.remove ${NEW_KEY}`,
    ]);
  });

  it('a failed old-file delete is logged, not fatal (orphan file beats broken reference)', async () => {
    const { service, logger } = setup({ failRemove: true });

    await expect(service.setImage(USER_ID, ID, pngUpload)).resolves.toMatchObject({
      imageKey: NEW_KEY,
    });
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('remove image: clears the DB key, then deletes the file', async () => {
    const { service, log } = setup();

    const result = await service.removeImage(USER_ID, ID);

    expect(result.imageKey).toBeNull();
    expect(log).toEqual(['db.replaceImageKey null', `storage.remove ${OLD_KEY}`]);
  });

  it('remove image when there is none: 404 IMAGE_NOT_FOUND', async () => {
    const { service } = setup({ existingKey: null });

    await expect(service.removeImage(USER_ID, ID)).rejects.toMatchObject({
      code: 'IMAGE_NOT_FOUND',
      status: 404,
    });
  });

  it('deleting a word also deletes its image file', async () => {
    const { service, log } = setup();

    await service.delete(USER_ID, ID);

    expect(log).toEqual([`storage.remove ${OLD_KEY}`]);
  });
});
