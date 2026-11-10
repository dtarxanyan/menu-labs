-- A change to a company's partner, or to a restaurant's company, is refused instead of
-- carried into the rows that point at them: a restaurant never moves to another partner
-- (ADR-0010), and the database must not do it silently (ML-0011 review). Prisma's default
-- was ON UPDATE CASCADE.

-- DropForeignKey
ALTER TABLE "restaurants" DROP CONSTRAINT "restaurants_company_id_partner_id_fkey";

-- DropForeignKey
ALTER TABLE "role_assignments" DROP CONSTRAINT "role_assignments_company_id_partner_id_fkey";

-- DropForeignKey
ALTER TABLE "role_assignments" DROP CONSTRAINT "role_assignments_restaurant_id_company_id_fkey";

-- AddForeignKey
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_company_id_partner_id_fkey" FOREIGN KEY ("company_id", "partner_id") REFERENCES "companies"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_company_id_partner_id_fkey" FOREIGN KEY ("company_id", "partner_id") REFERENCES "companies"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "role_assignments" ADD CONSTRAINT "role_assignments_restaurant_id_company_id_fkey" FOREIGN KEY ("restaurant_id", "company_id") REFERENCES "restaurants"("id", "company_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

