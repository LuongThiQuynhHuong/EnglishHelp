import { describe, expect, it } from 'vitest';

import { TEST_IMAGE_BYTES } from '../../../tests/fixtures/testImages.js';

import { parseBackupFile, validateBackupRecord } from './backupSchema.v1.js';

const ID = '0193b1c2-0000-7000-8000-00000000000a';
const options = { maxImageBytes: 1024 };

const validRecord = {
  id: ID,
  word: 'bank',
  vietnameseMeaning: 'ngân hàng',
  englishMeaning: 'keeps money',
  wordClass: 'noun',
  ipa: '/bæŋk/',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
  reviewCount: 3,
  correctCount: 2,
  incorrectCount: 1,
  lastReviewedAt: '2026-11-03T00:00:00.000Z',
  image: null,
};

const pngImage = {
  fileName: 'bank.png',
  mimeType: 'image/png',
  dataBase64: TEST_IMAGE_BYTES.png.toString('base64'),
};

describe('parseBackupFile', () => {
  it('returns the records of a v1 file', () => {
    expect(parseBackupFile(JSON.stringify({ version: 1, vocabularies: [1, 2] }))).toEqual({
      ok: true,
      records: [1, 2],
    });
  });

  it('accepts a file that starts with a byte order mark', () => {
    expect(parseBackupFile(`\uFEFF${JSON.stringify({ version: 1, vocabularies: [] })}`).ok).toBe(
      true,
    );
  });

  it.each([
    ['text that is not JSON', '{ not json', 'IMPORT_MALFORMED_JSON'],
    ['an empty file', '', 'IMPORT_MALFORMED_JSON'],
    ['a top-level array', '[]', 'IMPORT_INVALID_STRUCTURE'],
    ['a top-level string', '"backup"', 'IMPORT_INVALID_STRUCTURE'],
    ['a missing version', '{"vocabularies":[]}', 'IMPORT_UNSUPPORTED_VERSION'],
    ['a future version', '{"version":2,"vocabularies":[]}', 'IMPORT_UNSUPPORTED_VERSION'],
    ['a version given as text', '{"version":"1","vocabularies":[]}', 'IMPORT_UNSUPPORTED_VERSION'],
    ['missing vocabularies', '{"version":1}', 'IMPORT_INVALID_STRUCTURE'],
    ['vocabularies as an object', '{"version":1,"vocabularies":{}}', 'IMPORT_INVALID_STRUCTURE'],
  ])('rejects %s', (_name, text, code) => {
    expect(parseBackupFile(text)).toEqual({ ok: false, code });
  });
});

describe('validateBackupRecord', () => {
  it('accepts a valid record, trimming text and keeping ids, dates and statistics', () => {
    const result = validateBackupRecord(
      { ...validRecord, id: ID.toUpperCase(), word: '  bank ', extra: 'ignored' },
      options,
    );

    expect(result).toEqual({
      ok: true,
      record: {
        id: ID,
        word: 'bank',
        vietnameseMeaning: 'ngân hàng',
        englishMeaning: 'keeps money',
        wordClass: 'noun',
        ipa: '/bæŋk/',
        createdAt: new Date('2026-11-01T00:00:00.000Z'),
        updatedAt: new Date('2026-11-02T00:00:00.000Z'),
        reviewCount: 3,
        correctCount: 2,
        incorrectCount: 1,
        lastReviewedAt: new Date('2026-11-03T00:00:00.000Z'),
        image: null,
      },
    });
  });

  it('imports a file written before word class and IPA existed, with both as null', () => {
    const oldRecord: Record<string, unknown> = { ...validRecord };
    delete oldRecord.wordClass;
    delete oldRecord.ipa;

    const result = validateBackupRecord(oldRecord, options);

    expect(result.ok && [result.record.wordClass, result.record.ipa]).toEqual([null, null]);
  });

  it('treats null and blank values for the new fields as none', () => {
    const result = validateBackupRecord({ ...validRecord, wordClass: null, ipa: '  ' }, options);

    expect(result.ok && [result.record.wordClass, result.record.ipa]).toEqual([null, null]);
  });

  it('accepts a never-reviewed record and treats a missing image as no image', () => {
    const withoutImage: Record<string, unknown> = { ...validRecord };
    delete withoutImage.image;
    const result = validateBackupRecord(
      { ...withoutImage, reviewCount: 0, correctCount: 0, incorrectCount: 0, lastReviewedAt: null },
      options,
    );

    expect(result.ok && result.record.image).toBeNull();
  });

  it('decodes a valid image and reports its verified type', () => {
    const result = validateBackupRecord({ ...validRecord, image: pngImage }, options);

    expect(result.ok && result.record.image).toEqual({
      data: TEST_IMAGE_BYTES.png,
      extension: 'png',
    });
  });

  it.each([
    ['a record that is not an object', 'bank', undefined],
    ['a missing word', { ...validRecord, word: undefined }, 'word'],
    [
      'a blank Vietnamese meaning',
      { ...validRecord, vietnameseMeaning: '   ' },
      'vietnameseMeaning',
    ],
    ['a word over 100 characters', { ...validRecord, word: 'x'.repeat(101) }, 'word'],
    ['a word class that is not in the list', { ...validRecord, wordClass: 'Noun' }, 'wordClass'],
    ['an IPA over 100 characters', { ...validRecord, ipa: 'x'.repeat(101) }, 'ipa'],
    ['an id that is not a UUID', { ...validRecord, id: '42' }, 'id'],
    ['a date that is not ISO-8601', { ...validRecord, createdAt: '01/11/2026' }, 'createdAt'],
    ['a negative counter', { ...validRecord, correctCount: -1 }, 'correctCount'],
    ['a fractional counter', { ...validRecord, reviewCount: 2.5 }, 'reviewCount'],
    ['a counter beyond the integer range', { ...validRecord, reviewCount: 2 ** 31 }, 'reviewCount'],
  ])('reports INVALID_FIELD for %s', (_name, record, field) => {
    expect(validateBackupRecord(record, options)).toEqual({
      ok: false,
      reason: 'INVALID_FIELD',
      ...(field && { field }),
    });
  });

  it.each([
    ['correct + incorrect ≠ reviewCount', { ...validRecord, correctCount: 1 }, 'reviewCount'],
    ['reviewed but never dated', { ...validRecord, lastReviewedAt: null }, 'lastReviewedAt'],
    [
      'dated but never reviewed',
      { ...validRecord, reviewCount: 0, correctCount: 0, incorrectCount: 0 },
      'lastReviewedAt',
    ],
  ])('reports INCONSISTENT_STATISTICS when %s', (_name, record, field) => {
    expect(validateBackupRecord(record, options)).toEqual({
      ok: false,
      reason: 'INCONSISTENT_STATISTICS',
      field,
    });
  });

  it.each([
    ['base64 with invalid characters', { ...pngImage, dataBase64: 'iVBO*w0K' }, 'INVALID_FIELD'],
    ['bytes that are not an image', { ...pngImage, dataBase64: 'aGVsbG8=' }, 'INVALID_IMAGE'],
    ['a MIME type that disagrees', { ...pngImage, mimeType: 'image/jpeg' }, 'INVALID_IMAGE'],
    ['a file name that disagrees', { ...pngImage, fileName: 'bank.gif' }, 'INVALID_IMAGE'],
    ['an SVG', { ...pngImage, fileName: 'x.svg', mimeType: 'image/svg+xml' }, 'INVALID_IMAGE'],
  ])('rejects an image with %s', (_name, image, reason) => {
    expect(validateBackupRecord({ ...validRecord, image }, options)).toMatchObject({
      ok: false,
      reason,
    });
  });

  it('rejects an image larger than the upload limit', () => {
    expect(
      validateBackupRecord({ ...validRecord, image: pngImage }, { maxImageBytes: 4 }),
    ).toMatchObject({ ok: false, reason: 'INVALID_IMAGE', field: 'image' });
  });
});
