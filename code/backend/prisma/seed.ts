import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/password';
import { PrismaClient } from '../src/generated/prisma/client.js';

// What must exist before any address can resolve (ML-0003): the MenuLabs partner, its
// local domain, and Demo Restaurant in a company of its own, decided by the developer so
// the guest menu has a restaurant before sign-up exists. Partners are created by hand
// (ADR-0010), so this runs as the owner, never as the API's role.
const menuLabsHostname = 'menulabs.localhost';

// Someone to sign in as on a developer's machine (ML-0011 planning). Known on purpose and
// local only: the seed never runs on AWS.
export const demoOwnerEmail = 'owner@demo.localhost';
export const demoOwnerPassword = 'demo-owner-password';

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

  // A company has no unique column of its own; Demo Restaurant is what identifies its
  // company, so both are created together, the company named after it (ADR-0018).
  const demoRestaurant = await prisma.restaurant.findUnique({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    select: { companyId: true },
  });
  const demoCompanyId =
    demoRestaurant?.companyId ??
    (
      await prisma.company.create({
        data: {
          partnerId: menuLabsPartnerId,
          name: 'Demo Restaurant',
          // The restaurant takes its partner from the company, through their link.
          restaurants: {
            create: {
              name: 'Demo Restaurant',
              slug: 'demo',
              timeZone: 'Asia/Yerevan',
              currency: 'AMD',
              language: 'hy',
              published: true,
            },
          },
        },
        select: { id: true },
      })
    ).id;

  // Published on every run, not only when created: the migration that added the flag
  // left every restaurant unpublished, Demo included (SPEC-0002, FR1).
  await prisma.restaurant.update({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    data: { published: true },
  });

  await seedDemoMainMenu(prisma, menuLabsPartnerId);
  await seedDemoOwner(prisma, menuLabsPartnerId, demoCompanyId);
}

/**
 * Demo's "Main menu", as sign-up gives every restaurant (SPEC-0002, FR2). The migration
 * gives it to a Demo that already exists; a fresh database gets Demo only here, after the
 * migrations.
 */
async function seedDemoMainMenu(
  prisma: PrismaClient,
  menuLabsPartnerId: string,
): Promise<void> {
  const demo = await prisma.restaurant.findUniqueOrThrow({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    select: { id: true },
  });
  const mainMenu = await prisma.menu.findUnique({
    where: { restaurantId_slug: { restaurantId: demo.id, slug: 'main' } },
    select: { id: true },
  });
  if (mainMenu) {
    return;
  }
  await prisma.menu.create({
    data: {
      partnerId: menuLabsPartnerId,
      restaurantId: demo.id,
      slug: 'main',
      published: false,
      sortOrder: 1,
      translations: {
        create: [
          {
            partnerId: menuLabsPartnerId,
            language: 'hy',
            name: 'Հիմնական մենյու',
          },
          { partnerId: menuLabsPartnerId, language: 'en', name: 'Main menu' },
          {
            partnerId: menuLabsPartnerId,
            language: 'ru',
            name: 'Основное меню',
          },
        ],
      },
    },
  });
}

/** Demo's Owner, at company level — the same as sign-up makes (ADR-0018). */
async function seedDemoOwner(
  prisma: PrismaClient,
  partnerId: string,
  companyId: string,
): Promise<void> {
  const identityId =
    (
      await prisma.identity.findUnique({
        where: { email: demoOwnerEmail },
        select: { id: true },
      })
    )?.id ??
    (
      await prisma.identity.create({
        data: {
          email: demoOwnerEmail,
          passwordHash: await hashPassword(demoOwnerPassword),
        },
        select: { id: true },
      })
    ).id;
  // The migrations create the roles; the seed only uses them.
  const { id: ownerRoleId } = await prisma.role.findUniqueOrThrow({
    where: { name: 'owner' },
    select: { id: true },
  });
  // An empty restaurant cannot be part of a unique lookup in Prisma, so it is looked for
  // first; the database's unique rule refuses a repeat anyway.
  const ownerAssignment = await prisma.roleAssignment.findFirst({
    where: { identityId, companyId, restaurantId: null, roleId: ownerRoleId },
    select: { id: true },
  });
  if (!ownerAssignment) {
    await prisma.roleAssignment.create({
      data: {
        partnerId,
        companyId,
        restaurantId: null,
        identityId,
        roleId: ownerRoleId,
      },
    });
  }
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
