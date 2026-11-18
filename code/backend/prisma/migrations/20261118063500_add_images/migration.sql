-- CreateEnum
CREATE TYPE "images_status" AS ENUM ('pending', 'ready');

-- CreateEnum
CREATE TYPE "image_proportions_kind" AS ENUM ('dish', 'category');

-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "image_id" UUID;

-- AlterTable
ALTER TABLE "dishes" ADD COLUMN     "image_id" UUID;

-- CreateTable
CREATE TABLE "images" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "file_id" TEXT NOT NULL,
    "status" "images_status" NOT NULL,
    "identity_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "image_proportions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "kind" "image_proportions_kind" NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "image_proportions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "images_file_id_key" ON "images"("file_id");

-- CreateIndex
CREATE INDEX "images_restaurant_id_partner_id_idx" ON "images"("restaurant_id", "partner_id");

-- CreateIndex
CREATE INDEX "images_identity_id_idx" ON "images"("identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "images_id_restaurant_id_key" ON "images"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "image_proportions_restaurant_id_partner_id_idx" ON "image_proportions"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "image_proportions_restaurant_id_kind_key" ON "image_proportions"("restaurant_id", "kind");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_image_id_restaurant_id_fkey" FOREIGN KEY ("image_id", "restaurant_id") REFERENCES "images"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_image_id_restaurant_id_fkey" FOREIGN KEY ("image_id", "restaurant_id") REFERENCES "images"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "image_proportions" ADD CONSTRAINT "image_proportions_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- A proportion is two whole numbers above 0: 4 and 3 for 4:3 (ML-0017 planning).
ALTER TABLE "image_proportions" ADD CONSTRAINT "image_proportions_width_and_height_above_zero"
  CHECK ("width" > 0 AND "height" > 0);

-- images and image_proportions are restaurant-owned (ADR-0010): a row is seen only with
-- both its partner and its restaurant in context. Fail closed, as in the first migration:
-- an unset or empty setting matches no row.
ALTER TABLE "images" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "images" FORCE ROW LEVEL SECURITY;
CREATE POLICY "images_own_partner_and_restaurant" ON "images"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "image_proportions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "image_proportions" FORCE ROW LEVEL SECURITY;
CREATE POLICY "image_proportions_own_partner_and_restaurant" ON "image_proportions"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role gets only what it needs (ADR-0008). An image row is not deleted yet —
-- removing the uploads never confirmed is ML-0025's, which grants it. Nothing chooses a
-- proportion yet: the admin will.
GRANT SELECT, INSERT, UPDATE ON "images" TO "menulabs_app";
GRANT SELECT ON "image_proportions" TO "menulabs_app";
