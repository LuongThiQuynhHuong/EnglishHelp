import { describe, expect, it, vi } from 'vitest';

import { AppError } from '../../shared/errors/AppError.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

import { toReviewQuestionDto, toReviewResultDto } from './review.mapper.js';
import type { ReviewRepository } from './review.repository.js';
import { createReviewService } from './review.service.js';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const SUBMISSION_ID = '0193b1c2-0000-7000-8000-00000000aaaa';
const USER_ID = '00000000-0000-7000-8000-000000000001';

function settingsRecord(reviewGroupSize: number) {
  return { id: 1, userId: USER_ID, language: 'en', reviewGroupSize, updatedAt: NOW };
}

function record(
  id: string,
  word: string,
  minute: number,
  overrides: Partial<VocabularyRecord> = {},
): VocabularyRecord {
  const createdAt = new Date(Date.parse('2026-01-01T00:00:00.000Z') + minute * 60_000);
  return {
    id,
    userId: USER_ID,
    word,
    vietnameseMeaning: `vi ${word}`,
    englishMeaning: `en ${word}`,
    wordClass: 'noun',
    ipa: `/${word}/`,
    imageKey: null,
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

/**
 * In-memory repository with the same contract as the real one: a submission id is recorded at
 * most once, and counters change only for the first recording.
 */
function fakeRepository(initial: VocabularyRecord[]) {
  const words = new Map(initial.map((word) => [word.id, { ...word }]));
  const submissions = new Map<string, unknown>();

  const repository: ReviewRepository = {
    listCandidates: () => Promise.resolve([...words.values()]),
    findByIds: (_userId, ids) => Promise.resolve(ids.flatMap((id) => words.get(id) ?? [])),
    // A method (not an arrow in vi.fn) keeps the generic signature's parameter types.
    recordSubmission({ submissionId, vocabularyIds, now, score }) {
      const stored = submissions.get(submissionId);
      if (stored !== undefined)
        return Promise.resolve({ replayed: true as const, storedResult: stored });
      const scored = score(vocabularyIds.flatMap((id) => words.get(id) ?? []));
      submissions.set(submissionId, structuredClone(scored.result));
      for (const id of [...scored.correctIds, ...scored.incorrectIds]) {
        const word = words.get(id);
        if (word === undefined) continue;
        word.reviewCount += 1;
        if (scored.correctIds.includes(id)) word.correctCount += 1;
        else word.incorrectCount += 1;
        word.lastReviewedAt = now;
      }
      return Promise.resolve({ replayed: false as const, scored });
    },
  };
  return { repository, words, submissions };
}

function serviceWith(repository: ReviewRepository, groupSize = 2) {
  return createReviewService({
    repository,
    settings: {
      get: () => Promise.resolve(settingsRecord(groupSize)),
    },
    now: () => NOW,
    random: () => 0,
    logger: { error: vi.fn() },
  });
}

const apple = record('id-a', 'apple', 1);
const bank = record('id-b', 'bank', 2, {
  reviewCount: 2,
  correctCount: 1,
  incorrectCount: 1,
  lastReviewedAt: NOW,
});
const cat = record('id-c', 'cat', 3, { reviewCount: 1, correctCount: 1, lastReviewedAt: NOW });

describe('review service: options', () => {
  it('reports the group size, groups and eligible counts per mode', async () => {
    const service = serviceWith(fakeRepository([apple, bank, cat]).repository);

    expect(await service.getOptions(USER_ID)).toEqual({
      groupSize: 2,
      totalWords: 3,
      eligible: { random: 3, newest: 3, mostMistaken: 2 },
      groups: [
        { index: 1, size: 2, from: apple.createdAt, to: bank.createdAt },
        { index: 2, size: 1, from: cat.createdAt, to: cat.createdAt },
      ],
    });
  });
});

describe('review service: select', () => {
  it('returns full records in selection order', async () => {
    const service = serviceWith(fakeRepository([apple, bank, cat]).repository);

    const selection = await service.select(USER_ID, { mode: 'mostMistaken', quantity: 2 });

    expect(selection.items.map((item) => item.id)).toEqual(['id-b', 'id-a']);
  });

  it('turns a rule violation into an AppError with the API code and details', async () => {
    const service = serviceWith(fakeRepository([apple]).repository);

    const error = await service
      .select(USER_ID, { mode: 'newest', quantity: 5 })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({
      code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE',
      status: 422,
      details: { available: 1 },
    });
  });

  it('uses the group size from settings', async () => {
    const service = serviceWith(fakeRepository([apple, bank, cat]).repository, 2);

    await expect(service.select(USER_ID, { mode: 'group', groupIndex: 3 })).rejects.toMatchObject({
      code: 'REVIEW_GROUP_NOT_FOUND',
      details: { groupCount: 2 },
    });
  });
});

describe('review service: submit', () => {
  const answers = [
    { vocabularyId: 'id-a', answer: 'Apple' },
    { vocabularyId: 'id-b', answer: 'bunk' },
    { vocabularyId: 'id-c', answer: null },
  ];

  it('scores the submission and updates counters with the injected time', async () => {
    const fake = fakeRepository([apple, bank, cat]);
    const service = serviceWith(fake.repository);

    const { replayed, result } = await service.submit(USER_ID, {
      submissionId: SUBMISSION_ID,
      answers,
    });

    expect(replayed).toBe(false);
    expect(result).toMatchObject({
      totalQuestions: 3,
      correctCount: 1,
      incorrectCount: 1,
      skippedCount: 1,
      submittedAt: NOW.toISOString(),
    });
    expect(fake.words.get('id-a')).toMatchObject({
      reviewCount: 1,
      correctCount: 1,
      lastReviewedAt: NOW,
    });
    expect(fake.words.get('id-b')).toMatchObject({ reviewCount: 3, incorrectCount: 2 });
    expect(fake.words.get('id-c')).toMatchObject({ reviewCount: 1, correctCount: 1 }); // skipped: unchanged
  });

  it('returns the stored result for a repeated submissionId without counting again', async () => {
    const fake = fakeRepository([apple, bank, cat]);
    const service = serviceWith(fake.repository);

    const first = await service.submit(USER_ID, { submissionId: SUBMISSION_ID, answers });
    // A retry with a different payload still replays the original: the id names the session.
    const second = await service.submit(USER_ID, {
      submissionId: SUBMISSION_ID,
      answers: [{ vocabularyId: 'id-a', answer: 'wrong' }],
    });

    expect(second).toEqual({ replayed: true, result: first.result });
    expect(fake.words.get('id-a')).toMatchObject({
      reviewCount: 1,
      correctCount: 1,
      incorrectCount: 0,
    });
  });

  it('replays a result stored before word class and IPA existed, with both as null', async () => {
    const fake = fakeRepository([apple]);
    fake.submissions.set(SUBMISSION_ID, {
      submissionId: SUBMISSION_ID,
      submittedAt: NOW.toISOString(),
      totalQuestions: 1,
      correctCount: 1,
      incorrectCount: 0,
      skippedCount: 0,
      percentage: 100,
      removedVocabularyIds: [],
      items: [
        {
          vocabularyId: 'id-a',
          word: 'apple',
          vietnameseMeaning: 'vi apple',
          englishMeaning: 'en apple',
          imageKey: null,
          submittedAnswer: 'apple',
          status: 'correct',
        },
      ],
    });
    const service = serviceWith(fake.repository);

    const { replayed, result } = await service.submit(USER_ID, {
      submissionId: SUBMISSION_ID,
      answers,
    });

    expect(replayed).toBe(true);
    expect(result.items[0]).toMatchObject({ wordClass: null, ipa: null });
  });

  it('fails with INTERNAL_ERROR (and logs) when a stored result is unreadable', async () => {
    const fake = fakeRepository([apple]);
    fake.submissions.set(SUBMISSION_ID, { not: 'a result' });
    const logger = { error: vi.fn() };
    const service = createReviewService({
      repository: fake.repository,
      settings: {
        get: () => Promise.resolve(settingsRecord(30)),
      },
      now: () => NOW,
      random: () => 0,
      logger,
    });

    await expect(
      service.submit(USER_ID, { submissionId: SUBMISSION_ID, answers }),
    ).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
    });
    expect(logger.error).toHaveBeenCalledOnce();
  });
});

describe('review service: per-user scoping', () => {
  it('passes the user id to settings, candidates and the word lookup when selecting', async () => {
    const fake = fakeRepository([apple, bank, cat]);
    const listCandidates = vi.fn<ReviewRepository['listCandidates']>((userId) =>
      fake.repository.listCandidates(userId),
    );
    const findByIds = vi.fn<ReviewRepository['findByIds']>((userId, ids) =>
      fake.repository.findByIds(userId, ids),
    );
    const get = vi.fn(() => Promise.resolve(settingsRecord(2)));
    const service = createReviewService({
      repository: { ...fake.repository, listCandidates, findByIds },
      settings: { get },
      now: () => NOW,
      random: () => 0,
      logger: { error: vi.fn() },
    });

    await service.select(USER_ID, { mode: 'newest', quantity: 2 });

    expect(get).toHaveBeenCalledWith(USER_ID);
    expect(listCandidates).toHaveBeenCalledWith(USER_ID);
    expect(findByIds).toHaveBeenCalledWith(USER_ID, expect.any(Array));
  });

  it('passes the user id to settings and candidates when reading options', async () => {
    const fake = fakeRepository([apple]);
    const listCandidates = vi.fn<ReviewRepository['listCandidates']>((userId) =>
      fake.repository.listCandidates(userId),
    );
    const get = vi.fn(() => Promise.resolve(settingsRecord(2)));
    const service = createReviewService({
      repository: { ...fake.repository, listCandidates },
      settings: { get },
      now: () => NOW,
      random: () => 0,
      logger: { error: vi.fn() },
    });

    await service.getOptions(USER_ID);

    expect(get).toHaveBeenCalledWith(USER_ID);
    expect(listCandidates).toHaveBeenCalledWith(USER_ID);
  });

  it('passes the user id and the submitted word ids to recordSubmission', async () => {
    const fake = fakeRepository([apple, bank]);
    const inputs: Parameters<ReviewRepository['recordSubmission']>[0][] = [];
    const service = createReviewService({
      repository: {
        ...fake.repository,
        // A method keeps the generic signature (a vi.fn cannot), and records what it was given.
        recordSubmission(input) {
          inputs.push(input);
          return fake.repository.recordSubmission(input);
        },
      },
      settings: { get: () => Promise.resolve(settingsRecord(2)) },
      now: () => NOW,
      random: () => 0,
      logger: { error: vi.fn() },
    });

    await service.submit(USER_ID, {
      submissionId: SUBMISSION_ID,
      answers: [
        { vocabularyId: 'id-a', answer: 'apple' },
        { vocabularyId: 'id-b', answer: null },
      ],
    });

    expect(inputs).toHaveLength(1);
    expect(inputs[0]).toMatchObject({
      userId: USER_ID,
      submissionId: SUBMISSION_ID,
      vocabularyIds: ['id-a', 'id-b'],
      now: NOW,
    });
  });
});

describe('review mappers', () => {
  const base = 'http://localhost:3000/api/v1/images';

  it('never includes the English word in a session question', () => {
    const question = toReviewQuestionDto({ ...apple, imageKey: 'k.png' }, base);

    expect(question).toEqual({
      id: 'id-a',
      vietnameseMeaning: 'vi apple',
      englishMeaning: 'en apple',
      wordClass: 'noun',
      image: `${base}/k.png`,
      isNew: true,
    });
    expect(JSON.stringify(question)).not.toContain('"apple"');
    // The IPA would give the word away, so it must not be in the question either.
    expect(JSON.stringify(question)).not.toContain('/apple/');
  });

  it('marks reviewed words as not new', () => {
    expect(toReviewQuestionDto(bank, base).isNew).toBe(false);
  });

  it('turns stored image keys into URLs for the current origin', () => {
    const dto = toReviewResultDto(
      {
        submissionId: 's',
        submittedAt: NOW.toISOString(),
        totalQuestions: 1,
        correctCount: 1,
        incorrectCount: 0,
        skippedCount: 0,
        percentage: 100,
        removedVocabularyIds: [],
        items: [
          {
            vocabularyId: 'id-a',
            word: 'apple',
            vietnameseMeaning: 'v',
            englishMeaning: 'e',
            wordClass: 'noun',
            ipa: '/ˈæp.əl/',
            imageKey: 'k.png',
            submittedAnswer: 'apple',
            status: 'correct',
          },
        ],
      },
      base,
    );

    expect(dto.items[0]).not.toHaveProperty('imageKey');
    expect(dto.items[0]?.image).toBe(`${base}/k.png`);
  });
});
