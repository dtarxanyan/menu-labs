-- CreateEnum
CREATE TYPE "component_variants_kind" AS ENUM ('menuList', 'header', 'dishList', 'dish', 'image');

-- CreateEnum
CREATE TYPE "component_variants_variant" AS ENUM ('standard');

-- CreateTable
CREATE TABLE "component_variants" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "kind" "component_variants_kind" NOT NULL,
    "variant" "component_variants_variant" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "component_variants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "component_variants_restaurant_id_partner_id_idx" ON "component_variants"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "component_variants_restaurant_id_kind_key" ON "component_variants"("restaurant_id", "kind");

-- AddForeignKey
ALTER TABLE "component_variants" ADD CONSTRAINT "component_variants_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- component_variants is restaurant-owned (ADR-0010): a row is seen only with both its
-- partner and its restaurant in context. Fail closed, as in the first migration: an unset
-- or empty setting matches no row.
ALTER TABLE "component_variants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "component_variants" FORCE ROW LEVEL SECURITY;
CREATE POLICY "component_variants_own_partner_and_restaurant" ON "component_variants"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role only reads it: nothing chooses a variant yet (SPEC-0002, FR29). The story
-- that builds choosing grants what it needs (ADR-0008).
GRANT SELECT ON "component_variants" TO "menulabs_app";
