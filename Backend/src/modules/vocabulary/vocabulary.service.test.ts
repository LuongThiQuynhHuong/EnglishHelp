import { describe, expect, it, vi } from 'vitest';

import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';
import { AppError } from '../../shared/errors/AppError.js';

import { toVocabularyDto } from './vocabulary.mapper.js';
import type { VocabularyRecord, VocabularyRepository } from './vocabulary.repository.js';
import { createVocabularyService } from './vocabulary.service.js';

const ID = '0193b1c2-0000-7000-8000-000000000001';
const USER_ID = '00000000-0000-7000-8000-000000000001';

const record: VocabularyRecord = {
  id: ID,
  userId: USER_ID,
  word: 'apple',
  vietnameseMeaning: 'quả táo',
  englishMeaning: 'a fruit',
  wordClass: 'noun',
  ipa: '/ˈæp.əl/',
  imageKey: null,
  reviewCount: 0,
  correctCount: 0,
  incorrectCount: 0,
  lastReviewedAt: null,
  createdAt: new Date('2026-12-01T00:00:00.000Z'),
  updatedAt: new Date('2026-12-01T00:00:00.000Z'),
};

function fakeRepository(overrides: Partial<VocabularyRepository> = {}): VocabularyRepository {
  return {
    list: vi.fn(() => Promise.resolve({ items: [record], total: 41 })),
    findById: vi.fn(() => Promise.resolve(record)),
    create: vi.fn(() => Promise.resolve(record)),
    update: vi.fn(() => Promise.resolve(record)),
    delete: vi.fn(() => Promise.resolve(record)),
    replaceImageKey: vi.fn(() => Promise.resolve({ record, previousKey: null })),
    ownsImage: vi.fn(() => Promise.resolve(true)),
    ...overrides,
  };
}

/** Text-field behavior only; the image lifecycle is covered in vocabulary.image.test.ts. */
function serviceWith(repository: VocabularyRepository) {
  return createVocabularyService({
    repository,
    imageStorage: { save: vi.fn(), read: vi.fn(), remove: vi.fn() },
    maxImageBytes: 1024,
    logger: { warn: vi.fn() },
  });
}

describe('vocabulary service', () => {
  it('translates page/pageSize into skip/take and returns pagination meta', async () => {
    const list = vi.fn<VocabularyRepository['list']>(() =>
      Promise.resolve({ items: [record], total: 41 }),
    );
    const service = serviceWith(fakeRepository({ list }));

    const result = await service.list(USER_ID, {
      q: 'app',
      page: 3,
      pageSize: 20,
      sortBy: 'word',
      sortOrder: 'asc',
    });

    expect(list).toHaveBeenCalledWith(USER_ID, {
      search: 'app',
      sortBy: 'word',
      sortOrder: 'asc',
      skip: 40,
      take: 20,
    });
    expect(result.meta).toEqual({ page: 3, pageSize: 20, total: 41 });
  });

  it.each([
    ['get', (s: ReturnType<typeof createVocabularyService>) => s.get(USER_ID, ID)],
    [
      'update',
      (s: ReturnType<typeof createVocabularyService>) => s.update(USER_ID, ID, { word: 'x' }),
    ],
    ['delete', (s: ReturnType<typeof createVocabularyService>) => s.delete(USER_ID, ID)],
  ])('%s throws VOCABULARY_NOT_FOUND for an unknown id', async (_name, call) => {
    const service = serviceWith(
      fakeRepository({
        findById: () => Promise.resolve(null),
        update: () => Promise.resolve(null),
        delete: () => Promise.resolve(null),
      }),
    );

    const error: unknown = await call(service).catch((thrown: unknown) => thrown);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: 'VOCABULARY_NOT_FOUND', status: 404, details: { id: ID } });
  });
});

describe('vocabulary service: per-user scoping', () => {
  const OTHER_USER = '00000000-0000-7000-8000-000000000002';
  const upload = { data: TEST_IMAGE_BYTES.png, mimeType: 'image/png', fileName: 'a.png' };

  function spiedRepository() {
    const list = vi.fn<VocabularyRepository['list']>(() =>
      Promise.resolve({ items: [record], total: 1 }),
    );
    const findById = vi.fn<VocabularyRepository['findById']>(() => Promise.resolve(record));
    const create = vi.fn<VocabularyRepository['create']>(() => Promise.resolve(record));
    const update = vi.fn<VocabularyRepository['update']>(() => Promise.resolve(record));
    const del = vi.fn<VocabularyRepository['delete']>(() => Promise.resolve(record));
    const replaceImageKey = vi.fn<VocabularyRepository['replaceImageKey']>(() =>
      Promise.resolve({ record, previousKey: null }),
    );
    const repository = fakeRepository({
      list,
      findById,
      create,
      update,
      delete: del,
      replaceImageKey,
    });
    return { repository, list, findById, create, update, del, replaceImageKey };
  }

  it('passes the given user id as the first argument of every repository call', async () => {
    const spies = spiedRepository();
    const service = createVocabularyService({
      repository: spies.repository,
      imageStorage: {
        save: vi.fn(() => Promise.resolve('0193b1c2-0000-7000-8000-0000000000bb.png')),
        read: vi.fn(),
        remove: vi.fn(() => Promise.resolve()),
      },
      maxImageBytes: 1024,
      logger: { warn: vi.fn() },
    });

    await service.list(OTHER_USER, {
      q: undefined,
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    await service.get(OTHER_USER, ID);
    await service.create(OTHER_USER, {
      word: 'apple',
      vietnameseMeaning: 'quả táo',
      englishMeaning: 'a fruit',
      wordClass: 'noun',
      ipa: null,
    });
    await service.update(OTHER_USER, ID, { word: 'pear' });
    await service.delete(OTHER_USER, ID);
    await service.setImage(OTHER_USER, ID, upload);
    await service.removeImage(OTHER_USER, ID).catch(() => undefined); // record has no image

    expect(spies.list.mock.calls[0]?.[0]).toBe(OTHER_USER);
    expect(spies.create.mock.calls[0]?.[0]).toBe(OTHER_USER);
    expect(spies.update.mock.calls[0]?.slice(0, 2)).toEqual([OTHER_USER, ID]);
    expect(spies.del.mock.calls[0]?.slice(0, 2)).toEqual([OTHER_USER, ID]);
    expect(spies.replaceImageKey.mock.calls[0]?.slice(0, 2)).toEqual([OTHER_USER, ID]);
    // findById is called by get() and by removeImage().
    expect(spies.findById.mock.calls.map((call) => call.slice(0, 2))).toEqual([
      [OTHER_USER, ID],
      [OTHER_USER, ID],
    ]);
  });

  it('get passes the user id to findById', async () => {
    const spies = spiedRepository();

    await serviceWith(spies.repository).get(OTHER_USER, ID);

    expect(spies.findById).toHaveBeenCalledWith(OTHER_USER, ID);
  });

  it('setImage passes the user id to replaceImageKey and does not store the file for a null result', async () => {
    const spies = spiedRepository();
    spies.replaceImageKey.mockResolvedValueOnce(null);
    const remove = vi.fn(() => Promise.resolve());
    const service = createVocabularyService({
      repository: spies.repository,
      imageStorage: {
        save: vi.fn(() => Promise.resolve('0193b1c2-0000-7000-8000-0000000000bb.png')),
        read: vi.fn(),
        remove,
      },
      maxImageBytes: 1024,
      logger: { warn: vi.fn() },
    });

    await expect(service.setImage(OTHER_USER, ID, upload)).rejects.toMatchObject({
      code: 'VOCABULARY_NOT_FOUND',
    });

    expect(spies.replaceImageKey).toHaveBeenCalledWith(
      OTHER_USER,
      ID,
      '0193b1c2-0000-7000-8000-0000000000bb.png',
    );
    expect(remove).toHaveBeenCalledWith('0193b1c2-0000-7000-8000-0000000000bb.png');
  });

  it('removeImage throws VOCABULARY_NOT_FOUND when the repository returns null for the user', async () => {
    const service = serviceWith(fakeRepository({ findById: () => Promise.resolve(null) }));

    await expect(service.removeImage(OTHER_USER, ID)).rejects.toMatchObject({
      code: 'VOCABULARY_NOT_FOUND',
      status: 404,
    });
  });
});

describe('toVocabularyDto', () => {
  it('serializes dates as ISO strings and has no image URL without an image', () => {
    expect(toVocabularyDto(record, 'http://h/api/v1/images')).toEqual({
      id: ID,
      word: 'apple',
      vietnameseMeaning: 'quả táo',
      englishMeaning: 'a fruit',
      wordClass: 'noun',
      ipa: '/ˈæp.əl/',
      image: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      lastReviewedAt: null,
    });
  });

  it('exposes a stored word class that is no longer in the list as null', () => {
    const dto = toVocabularyDto({ ...record, wordClass: 'legacy' }, 'http://h/api/v1/images');

    expect(dto.wordClass).toBeNull();
  });

  it('builds an absolute image URL from the storage key', () => {
    const dto = toVocabularyDto(
      { ...record, imageKey: 'abc.png' },
      'https://192.168.1.2:3000/api/v1/images',
    );

    expect(dto.image).toBe('https://192.168.1.2:3000/api/v1/images/abc.png');
  });
});
