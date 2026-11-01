-- CreateEnum
CREATE TYPE "restaurant_staff_role" AS ENUM ('owner', 'admin', 'cook', 'accountant');

-- CreateTable
CREATE TABLE "identities" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurant_staff" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL,
    "restaurant_id" UUID NOT NULL,
    "identity_id" UUID NOT NULL,
    "role" "restaurant_staff_role" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurant_staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one_time_codes" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "code_hash" TEXT NOT NULL,
    "identity_id" UUID NOT NULL,
    "restaurant_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "one_time_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "identities_email_key" ON "identities"("email");

-- CreateIndex
CREATE INDEX "restaurant_staff_restaurant_id_idx" ON "restaurant_staff"("restaurant_id");

-- CreateIndex
CREATE INDEX "restaurant_staff_identity_id_idx" ON "restaurant_staff"("identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "restaurant_staff_partner_id_identity_id_key" ON "restaurant_staff"("partner_id", "identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "one_time_codes_code_hash_key" ON "one_time_codes"("code_hash");

-- CreateIndex
CREATE INDEX "one_time_codes_identity_id_idx" ON "one_time_codes"("identity_id");

-- CreateIndex
CREATE INDEX "one_time_codes_restaurant_id_idx" ON "one_time_codes"("restaurant_id");

-- AddForeignKey
ALTER TABLE "restaurant_staff" ADD CONSTRAINT "restaurant_staff_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_staff" ADD CONSTRAINT "restaurant_staff_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_staff" ADD CONSTRAINT "restaurant_staff_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_time_codes" ADD CONSTRAINT "one_time_codes_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one_time_codes" ADD CONSTRAINT "one_time_codes_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- Emails are compared in lower case (SPEC-0001, FR3), but the unique index is not
-- case-insensitive: storing them only in lower case makes it mean what it should, as for
-- domains.hostname.
ALTER TABLE "identities"
  ADD CONSTRAINT "identities_email_lowercase" CHECK ("email" = lower("email"));

-- restaurant_staff is restaurant-owned (ADR-0010): a row is seen only with both its
-- partner and its restaurant in context. Fail closed, as in the first migration: an unset
-- or empty setting matches no row. With no WITH CHECK, the same rule applies to the rows
-- a write leaves behind.
ALTER TABLE "restaurant_staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "restaurant_staff" FORCE ROW LEVEL SECURITY;
CREATE POLICY "restaurant_staff_own_partner_and_restaurant" ON "restaurant_staff"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- identities and one_time_codes are platform-level (ADR-0017): no policy, because they
-- are read before anything is known about where the person belongs. Only the auth module
-- touches them.

-- The API's role gets only what it needs (ADR-0008). Sign-up only creates rows; Prisma
-- reads back what it inserted, so it needs SELECT too. Marking a code used (UPDATE) comes
-- with ML-0007.
GRANT SELECT, INSERT ON "identities", "restaurant_staff", "one_time_codes" TO "menulabs_app";
