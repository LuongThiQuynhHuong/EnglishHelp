-- User accounts and per-user data (Backend/AI/Features/auth.md).
--
-- Rows that exist before accounts get a NULL user_id on purpose: the first account that registers
-- adopts them (modules/auth/auth.repository.ts). The application filters every query by user_id,
-- so unowned rows are invisible until adopted. That is why user_id stays nullable.

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- Ownership columns
ALTER TABLE "vocabularies" ADD COLUMN "user_id" UUID;
ALTER TABLE "app_settings" ADD COLUMN "user_id" UUID;
ALTER TABLE "review_submissions" ADD COLUMN "user_id" UUID;

-- Settings: one row per user instead of the single id = 1 row. New rows need generated ids.
ALTER TABLE "app_settings" DROP CONSTRAINT "app_settings_single_row_check";
ALTER TABLE "app_settings" ALTER COLUMN "id" DROP DEFAULT;
CREATE SEQUENCE "app_settings_id_seq" OWNED BY "app_settings"."id";
SELECT setval('"app_settings_id_seq"', COALESCE((SELECT MAX("id") FROM "app_settings"), 0) + 1, false);
ALTER TABLE "app_settings" ALTER COLUMN "id" SET DEFAULT nextval('"app_settings_id_seq"');

-- Indexes: every list is per user.
DROP INDEX "vocabularies_created_at_id_idx";
DROP INDEX "vocabularies_incorrect_count_last_reviewed_at_idx";
CREATE INDEX "vocabularies_user_id_created_at_id_idx" ON "vocabularies"("user_id", "created_at", "id");
CREATE INDEX "vocabularies_user_id_incorrect_count_last_reviewed_at_idx" ON "vocabularies"("user_id", "incorrect_count", "last_reviewed_at");
CREATE UNIQUE INDEX "app_settings_user_id_key" ON "app_settings"("user_id");
CREATE UNIQUE INDEX "review_submissions_user_id_id_key" ON "review_submissions"("user_id", "id");

-- Foreign keys: deleting a user deletes everything they own.
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vocabularies" ADD CONSTRAINT "vocabularies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "app_settings" ADD CONSTRAINT "app_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "review_submissions" ADD CONSTRAINT "review_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
