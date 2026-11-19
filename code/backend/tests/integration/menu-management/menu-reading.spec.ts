import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { Clock } from '../../../src/common/clock';
import {
  timeOfDayToDate,
  type TimeWindow,
} from '../../../src/common/time-of-day';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  setUpStaffAtRestaurants,
  type StaffAtRestaurants,
} from '../../support/staff-at-restaurants';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const notFound = { statusCode: 404, message: 'notFound' };
const forbidden = { statusCode: 403, message: 'forbidden' };
// The proportions of a restaurant that chose none (ML-0018).
const defaultProportions = {
  dish: { width: 16, height: 10 },
  category: { width: 21, height: 9 },
};
const defaultVariants = {
  menuList: 'standard',
  header: 'standard',
  dishList: 'standard',
  dish: 'standard',
  image: 'standard',
};

/** The moment it is `timeOfDay` in Yerevan, UTC+4 all year — the test restaurants' zone. */
const inYerevan = (timeOfDay: string) => {
  const [hours, minutes] = timeOfDay.split(':').map(Number);
  return new Date(Date.UTC(2026, 10, 17, hours - 4, minutes));
};

describe('reading one menu, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let staff: StaffAtRestaurants;
  // What `Clock` answers; noon unless a test sets another time.
  let now = inYerevan('12:00');

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(Clock)
        .useValue({ now: () => now })
        .compile(),
    );
    staff = await setUpStaffAtRestaurants(app, owner);
  });

  beforeEach(async () => {
    now = inYerevan('12:00');
    await owner.restaurant.update({
      where: { id: staff.restaurantA1.id },
      data: { published: true },
    });
  });

  afterEach(async () => {
    const { partnerId } = staff;
    await owner.dishCategory.deleteMany({ where: { partnerId } });
    await owner.dishTranslation.deleteMany({ where: { partnerId } });
    await owner.dish.deleteMany({ where: { partnerId } });
    await owner.menuCategory.deleteMany({ where: { partnerId } });
    await owner.categoryTranslation.deleteMany({ where: { partnerId } });
    await owner.category.deleteMany({ where: { partnerId } });
    await owner.image.deleteMany({ where: { partnerId } });
    await owner.imageProportion.deleteMany({ where: { partnerId } });
    await owner.menuTranslation.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, staff.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const asGuest = (slug: string, address = staff.restaurantA1.address) =>
    request(app.getHttpServer())
      .get(`/api/public/menus?slug=${slug}`)
      .set(requestHostHeader, address);

  const asStaff = (slug: string, person?: 'kolya' | 'alla') =>
    staff.call('get', `/staff/menus?slug=${slug}`, person);

  // The rows below are written as the owner, straight: what is under test is the reading.
  const ownerColumns = (restaurantId = staff.restaurantA1.id) => ({
    partnerId: staff.partnerId,
    restaurantId,
  });
  const windowColumns = (window?: TimeWindow) => ({
    windowStartsAt: window ? timeOfDayToDate(window.startsAt) : null,
    windowEndsAt: window ? timeOfDayToDate(window.endsAt) : null,
  });
  let sortOrder = 0;

  const createMenu = async (
    slug: string,
    options: {
      published?: boolean;
      deleted?: boolean;
      englishName?: string;
      restaurantId?: string;
    } = {},
  ) =>
    (
      await owner.menu.create({
        data: {
          ...ownerColumns(options.restaurantId),
          slug,
          published: options.published ?? true,
          sortOrder: (sortOrder += 1),
          deletedAt: options.deleted ? new Date() : null,
          translations: {
            create: [
              {
                partnerId: staff.partnerId,
                language: 'hy',
                name: `Մենյու ${slug}`,
                description: `${slug} նկարագրություն`,
              },
              ...(options.englishName
                ? [
                    {
                      partnerId: staff.partnerId,
                      language: 'en' as const,
                      name: options.englishName,
                    },
                  ]
                : []),
            ],
          },
        },
        select: { id: true },
      })
    ).id;

  const createCategory = async (
    name: string,
    options: { shown?: boolean; window?: TimeWindow } = {},
  ) =>
    (
      await owner.category.create({
        data: {
          ...ownerColumns(),
          shown: options.shown ?? true,
          ...windowColumns(options.window),
          translations: {
            create: { partnerId: staff.partnerId, language: 'hy', name },
          },
        },
        select: { id: true },
      })
    ).id;

  const placeCategory = (
    menuId: string,
    categoryId: string,
    placeSortOrder: number,
    options: { shown?: boolean; window?: TimeWindow } = {},
  ) =>
    owner.menuCategory.create({
      data: {
        ...ownerColumns(),
        menuId,
        categoryId,
        sortOrder: placeSortOrder,
        shown: options.shown ?? true,
        ...windowColumns(options.window),
      },
    });

  /** A dish put into each of `categoryIds`, last there. */
  const createDish = async (
    name: string,
    categoryIds: string[],
    options: { shown?: boolean; deleted?: boolean; price?: number } = {},
  ) => {
    const { id } = await owner.dish.create({
      data: {
        ...ownerColumns(),
        price: options.price ?? 1000,
        shown: options.shown ?? true,
        deletedAt: options.deleted ? new Date() : null,
        translations: {
          create: { partnerId: staff.partnerId, language: 'hy', name },
        },
      },
      select: { id: true },
    });
    for (const categoryId of categoryIds) {
      const count = await owner.dishCategory.count({ where: { categoryId } });
      await owner.dishCategory.create({
        data: {
          ...ownerColumns(),
          categoryId,
          dishId: id,
          sortOrder: count + 1,
        },
      });
    }
    return id;
  };

  const guestCategoryIds = async (slug: string) =>
    (
      (await asGuest(slug).expect(200)).body.data.categories as {
        id: string;
      }[]
    ).map((category) => category.id);

  it('answers the guest the menu, its categories and dishes in order, with the currency and the variants', async () => {
    const main = await createMenu('main', { englishName: 'Main menu' });
    const [hot, snacks] = [
      await createCategory('Տաք ուտեստներ'),
      await createCategory('Խորտիկներ'),
    ];
    await placeCategory(main, snacks, 2);
    await placeCategory(main, hot, 1);
    const barbecue = await createDish('Խորոված', [hot], { price: 2500 });
    const khachapuri = await createDish('Խաչապուրի', [hot, snacks], {
      price: 2200,
    });

    await asGuest('main')
      .set('Accept-Language', 'en')
      .expect(200, {
        data: {
          restaurant: { name: 'Test Restaurant', currency: 'AMD' },
          // No English description: both texts of one language, the restaurant's.
          menu: { slug: 'main', name: 'Main menu', description: null },
          categories: [
            {
              id: hot,
              name: 'Տաք ուտեստներ',
              description: null,
              image: null,
              dishes: [
                {
                  id: barbecue,
                  name: 'Խորոված',
                  description: null,
                  image: null,
                  price: 2500,
                },
                {
                  id: khachapuri,
                  name: 'Խաչապուրի',
                  description: null,
                  image: null,
                  price: 2200,
                },
              ],
            },
            {
              // A dish in two categories shows in each (FR14).
              id: snacks,
              name: 'Խորտիկներ',
              description: null,
              image: null,
              dishes: [
                {
                  id: khachapuri,
                  name: 'Խաչապուրի',
                  description: null,
                  image: null,
                  price: 2200,
                },
              ],
            },
          ],
          imageProportions: defaultProportions,
          componentVariants: defaultVariants,
        },
      });
  });

  // AC3 — spec AC6
  it.each([
    ['07:30', [], ['breakfast']],
    ['11:30', ['breakfast'], []],
    ['23:00', ['bar'], []],
    ['01:00', ['bar'], []],
  ])(
    'shows a guest at %s in Main menu %j and in Hotel %j',
    async (timeOfDay, inMain, inHotel) => {
      const [main, hotel] = [
        await createMenu('main'),
        await createMenu('hotel'),
      ];
      const categoryIds = {
        breakfast: await createCategory('Նախաճաշ', {
          window: { startsAt: '08:00', endsAt: '12:00' },
        }),
        bar: await createCategory('Բար', {
          window: { startsAt: '22:00', endsAt: '02:00' },
        }),
      };
      await placeCategory(main, categoryIds.breakfast, 1);
      await placeCategory(main, categoryIds.bar, 2);
      await placeCategory(hotel, categoryIds.breakfast, 1, {
        window: { startsAt: '07:00', endsAt: '11:00' },
      });
      await createDish('Ձվածեղ', [categoryIds.breakfast]);
      await createDish('Գարեջուր', [categoryIds.bar]);
      now = inYerevan(timeOfDay);

      const idsOf = (names: string[]) =>
        names.map((name) => categoryIds[name as keyof typeof categoryIds]);
      await expect(guestCategoryIds('main')).resolves.toEqual(idsOf(inMain));
      await expect(guestCategoryIds('hotel')).resolves.toEqual(idsOf(inHotel));
    },
  );

  // AC5 — spec AC8
  it('leaves a category hidden in one menu out of that menu only, and one hidden itself out of all', async () => {
    const [main, bar] = [await createMenu('main'), await createMenu('bar')];
    const drinks = await createCategory('Ըմպելիքներ');
    await placeCategory(main, drinks, 1);
    await placeCategory(bar, drinks, 1, { shown: false });
    await createDish('Թան', [drinks]);

    await expect(guestCategoryIds('main')).resolves.toEqual([drinks]);
    await expect(guestCategoryIds('bar')).resolves.toEqual([]);

    await owner.category.update({
      where: { id: drinks },
      data: { shown: false },
    });
    await expect(guestCategoryIds('main')).resolves.toEqual([]);
    await expect(guestCategoryIds('bar')).resolves.toEqual([]);
  });

  // AC6 — spec AC9 and AC10
  it('keeps from the guest what a guest does not see, and shows staff each but the deleted dish, marked with why', async () => {
    const main = await createMenu('main');
    const salads = await createCategory('Աղցաններ');
    const seasonal = await createCategory('Սեզոնային');
    const cocktails = await createCategory('Կոկտեյլներ', {
      window: { startsAt: '18:00', endsAt: '02:00' },
    });
    const kids = await createCategory('Մանկական', { shown: false });
    const breakfast = await createCategory('Նախաճաշ');
    for (const [index, categoryId] of [
      salads,
      seasonal,
      cocktails,
      kids,
      breakfast,
    ].entries()) {
      await placeCategory(main, categoryId, index + 1, {
        shown: categoryId !== breakfast,
      });
    }
    const tabbouleh = await createDish('Տաբուլե', [salads]);
    const khash = await createDish('Խաշ', [salads, seasonal], {
      shown: false,
    });
    await createDish('Հին բուրգեր', [salads], { deleted: true });
    const mojito = await createDish('Մոխիտո', [cocktails]);
    const pancakes = await createDish('Բլիթ', [kids, breakfast]);

    await asGuest('main')
      .expect(200)
      .expect(({ body }) => {
        expect(body.data.categories).toEqual([
          {
            id: salads,
            name: 'Աղցաններ',
            description: null,
            image: null,
            dishes: [
              {
                id: tabbouleh,
                name: 'Տաբուլե',
                description: null,
                image: null,
                price: 1000,
              },
            ],
          },
        ]);
      });

    const dish = (
      id: string,
      name: string,
      dishSortOrder: number,
      shown = true,
    ) => ({
      id,
      name,
      description: null,
      image: null,
      price: 1000,
      shown,
      sortOrder: dishSortOrder,
      hiddenFromGuestsBecause: shown ? [] : ['hidden'],
    });
    const category = (
      id: string,
      name: string,
      placeSortOrder: number,
      fields: object,
    ) => ({
      id,
      name,
      description: null,
      image: null,
      shown: true,
      timeWindow: null,
      place: { sortOrder: placeSortOrder, shown: true, timeWindow: null },
      ...fields,
    });
    await asStaff('main').expect(200, {
      data: {
        restaurant: {
          name: 'Test Restaurant',
          language: 'hy',
          currency: 'AMD',
          published: true,
        },
        menu: {
          id: main,
          slug: 'main',
          name: 'Մենյու main',
          description: 'main նկարագրություն',
          published: true,
        },
        categories: [
          category(salads, 'Աղցաններ', 1, {
            hiddenFromGuestsBecause: [],
            // The deleted dish is not here: it is in the deleted list.
            dishes: [
              dish(tabbouleh, 'Տաբուլե', 1),
              dish(khash, 'Խաշ', 2, false),
            ],
          }),
          category(seasonal, 'Սեզոնային', 2, {
            hiddenFromGuestsBecause: ['empty'],
            dishes: [dish(khash, 'Խաշ', 1, false)],
          }),
          category(cocktails, 'Կոկտեյլներ', 3, {
            timeWindow: { startsAt: '18:00', endsAt: '02:00' },
            hiddenFromGuestsBecause: ['outsideTimeWindow'],
            dishes: [dish(mojito, 'Մոխիտո', 1)],
          }),
          category(kids, 'Մանկական', 4, {
            shown: false,
            hiddenFromGuestsBecause: ['hidden'],
            dishes: [dish(pancakes, 'Բլիթ', 1)],
          }),
          category(breakfast, 'Նախաճաշ', 5, {
            place: { sortOrder: 5, shown: false, timeWindow: null },
            hiddenFromGuestsBecause: ['hiddenInThisMenu'],
            dishes: [dish(pancakes, 'Բլիթ', 1)],
          }),
        ],
        imageProportions: defaultProportions,
        componentVariants: defaultVariants,
      },
    });
  });

  it('marks a category with every reason that holds, and one with no dish at all as empty', async () => {
    const main = await createMenu('main');
    const hiddenEverywhere = await createCategory('Հին', {
      shown: false,
      window: { startsAt: '18:00', endsAt: '20:00' },
    });
    await placeCategory(main, hiddenEverywhere, 1, { shown: false });

    const response = await asStaff('main').expect(200);

    expect(response.body.data.categories).toEqual([
      expect.objectContaining({
        id: hiddenEverywhere,
        hiddenFromGuestsBecause: [
          'hidden',
          'hiddenInThisMenu',
          'outsideTimeWindow',
          'empty',
        ],
        dishes: [],
      }),
    ]);
  });

  // AC7 — spec AC13, the API's side
  it('answers 200 with the menu and no categories when a guest sees none', async () => {
    await createMenu('main');

    await asGuest('main').expect(200, {
      data: {
        restaurant: { name: 'Test Restaurant', currency: 'AMD' },
        menu: {
          slug: 'main',
          name: 'Մենյու main',
          description: 'main նկարագրություն',
        },
        categories: [],
        imageProportions: defaultProportions,
        componentVariants: defaultVariants,
      },
    });
  });

  describe('what is not found', () => {
    it('answers a guest 404 for a menu not published, deleted or unknown, and staff 200 for the unpublished one, marked', async () => {
      await createMenu('draft', { published: false });
      await createMenu('old', { deleted: true });

      for (const slug of ['draft', 'old', 'nosuch']) {
        await asGuest(slug).expect(404, notFound);
      }
      const draft = await asStaff('draft').expect(200);
      expect(draft.body.data.menu).toMatchObject({
        slug: 'draft',
        published: false,
      });
      await asStaff('old').expect(404, notFound);
      await asStaff('nosuch').expect(404, notFound);
    });

    it('answers a guest 404 when the restaurant is not published, and staff 200, marked', async () => {
      await createMenu('main');
      await owner.restaurant.update({
        where: { id: staff.restaurantA1.id },
        data: { published: false },
      });

      await asGuest('main').expect(404, notFound);
      const response = await asStaff('main').expect(200);
      expect(response.body.data.restaurant.published).toBe(false);
    });

    // AC12
    it('answers 404 for a slug only another restaurant has', async () => {
      await createMenu('terrace', { restaurantId: staff.restaurantA2.id });
      await owner.restaurant.update({
        where: { id: staff.restaurantA2.id },
        data: { published: true },
      });

      await asGuest('terrace', staff.restaurantA2.address).expect(200);
      await asGuest('terrace').expect(404, notFound);
      await asStaff('terrace').expect(404, notFound);
    });
  });

  // AC8 — spec AC17, AC18
  it('lets the cook read the staff menu, and refuses the accountant with 403', async () => {
    await createMenu('main');

    await asStaff('main', 'kolya').expect(200);
    await asStaff('main', 'alla').expect(403, forbidden);
  });

  describe('photos', () => {
    /** A ready image of A1 on the fake disk, as an attached upload leaves it. */
    const readyImage = async (fileId: string) => {
      const { identityId } = await owner.roleAssignment.findFirstOrThrow({
        where: { partnerId: staff.partnerId, role: { name: 'owner' } },
        select: { identityId: true },
      });
      return (
        await owner.image.create({
          data: {
            ...ownerColumns(),
            fileId,
            status: 'ready',
            identityId,
          },
          select: { id: true },
        })
      ).id;
    };

    const addressesOf = (
      fileId: string,
      height: number,
      cardHeight: number,
    ) => ({
      thumbnail: `fake://files/${fileId}?width=160&height=${height}&fit=cover`,
      card: `fake://files/${fileId}?width=600&height=${cardHeight}&fit=cover`,
      full: `fake://files/${fileId}?width=1600&fit=scaleDown`,
    });

    // AC3
    it("gives a dish's and a category's photo at every preset, in the kind's default proportion", async () => {
      const main = await createMenu('main');
      const hot = await createCategory('Տաք ուտեստներ');
      await placeCategory(main, hot, 1);
      const barbecue = await createDish('Խորոված', [hot]);
      const soup = await createDish('Ապուր', [hot]);
      await owner.dish.update({
        where: { id: barbecue },
        data: { imageId: await readyImage('photo-barbecue') },
      });
      await owner.category.update({
        where: { id: hot },
        data: { imageId: await readyImage('photo-hot') },
      });

      const guest = (await asGuest('main').expect(200)).body.data;
      const staffMenu = (await asStaff('main').expect(200)).body.data;

      for (const answer of [guest, staffMenu]) {
        // ML-0018: the frames' shape, once per answer
        expect(answer.imageProportions).toEqual({
          dish: { width: 16, height: 10 },
          category: { width: 21, height: 9 },
        });
        const [category] = answer.categories;
        // Dish 16:10; category 21:9 — 160 × 9 / 21 = 68.6 and 600 × 9 / 21 = 257.1, rounded.
        expect(category.image).toEqual(addressesOf('photo-hot', 69, 257));
        expect(
          category.dishes.map((dish: { id: string; image: unknown }) => [
            dish.id,
            dish.image,
          ]),
        ).toEqual([
          [barbecue, addressesOf('photo-barbecue', 100, 375)],
          [soup, null],
        ]);
      }
    });

    // AC3 — a restaurant's own proportion
    it("cuts a dish's photo in the restaurant's own proportion, and the category's in its default", async () => {
      const main = await createMenu('main');
      const hot = await createCategory('Տաք ուտեստներ');
      await placeCategory(main, hot, 1);
      const barbecue = await createDish('Խորոված', [hot]);
      await owner.dish.update({
        where: { id: barbecue },
        data: { imageId: await readyImage('photo-square') },
      });
      // Written as the owner: nothing chooses a proportion yet (ML-0017 planning).
      await owner.imageProportion.create({
        data: { ...ownerColumns(), kind: 'dish', width: 1, height: 1 },
      });

      const guest = (await asGuest('main').expect(200)).body.data;
      const [category] = guest.categories;

      expect(category.dishes[0].image).toEqual(
        addressesOf('photo-square', 160, 600),
      );
      // ML-0018: the restaurant's own proportion shapes its dishes' frames
      expect(guest.imageProportions).toEqual({
        dish: { width: 1, height: 1 },
        category: { width: 21, height: 9 },
      });
    });
  });
});
