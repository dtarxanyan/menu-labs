import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/password';
import { timeWindowColumns } from '../src/common/time-of-day';
import type { Language } from '../src/generated/prisma/client.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  storageConfiguration,
  type DiskName,
} from '../src/storage/storage.config';
import type { StorageDisk } from '../src/storage/storage-disk';
import { StorageManager } from '../src/storage/storage-manager';
import {
  demoCategories,
  demoDishes,
  demoId,
  demoMenus,
  type DemoNames,
} from './demo-menus';
import { demoAreas, demoSpots } from './demo-spots';
import { seedSettings, type SeedSettings } from './seed-settings';

// What must exist before any address can resolve (ML-0003): the MenuLabs partner, its
// domain, and Demo Restaurant in a company of its own, decided by the developer so the
// guest menu has a restaurant before sign-up exists. Partners are created by hand
// (ADR-0010), so this runs as the owner, never as the API's role. The domain and Demo's
// owner come from settings (`seed-settings.ts`).

// Fixed, so a run with other settings changes these rows and never adds a second MenuLabs
// or a second owner of Demo (developer's decision, ML-0038). They are the ids `dev` was
// first seeded with, so it needed no reset.
const seededIds = {
  partner: '01a2c704-5db3-7e51-8bb3-3ba2914b6bfa',
  domain: '01a2c704-5dfc-7b9f-ade9-c80a6dda6acb',
  company: '01a2c704-5f6f-76e2-9642-1d6aee9b0cd4',
  restaurant: '01a2c704-5fb7-7915-9244-3f825fbbd7be',
  demoOwner: '01a2c704-61f2-7a51-b4d8-e261fb4963d4',
  demoOwnerAssignment: '01a2c704-62d0-7bec-a48c-d3291d60a410',
} as const;

// Time for the transaction that writes Demo's menus anew: a few dozen inserts, more than
// the default five seconds on a slow machine.
const demoMenusTransactionTimeoutMilliseconds = 30_000;

// Demo's photos, beside this file; their sources in SOURCES.md.
const demoPhotosFolder = join(__dirname, 'demo-photos');

// Demo's images take fixed ids after its menus' (`demo-menus.ts`), so a run gives each the
// same id again.
const firstDemoImageSerial = 301;

/**
 * Safe to run again: each row is written by its fixed id — except Demo's menus, which are
 * written anew on every run (below).
 */
export async function seedDatabase(
  prisma: PrismaClient,
  // The disks from the environment, as the API builds them — `fake` in the tests, which
  // read `.env.example`; a developer's own Cloudflare Images with their key.
  storage = new StorageManager(
    storageConfiguration((name) => process.env[name]),
  ),
): Promise<void> {
  // First, so a missing setting stops the seed before anything is written.
  const settings = seedSettings();

  await seedMenuLabsAndDemo(prisma, settings);
  await seedDemoMenus(prisma, imagesDiskOf(storage));
}

/**
 * MenuLabs on its domain, and Demo Restaurant in a company of its own, named after it, with
 * its Owner at company level — the same as sign-up makes (ADR-0018). One transaction, so a
 * setting the database refuses leaves nothing half-made.
 */
async function seedMenuLabsAndDemo(
  prisma: PrismaClient,
  { partnerDomain, demoOwnerEmail, demoOwnerPassword }: SeedSettings,
): Promise<void> {
  const ownedByMenuLabs = { partnerId: seededIds.partner };
  const passwordHash = await hashPassword(demoOwnerPassword);
  // The migrations create the roles; the seed only uses them.
  const { id: ownerRoleId } = await prisma.role.findUniqueOrThrow({
    where: { name: 'owner' },
    select: { id: true },
  });

  await prisma.$transaction([
    prisma.partner.upsert({
      where: { id: seededIds.partner },
      create: { id: seededIds.partner, name: 'MenuLabs' },
      update: {},
    }),
    prisma.domain.upsert({
      where: { id: seededIds.domain },
      create: {
        ...ownedByMenuLabs,
        id: seededIds.domain,
        hostname: partnerDomain,
      },
      update: { hostname: partnerDomain },
    }),
    prisma.company.upsert({
      where: { id: seededIds.company },
      create: {
        ...ownedByMenuLabs,
        id: seededIds.company,
        name: 'Demo Restaurant',
      },
      update: {},
    }),
    prisma.restaurant.upsert({
      where: { id: seededIds.restaurant },
      create: {
        ...ownedByMenuLabs,
        id: seededIds.restaurant,
        companyId: seededIds.company,
        name: 'Demo Restaurant',
        slug: 'demo',
        timeZone: 'Asia/Yerevan',
        currency: 'AMD',
        language: 'hy',
        published: true,
      },
      // Published on every run, not only when created: the migration that added the flag
      // left every restaurant unpublished, Demo included (SPEC-0002, FR1).
      update: { slug: 'demo', published: true },
    }),
    prisma.identity.upsert({
      where: { id: seededIds.demoOwner },
      create: { id: seededIds.demoOwner, email: demoOwnerEmail, passwordHash },
      update: { email: demoOwnerEmail, passwordHash },
    }),
    prisma.roleAssignment.upsert({
      where: { id: seededIds.demoOwnerAssignment },
      create: {
        ...ownedByMenuLabs,
        id: seededIds.demoOwnerAssignment,
        companyId: seededIds.company,
        restaurantId: null,
        identityId: seededIds.demoOwner,
        roleId: ownerRoleId,
      },
      update: {},
    }),
  ]);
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
 * their fixed ids (developer's decision, ML-0016); with them its areas and tables, of
 * `demo-spots.ts` (SPEC-0003, FR21). Demo is for showing; the rest of the
 * database is left alone. One transaction, so a failed run leaves Demo as it was.
 */
async function seedDemoMenus(
  prisma: PrismaClient,
  imagesDisk: StorageDisk,
): Promise<void> {
  const ownedByDemo = {
    partnerId: seededIds.partner,
    restaurantId: seededIds.restaurant,
  };
  const ofDemo = { where: { restaurantId: seededIds.restaurant } };
  const photos = [
    ...new Set(
      [...demoCategories, ...demoDishes].flatMap((record) =>
        record.photo ? [record.photo] : [],
      ),
    ),
  ];
  const imageIdOf = new Map(
    photos.map((photo, index) => [photo, demoId(firstDemoImageSerial + index)]),
  );
  const imageIdFor = (photo?: string) => (photo ? imageIdOf.get(photo) : null);
  // Before the transaction: a provider's call is not held inside one.
  await putDemoPhotos(imagesDisk, photos);

  await prisma.$transaction(
    async (transaction) => {
      // Rows that point at others first: tables point at areas and menus (ML-0027), and a
      // guest at its current table (ML-0028) — the guest stays, without one.
      await transaction.guest.updateMany({
        where: { currentSpot: { restaurantId: seededIds.restaurant } },
        data: { currentSpotId: null },
      });
      await transaction.spot.deleteMany(ofDemo);
      await transaction.area.deleteMany(ofDemo);
      await transaction.menuHistory.deleteMany(ofDemo);
      await transaction.componentVariant.deleteMany(ofDemo);
      await transaction.dishCategory.deleteMany(ofDemo);
      await transaction.dishTranslation.deleteMany(ofDemo);
      await transaction.dish.deleteMany(ofDemo);
      await transaction.menuCategory.deleteMany(ofDemo);
      await transaction.categoryTranslation.deleteMany(ofDemo);
      await transaction.category.deleteMany(ofDemo);
      await transaction.image.deleteMany(ofDemo);
      await transaction.imageProportion.deleteMany(ofDemo);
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
      await transaction.image.createMany({
        data: photos.map((photo) => ({
          ...ownedByDemo,
          id: imageIdOf.get(photo) as string,
          fileId: demoPhotoFileId(photo),
          status: 'ready' as const,
          // Demo's images are uploaded in its Owner's name.
          identityId: seededIds.demoOwner,
        })),
      });
      await transaction.category.createMany({
        data: demoCategories.map((category) => ({
          ...ownedByDemo,
          id: category.id,
          imageId: imageIdFor(category.photo),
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
          imageId: imageIdFor(dish.photo),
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
            description: dish.descriptions[translation.language] ?? null,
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
      // Demo's areas and tables, with fixed ids and codes (SPEC-0003, FR21).
      await transaction.area.createMany({
        data: demoAreas.map((area) => ({ ...ownedByDemo, ...area })),
      });
      await transaction.spot.createMany({
        data: demoSpots.map((spot) => ({ ...ownedByDemo, ...spot })),
      });
    },
    { timeout: demoMenusTransactionTimeoutMilliseconds },
  );
}

/** The disk images are kept on, as `IMAGES_DISK` names it (ADR-0029). */
function imagesDiskOf(storage: StorageManager): StorageDisk {
  const diskName = process.env.IMAGES_DISK;
  if (!diskName) {
    throw new Error('Missing required settings: IMAGES_DISK');
  }
  return storage.disk(diskName as DiskName);
}

/** A Demo photo's id on the disk — fixed, so a run finds what an earlier one uploaded. */
export function demoPhotoFileId(photo: string): string {
  return `demo-${photo}`;
}

/**
 * Puts each of Demo's photos on the images disk under its fixed id, only when the disk
 * lacks it: Cloudflare charges for every image it stores, so a run never uploads a copy
 * (ML-0017 planning). One at a time — calls to the provider, not database writes.
 */
async function putDemoPhotos(
  disk: StorageDisk,
  photos: string[],
): Promise<void> {
  for (const photo of photos) {
    const fileId = demoPhotoFileId(photo);
    if (await disk.isUploaded(fileId)) {
      continue;
    }
    await disk.putFile({
      fileId,
      contents: await readFile(join(demoPhotosFolder, `${photo}.jpg`)),
      fileName: `${photo}.jpg`,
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
