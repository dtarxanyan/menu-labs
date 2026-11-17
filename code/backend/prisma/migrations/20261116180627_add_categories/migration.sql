-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "shown" BOOLEAN NOT NULL,
    "window_starts_at" TIME(0),
    "window_ends_at" TIME(0),
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "category_translations" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "category_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_categories" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "menu_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "shown" BOOLEAN NOT NULL,
    "window_starts_at" TIME(0),
    "window_ends_at" TIME(0),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "categories_restaurant_id_partner_id_idx" ON "categories"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_restaurant_id_key" ON "categories"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "category_translations_category_id_restaurant_id_idx" ON "category_translations"("category_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "category_translations_restaurant_id_partner_id_idx" ON "category_translations"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "category_translations_category_id_language_key" ON "category_translations"("category_id", "language");

-- CreateIndex
CREATE INDEX "menu_categories_menu_id_restaurant_id_idx" ON "menu_categories"("menu_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "menu_categories_category_id_restaurant_id_idx" ON "menu_categories"("category_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "menu_categories_restaurant_id_partner_id_idx" ON "menu_categories"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "menu_categories_menu_id_category_id_key" ON "menu_categories"("menu_id", "category_id");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_category_id_restaurant_id_fkey" FOREIGN KEY ("category_id", "restaurant_id") REFERENCES "categories"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_menu_id_restaurant_id_fkey" FOREIGN KEY ("menu_id", "restaurant_id") REFERENCES "menus"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_category_id_restaurant_id_fkey" FOREIGN KEY ("category_id", "restaurant_id") REFERENCES "categories"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- A time window is both ends or neither, and a start equal to its end is refused
-- (SPEC-0002, FR11). Comparing two NULLs gives NULL, which a CHECK lets through.
ALTER TABLE "categories" ADD CONSTRAINT "categories_time_window_both_ends"
  CHECK (("window_starts_at" IS NULL) = ("window_ends_at" IS NULL));
ALTER TABLE "categories" ADD CONSTRAINT "categories_time_window_not_empty"
  CHECK ("window_starts_at" <> "window_ends_at");
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_time_window_both_ends"
  CHECK (("window_starts_at" IS NULL) = ("window_ends_at" IS NULL));
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_time_window_not_empty"
  CHECK ("window_starts_at" <> "window_ends_at");

-- 1 is the first category of a menu (nest-dev.md, Order among siblings).
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_sort_order_from_one" CHECK ("sort_order" >= 1);

-- categories, category_translations and menu_categories are restaurant-owned (ADR-0010):
-- a row is seen only with both its partner and its restaurant in context. Fail closed,
-- as in the first migration: an unset or empty setting matches no row. With no WITH
-- CHECK, the same rule applies to the rows a write leaves behind.
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "categories_own_partner_and_restaurant" ON "categories"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "category_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "category_translations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "category_translations_own_partner_and_restaurant" ON "category_translations"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "menu_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "menu_categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY "menu_categories_own_partner_and_restaurant" ON "menu_categories"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role gets only what it needs (ADR-0008). A category is never removed —
-- deleting is soft; a translation is, when a language is taken away; a place is, when the
-- category is taken out of a menu.
GRANT SELECT, INSERT, UPDATE ON "categories" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "category_translations" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "menu_categories" TO "menulabs_app";
