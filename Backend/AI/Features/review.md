# Feature: Review Engine (selection, scoring, statistics)

**Status:** Planned (Phase 6 engine, Phase 7 UI) · UI: [WebApp review](../../../WebApp/AI/Features/review.md)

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
- Quantity: presets 10/20/30 or custom, an integer with `1 ≤ N ≤ eligible count` → else `422 REVIEW_QUANTITY_EXCEEDS_AVAILABLE { available }`. No eligible words → `422 REVIEW_NO_WORDS_AVAILABLE`.
- **New words are never treated as incorrectly answered.** In `mostMistaken` they rank strictly below every word that has a mistake (user decision 2026-12-01).
- Selection order is the session question order.
- Extensibility: each mode is a pure function `(candidates, params, rng) => ids`. A future spaced-repetition mode adds one function and one enum value.

## Answer normalization (`answerNormalization.ts`, pure)
`normalize(s) = s.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')`. An answer is **correct** iff `normalize(answer) === normalize(word)`. `null`, `""` or whitespace-only means **skipped**. Runs of internal whitespace collapse to one space, so "look  after" matches "look after" (user decision 2026-12-01).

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

## Idempotent submission
- The client generates `submissionId` (UUID) when the session starts and reuses it for every retry of that session's submit.
- In **one transaction**: insert `ReviewSubmission(id = submissionId, totals, result)`, then apply all counter deltas with `UPDATE ... SET review_count = review_count + 1 ...` (relative increments, never read-modify-write).
- If `submissionId` already exists (pre-check, or a unique violation from a concurrent request): roll back and return the **stored** result with `200` and `meta.replayed = true`. Counters change at most once.
- A replay returns the original result even if the new payload differs. The ID identifies the session, not the payload.
- Vocabulary deleted between selection and submission: excluded from scoring and listed in `removedVocabularyIds`.

## Endpoints
### `GET /review/options`
`200 { data: { groupSize, totalWords, eligible: { random, newest, mostMistaken }, groups: [{ index, size, from, to }] } }`. `from`/`to` are the `createdAt` range of the group, for labeling. Words are not included, so the answers are not revealed.

### `POST /review/selections`
Body: `{ mode: 'group', groupIndex }` or `{ mode: 'random'|'mostMistaken'|'newest', quantity }`.
`200 { data: { mode, items: [{ id, vietnameseMeaning, englishMeaning, image, isNew }] } }`. **No `word` field.**
Errors: `400 VALIDATION_FAILED`, `422 REVIEW_GROUP_NOT_FOUND | REVIEW_QUANTITY_EXCEEDS_AVAILABLE | REVIEW_NO_WORDS_AVAILABLE`.

### `POST /review/submissions`
Body: `{ submissionId: uuid, answers: [{ vocabularyId: uuid, answer: string | null }] }`. Between 1 and 200 answers with unique `vocabularyId`s; each answer ≤ 100 chars.
`201` (first time) or `200` + `meta.replayed: true` (duplicate):
```jsonc
{ "data": {
  "submissionId": "…", "submittedAt": "ISO",
  "totalQuestions": 20, "correctCount": 14, "incorrectCount": 4, "skippedCount": 2, "percentage": 70.0,
  "items": [{ "vocabularyId": "…", "word": "…", "vietnameseMeaning": "…", "englishMeaning": "…",
              "image": "…|null", "submittedAnswer": "…|null", "status": "correct|incorrect|skipped" }],
  "removedVocabularyIds": []
} }
```

## Tests
See [testing.md](../Rules/testing.md#required-unit-coverage-spec-9): grouping, random without duplicates, most-mistaken tiers and tie-breaking, newest, normalization, scoring, skipped, duplicate submission (unit + concurrent integration).

## Decisions log
- 2026-12-01: Most Mistaken = tier 1 mistaken, then tier 2 New, excluding reviewed-without-mistakes (user decision).
- 2026-12-01: Sessions are not persisted. The `submissionId` idempotency key resolves "session state in frontend" vs. "no double counting".
- 2026-12-01: The selection response omits the English word, so it is hidden until submission by construction.
