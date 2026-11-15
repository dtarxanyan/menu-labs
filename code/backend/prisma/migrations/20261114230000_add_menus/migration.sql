-- CreateTable
CREATE TABLE "menus" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "slug" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL,
    "position" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_translations" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "menu_id" UUID NOT NULL,
    "language" "language" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_translations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_history" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "action_name" TEXT NOT NULL,
    "identity_id" UUID NOT NULL,
    "records_before" JSONB NOT NULL,
    "records_after" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "menus_restaurant_id_partner_id_idx" ON "menus"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "menus_restaurant_id_slug_key" ON "menus"("restaurant_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "menus_id_restaurant_id_key" ON "menus"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "menu_translations_menu_id_restaurant_id_idx" ON "menu_translations"("menu_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "menu_translations_restaurant_id_partner_id_idx" ON "menu_translations"("restaurant_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "menu_translations_menu_id_language_key" ON "menu_translations"("menu_id", "language");

-- CreateIndex
CREATE INDEX "menu_history_restaurant_id_partner_id_idx" ON "menu_history"("restaurant_id", "partner_id");

-- CreateIndex
CREATE INDEX "menu_history_identity_id_idx" ON "menu_history"("identity_id");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_id_partner_id_key" ON "restaurants"("id", "partner_id");

-- AddForeignKey
ALTER TABLE "menus" ADD CONSTRAINT "menus_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_translations" ADD CONSTRAINT "menu_translations_menu_id_restaurant_id_fkey" FOREIGN KEY ("menu_id", "restaurant_id") REFERENCES "menus"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_translations" ADD CONSTRAINT "menu_translations_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_history" ADD CONSTRAINT "menu_history_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "menu_history" ADD CONSTRAINT "menu_history_identity_id_fkey" FOREIGN KEY ("identity_id") REFERENCES "identities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- 1 is the first menu (nest-dev.md, Migrations — order among siblings).
ALTER TABLE "menus" ADD CONSTRAINT "menus_position_from_one" CHECK ("position" >= 1);

-- menus, menu_translations and menu_history are restaurant-owned (ADR-0010): a row is
-- seen only with both its partner and its restaurant in context. Fail closed, as in the
-- first migration: an unset or empty setting matches no row. With no WITH CHECK, the same
-- rule applies to the rows a write leaves behind.
ALTER TABLE "menus" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "menus" FORCE ROW LEVEL SECURITY;
CREATE POLICY "menus_own_partner_and_restaurant" ON "menus"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "menu_translations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "menu_translations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "menu_translations_own_partner_and_restaurant" ON "menu_translations"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "menu_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "menu_history" FORCE ROW LEVEL SECURITY;
CREATE POLICY "menu_history_own_partner_and_restaurant" ON "menu_history"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role gets only what it needs (ADR-0008). A menu is never removed — deleting
-- is soft; a translation is, when a language is taken away; the history is only added to.
GRANT SELECT, INSERT, UPDATE ON "menus" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "menu_translations" TO "menulabs_app";
GRANT SELECT, INSERT ON "menu_history" TO "menulabs_app";

-- Every restaurant that exists gets what sign-up gives a new one: "Main menu" at `main`,
-- first, not published, named in the three languages (SPEC-0002, FR2). No history row:
-- no person made it.
INSERT INTO "menus" ("partner_id", "restaurant_id", "slug", "published", "position")
SELECT "partner_id", "id", 'main', false, 1 FROM "restaurants";

INSERT INTO "menu_translations" ("partner_id", "restaurant_id", "menu_id", "language", "name")
SELECT "menus"."partner_id", "menus"."restaurant_id", "menus"."id", "main_menu_name"."language", "main_menu_name"."name"
FROM "menus"
CROSS JOIN (VALUES
  ('hy'::"language", 'Հիմնական մենյու'),
  ('en'::"language", 'Main menu'),
  ('ru'::"language", 'Основное меню')
) AS "main_menu_name" ("language", "name")
WHERE "menus"."slug" = 'main';
