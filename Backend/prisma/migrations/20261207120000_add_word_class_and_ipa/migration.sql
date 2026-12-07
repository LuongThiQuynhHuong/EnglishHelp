-- AlterTable
-- Both columns are nullable so rows created before this migration stay valid (no backfill).
-- The API requires word_class on create/update; the database does not.
ALTER TABLE "vocabularies" ADD COLUMN "word_class" VARCHAR(20),
ADD COLUMN "ipa" VARCHAR(100);
