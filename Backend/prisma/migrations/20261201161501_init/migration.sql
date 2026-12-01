-- CreateTable
CREATE TABLE "vocabularies" (
    "id" UUID NOT NULL,
    "word" VARCHAR(100) NOT NULL,
    "vietnamese_meaning" VARCHAR(500) NOT NULL,
    "english_meaning" VARCHAR(1000) NOT NULL,
    "image_key" VARCHAR(255),
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "correct_count" INTEGER NOT NULL DEFAULT 0,
    "incorrect_count" INTEGER NOT NULL DEFAULT 0,
    "last_reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "vocabularies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "review_group_size" INTEGER NOT NULL DEFAULT 30,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_submissions" (
    "id" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "total_questions" INTEGER NOT NULL,
    "correct_count" INTEGER NOT NULL,
    "incorrect_count" INTEGER NOT NULL,
    "skipped_count" INTEGER NOT NULL,
    "result" JSONB NOT NULL,

    CONSTRAINT "review_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vocabularies_created_at_id_idx" ON "vocabularies"("created_at", "id");

-- CreateIndex
CREATE INDEX "vocabularies_incorrect_count_last_reviewed_at_idx" ON "vocabularies"("incorrect_count", "last_reviewed_at");

-- ---------------------------------------------------------------------------------------------
-- Hand-written below: integrity rules Prisma's schema language cannot express.
-- The application enforces the same rules; these constraints are the last line of defense
-- against a bug or a bad import corrupting statistics. Ranges must match config/constants.ts.
-- ---------------------------------------------------------------------------------------------

-- Review statistics are non-negative and internally consistent (every answered question is
-- either correct or incorrect; a word has a last-review time exactly when it was reviewed).
ALTER TABLE "vocabularies"
  ADD CONSTRAINT "vocabularies_counts_non_negative_check"
    CHECK ("review_count" >= 0 AND "correct_count" >= 0 AND "incorrect_count" >= 0),
  ADD CONSTRAINT "vocabularies_counts_consistent_check"
    CHECK ("correct_count" + "incorrect_count" = "review_count"),
  ADD CONSTRAINT "vocabularies_last_reviewed_consistent_check"
    CHECK (("review_count" = 0) = ("last_reviewed_at" IS NULL));

-- Settings is a single row; group size range = REVIEW_GROUP_SIZE_MIN/MAX.
ALTER TABLE "app_settings"
  ADD CONSTRAINT "app_settings_single_row_check" CHECK ("id" = 1),
  ADD CONSTRAINT "app_settings_review_group_size_check"
    CHECK ("review_group_size" BETWEEN 5 AND 200);

-- Submission totals add up.
ALTER TABLE "review_submissions"
  ADD CONSTRAINT "review_submissions_counts_check"
    CHECK (
      "correct_count" >= 0 AND "incorrect_count" >= 0 AND "skipped_count" >= 0
      AND "correct_count" + "incorrect_count" + "skipped_count" = "total_questions"
    );

-- Default settings row, so the application never has to handle "no settings".
INSERT INTO "app_settings" ("id", "language", "review_group_size", "updated_at")
VALUES (1, 'en', 30, CURRENT_TIMESTAMP);
