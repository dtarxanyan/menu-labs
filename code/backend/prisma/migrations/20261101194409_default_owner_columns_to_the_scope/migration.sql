-- AlterTable
ALTER TABLE "restaurant_staff" ALTER COLUMN "partner_id" SET DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid,
ALTER COLUMN "restaurant_id" SET DEFAULT (NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid;

-- AlterTable
ALTER TABLE "restaurants" ALTER COLUMN "partner_id" SET DEFAULT (NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid;
