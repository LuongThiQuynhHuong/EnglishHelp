# Interlude — Changing a live data model: word class and IPA

**Goal:** every word gets a required word class (noun, verb, …) and an optional IPA pronunciation, in every layer, without breaking the data and backups that already exist.

## What you learn
1. **A new column on a table with rows must be nullable first.** Existing rows have no word class, so the column is `NULL`-able in the database even though the API *requires* it for new words.
2. **A closed list lives in one place.** `WORD_CLASSES` is the single list; the Zod enum, the type and the WebApp select all derive from it.
3. **Create and update differ for optional fields.** On create a blank IPA means "none" (`null`). On PATCH an *absent* `ipa` must stay absent, or every edit of another field would erase it, while `""` clears it on purpose.
4. **Data migrations must never overwrite.** The backfill fills the 13 sample words only, matches on word *and* meaning, and only where the column is still `NULL`.
5. **Think about what a field gives away.** In a review the question shows the word class as a clue, but *not* the IPA, because the pronunciation would reveal the word (the same idea as Phase 6's "hide data by construction").
6. **Backward-compatible file formats.** The backup stays version 1: the new fields are optional on import, so old files still import.
7. **One shared component for one concept.** `WordClassTag` is used by the list, detail, search, review clue and results.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| The one list of word classes | [constants.ts:34](../Backend/src/config/constants.ts#L34) | `WORD_CLASSES`, `toWordClass` |
| Required on create, optional on PATCH | [vocabulary.schemas.ts:24](../Backend/src/modules/vocabulary/vocabulary.schemas.ts#L24) | `wordClass`, `ipa`, and the comment at line 45 |
| Backfill that never overwrites | [migration.sql:31](../Backend/prisma/migrations/20261207130000_backfill_sample_word_class_and_ipa/migration.sql#L31) | `AND v."word_class" IS NULL AND v."ipa" IS NULL` |
| Clue without the answer | [review.mapper.ts:17](../Backend/src/modules/review/review.mapper.ts#L17) | `ipa` is deliberately not sent |
| Old backups still import | [backupSchema.v1.ts:69](../Backend/src/modules/backup/backupSchema.v1.ts#L69) | `wordClass` and `ipa` optional |
| Shared UI piece | [QuestionCard.tsx](../WebApp/src/features/review/components/QuestionCard.tsx), [SearchPage.tsx](../WebApp/src/features/search/pages/SearchPage.tsx) | `WordClassTag` |

## Decisions and traps
| Trap | What would have gone wrong | What we did | Lesson |
|---|---|---|---|
| Making the column `NOT NULL` | The migration fails on a database that already has words | Nullable column, required by the API for *new* words | The schema must fit the data that exists, the API can be stricter |
| Treating "absent" and "empty" the same on PATCH | Editing a meaning would silently erase the IPA | Absent stays absent; `""` clears | In partial updates, "not sent" is a value too |
| Backfilling by word only | A user's own word "run" with another meaning would be overwritten | Match word + Vietnamese meaning, and only `NULL` columns | A data migration runs once on data you don't control |
| Sending IPA in the review question | The pronunciation gives the answer away | Review questions carry the word class only; results carry both | Ask "what does this field reveal?" before adding it to a response |

**Try it:**
- Add a word with the IPA left blank, then edit its meaning only. Check the network request: is `ipa` in the body? Now clear the IPA field and save: what does the body contain?
- Read the backfill migration. What would happen if you removed `AND v."ipa" IS NULL` and a user had already typed an IPA?
- Import a backup from before this change. Which fields are empty in the list, and why does the import still succeed?

---

← [Phase 9 — Shipping quality: bundle size, real browsers, whole journeys](phase-09-shipping-quality.md) · [Index](README.md) · [Phase 10 — Accounts: passwords, sessions, per-user data](phase-10-accounts.md) →
