-- CreateEnum
CREATE TYPE "language" AS ENUM ('hy', 'en', 'ru');

-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- Added empty, filled for the restaurants that exist, then required: no default stays in
-- the database, because a new restaurant's values are the application's rule
-- (SPEC-0002, FR1; ML-0015 planning).
ALTER TABLE "restaurants"
  ADD COLUMN "time_zone" TEXT,
  ADD COLUMN "currency" TEXT,
  ADD COLUMN "language" "language",
  ADD COLUMN "published" BOOLEAN;

-- What sign-up gives a new restaurant (SPEC-0002, FR1). Not published: a restaurant
-- shows itself when it is ready; the seed publishes Demo Restaurant.
UPDATE "restaurants"
SET "time_zone" = 'Asia/Yerevan',
    "currency" = 'AMD',
    "language" = 'hy',
    "published" = false;

ALTER TABLE "restaurants"
  ALTER COLUMN "time_zone" SET NOT NULL,
  ALTER COLUMN "currency" SET NOT NULL,
  ALTER COLUMN "language" SET NOT NULL,
  ALTER COLUMN "published" SET NOT NULL;

-- An ISO 4217 code: three capital letters (nest-dev.md, Migrations).
ALTER TABLE "restaurants"
  ADD CONSTRAINT "restaurants_currency_iso_4217" CHECK ("currency" ~ '^[A-Z]{3}$');

-- The API's role already has UPDATE on restaurants (the first migration); publishing
-- needs no new grant.
