-- Companies between partners and restaurants, and one table of role assignments in place
-- of restaurant staff (ADR-0018). One migration although it breaks the ML-0006 code: a
-- one-off exception to "expand, then contract", since nothing is deployed (ML-0011
-- planning).

-- DropForeignKey
ALTER TABLE "restaurant_staff" DROP CONSTRAINT "restaurant_staff_identity_id_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_staff" DROP CONSTRAINT "restaurant_staff_partner_id_fkey";

-- DropForeignKey
ALTER TABLE "restaurant_staff" DROP CONSTRAINT "restaurant_staff_restaurant_id_fkey";

-- DropTable — with its rows: the only real data is the seed's (ML-0011 planning).
DROP TABLE "restaurant_staff";

-- DropEnum
DROP TYPE "restaurant_staff_role";

-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "companies_partner_id_idx" ON "companies"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "companies_id_partner_id_key" ON "companies"("id", "partner_id");

-- AddForeignKey
ALTER TABLE "companies" ADD CONSTRAINT "companies_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written: a company for every restaurant that exists already, named after it
-- (SPEC-0001, FR5), before company_id becomes required. The column that matches each
-- new company to its restaurant lives only for this migration.
-- ---------------------------------------------------------------------------
ALTER TABLE "restaurants" ADD COLUMN "company_id" UUID;
ALTER TABLE "companies" ADD COLUMN "source_restaurant_id" UUID;

INSERT INTO "companies" ("partner_id", "name", "source_restaurant_id")
SELECT "partner_id", "name", "id" FROM "restaurants";

UPDATE "restaurants"
SET "company_id" = "companies"."id"
FROM "companies"
WHERE "companies"."source_restaurant_id" = "restaurants"."id";

ALTER TABLE "companies" DROP COLUMN "source_restaurant_id";
ALTER TABLE "restaurants" ALTER COLUMN "company_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "restaurants_company_id_partner_id_idx" ON "restaurants"("company_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_id_company_id_key" ON "restaurants"("id", "company_id");

-- AddForeignKey — through the partner too, so a restaurant cannot belong to another
-- partner's company (ML-0011 planning).
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_company_id_partner_id_fkey" FOREIGN KEY ("company_id", "partner_id") REFERENCES "companies"("id", "partner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateTable
CREATE TABLE "role_assignments" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "company_id" UUID NOT NULL,
    "restaurant_id" UUID,
    "identity_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "role_assignments_company_id_partner_id_idx" ON "role_assignments"("company_id", "partner_id");

-- CreateIndex
CREATE INDEX "role_assignments_restaurant_id_company_id_idx" ON "role_assignments"("restaurant_id", "company_id");

-- CreateIndex
CREATE INDEX "role_assignments_role_id_idx" ON "role_assignments"("role_id");

-- CreateIndex — hand-edited: NULLS NOT DISTINCT, so an exact repeat at company level
-- (an empty restaurant) is refused too. schema.prisma cannot say it (ML-0011 planning).
CREATE UNIQUE INDEX "role_assignments_identity_id_company_id_restaurant_id_role__key" ON "role_assignments"("identity_id", "company_id", "restaurant_id", "role_id") NULLS NOT DISTINCT;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey — through the partner, so the company is the assignment's partner's.
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_company_id_partner_id_fkey" FOREIGN KEY ("company_id", "partner_id") REFERENCES "companies"("id", "partner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey — through the company, so the restaurant is one of the company's.
-- Postgres skips it when restaurant_id is empty: a company-level row.
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_restaurant_id_company_id_fkey" FOREIGN KEY ("restaurant_id", "company_id") REFERENCES "restaurants"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- The roles, global to the platform (ADR-0018). Here and not in the seed: sign-up cannot
-- work without `owner`, and the seed never runs on AWS.
INSERT INTO "roles" ("name") VALUES ('owner'), ('admin'), ('cook'), ('accountant');

-- companies is partner-owned: a request sees only its own partner's. Fail closed, as in
-- the first migration. With no WITH CHECK, the same rule applies to the rows a write
-- leaves behind.
ALTER TABLE "companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "companies" FORCE ROW LEVEL SECURITY;
CREATE POLICY "companies_own_partner" ON "companies"
  USING ("partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid);

-- role_assignments is partner-owned, narrowed by the restaurant (ADR-0018): every row of
-- the partner when no restaurant is in context; with one, only company-level rows (an
-- empty restaurant) and that restaurant's own. Which company is the application's check.
-- With no WITH CHECK, a write at a restaurant's address can leave only such rows behind.
ALTER TABLE "role_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "role_assignments_own_partner_narrowed_by_restaurant" ON "role_assignments"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_restaurant_id', true), '') IS NULL
      OR "restaurant_id" IS NULL
      OR "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
    )
  );

-- roles is platform-level: no policy, because roles belong to no partner. Its rows come
-- with the migrations, so the API's role may only read it.

-- The API's role gets only what it needs (ADR-0008): sign-up creates companies and
-- assignments; nothing updates or deletes them yet. Prisma reads back what it inserted,
-- so it needs SELECT too.
GRANT SELECT, INSERT ON "companies", "role_assignments" TO "menulabs_app";
GRANT SELECT ON "roles" TO "menulabs_app";
