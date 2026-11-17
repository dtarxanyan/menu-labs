import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../../src/app/app.module';
import { createOwnerPrisma } from '../../../support/owner-prisma';
import {
  setUpStaffAtRestaurants,
  type HttpMethod,
  type StaffAtRestaurants,
} from '../../../support/staff-at-restaurants';
import { startTestApp } from '../../../support/test-app';
import { removeTestPartner } from '../../../support/test-data';

const notFound = { statusCode: 404, message: 'notFound' };
const forbidden = { statusCode: 403, message: 'forbidden' };
const unknownId = '01900000-0000-7000-8000-000000000000';
const validationFailed = (fields: object) => ({
  statusCode: 400,
  message: 'validationFailed',
  fields,
});

describe("a dish's places in categories, on the real application", () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let staff: StaffAtRestaurants;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    staff = await setUpStaffAtRestaurants(app, owner);
  });

  afterEach(async () => {
    const { partnerId } = staff;
    await owner.menuHistory.deleteMany({ where: { partnerId } });
    await owner.dishCategory.deleteMany({ where: { partnerId } });
    await owner.dishTranslation.deleteMany({ where: { partnerId } });
    await owner.dish.deleteMany({ where: { partnerId } });
    await owner.menuCategory.deleteMany({ where: { partnerId } });
    await owner.categoryTranslation.deleteMany({ where: { partnerId } });
    await owner.category.deleteMany({ where: { partnerId } });
    await owner.menuTranslation.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, staff.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const call = (
    method: HttpMethod,
    path: string,
    person?: 'olga' | 'kolya' | 'alla',
  ) => staff.call(method, path, person);

  const createCategory = async (name: string, menuId?: string) =>
    (await call('post', '/staff/categories').send({ name, menuId }).expect(201))
      .body.data.id as string;

  const createDish = async (name: string, categoryId?: string) =>
    (
      await call('post', '/staff/dishes')
        .send({ name, price: 1000, categoryId })
        .expect(201)
    ).body.data.id as string;

  const placePath = (categoryId: string, dishId: string) =>
    `/staff/categories/${categoryId}/dishes/${dishId}`;

  /** The dishes of `categoryId` in order, deleted ones left out. */
  const dishesIn = async (categoryId: string) =>
    (
      await owner.dishCategory.findMany({
        where: { categoryId, dish: { deletedAt: null } },
        orderBy: { sortOrder: 'asc' },
        select: { dishId: true, sortOrder: true },
      })
    ).map((place) => [place.dishId, place.sortOrder]);

  const historyCount = (actionName: string) =>
    owner.menuHistory.count({
      where: { partnerId: staff.partnerId, actionName },
    });

  describe('putting a dish in and taking it out', () => {
    it('puts it last; putting it again changes nothing', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const barbecue = await createDish('Խորոված', category);
      const kebab = await createDish('Քյաբաբ');

      await call('put', placePath(category, kebab)).expect(204);
      await call('put', placePath(category, kebab)).expect(204);

      await expect(dishesIn(category)).resolves.toEqual([
        [barbecue, 1],
        [kebab, 2],
      ]);
      await expect(historyCount('staffCategoryDish.add')).resolves.toBe(1);
    });

    it('takes it out, closing the gap; the dish stays, under "No category"', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const [soup, barbecue, kebab] = [
        await createDish('Ապուր', category),
        await createDish('Խորոված', category),
        await createDish('Քյաբաբ', category),
      ];

      await call('delete', placePath(category, soup)).expect(204);

      await expect(dishesIn(category)).resolves.toEqual([
        [barbecue, 1],
        [kebab, 2],
      ]);
      const inNoCategory = await call(
        'get',
        '/staff/dishes?inCategory=false',
      ).expect(200);
      expect(inNoCategory.body.data.dishes).toEqual([
        expect.objectContaining({ id: soup, categories: [] }),
      ]);
      const [history] = await owner.menuHistory.findMany({
        where: {
          partnerId: staff.partnerId,
          actionName: 'staffCategoryDish.remove',
        },
      });
      expect(history.recordsBefore).toEqual({
        dish_categories: expect.arrayContaining([
          expect.objectContaining({ dishId: soup, sortOrder: 1 }),
          expect.objectContaining({ dishId: barbecue, sortOrder: 2 }),
          expect.objectContaining({ dishId: kebab, sortOrder: 3 }),
        ]),
      });
    });

    it('answers 404 to taking out a dish that is not in the category', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const dish = await createDish('Խորոված');

      await call('delete', placePath(category, dish)).expect(404, notFound);
    });

    it('answers 404 to putting a deleted dish in, or into a deleted category', async () => {
      const [category, deletedCategory] = [
        await createCategory('Տաք ուտեստներ'),
        await createCategory('Սեզոնային'),
      ];
      const [deletedDish, dish] = [
        await createDish('Հին բուրգեր'),
        await createDish('Խորոված'),
      ];
      await call('delete', `/staff/dishes/${deletedDish}`).expect(204);
      await call('delete', `/staff/categories/${deletedCategory}`).expect(204);

      await call('put', placePath(category, deletedDish)).expect(404, notFound);
      await call('put', placePath(deletedCategory, dish)).expect(404, notFound);
    });
  });

  describe('moving a dish in a category', () => {
    // AC2 — spec AC5, for dishes
    it('moves it in one category and leaves its place in another as it was', async () => {
      const [hot, snacks] = [
        await createCategory('Տաք ուտեստներ'),
        await createCategory('Խորտիկներ'),
      ];
      const khachapuri = await createDish('Խաչապուրի', hot);
      const barbecue = await createDish('Խորոված', hot);
      const [fries, nuts] = [
        await createDish('Կարտոֆիլ', snacks),
        await createDish('Ընկույզ', snacks),
      ];
      await call('put', placePath(snacks, khachapuri)).expect(204);

      await call('put', `${placePath(hot, khachapuri)}/sort-order`)
        .send({ sortOrder: 2 })
        .expect(204);

      await expect(dishesIn(hot)).resolves.toEqual([
        [barbecue, 1],
        [khachapuri, 2],
      ]);
      await expect(dishesIn(snacks)).resolves.toEqual([
        [fries, 1],
        [nuts, 2],
        [khachapuri, 3],
      ]);
    });

    // AC9 — spec AC19
    it('puts one moved to 9 of five last, and one moved to 0 first', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const dishes: string[] = [];
      for (const name of ['Ապուր', 'Խորոված', 'Քյաբաբ', 'Դոլմա', 'Խաշլամա']) {
        dishes.push(await createDish(name, category));
      }
      const [first, second, third, fourth, fifth] = dishes;

      await call('put', `${placePath(category, second)}/sort-order`)
        .send({ sortOrder: 9 })
        .expect(204);
      await call('put', `${placePath(category, fourth)}/sort-order`)
        .send({ sortOrder: 0 })
        .expect(204);

      await expect(dishesIn(category)).resolves.toEqual([
        [fourth, 1],
        [first, 2],
        [third, 3],
        [fifth, 4],
        [second, 5],
      ]);
      await expect(historyCount('staffCategoryDish.move')).resolves.toBe(2);
    });

    it('answers 400 to a sort order that is not a whole number', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const dish = await createDish('Խորոված', category);

      await call('put', `${placePath(category, dish)}/sort-order`)
        .send({ sortOrder: 1.5 })
        .expect(400, validationFailed({ sortOrder: ['isInt'] }));
    });
  });

  describe('deleting and bringing back a category with its dishes', () => {
    // AC10 — spec AC22
    it('leaves a dish in its other category, puts the other under "No category", and brings both back in their old order', async () => {
      const menuId = (
        await call('post', '/staff/menus').send({ name: 'Ճաշ' }).expect(201)
      ).body.data.id as string;
      const [hot, snacks] = [
        await createCategory('Տաք ուտեստներ', menuId),
        await createCategory('Խորտիկներ', menuId),
      ];
      const [barbecue, khachapuri] = [
        await createDish('Խորոված', hot),
        await createDish('Խաչապուրի', hot),
      ];
      await call('put', placePath(snacks, khachapuri)).expect(204);

      await call('delete', `/staff/categories/${hot}`).expect(204);

      const listed = (await call('get', '/staff/dishes').expect(200)).body.data
        .dishes as { id: string; categories: { id: string }[] }[];
      expect(
        listed.map((dish) => [
          dish.id,
          dish.categories.map((category) => category.id),
        ]),
      ).toEqual([
        [barbecue, []],
        [khachapuri, [snacks]],
      ]);
      const inNoCategory = (
        await call('get', '/staff/dishes?inCategory=false').expect(200)
      ).body.data.dishes as { id: string }[];
      expect(inNoCategory.map((dish) => dish.id)).toEqual([barbecue]);

      await call('post', `/staff/categories/${hot}/restore`).expect(204);

      await expect(dishesIn(hot)).resolves.toEqual([
        [barbecue, 1],
        [khachapuri, 2],
      ]);
      const inMenu = await owner.menuCategory.findMany({
        where: { menuId },
        orderBy: { sortOrder: 'asc' },
        select: { categoryId: true },
      });
      expect(inMenu.map((place) => place.categoryId)).toEqual([hot, snacks]);
    });

    it('numbers its dishes 1, 2, 3 again when one was deleted while it was', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const [soup, barbecue, kebab] = [
        await createDish('Ապուր', category),
        await createDish('Խորոված', category),
        await createDish('Քյաբաբ', category),
      ];
      await call('delete', `/staff/categories/${category}`).expect(204);
      await call('delete', `/staff/dishes/${soup}`).expect(204);

      await call('post', `/staff/categories/${category}/restore`).expect(204);

      await expect(dishesIn(category)).resolves.toEqual([
        [barbecue, 1],
        [kebab, 2],
      ]);
      const [history] = await owner.menuHistory.findMany({
        where: {
          partnerId: staff.partnerId,
          actionName: 'staffCategory.restore',
        },
      });
      expect(history.recordsAfter).toMatchObject({
        dish_categories: expect.arrayContaining([
          expect.objectContaining({ dishId: barbecue, sortOrder: 1 }),
          expect.objectContaining({ dishId: kebab, sortOrder: 2 }),
        ]),
      });
    });

    it('numbers its dishes again when one came back while it was deleted', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const [soup, barbecue, kebab] = [
        await createDish('Ապուր', category),
        await createDish('Խորոված', category),
        await createDish('Քյաբաբ', category),
      ];
      await call('delete', `/staff/dishes/${soup}`).expect(204);
      await call('delete', `/staff/categories/${category}`).expect(204);
      // Back while its category is deleted: no gap is opened for it there.
      await call('post', `/staff/dishes/${soup}/restore`).expect(204);

      await call('post', `/staff/categories/${category}/restore`).expect(204);

      await expect(dishesIn(category)).resolves.toEqual([
        [soup, 1],
        [barbecue, 2],
        [kebab, 3],
      ]);
    });
  });

  // Every row has a body, if only `undefined`: a shorter row would make Jest pass its `done`.
  const routesOfAPlace: [HttpMethod, string, object | undefined][] = [
    ['put', '', undefined],
    ['delete', '', undefined],
    ['put', '/sort-order', { sortOrder: 1 }],
  ];

  // AC12
  it.each(routesOfAPlace)(
    "answers 404 to %s …%s of another restaurant's category and dish",
    async (method, suffix, body) => {
      const category = await createCategory('Տաք ուտեստներ');
      const dish = await createDish('Խորոված', category);

      await staff
        .callAsAnnaAtA2(method, `${placePath(category, dish)}${suffix}`)
        .send(body)
        .expect(404, notFound);
    },
  );

  // AC8
  it.each(routesOfAPlace)(
    'refuses the cook and the accountant %s …%s with 403',
    async (method, suffix) => {
      for (const person of ['kolya', 'alla'] as const) {
        await call(
          method,
          `${placePath(unknownId, unknownId)}${suffix}`,
          person,
        ).expect(403, forbidden);
      }
    },
  );

  it('lets an admin put a dish in', async () => {
    const category = await createCategory('Տաք ուտեստներ');
    const dish = await createDish('Խորոված');

    await call('put', placePath(category, dish), 'olga').expect(204);
  });
});
