-- SSO sessions, their tokens, and failed sign-ins (ADR-0019, SPEC-0001 FR9, FR21). All three
-- are platform-level: read before anything is known about where the person belongs, and
-- touched only by the auth module.

-- CreateEnum
CREATE TYPE "tokens_kind" AS ENUM ('sso', 'access', 'refresh');

-- Hand-written: a code now needs the session it was issued from. The codes stored so far
-- have none, and lived 60 seconds, so all of them are long expired (ML-0007 planning).
DELETE FROM "one_time_codes";

-- AlterTable
ALTER TABLE "one_time_codes" ADD COLUMN     "sign_in_id" UUID NOT NULL;

-- CreateTable
CREATE TABLE "sign_ins" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "identity_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sign_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tokens" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "sign_in_id" UUID NOT NULL,
    "kind" "tokens_kind" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ,
    "replaced_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "failed_sign_ins" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "email" TEXT NOT NULL,
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "blocked_until" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "failed_sign_ins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sign_ins_identity_id_idx" ON "sign_ins"("identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "tokens_token_hash_key" ON "tokens"("token_hash");

-- CreateIndex
CREATE INDEX "tokens_sign_in_id_idx" ON "tokens"("sign_in_id");

-- CreateIndex
CREATE UNIQUE INDEX "failed_sign_ins_email_key" ON "failed_sign_ins"("email");

-- CreateIndex
CREATE INDEX "one_time_codes_sign_in_id_idx" ON "one_time_codes"("sign_in_id");

-- AddForeignKey
ALTER TABLE "sign_ins" ADD CONSTRAINT "sign_ins_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tokens" ADD CONSTRAINT "tokens_sign_in_id_fkey" FOREIGN KEY ("sign_in_id") REFERENCES "sign_ins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_time_codes" ADD CONSTRAINT "one_time_codes_sign_in_id_fkey" FOREIGN KEY ("sign_in_id") REFERENCES "sign_ins"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- Emails are compared in lower case (SPEC-0001, FR3); stored only so, the unique index
-- means what it should, as for identities.email.
ALTER TABLE "failed_sign_ins"
  ADD CONSTRAINT "failed_sign_ins_email_lowercase" CHECK ("email" = lower("email"));

-- sign_ins, tokens and failed_sign_ins are platform-level (ADR-0017, ADR-0019): no policy.

-- The API's role gets only what it needs (ADR-0008): a session is slid and revoked, a
-- refresh token replaced, a code marked used, and a failures row deleted on success.
GRANT SELECT, INSERT, UPDATE ON "sign_ins", "tokens" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "failed_sign_ins" TO "menulabs_app";
GRANT UPDATE ON "one_time_codes" TO "menulabs_app";
