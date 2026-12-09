# Phase 6 — Business rules you can trust

**Goal:** the review engine: select words (group, random, most mistaken, newest), check answers, score, and update statistics exactly once per session.

## What you learn
1. **Pure functions for business rules:** data in, decisions out; no database, clock or randomness inside. Fast, exhaustive unit tests.
2. **Injecting time and randomness** (`now()`, `random()`), so tests are deterministic (a seeded random generator).
3. **Strategy table:** each review mode is one entry (`isEligible` + `pick`), so a new mode is one entry.
4. **Algorithms:** partial Fisher–Yates shuffle (random without duplicates), multi-key sorting with tie-breakers.
5. **Text normalization:** Unicode NFC, trimming, collapsing whitespace, locale-independent lowercase.
6. **Idempotency keys:** the client sends a `submissionId`; the primary key makes a second submit a replay, not a second count.
7. **Transactions, row locks and lock ordering:** lock rows in `id` order to avoid deadlocks; relative increments (`count = count + 1`).
8. **Hide data by construction:** the question DTO has no `word` field at all.
9. **Proving a test covers a path:** break the code on purpose and watch the test fail (mutation check).

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Answer normalization | [answerNormalization.ts:10](../Backend/src/modules/review/answerNormalization.ts#L10) | NFC → trim → collapse spaces → lowercase (`'en'`) |
| Strategy table | [selection.ts:120](../Backend/src/modules/review/selection.ts#L120) | `QUANTITY_STRATEGIES` |
| Multi-key sort with tie-breakers | [selection.ts:69](../Backend/src/modules/review/selection.ts#L69) | `incorrectCount DESC, lastReviewedAt ASC, createdAt, id` |
| Groups computed, never stored | [selection.ts:87](../Backend/src/modules/review/selection.ts#L87) | `buildGroups` |
| Fisher–Yates | [selection.ts:200](../Backend/src/modules/review/selection.ts#L200) | Swap, never copy → no duplicates |
| Seeded random for tests | [selection.test.ts:36](../Backend/src/modules/review/selection.test.ts#L36) | `seeded(42)` |
| Scoring without a database | [scoring.ts:73](../Backend/src/modules/review/scoring.ts#L73) | Skipped answers change nothing |
| Injected clock and RNG | [review.service.ts:66](../Backend/src/modules/review/review.service.ts#L66) | `now`, `random` in the deps |
| Exactly-once write | [review.repository.ts:62](../Backend/src/modules/review/review.repository.ts#L62) | Pre-check → transaction → unique-violation fallback |
| Lock order | [review.repository.ts:78](../Backend/src/modules/review/review.repository.ts#L78) | `ORDER BY id FOR UPDATE` |
| Relative increments, `updatedAt` untouched | [review.repository.ts:98](../Backend/src/modules/review/review.repository.ts#L98) | Raw `UPDATE … SET review_count = review_count + 1` |
| Detecting a duplicate insert | [databaseErrors.ts:47](../Backend/src/shared/errors/databaseErrors.ts#L47) | `isUniqueViolationError` |
| Hidden by construction | [review.mapper.ts:13](../Backend/src/modules/review/review.mapper.ts#L13) | `ReviewQuestionDto` has no `word` |
| Cross-field validation | [review.schemas.ts:40](../Backend/src/modules/review/review.schemas.ts#L40) | `superRefine`: no repeated ids |
| Forcing a race in a test | [review.int.test.ts:397](../Backend/tests/integration/review.int.test.ts#L397) | Hold a row lock, release it, expect one 201 + one 200 |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| **Every** Vitest file failed with "Cannot read properties of undefined (reading 'config')" — even untouched ones | Run from Git Bash: the drive letter reached Node as `E:` vs `e:`, so Vitest loaded two copies of its runner | Run tests from PowerShell or the VS Code terminal (documented in [Backend testing.md](../Backend/AI/Rules/testing.md)) | When *everything* fails at once, suspect the environment before the code |
| Saving the result JSON failed to type-check with an `interface` | Prisma's JSON input type needs an index signature; interfaces don't have one implicitly | `type` aliases plus a one-line, explained lint exception ([scoring.ts:31](../Backend/src/modules/review/scoring.ts#L31)) | Verify a lint rule's suggestion before obeying it; document real exceptions |
| A replay returned a "different" result in tests | Supertest gives each request a new port, and image URLs include the host | Fixed `Host` header in the test ([review.int.test.ts:102](../Backend/tests/integration/review.int.test.ts#L102)) | Understand what varies between test requests |
| A green concurrency test that might not test the fallback | The pre-check could catch every duplicate alone | A test that holds a row lock so both requests pass the pre-check; then temporarily disabled the fallback to see the test fail | A passing test proves nothing until you've seen it fail for the right reason |
| A fake repository lost its parameter types | Wrapping a generic method in `vi.fn(...)` drops the generic signature | Implement the fake as a plain method | Mocks can erase types; keep fakes typed |
| Reviewing a word changed its "last edited" date | Prisma's `@updatedAt` bumps on every update | Raw SQL for counters | ORM conveniences can change meaning; decide what a column means |

**Try it** (in `Backend`, PowerShell):
- In `selection.ts`, change the tier-1 comparator to sort `lastReviewedAt` descending. Run `npm test`. Which test names tell you what broke?
- In `review.repository.ts`, delete the pre-check (`findStoredResult` before the transaction). Run `npm run test:integration`. Do the replay tests still pass? Why? (Hint: the constraint still catches duplicates.)
- Call the API by hand: `GET http://127.0.0.1:3000/api/v1/review/options`, then `POST /review/selections` with `{"mode":"mostMistaken","quantity":3}`. Is `word` anywhere in the response?

---

← [Phase 5 — File uploads and external links](phase-05-uploads-and-links.md) · [Index](README.md) · [Phase 7 — Complex client state with a reducer](phase-07-client-state.md) →
