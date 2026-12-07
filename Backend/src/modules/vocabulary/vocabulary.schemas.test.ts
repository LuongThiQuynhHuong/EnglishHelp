import { describe, expect, it } from 'vitest';

import { WORD_CLASSES } from '../../config/constants.js';

import {
  createVocabularyBodySchema,
  listVocabularyQuerySchema,
  updateVocabularyBodySchema,
} from './vocabulary.schemas.js';

const valid = {
  word: 'apple',
  vietnameseMeaning: 'quả táo',
  englishMeaning: 'a fruit',
  wordClass: 'noun',
};

describe('createVocabularyBodySchema', () => {
  it('trims all text fields', () => {
    const result = createVocabularyBodySchema.parse({
      word: '  look after ',
      vietnameseMeaning: ' chăm sóc ',
      englishMeaning: '\ttake care of\n',
      wordClass: 'phrasal_verb',
      ipa: ' /lʊk ˈɑːf.tər/ ',
    });

    expect(result).toEqual({
      word: 'look after',
      vietnameseMeaning: 'chăm sóc',
      englishMeaning: 'take care of',
      wordClass: 'phrasal_verb',
      ipa: '/lʊk ˈɑːf.tər/',
    });
  });

  it.each(WORD_CLASSES)('accepts the word class %s', (wordClass) => {
    expect(createVocabularyBodySchema.safeParse({ ...valid, wordClass }).success).toBe(true);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['unknown', 'Noun '],
    ['null', null],
  ] as const)('rejects a %s word class', (_name, wordClass) => {
    expect(createVocabularyBodySchema.safeParse({ ...valid, wordClass }).success).toBe(false);
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['blank', '   '],
  ] as const)('treats a %s ipa as none (null)', (_name, ipa) => {
    expect(createVocabularyBodySchema.parse({ ...valid, ipa }).ipa).toBeNull();
  });

  it('limits ipa to 100 characters', () => {
    expect(createVocabularyBodySchema.safeParse({ ...valid, ipa: 'a'.repeat(100) }).success).toBe(
      true,
    );
    expect(createVocabularyBodySchema.safeParse({ ...valid, ipa: 'a'.repeat(101) }).success).toBe(
      false,
    );
  });

  it.each(['word', 'vietnameseMeaning', 'englishMeaning'] as const)(
    'requires %s (missing or whitespace-only)',
    (field) => {
      expect(createVocabularyBodySchema.safeParse({ ...valid, [field]: undefined }).success).toBe(
        false,
      );
      expect(createVocabularyBodySchema.safeParse({ ...valid, [field]: '   ' }).success).toBe(
        false,
      );
    },
  );

  it.each([
    ['word', 100],
    ['vietnameseMeaning', 500],
    ['englishMeaning', 1000],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(
      createVocabularyBodySchema.safeParse({ ...valid, [field]: 'a'.repeat(max) }).success,
    ).toBe(true);
    expect(
      createVocabularyBodySchema.safeParse({ ...valid, [field]: 'a'.repeat(max + 1) }).success,
    ).toBe(false);
  });

  it('strips review counters and other unknown keys', () => {
    const result = createVocabularyBodySchema.parse({
      ...valid,
      reviewCount: 99,
      incorrectCount: 5,
      id: 'x',
    });

    expect(result).toEqual({ ...valid, ipa: null });
  });
});

describe('updateVocabularyBodySchema', () => {
  it('accepts a single field', () => {
    expect(updateVocabularyBodySchema.parse({ word: ' pear ' })).toEqual({ word: 'pear' });
  });

  it('accepts a word class change alone and rejects an unknown or null one', () => {
    expect(updateVocabularyBodySchema.parse({ wordClass: 'verb' })).toEqual({ wordClass: 'verb' });
    expect(updateVocabularyBodySchema.safeParse({ wordClass: 'Verb' }).success).toBe(false);
    expect(updateVocabularyBodySchema.safeParse({ wordClass: null }).success).toBe(false);
  });

  it('sets ipa, and clears it with a blank or null value', () => {
    expect(updateVocabularyBodySchema.parse({ ipa: ' /bæŋk/ ' })).toEqual({ ipa: '/bæŋk/' });
    expect(updateVocabularyBodySchema.parse({ ipa: '' })).toEqual({ ipa: null });
    expect(updateVocabularyBodySchema.parse({ ipa: null })).toEqual({ ipa: null });
  });

  it('leaves ipa out of the result when it is not sent, so it is not cleared', () => {
    expect(updateVocabularyBodySchema.parse({ word: 'pear' })).not.toHaveProperty('ipa');
  });

  it('rejects an empty update (nothing to change)', () => {
    expect(updateVocabularyBodySchema.safeParse({}).success).toBe(false);
    expect(updateVocabularyBodySchema.safeParse({ reviewCount: 3 }).success).toBe(false);
  });

  it('still rejects a field made empty', () => {
    expect(updateVocabularyBodySchema.safeParse({ englishMeaning: '  ' }).success).toBe(false);
  });
});

describe('listVocabularyQuerySchema', () => {
  it('applies defaults', () => {
    expect(listVocabularyQuerySchema.parse({})).toEqual({
      q: undefined,
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  });

  it('coerces numbers from query strings and treats a blank search as no search', () => {
    expect(listVocabularyQuerySchema.parse({ q: '   ', page: '3', pageSize: '50' })).toMatchObject({
      q: undefined,
      page: 3,
      pageSize: 50,
    });
  });

  it.each([
    [{ page: '0' }],
    [{ pageSize: '101' }],
    [{ sortBy: 'reviewCount' }],
    [{ sortOrder: 'up' }],
    [{ q: 'x'.repeat(101) }],
  ])('rejects %j', (query) => {
    expect(listVocabularyQuerySchema.safeParse(query).success).toBe(false);
  });
});
