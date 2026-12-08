# Feature: Review Engine (selection, scoring, statistics)

**Status:** ✅ Implemented (engine and API Phase 6, UI Phase 7) · UI: [WebApp review](../../../WebApp/AI/Features/review.md)

**Per user (2026-12-07):** every endpoint needs a signed-in account ([auth.md](auth.md)). Options, selections and submissions use only the caller's words, the caller's group size, and the caller's stored submissions. Service and repository methods take `userId` first.

## Overview
1. The client asks for **options** (groups, eligible counts) and picks a mode and quantity.
2. The backend **selects** the words and returns them **without the English word**.
3. The client runs the session locally: navigate, answer, skip, revisit. Nothing is sent until the final submit.
4. The client **submits** all answers once, with a client-generated `submissionId`. The backend scores, updates statistics atomically, and returns the full results including the correct words.

## Selection modes (`modules/review/selection.ts`, pure)
| Mode | Eligible words | Order | Quantity |
|---|---|---|---|
| `group` | All | `createdAt ASC, id ASC`, chunked into groups of `reviewGroupSize` (settings, default 30). Group `k` (1-based) = items `(k−1)·size … k·size−1`. The last group may be smaller | Whole group; no quantity |
| `random` | All | Uniformly random, **no duplicates** (partial Fisher–Yates over IDs with an injected RNG) | N |
| `mostMistaken` | **Tier 1:** `incorrectCount > 0` · **Tier 2:** never reviewed (`reviewCount = 0`, shown as **New**) · Reviewed words with zero mistakes are **excluded** | Tier 1 by `incorrectCount DESC, lastReviewedAt ASC, createdAt ASC, id ASC`, then tier 2 by `createdAt ASC, id ASC` | N |
| `newest` | All | `createdAt DESC, id DESC` | N |

Rules:
- Groups are **computed on every request and never stored**. Adding a word affects only the last group (new words sort last by `createdAt`). Deleting a word shifts later groups by one.
- Quantity: presets 10/20/30 or custom, an integer with `1 ≤ N ≤ eligible count` and `N ≤ 200` (`REVIEW_MAX_QUESTIONS`: the largest group size and the submission limit; above it → `400 VALIDATION_FAILED`) → else `422 REVIEW_QUANTITY_EXCEEDS_AVAILABLE { available }`. No eligible words → `422 REVIEW_NO_WORDS_AVAILABLE`.
- **New words are never treated as incorrectly answered.** In `mostMistaken` they rank strictly below every word that has a mistake (user decision 2026-12-01).
- Selection order is the session question order.
- Extensibility: each quantity mode is one entry in `QUANTITY_STRATEGIES` (`isEligible` + `pick(eligible, quantity, rng)`). A future spaced-repetition mode adds one entry and one value in `REVIEW_QUANTITY_MODES`.
- **Where it runs:** the service loads every word's selection columns (`id, createdAt, reviewCount, incorrectCount, lastReviewedAt`) and `selection.ts` decides in memory. A personal vocabulary is a few thousand words at most, and this keeps tiers and tie-breaking unit-testable in one place. If that ever grows large, only the data loading changes.
- Tie-breaking compares `id` as lowercase strings, which matches PostgreSQL's uuid byte order.
- A word deleted between selection and loading its fields is simply left out of the session.

## Answer normalization (`answerNormalization.ts`, pure)
`normalizeAnswer(s) = s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')`. An answer is **correct** iff `normalize(answer) === normalize(word)`. `null`, `""` or whitespace-only means **skipped**. Runs of internal whitespace collapse to one space, so "look  after" matches "look after" (user decision 2026-12-01).

## Scoring (`scoring.ts`, pure)
For each submitted item:
| Outcome | Vocabulary updates |
|---|---|
| Correct | `reviewCount += 1`, `correctCount += 1`, `lastReviewedAt = now` |
| Incorrect | `reviewCount += 1`, `incorrectCount += 1`, `lastReviewedAt = now` |
| Skipped / unanswered | **none** |

- `totalQuestions` = submitted items whose vocabulary still exists.
- `percentage = correctCount / totalQuestions × 100`, rounded to 1 decimal (`0` when `totalQuestions = 0`). Skipped items count in the total.
- `now` is injected (one timestamp for the whole submission).
- `submittedAnswer` in the result is the trimmed answer, or `null` when skipped.
- Reviewing changes **only** the counters and `lastReviewedAt`. `updatedAt` keeps meaning "content last edited", so the counter update is raw SQL (Prisma's `@updatedAt` would bump it).

## Idempotent submission
- The client generates `submissionId` (UUID) when the session starts and reuses it for every retry of that session's submit.
- Pre-check: if `submissionId` is already stored, return it (the common retry case; no transaction).
- Otherwise, in **one transaction** (`review.repository.ts → recordSubmission`):
  1. `SELECT … FROM vocabularies WHERE id = ANY(ids) ORDER BY id FOR UPDATE` locks the answered words. A word cannot be deleted or re-scored mid-way, and taking the locks in `id` order makes two submissions over the same words queue instead of deadlocking.
  2. Score them with `scoring.ts` (the service passes it in as a callback, so business rules stay out of the repository).
  3. Insert `ReviewSubmission(id = submissionId, totals, result)`.
  4. One `UPDATE … SET review_count = review_count + 1, correct_count = correct_count + CASE …` for the answered words (relative increments, never read-modify-write).
- A concurrent request with the same id that passed the pre-check fails at step 3 with a unique violation (`isUniqueViolationError`). Its transaction rolls back, and it returns the stored result with `200` and `meta.replayed = true`. Counters change at most once.
- The stored `result` keeps each item's image **key**. The response turns it into a URL for the current request's origin, so a replay also works from another host. A stored result is validated with Zod when read back; an unreadable one is logged and returns `500 INTERNAL_ERROR`.
- A replay returns the original result even if the new payload differs. The ID identifies the session, not the payload.
- Vocabulary deleted between selection and submission: excluded from scoring and listed in `removedVocabularyIds`. A word that does not belong to the submitter is treated the same way (it counts as removed, is never scored and its counters never change), so a submission cannot touch or reveal another account's words. The `FOR UPDATE` lock query and the counter `UPDATE` both filter on `user_id`.
- **Per-user idempotency:** the stored result is looked up by `(userId, submissionId)`. Another account's stored result is never returned: a `submissionId` already used by someone else is not found for the caller, and the insert then hits the `id` primary key and fails as a normal error, with nothing from the other account in the response ([database.md](../Rules/database.md#users-and-ownership)).

## Endpoints
### `GET /review/options`
`200 { data: { groupSize, totalWords, eligible: { random, newest, mostMistaken }, groups: [{ index, size, from, to }] } }`. `from`/`to` are the `createdAt` range of the group, for labeling. Words are not included, so the answers are not revealed.

### `POST /review/selections`
Body: `{ mode: 'group', groupIndex }` or `{ mode: 'random'|'mostMistaken'|'newest', quantity }`.
`200 { data: { mode, items: [{ id, vietnameseMeaning, englishMeaning, wordClass, image, isNew }] } }`. **No `word` field and no `ipa` field:** the IPA would give the English word away, so only the word class (`WordClass | null`) is offered as a clue.
Errors: `400 VALIDATION_FAILED`, `422 REVIEW_GROUP_NOT_FOUND | REVIEW_QUANTITY_EXCEEDS_AVAILABLE | REVIEW_NO_WORDS_AVAILABLE`.

### `POST /review/submissions`
Body: `{ submissionId: uuid, answers: [{ vocabularyId: uuid, answer: string | null }] }`. Between 1 and 200 answers with unique `vocabularyId`s (a repeat is reported at `answers.<i>.vocabularyId`, code `custom`); each answer ≤ 100 chars. UUIDs are accepted in any case and lower-cased.
`201` + `meta.replayed: false` (first time) or `200` + `meta.replayed: true` (duplicate):
```jsonc
{ "data": {
  "submissionId": "…", "submittedAt": "ISO",
  "totalQuestions": 20, "correctCount": 14, "incorrectCount": 4, "skippedCount": 2, "percentage": 70.0,
  "items": [{ "vocabularyId": "…", "word": "…", "vietnameseMeaning": "…", "englishMeaning": "…",
              "wordClass": "noun|…|null", "ipa": "…|null",
              "image": "…|null", "submittedAnswer": "…|null", "status": "correct|incorrect|skipped" }],
  "removedVocabularyIds": []
} }
```

## Code map
`modules/review/`: `selection.ts`, `answerNormalization.ts`, `scoring.ts` (pure) · `review.schemas.ts` · `review.repository.ts` · `review.service.ts` · `review.mapper.ts` (questions without `word`) · `review.controller.ts` · `review.routes.ts`. The group size comes from `modules/settings/settings.repository.ts`.

## Tests
Required coverage: [testing.md](../Rules/testing.md#required-unit-coverage-spec-9).
- Unit: `selection.test.ts` (grouping, shifts on add/delete, random without duplicates with a seeded RNG, most-mistaken tiers and tie-breaking, newest, eligible counts), `answerNormalization.test.ts`, `scoring.test.ts` (statuses, skipped, deleted words, percentage rounding), `review.schemas.test.ts`, `review.service.test.ts` (duplicate submission with an in-memory repository, corrupt stored result, a result stored before word class/IPA existed replays them as `null`, mappers hide `word` and `ipa`).
- Integration: `review.int.test.ts`: options; every mode against PostgreSQL; 422 errors; selection omits `word` and `ipa` but carries `wordClass`; results carry `wordClass` and `ipa`; counters persisted with `updatedAt` unchanged; replay; 5 concurrent identical submissions → exactly one applied; a duplicate forced past the pre-check (held row lock) replays via the unique constraint; concurrent different submissions over the same words do not deadlock; deleted words reported.
- Integration (`isolation.int.test.ts`): selection draws from the own words only; another account's word in a submission is reported as removed and its counters stay unchanged; another account cannot replay a `submissionId`.

## Decisions log
- 2026-12-01: Most Mistaken = tier 1 mistaken, then tier 2 New, excluding reviewed-without-mistakes (user decision).
- 2026-12-01: Sessions are not persisted. The `submissionId` idempotency key resolves "session state in frontend" vs. "no double counting".
- 2026-12-07: A question carries `wordClass` as a clue but never `ipa`; the result (built only after submission) carries both. Results stored before these fields existed are replayed with `null`.
- 2026-12-07: Review is per user. A foreign word id in a submission is handled like a deleted one (`removedVocabularyIds`) instead of an error, so it does not confirm that the word exists.
- 2026-12-01: The selection response omits the English word, so it is hidden until submission by construction.
- 2026-12-02 (Phase 6): selection runs in memory over lightweight candidates; quantity capped at 200; reviewing does not change `updatedAt`; answered words are locked `FOR UPDATE` in id order during submission; `meta.replayed: false` is sent on first submission too.
