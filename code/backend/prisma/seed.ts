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

// Time for the transaction that writes Demo's menus anew: a few dozen inserts, more than
// the default five seconds on a slow machine.
const demoMenusTransactionTimeoutMilliseconds = 30_000;

// Demo's photos, beside this file; their sources in SOURCES.md.
const demoPhotosFolder = join(__dirname, 'demo-photos');

// Demo's images take fixed ids after its menus' (`demo-menus.ts`), so a run gives each the
// same id again.
const firstDemoImageSerial = 301;

/**
 * Safe to run again: each row is looked up by a unique key before it is created — except
 * Demo's menus, which are written anew on every run (below).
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

  // A partner has no unique column of its own; its domain is what identifies it.
  const menuLabsDomain = await prisma.domain.findUnique({
    where: { hostname: settings.partnerDomain },
    select: { partnerId: true },
  });
  const menuLabsPartnerId =
    menuLabsDomain?.partnerId ??
    (
      await prisma.partner.create({
        data: {
          name: 'MenuLabs',
          domains: { create: { hostname: settings.partnerDomain } },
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

  // The owner first: Demo's images are uploaded in their name.
  const demoOwnerId = await seedDemoOwner(
    prisma,
    menuLabsPartnerId,
    demoCompanyId,
    settings,
  );
  await seedDemoMenus(
    prisma,
    menuLabsPartnerId,
    demoOwnerId,
    imagesDiskOf(storage),
  );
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
  menuLabsPartnerId: string,
  demoOwnerId: string,
  imagesDisk: StorageDisk,
): Promise<void> {
  const demo = await prisma.restaurant.findUniqueOrThrow({
    where: {
      partnerId_slug: { partnerId: menuLabsPartnerId, slug: 'demo' },
    },
    select: { id: true },
  });
  const ownedByDemo = { partnerId: menuLabsPartnerId, restaurantId: demo.id };
  const ofDemo = { where: { restaurantId: demo.id } };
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
        where: { currentSpot: { restaurantId: demo.id } },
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
          identityId: demoOwnerId,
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

/** Demo's Owner, at company level — the same as sign-up makes (ADR-0018); their id. */
async function seedDemoOwner(
  prisma: PrismaClient,
  partnerId: string,
  companyId: string,
  { demoOwnerEmail, demoOwnerPassword }: SeedSettings,
): Promise<string> {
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
  return identityId;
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
