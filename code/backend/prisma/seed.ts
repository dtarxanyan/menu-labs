import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

// What must exist before any address can resolve (ML-0003): the MenuLabs partner, its
// local domain, and Demo Restaurant, decided by the developer so the guest menu has a
// restaurant before sign-up exists. Partners are created by hand (ADR-0010), so this
// runs as the owner, never as the API's role.
const menuLabsHostname = 'menulabs.localhost';

/** Safe to run again: each row is looked up by a unique key before it is created. */
export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  // A partner has no unique column of its own; its domain is what identifies it.
  const menuLabsDomain = await prisma.domain.findUnique({
    where: { hostname: menuLabsHostname },
    select: { partnerId: true },
  });
  const menuLabsPartnerId =
    menuLabsDomain?.partnerId ??
    (
      await prisma.partner.create({
        data: {
          name: 'MenuLabs',
          domains: { create: { hostname: menuLabsHostname } },
        },
        select: { id: true },
      })
    ).id;

  await prisma.restaurant.upsert({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    update: {},
    create: {
      partnerId: menuLabsPartnerId,
      name: 'Demo Restaurant',
      slug: 'demo',
    },
  });
}

// Run by `prisma db seed`; imported by the tests, which call seedDatabase themselves.
if (require.main === module) {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    }),
  });
  seedDatabase(prisma)
    .finally(() => prisma.$disconnect())
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
