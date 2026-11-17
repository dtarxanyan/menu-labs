-- CreateTable
CREATE TABLE "dishes" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "price" INTEGER NOT NULL,
    "shown" BOOLEAN NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dishes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_translations" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "dish_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dish_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_categories" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "dish_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dish_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dishes_restaurant_id_partner_id_idx" ON "dishes"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "dishes_id_restaurant_id_key" ON "dishes"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "dish_translations_dish_id_restaurant_id_idx" ON "dish_translations"("dish_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "dish_translations_restaurant_id_partner_id_idx" ON "dish_translations"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "dish_translations_dish_id_language_key" ON "dish_translations"("dish_id", "language");

-- CreateIndex
CREATE INDEX "dish_categories_dish_id_restaurant_id_idx" ON "dish_categories"("dish_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "dish_categories_category_id_restaurant_id_idx" ON "dish_categories"("category_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "dish_categories_restaurant_id_partner_id_idx" ON "dish_categories"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "dish_categories_dish_id_category_id_key" ON "dish_categories"("dish_id", "category_id");

-- AddForeignKey
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dish_translations" ADD CONSTRAINT "dish_translations_dish_id_restaurant_id_fkey" FOREIGN KEY ("dish_id", "restaurant_id") REFERENCES "dishes"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dish_translations" ADD CONSTRAINT "dish_translations_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dish_categories" ADD CONSTRAINT "dish_categories_dish_id_restaurant_id_fkey" FOREIGN KEY ("dish_id", "restaurant_id") REFERENCES "dishes"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dish_categories" ADD CONSTRAINT "dish_categories_category_id_restaurant_id_fkey" FOREIGN KEY ("category_id", "restaurant_id") REFERENCES "categories"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dish_categories" ADD CONSTRAINT "dish_categories_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- A price is a whole number from 0 to 10 000 000, in the restaurant's currency
-- (SPEC-0002, FR7).
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_price_in_range"
  CHECK ("price" BETWEEN 0 AND 10000000);

-- 1 is the first dish of a category (nest-dev.md, Order among siblings).
ALTER TABLE "dish_categories" ADD CONSTRAINT "dish_categories_sort_order_from_one" CHECK ("sort_order" >= 1);

-- dishes, dish_translations and dish_categories are restaurant-owned (ADR-0010): a row is
-- seen only with both its partner and its restaurant in context. Fail closed, as in the
-- first migration: an unset or empty setting matches no row. With no WITH CHECK, the same
-- rule applies to the rows a write leaves behind.
ALTER TABLE "dishes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dishes" FORCE ROW LEVEL SECURITY;
CREATE POLICY "dishes_own_partner_and_restaurant" ON "dishes"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "dish_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dish_translations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "dish_translations_own_partner_and_restaurant" ON "dish_translations"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "dish_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dish_categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "dish_categories_own_partner_and_restaurant" ON "dish_categories"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role gets only what it needs (ADR-0008). A dish is never removed — deleting
-- is soft; a translation is, when a language is taken away; a place is, when the dish is
-- taken out of a category.
GRANT SELECT, INSERT, UPDATE ON "dishes" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "dish_translations" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "dish_categories" TO "menulabs_app";
