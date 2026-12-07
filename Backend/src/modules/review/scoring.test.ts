import { describe, expect, it } from 'vitest';

import { calculatePercentage, scoreSubmission, type ScoredWord } from './scoring.js';

const NOW = new Date('2026-12-02T10:00:00.000Z');

function scoredWord(id: string, word: string, imageKey: string | null = null): ScoredWord {
  return {
    id,
    word,
    vietnameseMeaning: `vi ${word}`,
    englishMeaning: `en ${word}`,
    wordClass: 'noun',
    ipa: `/${word}/`,
    imageKey,
  };
}

const apple = scoredWord('id-apple', 'apple', 'k.png');
const lookAfter = scoredWord('id-look', 'look after');
const river = scoredWord('id-river', 'river');

function score(
  answers: { vocabularyId: string; answer: string | null }[],
  words = [apple, lookAfter, river],
) {
  return scoreSubmission({ submissionId: 'sub-1', answers, words, now: NOW });
}

describe('scoreSubmission', () => {
  it('classifies correct, incorrect and skipped answers and totals them', () => {
    const { result, correctIds, incorrectIds } = score([
      { vocabularyId: 'id-apple', answer: ' Apple ' },
      { vocabularyId: 'id-look', answer: 'look  AFTER' },
      { vocabularyId: 'id-river', answer: 'rivers' },
    ]);

    expect(result.items.map((item) => item.status)).toEqual(['correct', 'correct', 'incorrect']);
    expect(result).toMatchObject({
      submissionId: 'sub-1',
      submittedAt: NOW.toISOString(),
      totalQuestions: 3,
      correctCount: 2,
      incorrectCount: 1,
      skippedCount: 0,
      percentage: 66.7,
      removedVocabularyIds: [],
    });
    expect(correctIds).toEqual(['id-apple', 'id-look']);
    expect(incorrectIds).toEqual(['id-river']);
  });

  it('counts skipped questions in the total but changes no statistics for them', () => {
    const { result, correctIds, incorrectIds } = score([
      { vocabularyId: 'id-apple', answer: null },
      { vocabularyId: 'id-look', answer: '   ' },
      { vocabularyId: 'id-river', answer: 'river' },
    ]);

    expect(result).toMatchObject({
      totalQuestions: 3,
      skippedCount: 2,
      correctCount: 1,
      percentage: 33.3,
    });
    expect(result.items.slice(0, 2).map((item) => [item.status, item.submittedAnswer])).toEqual([
      ['skipped', null],
      ['skipped', null],
    ]);
    expect(correctIds).toEqual(['id-river']);
    expect(incorrectIds).toEqual([]);
  });

  it('keeps the session order and returns the correct word, meanings and image key', () => {
    const { result } = score([
      { vocabularyId: 'id-river', answer: 'x' },
      { vocabularyId: 'id-apple', answer: '  apple  ' },
    ]);

    expect(result.items).toEqual([
      {
        vocabularyId: 'id-river',
        word: 'river',
        vietnameseMeaning: 'vi river',
        englishMeaning: 'en river',
        wordClass: 'noun',
        ipa: '/river/',
        imageKey: null,
        submittedAnswer: 'x',
        status: 'incorrect',
      },
      {
        vocabularyId: 'id-apple',
        word: 'apple',
        vietnameseMeaning: 'vi apple',
        englishMeaning: 'en apple',
        wordClass: 'noun',
        ipa: '/apple/',
        imageKey: 'k.png',
        submittedAnswer: 'apple',
        status: 'correct',
      },
    ]);
  });

  it('leaves out words deleted before submission and lists them separately', () => {
    const { result, correctIds } = score(
      [
        { vocabularyId: 'id-apple', answer: 'apple' },
        { vocabularyId: 'id-gone', answer: 'anything' },
      ],
      [apple],
    );

    expect(result).toMatchObject({ totalQuestions: 1, correctCount: 1, percentage: 100 });
    expect(result.removedVocabularyIds).toEqual(['id-gone']);
    expect(correctIds).toEqual(['id-apple']);
  });

  it('reports 0% and no changes when every word was deleted', () => {
    const { result, correctIds, incorrectIds } = score(
      [{ vocabularyId: 'id-gone', answer: 'x' }],
      [],
    );

    expect(result).toMatchObject({ totalQuestions: 0, percentage: 0, items: [] });
    expect([...correctIds, ...incorrectIds]).toEqual([]);
  });
});

describe('calculatePercentage', () => {
  it.each([
    [0, 0, 0],
    [0, 5, 0],
    [5, 5, 100],
    [1, 3, 33.3],
    [2, 3, 66.7],
    [14, 20, 70],
  ])('%i of %i → %d%%', (correct, total, expected) => {
    expect(calculatePercentage(correct, total)).toBe(expected);
  });
});
