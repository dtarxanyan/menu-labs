-- AlterTable
ALTER TABLE "guests" ADD COLUMN     "current_spot_id" UUID;

-- CreateIndex
CREATE INDEX "guests_current_spot_id_partner_id_idx" ON "guests"("current_spot_id", "partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "spots_id_partner_id_key" ON "spots"("id", "partner_id");

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_current_spot_id_partner_id_fkey" FOREIGN KEY ("current_spot_id", "partner_id") REFERENCES "spots"("id", "partner_id") ON DELETE RESTRICT ON UPDATE RESTRICT;



-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- A scan makes a guest, and moves their current table (SPEC-0003, FR17); deleting a
-- table clears it (FR9). A guest is never removed by the API.
GRANT INSERT, UPDATE ON "guests" TO "menulabs_app";
