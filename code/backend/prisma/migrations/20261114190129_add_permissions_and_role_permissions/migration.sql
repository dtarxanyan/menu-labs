-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "permissions_name_key" ON "permissions"("name");

-- CreateIndex
CREATE INDEX "role_permissions_permission_id_idx" ON "role_permissions"("permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_role_id_permission_id_key" ON "role_permissions"("role_id", "permission_id");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- The permissions, one per role for now (ADR-0022). Here and not in the seed: every
-- closed route checks them, and the seed never runs on AWS. Finer ones come by a later
-- migration, and the policies change with them.
INSERT INTO "permissions" ("name") VALUES
  ('has_full_owner_access'),
  ('has_full_admin_access'),
  ('has_full_cook_access'),
  ('has_full_accountant_access');

-- Each role its one, joined by name: ids are generated, names are the keys.
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT "roles"."id", "permissions"."id"
FROM (VALUES
  ('owner', 'has_full_owner_access'),
  ('admin', 'has_full_admin_access'),
  ('cook', 'has_full_cook_access'),
  ('accountant', 'has_full_accountant_access')
) AS "role_permission" ("role_name", "permission_name")
JOIN "roles" ON "roles"."name" = "role_permission"."role_name"
JOIN "permissions" ON "permissions"."name" = "role_permission"."permission_name";

-- permissions and role_permissions are platform-level, as roles: no policy, because they
-- belong to no partner. Their rows come with the migrations, so the API's role may only
-- read them.
GRANT SELECT ON "permissions", "role_permissions" TO "menulabs_app";
