# Capstone exercise: add a `note` field

Add an optional personal note (max 500 characters) to each word. It touches every layer, so it is the best way to check your understanding:

1. **Database:** add `note String? @db.VarChar(500)` in `schema.prisma`, then run `npm run db:migrate -- --name add_note`.
2. **Backend:** add `note` to `vocabulary.schemas.ts` (optional, trimmed, max 500), the mapper / `VocabularyDto`, and the `VOCABULARY_LIMITS` constant.
3. **Tests first:** extend `vocabulary.schemas.test.ts` and `vocabulary.int.test.ts`. Watch them fail, then make them pass.
4. **WebApp:** add `note` to `types.ts`, `vocabularySchema.ts`, `VocabularyForm.tsx`, and the detail page.
5. **i18n:** add `vocabulary.fields.note` and a placeholder in **both** `en` and `vi` (the type check reminds you).
6. **Backup:** add `note` to the export record and to `backupSchema.v1.ts` (optional, so old v1 files still import).
7. **Docs:** update `Backend/AI/Features/vocabulary.md` and `backup.md`. Then run every check listed in [AGENTS.md](../AGENTS.md#commands).

You are done when `typecheck`, `lint`, `test`, `test:integration` and `build` all pass, and the note shows up in the browser.

*(This is a practice exercise. Do it on a separate git branch, so it does not mix with the main work.)*

---

← [Debugging techniques we used](debugging-techniques.md) · [Index](README.md)
