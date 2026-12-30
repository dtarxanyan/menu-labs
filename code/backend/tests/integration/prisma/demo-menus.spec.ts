import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  demoCategories,
  demoDishes,
  demoMenus,
} from '../../../prisma/demo-menus';
import { demoPhotoFileId, seedDatabase } from '../../../prisma/seed';
import { seedSettings } from '../../../prisma/seed-settings';
import { AppModule } from '../../../src/app/app.module';
import { accessTokenCookieName } from '../../../src/auth/session-cookies';
import { Clock } from '../../../src/common/clock';
import { storageConfiguration } from '../../../src/storage/storage.config';
import { StorageManager } from '../../../src/storage/storage-manager';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { accessTokenAt } from '../../support/staff-sign-in';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const partnerHost = 'menulabs.localhost';
const demoAddress = 'demo.menulabs.localhost';

/** The moment it is `timeOfDay` in Yerevan, Demo's time zone, UTC+4 all year. */
const inYerevan = (timeOfDay: string) => {
  const [hours, minutes] = timeOfDay.split(':').map(Number);
  return new Date(Date.UTC(2026, 10, 17, hours - 4, minutes));
};

/** The part of the guest menu these tests read. */
type GuestMenu = {
  categories: {
    id: string;
    image: { thumbnail: string } | null;
    dishes: {
      id: string;
      description: string | null;
      image: { thumbnail: string; card: string; full: string } | null;
    }[];
  }[];
};

const idOf = (englishName: string) => {
  const found = [...demoCategories, ...demoDishes].find(
    (record) => record.names.en === englishName,
  );
  if (!found) {
    throw new Error(`No category or dish "${englishName}" in Demo`);
  }
  return found.id;
};

describe("Demo's menus from the seed, read through the API", () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let accessToken: string;
  let now = inYerevan('10:00');

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(Clock)
        .useValue({ now: () => now })
        .compile(),
    );
    await seedDatabase(owner);
    const { demoOwnerEmail, demoOwnerPassword } = seedSettings();
    accessToken = await accessTokenAt(app, {
      partnerHost,
      restaurantAddress: demoAddress,
      email: demoOwnerEmail,
      password: demoOwnerPassword,
    });
  });

  beforeEach(() => {
    now = inYerevan('10:00');
  });

  afterAll(async () => {
    const menuLabs = await owner.domain.findUniqueOrThrow({
      where: { hostname: partnerHost },
    });
    await removeTestPartner(owner, menuLabs.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const asGuest = (path: string) =>
    request(app.getHttpServer())
      .get(`/api${path}`)
      .set(requestHostHeader, demoAddress);

  const asOwner = (method: 'get' | 'post', path: string) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set(requestHostHeader, demoAddress)
      .set('Cookie', `${accessTokenCookieName}=${accessToken}`);

  const guestCategories = async (slug: string) =>
    (
      (await asGuest(`/public/menus?slug=${slug}`).expect(200)).body.data
        .categories as { id: string; dishes: { id: string }[] }[]
    ).map((category) => category.id);

  it('lists the three menus on the guest home page', async () => {
    const response = await asGuest('/public/menus')
      .set('Accept-Language', 'en')
      .expect(200);

    expect(response.body.data.menus).toEqual([
      { slug: 'main', name: 'Main menu' },
      { slug: 'bar', name: 'Bar' },
      { slug: 'hotel', name: 'Hotel' },
    ]);
  });

  it('shows a guest at 10:00 Breakfast in Main menu and Hotel, not Cocktails, Seasonal or the hidden Breakfast in Bar', async () => {
    await expect(guestCategories('main')).resolves.toEqual(
      ['Breakfast', 'Salads', 'Hot dishes', 'Desserts', 'Drinks'].map(idOf),
    );
    await expect(guestCategories('bar')).resolves.toEqual(
      ['Drinks', 'Snacks'].map(idOf),
    );
    await expect(guestCategories('hotel')).resolves.toEqual([
      idOf('Breakfast'),
    ]);
  });

  it('shows a guest Cocktails at 20:00 and 01:00, and Breakfast in Hotel no more at 11:30', async () => {
    now = inYerevan('20:00');
    await expect(guestCategories('bar')).resolves.toEqual(
      ['Drinks', 'Cocktails', 'Snacks'].map(idOf),
    );
    now = inYerevan('01:00');
    await expect(guestCategories('bar')).resolves.toContain(idOf('Cocktails'));
    now = inYerevan('11:30');
    await expect(guestCategories('hotel')).resolves.toEqual([]);
    await expect(guestCategories('main')).resolves.toContain(idOf('Breakfast'));
  });

  it('shows Khachapuri in Hot dishes and Snacks, leaves the deleted Old burger out, and names the Armenian-only dish in Armenian', async () => {
    now = inYerevan('20:00');
    const main = await asGuest('/public/menus?slug=main')
      .set('Accept-Language', 'en')
      .expect(200);
    const bar = await asGuest('/public/menus?slug=bar').expect(200);
    type GuestCategory = {
      id: string;
      dishes: { id: string; name: string }[];
    };
    const dishesOf = (
      body: { data: { categories: GuestCategory[] } },
      category: string,
    ) =>
      body.data.categories.find((found) => found.id === idOf(category))
        ?.dishes ?? [];

    expect(dishesOf(main.body, 'Hot dishes').map((dish) => dish.id)).toEqual(
      ['Pork barbecue', 'Khachapuri', 'Dolma', 'Manti'].map(idOf),
    );
    expect(dishesOf(bar.body, 'Snacks').map((dish) => dish.id)).toContain(
      idOf('Khachapuri'),
    );
    now = inYerevan('10:00');
    const breakfast = await asGuest('/public/menus?slug=main')
      .set('Accept-Language', 'en')
      .expect(200);
    expect(
      dishesOf(breakfast.body, 'Breakfast').map((dish) => dish.name),
    ).toEqual(['Omelette', 'Pancakes', 'Cheese plate', 'Ձու լոլիկով']);
  });

  it('shows staff Seasonal as empty with Khash hidden, and Breakfast hidden in Bar', async () => {
    const main = await asOwner('get', '/staff/menus?slug=main').expect(200);
    const bar = await asOwner('get', '/staff/menus?slug=bar').expect(200);

    expect(main.body.data.categories).toContainEqual(
      expect.objectContaining({
        id: idOf('Seasonal'),
        hiddenFromGuestsBecause: ['empty'],
        dishes: [
          expect.objectContaining({
            id: idOf('Khash'),
            hiddenFromGuestsBecause: ['hidden'],
          }),
        ],
      }),
    );
    expect(bar.body.data.categories).toContainEqual(
      expect.objectContaining({
        id: idOf('Breakfast'),
        hiddenFromGuestsBecause: ['hiddenInThisMenu'],
      }),
    );
  });

  it('lists Kids menu in no menu, Drinks in two, Chef’s special in no category, and Old burger as deleted', async () => {
    const categories = (await asOwner('get', '/staff/categories').expect(200))
      .body.data.categories as { id: string; menus: { slug: string }[] }[];
    const menusOf = (name: string) =>
      categories
        .find((category) => category.id === idOf(name))
        ?.menus.map((menu) => menu.slug);
    expect(menusOf('Kids menu')).toEqual([]);
    expect(menusOf('Drinks')).toEqual(['main', 'bar']);

    const inNoCategory = (
      await asOwner('get', '/staff/dishes?inCategory=false').expect(200)
    ).body.data.dishes as { id: string }[];
    expect(inNoCategory.map((dish) => dish.id)).toEqual([
      idOf("Chef's special"),
    ]);

    const deleted = (await asOwner('get', '/staff/dishes/deleted').expect(200))
      .body.data.dishes as { id: string }[];
    expect(deleted.map((dish) => dish.id)).toEqual([idOf('Old burger')]);
  });

  it("writes Demo's menus anew on the next run: what was added or changed by hand is gone, the ids stay", async () => {
    const added = (
      await asOwner('post', '/staff/categories')
        .send({ name: 'Ավելացված' })
        .expect(201)
    ).body.data.id as string;
    await asOwner('post', `/staff/dishes/${idOf('Tan')}/hide`).expect(204);

    await seedDatabase(owner);

    const demo = await owner.restaurant.findFirstOrThrow({
      where: {
        slug: 'demo',
        partner: { domains: { some: { hostname: partnerHost } } },
      },
      select: { id: true },
    });
    await expect(owner.category.count({ where: { id: added } })).resolves.toBe(
      0,
    );
    await expect(
      owner.dish.findUniqueOrThrow({
        where: { id: idOf('Tan') },
        select: { shown: true },
      }),
    ).resolves.toEqual({ shown: true });
    await expect(
      owner.menuHistory.count({ where: { restaurantId: demo.id } }),
    ).resolves.toBe(0);
    await expect(
      owner.menu.findMany({
        where: { restaurantId: demo.id },
        select: { id: true },
        orderBy: { sortOrder: 'asc' },
      }),
    ).resolves.toEqual(demoMenus.map((menu) => ({ id: menu.id })));
    await expect(
      owner.dish.count({ where: { restaurantId: demo.id } }),
    ).resolves.toBe(demoDishes.length);
  });

  // AC6 of ML-0017 — on the fake disk, as the tests read `.env.example`; with a developer's
  // key the same photos land on Cloudflare Images. Every dish too since ML-0018.
  // AC1 — Demo's menu shows with photos
  it('gives every category and every dish a guest sees a photo, at every preset', async () => {
    const main = (
      await asGuest('/public/menus?slug=main').set('Accept-Language', 'en')
    ).body.data as GuestMenu;

    for (const category of main.categories) {
      expect(category.image).not.toBeNull();
    }
    const dishes = main.categories.flatMap((category) => category.dishes);
    for (const dish of dishes) {
      expect(dish.image).not.toBeNull();
    }
    expect(dishes.find((dish) => dish.id === idOf('Omelette'))?.image).toEqual({
      thumbnail: `fake://files/${demoPhotoFileId('omelette')}?width=160&height=100&fit=cover`,
      card: `fake://files/${demoPhotoFileId('omelette')}?width=600&height=375&fit=cover`,
      full: `fake://files/${demoPhotoFileId('omelette')}?width=1600&fit=scaleDown`,
    });
  });

  // ML-0018 planning: every dish described, the page's language else the restaurant's
  it('describes every dish in the page’s language, and the dish named only in Armenian in Armenian', async () => {
    const main = (
      await asGuest('/public/menus?slug=main').set('Accept-Language', 'en')
    ).body.data as GuestMenu;
    const dishes = main.categories.flatMap((category) => category.dishes);
    const armenianOnly = demoDishes.find((dish) => !dish.names.en);

    for (const dish of dishes) {
      expect(dish.description).toBeTruthy();
    }
    expect(
      dishes.find((dish) => dish.id === idOf('Tabbouleh'))?.description,
    ).toBe('Bulgur, parsley, tomatoes, mint, lemon');
    expect(
      dishes.find((dish) => dish.id === armenianOnly?.id)?.description,
    ).toBe(armenianOnly?.descriptions.hy);
  });

  it('uploads each photo once, and nothing again on the next run, keeping the image ids', async () => {
    const storage = new StorageManager(
      storageConfiguration((name) => process.env[name]),
    );
    const putFile = jest.spyOn(storage.disk('fake'), 'putFile');
    const photos = new Set(
      [...demoCategories, ...demoDishes].flatMap((record) =>
        record.photo ? [record.photo] : [],
      ),
    );

    await seedDatabase(owner, storage);
    const imagesAfterFirst = await owner.image.findMany({
      where: { dishes: { some: {} } },
      select: { id: true, fileId: true, status: true },
      orderBy: { id: 'asc' },
    });
    await seedDatabase(owner, storage);

    expect(putFile).toHaveBeenCalledTimes(photos.size);
    expect(imagesAfterFirst.every((image) => image.status === 'ready')).toBe(
      true,
    );
    await expect(
      owner.image.findMany({
        where: { dishes: { some: {} } },
        select: { id: true, fileId: true, status: true },
        orderBy: { id: 'asc' },
      }),
    ).resolves.toEqual(imagesAfterFirst);
  });
});
