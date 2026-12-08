-- Sign in with Google (Backend/AI/Features/auth.md).
--
-- An account created with Google has no password, so password_hash becomes nullable. Existing
-- rows keep their hash and get a NULL google_sub; a Google identity is linked on its first sign-in.

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN "google_sub" VARCHAR(255);

-- CreateIndex
CREATE UNIQUE INDEX "users_google_sub_key" ON "users"("google_sub");
