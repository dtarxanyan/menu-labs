-- ---------------------------------------------------------------------------
-- Hand-written: Prisma would drop the column and add a new one, losing every value.
-- ---------------------------------------------------------------------------

-- A menu's place in order is its sort order; "position" is the kitchen station of the
-- glossary (ML-0022). Renamed in place, so every menu keeps its place.
ALTER TABLE "menus" RENAME COLUMN "position" TO "sort_order";

ALTER TABLE "menus"
  RENAME CONSTRAINT "menus_position_from_one" TO "menus_sort_order_from_one";
