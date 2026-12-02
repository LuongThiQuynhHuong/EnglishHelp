import { describe, expect, it } from 'vitest';

import { REVIEW_MAX_QUESTIONS } from '../../config/constants.js';

import { selectionBodySchema, submissionBodySchema } from './review.schemas.js';

const ID_A = '0193b1c2-0000-7000-8000-00000000000a';
const ID_B = '0193b1c2-0000-7000-8000-00000000000b';
const SUBMISSION_ID = '0193b1c2-0000-7000-8000-0000000000ff';

describe('selectionBodySchema', () => {
  it.each([
    { mode: 'group', groupIndex: 1 },
    { mode: 'random', quantity: 10 },
    { mode: 'mostMistaken', quantity: REVIEW_MAX_QUESTIONS },
    { mode: 'newest', quantity: 1 },
  ])('accepts %j', (body) => {
    expect(selectionBodySchema.safeParse(body).success).toBe(true);
  });

  it.each([
    ['an unknown mode', { mode: 'spaced', quantity: 1 }],
    ['group without groupIndex', { mode: 'group' }],
    ['group index 0', { mode: 'group', groupIndex: 0 }],
    ['quantity mode without quantity', { mode: 'random' }],
    ['quantity 0', { mode: 'random', quantity: 0 }],
    ['fractional quantity', { mode: 'random', quantity: 2.5 }],
    ['quantity as a string', { mode: 'random', quantity: '10' }],
    ['quantity above the session maximum', { mode: 'newest', quantity: REVIEW_MAX_QUESTIONS + 1 }],
  ])('rejects %s', (_name, body) => {
    expect(selectionBodySchema.safeParse(body).success).toBe(false);
  });
});

describe('submissionBodySchema', () => {
  const valid = {
    submissionId: SUBMISSION_ID,
    answers: [
      { vocabularyId: ID_A, answer: 'apple' },
      { vocabularyId: ID_B, answer: null },
    ],
  };

  it('accepts answers and skipped (null) answers', () => {
    expect(submissionBodySchema.parse(valid)).toEqual(valid);
  });

  it('lower-cases ids so the same uuid in another case is recognized', () => {
    const parsed = submissionBodySchema.parse({
      submissionId: SUBMISSION_ID.toUpperCase(),
      answers: [{ vocabularyId: ID_A.toUpperCase(), answer: 'x' }],
    });

    expect([parsed.submissionId, parsed.answers[0]?.vocabularyId]).toEqual([SUBMISSION_ID, ID_A]);
  });

  it('reports a repeated vocabularyId at the position of the repeat', () => {
    const result = submissionBodySchema.safeParse({
      submissionId: SUBMISSION_ID,
      answers: [
        { vocabularyId: ID_A, answer: 'a' },
        { vocabularyId: ID_A.toUpperCase(), answer: 'b' },
      ],
    });

    expect(result.error?.issues).toMatchObject([
      { code: 'custom', path: ['answers', 1, 'vocabularyId'] },
    ]);
  });

  it.each([
    ['a missing submissionId', { answers: valid.answers }],
    ['a non-uuid submissionId', { ...valid, submissionId: 'abc' }],
    ['no answers', { ...valid, answers: [] }],
    ['a missing answer field', { ...valid, answers: [{ vocabularyId: ID_A }] }],
    [
      'an answer longer than a word may be',
      { ...valid, answers: [{ vocabularyId: ID_A, answer: 'x'.repeat(101) }] },
    ],
    [
      'more answers than a session may have',
      {
        ...valid,
        answers: Array.from({ length: REVIEW_MAX_QUESTIONS + 1 }, (_, i) => ({
          vocabularyId: `0193b1c2-0000-7000-8000-${String(i).padStart(12, '0')}`,
          answer: null,
        })),
      },
    ],
  ])('rejects %s', (_name, body) => {
    expect(submissionBodySchema.safeParse(body).success).toBe(false);
  });
});
