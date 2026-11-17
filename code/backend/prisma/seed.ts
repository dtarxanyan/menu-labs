import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/password';
import { timeWindowColumns } from '../src/common/time-of-day';
import type { Language } from '../src/generated/prisma/client.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  demoCategories,
  demoDishes,
  demoMenus,
  type DemoNames,
} from './demo-menus';

// What must exist before any address can resolve (ML-0003): the MenuLabs partner, its
// local domain, and Demo Restaurant in a company of its own, decided by the developer so
// the guest menu has a restaurant before sign-up exists. Partners are created by hand
// (ADR-0010), so this runs as the owner, never as the API's role.
const menuLabsHostname = 'menulabs.localhost';

// Time for the transaction that writes Demo's menus anew: a few dozen inserts, more than
// the default five seconds on a slow machine.
const demoMenusTransactionTimeoutMilliseconds = 30_000;

// Someone to sign in as on a developer's machine (ML-0011 planning). Known on purpose and
// local only: the seed never runs on AWS.
export const demoOwnerEmail = 'owner@demo.localhost';
export const demoOwnerPassword = 'demo-owner-password';

/**
 * Safe to run again: each row is looked up by a unique key before it is created — except
 * Demo's menus, which are written anew on every run (below).
 */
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

  await seedDemoMenus(prisma, menuLabsPartnerId);
  await seedDemoOwner(prisma, menuLabsPartnerId, demoCompanyId);
}

/** One translation row per language filled in. */
function translationsOf(names: DemoNames) {
  return (Object.entries(names) as [Language, string][]).map(
    ([language, name]) => ({ language, name }),
  );
}

/**
 * Demo's menus, written anew on every run: everything of Demo's menu — what was edited or
 * added by hand included — is removed, and the menus of `demo-menus.ts` are written, with
 * their fixed ids (developer's decision, ML-0016). Demo is for showing; the rest of the
 * database is left alone. One transaction, so a failed run leaves Demo as it was.
 */
async function seedDemoMenus(
  prisma: PrismaClient,
  menuLabsPartnerId: string,
): Promise<void> {
  const demo = await prisma.restaurant.findUniqueOrThrow({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    select: { id: true },
  });
  const ownedByDemo = { partnerId: menuLabsPartnerId, restaurantId: demo.id };
  const ofDemo = { where: { restaurantId: demo.id } };

  await prisma.$transaction(
    async (transaction) => {
      // Rows that point at others first.
      await transaction.menuHistory.deleteMany(ofDemo);
      await transaction.componentVariant.deleteMany(ofDemo);
      await transaction.dishCategory.deleteMany(ofDemo);
      await transaction.dishTranslation.deleteMany(ofDemo);
      await transaction.dish.deleteMany(ofDemo);
      await transaction.menuCategory.deleteMany(ofDemo);
      await transaction.categoryTranslation.deleteMany(ofDemo);
      await transaction.category.deleteMany(ofDemo);
      await transaction.menuTranslation.deleteMany(ofDemo);
      await transaction.menu.deleteMany(ofDemo);

      await transaction.menu.createMany({
        data: demoMenus.map((menu, index) => ({
          ...ownedByDemo,
          id: menu.id,
          slug: menu.slug,
          published: true,
          sortOrder: index + 1,
        })),
      });
      await transaction.menuTranslation.createMany({
        data: demoMenus.flatMap((menu) =>
          translationsOf(menu.names).map((translation) => ({
            ...ownedByDemo,
            menuId: menu.id,
            ...translation,
          })),
        ),
      });
      await transaction.category.createMany({
        data: demoCategories.map((category) => ({
          ...ownedByDemo,
          id: category.id,
          shown: category.shown ?? true,
          ...timeWindowColumns(category.timeWindow ?? null),
        })),
      });
      await transaction.categoryTranslation.createMany({
        data: demoCategories.flatMap((category) =>
          translationsOf(category.names).map((translation) => ({
            ...ownedByDemo,
            categoryId: category.id,
            ...translation,
          })),
        ),
      });
      await transaction.menuCategory.createMany({
        data: demoMenus.flatMap((menu) =>
          menu.places.map((place, index) => ({
            ...ownedByDemo,
            menuId: menu.id,
            categoryId: place.categoryId,
            sortOrder: index + 1,
            shown: place.shown ?? true,
            ...timeWindowColumns(place.timeWindow ?? null),
          })),
        ),
      });
      const deletedAt = new Date();
      await transaction.dish.createMany({
        data: demoDishes.map((dish) => ({
          ...ownedByDemo,
          id: dish.id,
          price: dish.price,
          shown: dish.shown ?? true,
          deletedAt: dish.deleted ? deletedAt : null,
        })),
      });
      await transaction.dishTranslation.createMany({
        data: demoDishes.flatMap((dish) =>
          translationsOf(dish.names).map((translation) => ({
            ...ownedByDemo,
            dishId: dish.id,
            ...translation,
          })),
        ),
      });
      await transaction.dishCategory.createMany({
        data: demoCategories.flatMap((category) =>
          demoDishes
            .filter((dish) => dish.categoryIds.includes(category.id))
            .map((dish, index) => ({
              ...ownedByDemo,
              categoryId: category.id,
              dishId: dish.id,
              sortOrder: index + 1,
            })),
        ),
      });
    },
    { timeout: demoMenusTransactionTimeoutMilliseconds },
  );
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
