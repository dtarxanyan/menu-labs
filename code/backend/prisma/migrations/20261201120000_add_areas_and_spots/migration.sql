-- CreateTable
CREATE TABLE "areas" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "name" TEXT NOT NULL,
    "menu_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spots" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
    "restaurant_id" UUID NOT NULL DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid,
    "number" INTEGER NOT NULL,
    "area_id" UUID,
    "menu_id" UUID,
    "code" TEXT NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "areas_restaurant_id_partner_id_idx" ON "areas"("restaurant_id", "partner_id");

-- CreateIndex
CREATE INDEX "areas_menu_id_restaurant_id_idx" ON "areas"("menu_id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "areas_id_restaurant_id_key" ON "areas"("id", "restaurant_id");

-- CreateIndex
CREATE INDEX "spots_restaurant_id_partner_id_idx" ON "spots"("restaurant_id", "partner_id");

-- CreateIndex
CREATE INDEX "spots_area_id_restaurant_id_idx" ON "spots"("area_id", "restaurant_id");

-- CreateIndex
CREATE INDEX "spots_menu_id_restaurant_id_idx" ON "spots"("menu_id", "restaurant_id");

-- CreateIndex
CREATE UNIQUE INDEX "spots_restaurant_id_number_key" ON "spots"("restaurant_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "spots_restaurant_id_code_key" ON "spots"("restaurant_id", "code");

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "areas" ADD CONSTRAINT "areas_menu_id_restaurant_id_fkey" FOREIGN KEY ("menu_id", "restaurant_id") REFERENCES "menus"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "spots" ADD CONSTRAINT "spots_restaurant_id_partner_id_fkey" FOREIGN KEY ("restaurant_id", "partner_id") REFERENCES "restaurants"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "spots" ADD CONSTRAINT "spots_area_id_restaurant_id_fkey" FOREIGN KEY ("area_id", "restaurant_id") REFERENCES "areas"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "spots" ADD CONSTRAINT "spots_menu_id_restaurant_id_fkey" FOREIGN KEY ("menu_id", "restaurant_id") REFERENCES "menus"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- An area's name is unique within its restaurant whatever its letter case: "Garden" and
-- "garden" are one name (ML-0027 planning).
CREATE UNIQUE INDEX "areas_restaurant_id_lower_name_key" ON "areas"("restaurant_id", lower("name"));

-- A table's number starts at 1 (SPEC-0003, FR5). Its code is lower-case letters and
-- digits, at most 16: the program makes six of `23456789abcdefghjkmnpqrstuvwxyz`, and
-- Demo's are `demo01` … `demo10` (ML-0027 planning).
ALTER TABLE "spots" ADD CONSTRAINT "spots_number_from_one" CHECK ("number" >= 1);
ALTER TABLE "spots" ADD CONSTRAINT "spots_code_letters_and_digits" CHECK ("code" ~ '^[a-z0-9]{1,16}$');

-- areas and spots are restaurant-owned (ADR-0010): a row is seen only with both its
-- partner and its restaurant in context. Fail closed: an unset or empty setting matches
-- no row. With no WITH CHECK, the same rule applies to the rows a write leaves behind.
ALTER TABLE "areas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "areas" FORCE ROW LEVEL SECURITY;
CREATE POLICY "areas_own_partner_and_restaurant" ON "areas"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

ALTER TABLE "spots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "spots" FORCE ROW LEVEL SECURITY;
CREATE POLICY "spots_own_partner_and_restaurant" ON "spots"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND "restaurant_id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
  );

-- The API's role gets only what it needs (ADR-0008). An empty area is removed (FR3); a
-- table never is — deleting is soft, so its number and code stay taken (FR9).
GRANT SELECT, INSERT, UPDATE, DELETE ON "areas" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE ON "spots" TO "menulabs_app";
