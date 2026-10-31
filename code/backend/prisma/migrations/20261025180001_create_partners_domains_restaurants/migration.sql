-- CreateTable
CREATE TABLE "partners" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "partners_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "domains" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL,
    "hostname" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurants" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "partner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "domains_hostname_key" ON "domains"("hostname");

-- CreateIndex
CREATE INDEX "domains_partner_id_idx" ON "domains"("partner_id");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_partner_id_slug_key" ON "restaurants"("partner_id", "slug");

-- AddForeignKey
ALTER TABLE "domains" ADD CONSTRAINT "domains_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_partner_id_fkey" FOREIGN KEY ("partner_id") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written: what schema.prisma cannot express (nest-dev.md, Migrations).
-- ---------------------------------------------------------------------------

-- Row-Level Security, the database backstop under the app's scoping (ADR-0008). FORCE
-- applies it to the table owner too. Both settings are read with missing_ok and NULLIF,
-- so an unset or empty setting matches no row instead of raising an error: fail closed.

-- partners — a request sees only its own partner.
ALTER TABLE "partners" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "partners" FORCE ROW LEVEL SECURITY;
CREATE POLICY "partners_own_partner" ON "partners"
  USING ("id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid);

-- restaurants — self-scoping (ADR-0010): the partner's whole list when no restaurant is in
-- context, only the restaurant's own row when one is. With no WITH CHECK, the same rule
-- applies to the rows a write leaves behind.
ALTER TABLE "restaurants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "restaurants" FORCE ROW LEVEL SECURITY;
CREATE POLICY "restaurants_own_partner_and_restaurant" ON "restaurants"
  USING (
    "partner_id" = NULLIF(current_setting('app.current_partner_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.current_restaurant_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.current_restaurant_id', true), '')::uuid
    )
  );

-- domains is platform-level (ADR-0012): no policy, because it is read before any partner
-- is known. That is why the API's role may only read it.

-- The API's role gets only what it needs (ADR-0008). Partners and domains are created by
-- hand, so it may only read them.
GRANT USAGE ON SCHEMA public TO "menulabs_app";
GRANT SELECT ON "partners", "domains" TO "menulabs_app";
GRANT SELECT, INSERT, UPDATE, DELETE ON "restaurants" TO "menulabs_app";
