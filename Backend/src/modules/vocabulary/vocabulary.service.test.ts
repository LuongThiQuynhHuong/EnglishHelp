import { describe, expect, it, vi } from 'vitest';

import { AppError } from '../../shared/errors/AppError.js';

import { toVocabularyDto } from './vocabulary.mapper.js';
import type { VocabularyRecord, VocabularyRepository } from './vocabulary.repository.js';
import { createVocabularyService } from './vocabulary.service.js';

const ID = '0193b1c2-0000-7000-8000-000000000001';

const record: VocabularyRecord = {
  id: ID,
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
    const list = vi.fn(() => Promise.resolve({ items: [record], total: 41 }));
    const service = serviceWith(fakeRepository({ list }));

    const result = await service.list({
      q: 'app',
      page: 3,
      pageSize: 20,
      sortBy: 'word',
      sortOrder: 'asc',
    });

    expect(list).toHaveBeenCalledWith({
      search: 'app',
      sortBy: 'word',
      sortOrder: 'asc',
      skip: 40,
      take: 20,
    });
    expect(result.meta).toEqual({ page: 3, pageSize: 20, total: 41 });
  });

  it.each([
    ['get', (s: ReturnType<typeof createVocabularyService>) => s.get(ID)],
    ['update', (s: ReturnType<typeof createVocabularyService>) => s.update(ID, { word: 'x' })],
    ['delete', (s: ReturnType<typeof createVocabularyService>) => s.delete(ID)],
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
