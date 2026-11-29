-- One audience enum on identities and roles, and the guests table (ADR-0033; ML-0026
-- planning: "kind" and "group" are the API paths' audiences, ADR-0028). The rules that
-- cross tables are held by composite foreign keys, not triggers (nest-dev.md, Data
-- Access): a row pointing at an identity or a role carries the audience it expects.

-- CreateEnum
CREATE TYPE "audience" AS ENUM ('public', 'staff', 'client', 'partner');

-- DropForeignKey — replaced below by keys that carry the audience too.
ALTER TABLE "role_assignments" DROP CONSTRAINT "role_assignments_identity_id_fkey";

-- DropForeignKey
ALTER TABLE "role_assignments" DROP CONSTRAINT "role_assignments_role_id_fkey";

-- AlterTable — every existing identity is a staff one. The default stays, so a guest
-- written without an audience lands on `staff` and the check below refuses it.
ALTER TABLE "identities" ADD COLUMN     "audience" "audience" NOT NULL DEFAULT 'staff',
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "password_hash" DROP NOT NULL;

-- AlterTable — only staff hold assignments; the check below keeps both columns `staff`.
ALTER TABLE "role_assignments" ADD COLUMN     "identity_audience" "audience" NOT NULL DEFAULT 'staff',
ADD COLUMN     "role_audience" "audience" NOT NULL DEFAULT 'staff';

-- AlterTable — hand-edited: the four roles there are staff ones; then no default, so a
-- new role must name its audience.
ALTER TABLE "roles" ADD COLUMN     "audience" "audience" NOT NULL DEFAULT 'staff';
ALTER TABLE "roles" ALTER COLUMN "audience" DROP DEFAULT;

-- CreateTable
CREATE TABLE "guests" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "identity_id" UUID NOT NULL,
    "identity_audience" "audience" NOT NULL DEFAULT 'public',
    "secret_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guests_identity_id_key" ON "guests"("identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "guests_secret_hash_key" ON "guests"("secret_hash");

-- CreateIndex
CREATE INDEX "guests_partner_id_idx" ON "guests"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "identities_id_audience_key" ON "identities"("id", "audience");

-- CreateIndex
CREATE UNIQUE INDEX "roles_id_audience_key" ON "roles"("id", "audience");

-- AddForeignKey — with its audience, so the identity is a staff one, and an identity
-- something points at can never change its audience.
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_identity_id_identity_audience_fkey" FOREIGN KEY ("identity_id", "identity_audience") REFERENCES "identities"("id", "audience") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey — with its audience, so the role is a staff one.
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_role_id_role_audience_fkey" FOREIGN KEY ("role_id", "role_audience") REFERENCES "roles"("id", "audience") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey — with its audience, so a guest is always a `public` identity.
ALTER TABLE "guests" ADD CONSTRAINT "guests_identity_id_identity_audience_fkey" FOREIGN KEY ("identity_id", "identity_audience") REFERENCES "identities"("id", "audience") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- The guest role, global to the platform as the others (ADR-0033). Held by every guest
-- identity without a row in role_assignments, which needs a company a guest has none of.
INSERT INTO "roles" ("name", "audience") VALUES ('guest', 'public');

-- A staff identity signs in with an email and a password; a guest has neither, so
-- signing in by email never finds one. `client` and `partner` identities are refused
-- until their stories say what they hold (ML-0026 planning).
ALTER TABLE "identities" ADD CONSTRAINT "identities_sign_in_by_audience"
  CHECK (
    ("audience" = 'staff' AND "email" IS NOT NULL AND "password_hash" IS NOT NULL)
    OR ("audience" = 'public' AND "email" IS NULL AND "password_hash" IS NULL)
  );

-- Only staff hold role assignments: a guest's identity, and the guest role, never appear
-- in one (ADR-0033).
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_staff_only"
  CHECK ("identity_audience" = 'staff' AND "role_audience" = 'staff');

-- A guest is a public identity, never a staff one.
ALTER TABLE "guests" ADD CONSTRAINT "guests_public_identity_only"
  CHECK ("identity_audience" = 'public');

-- guests is partner-owned (ADR-0033): a request sees only its own partner's. Fail closed,
-- as in the first migration. With no WITH CHECK, the same rule applies to the rows a
-- write leaves behind.
ALTER TABLE "guests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "guests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "guests_own_partner" ON "guests"
  USING ("partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid);

-- The API's role only reads guests for now; the scan (ML-0028) grants what it writes.
-- It still has no UPDATE on identities, so it can change no identity's audience.
GRANT SELECT ON "guests" TO "menulabs_app";
