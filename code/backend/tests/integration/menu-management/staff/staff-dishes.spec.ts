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

describe('dishes, on the real application', () => {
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
    await owner.categoryTranslation.deleteMany({ where: { partnerId } });
    await owner.category.deleteMany({ where: { partnerId } });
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

  /** A category of `restaurant`, named in Armenian and English, written as the owner. */
  const createCategory = async (
    armenianName: string,
    restaurant = staff.restaurantA1,
  ) =>
    (
      await owner.category.create({
        data: {
          partnerId: staff.partnerId,
          restaurantId: restaurant.id,
          shown: true,
          translations: {
            create: [
              {
                partnerId: staff.partnerId,
                language: 'hy',
                name: armenianName,
              },
              {
                partnerId: staff.partnerId,
                language: 'en',
                name: `${armenianName} (en)`,
              },
            ],
          },
        },
        select: { id: true },
      })
    ).id;

  const createDish = async (body: object) =>
    (await call('post', '/staff/dishes').send(body).expect(201)).body.data
      .id as string;

  /** Puts a dish into one more category, last there, as the owner. */
  const placeLast = async (categoryId: string, dishId: string) => {
    const count = await owner.dishCategory.count({ where: { categoryId } });
    await owner.dishCategory.create({
      data: {
        partnerId: staff.partnerId,
        restaurantId: staff.restaurantA1.id,
        categoryId,
        dishId,
        sortOrder: count + 1,
      },
    });
  };

  /** Every place of `categoryId`, deleted dishes too, as dishId → sort order. */
  const sortOrdersIn = async (categoryId: string) =>
    Object.fromEntries(
      (
        await owner.dishCategory.findMany({
          where: { categoryId },
          select: { dishId: true, sortOrder: true },
        })
      ).map((place) => [place.dishId, place.sortOrder]),
    );

  const historyOf = (actionName: string) =>
    owner.menuHistory.findMany({
      where: { partnerId: staff.partnerId, actionName },
    });

  const dishCount = () =>
    owner.dish.count({ where: { partnerId: staff.partnerId } });

  describe('POST /api/staff/dishes', () => {
    it('creates a shown dish with its price, its texts in the restaurant’s language', async () => {
      const response = await call('post', '/staff/dishes')
        .send({ name: 'Խորոված', description: '  Ածուխի վրա  ', price: 2500 })
        .expect(201);

      expect(response.body).toEqual({ data: { id: expect.any(String) } });
      await expect(
        owner.dish.findUniqueOrThrow({
          where: { id: response.body.data.id },
          select: {
            restaurantId: true,
            price: true,
            shown: true,
            translations: {
              select: { language: true, name: true, description: true },
            },
          },
        }),
      ).resolves.toEqual({
        restaurantId: staff.restaurantA1.id,
        price: 2500,
        shown: true,
        translations: [
          { language: 'hy', name: 'Խորոված', description: 'Ածուխի վրա' },
        ],
      });
    });

    it('puts it last in the category named, in the same edit', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const first = await createDish({
        name: 'Խաշլամա',
        price: 3000,
        categoryId: category,
      });

      const second = await createDish({
        name: 'Խորոված',
        price: 2500,
        categoryId: category,
      });

      await expect(sortOrdersIn(category)).resolves.toEqual({
        [first]: 1,
        [second]: 2,
      });
      const [history] = (await historyOf('staffDish.create')).filter(
        (row) =>
          (row.recordsAfter as { dishes: { id: string }[] }).dishes[0].id ===
          second,
      );
      expect(history.recordsAfter).toEqual({
        dishes: [
          expect.objectContaining({ id: second, price: 2500, shown: true }),
        ],
        dish_translations: [
          expect.objectContaining({ dishId: second, name: 'Խորոված' }),
        ],
        dish_categories: [
          expect.objectContaining({
            dishId: second,
            categoryId: category,
            sortOrder: 2,
          }),
        ],
      });
    });

    // AC12
    it("answers 404 for an unknown category or another restaurant's, and creates nothing", async () => {
      const elsewhere = await createCategory('Աղցաններ', staff.restaurantA2);

      for (const categoryId of [unknownId, elsewhere]) {
        await call('post', '/staff/dishes')
          .send({ name: 'Խորոված', price: 2500, categoryId })
          .expect(404, notFound);
      }

      await expect(dishCount()).resolves.toBe(0);
    });

    // AC1, AC13
    it.each([
      ['no name', { price: 100 }, { name: ['required'] }],
      [
        'a 121-character name',
        { name: 'n'.repeat(121), price: 100 },
        { name: ['tooLong'] },
      ],
      [
        'a 501-character description',
        { name: 'Խորոված', description: 'd'.repeat(501), price: 100 },
        { description: ['tooLong'] },
      ],
      [
        'an emoji for a name',
        { name: '🍔', price: 100 },
        { name: ['invalidCharacters'] },
      ],
      ['no price', { name: 'Խորոված' }, { price: ['required'] }],
      ['a price of -1', { name: 'Խորոված', price: -1 }, { price: ['min'] }],
      [
        'a price of 10 000 001',
        { name: 'Խորոված', price: 10_000_001 },
        { price: ['max'] },
      ],
      ['a price of 1.5', { name: 'Խորոված', price: 1.5 }, { price: ['isInt'] }],
      [
        'a category id that is not one',
        { name: 'Խորոված', price: 100, categoryId: 'hot' },
        { categoryId: ['isUuid'] },
      ],
    ])(
      'answers 400 naming the field, and creates nothing, for %s',
      async (_case, body, fields) => {
        await call('post', '/staff/dishes')
          .send(body)
          .expect(400, validationFailed(fields));

        await expect(dishCount()).resolves.toBe(0);
      },
    );

    // AC13
    it('saves "Бургер 1/2", and the prices 0 and 10 000 000', async () => {
      const burger = await createDish({ name: 'Бургер 1/2', price: 0 });
      const caviar = await createDish({ name: 'Խավիար', price: 10_000_000 });

      await expect(
        owner.dish.findMany({
          where: { id: { in: [burger, caviar] } },
          select: { price: true, translations: { select: { name: true } } },
          orderBy: { id: 'asc' },
        }),
      ).resolves.toEqual([
        { price: 0, translations: [{ name: 'Бургер 1/2' }] },
        { price: 10_000_000, translations: [{ name: 'Խավիար' }] },
      ]);
    });

    it('lets an admin create a dish', async () => {
      await call('post', '/staff/dishes', 'olga')
        .send({ name: 'Խորոված', price: 2500 })
        .expect(201);
    });
  });

  describe('GET /api/staff/dishes', () => {
    it('lists every dish not deleted, the oldest first, with the categories it stands in', async () => {
      const [hot, snacks] = [
        await createCategory('Տաք ուտեստներ'),
        await createCategory('Խորտիկներ'),
      ];
      const khachapuri = await createDish({
        name: 'Խաչապուրի',
        price: 2200,
        categoryId: hot,
      });
      await placeLast(snacks, khachapuri);
      const special = await createDish({ name: 'Խոհարարի', price: 5000 });
      await call('put', `/staff/dishes/${special}/texts/en`)
        .send({ name: "Chef's special" })
        .expect(204);

      const response = await call('get', '/staff/dishes')
        .set('Accept-Language', 'en')
        .expect(200);

      // Khachapuri has no English name: the restaurant's, Armenian.
      expect(response.body).toEqual({
        data: {
          dishes: [
            {
              id: khachapuri,
              name: 'Խաչապուրի',
              price: 2200,
              shown: true,
              categories: [
                { id: hot, name: 'Տաք ուտեստներ (en)' },
                { id: snacks, name: 'Խորտիկներ (en)' },
              ],
            },
            {
              id: special,
              name: "Chef's special",
              price: 5000,
              shown: true,
              categories: [],
            },
          ],
        },
      });
    });

    it('keeps only those in no category with inCategory=false, and only those in one with inCategory=true', async () => {
      const category = await createCategory('Տաք ուտեստներ');
      const placed = await createDish({
        name: 'Խորոված',
        price: 2500,
        categoryId: category,
      });
      const unplaced = await createDish({ name: 'Խոհարարի', price: 5000 });

      const ids = async (query: string) =>
        (
          (await call('get', `/staff/dishes${query}`).expect(200)).body.data
            .dishes as { id: string }[]
        ).map((dish) => dish.id);

      await expect(ids('?inCategory=false')).resolves.toEqual([unplaced]);
      await expect(ids('?inCategory=true')).resolves.toEqual([placed]);
    });

    it('counts a dish whose only category is deleted as in no category', async () => {
      const category = await createCategory('Սեզոնային');
      const dish = await createDish({
        name: 'Խաշ',
        price: 4000,
        categoryId: category,
      });
      await owner.category.update({
        where: { id: category },
        data: { deletedAt: new Date() },
      });

      const response = await call(
        'get',
        '/staff/dishes?inCategory=false',
      ).expect(200);

      expect(response.body.data.dishes).toEqual([
        expect.objectContaining({ id: dish, categories: [] }),
      ]);
    });

    it('answers 400 to a filter that is not true or false', async () => {
      await call('get', '/staff/dishes?inCategory=maybe').expect(
        400,
        validationFailed({ inCategory: ['isBoolean'] }),
      );
    });
  });

  describe('the texts of a dish', () => {
    it('saves, reads and removes a language, but refuses to remove the restaurant’s own', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('put', `/staff/dishes/${id}/texts/ru`)
        .send({ name: 'Шашлык', description: 'На углях' })
        .expect(204);
      await call('get', `/staff/dishes/${id}/texts`).expect(200, {
        data: {
          texts: {
            hy: { name: 'Խորոված', description: null },
            ru: { name: 'Шашлык', description: 'На углях' },
          },
        },
      });

      await call('delete', `/staff/dishes/${id}/texts/ru`).expect(204);
      await call('delete', `/staff/dishes/${id}/texts/hy`).expect(
        400,
        validationFailed({ language: ['required'] }),
      );
      await expect(
        owner.dishTranslation.count({ where: { dishId: id } }),
      ).resolves.toBe(1);
    });

    // AC1
    it('answers 400 to a save with no name', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('put', `/staff/dishes/${id}/texts/en`)
        .send({ description: 'On coals' })
        .expect(400, validationFailed({ name: ['required'] }));
    });
  });

  describe('the price', () => {
    it('sets a new price, kept in the history; the same price again changes nothing', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('put', `/staff/dishes/${id}/price`)
        .send({ price: 2800 })
        .expect(204);
      await call('put', `/staff/dishes/${id}/price`)
        .send({ price: 2800 })
        .expect(204);

      await expect(
        owner.dish.findUniqueOrThrow({
          where: { id },
          select: { price: true },
        }),
      ).resolves.toEqual({ price: 2800 });
      const history = await historyOf('staffDish.setPrice');
      expect(history).toHaveLength(1);
      expect(history[0].recordsBefore).toEqual({
        dishes: [expect.objectContaining({ id, price: 2500 })],
      });
      expect(history[0].recordsAfter).toEqual({
        dishes: [expect.objectContaining({ id, price: 2800 })],
      });
    });

    // AC1
    it.each([
      [-1, 'min'],
      [10_000_001, 'max'],
      [1.5, 'isInt'],
    ])(
      'answers 400 to a price of %d, and keeps the old one',
      async (price, code) => {
        const id = await createDish({ name: 'Խորոված', price: 2500 });

        await call('put', `/staff/dishes/${id}/price`)
          .send({ price })
          .expect(400, validationFailed({ price: [code] }));

        await expect(
          owner.dish.findUniqueOrThrow({
            where: { id },
            select: { price: true },
          }),
        ).resolves.toEqual({ price: 2500 });
      },
    );
  });

  describe('showing and hiding', () => {
    // AC8
    it('lets the cook hide and show a dish, each kept in the history with who did it', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('post', `/staff/dishes/${id}/hide`, 'kolya').expect(204);
      await expect(
        owner.dish.findUniqueOrThrow({
          where: { id },
          select: { shown: true },
        }),
      ).resolves.toEqual({ shown: false });
      await call('post', `/staff/dishes/${id}/hide`, 'kolya').expect(204);
      await call('post', `/staff/dishes/${id}/show`, 'kolya').expect(204);

      // The second hide changed nothing, so it left no history.
      const [hidden] = await historyOf('staffDish.hide');
      await expect(historyOf('staffDish.hide')).resolves.toHaveLength(1);
      await expect(historyOf('staffDish.show')).resolves.toHaveLength(1);
      const kolya = await owner.roleAssignment.findFirstOrThrow({
        where: { partnerId: staff.partnerId, role: { name: 'cook' } },
        select: { identityId: true },
      });
      expect(hidden.identityId).toBe(kolya.identityId);
    });

    it('lets the owner and the admin hide a dish too', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('post', `/staff/dishes/${id}/hide`).expect(204);
      await call('post', `/staff/dishes/${id}/show`, 'olga').expect(204);
    });
  });

  describe('deleting and bringing back', () => {
    // AC10 — spec AC21
    it('takes a dish out of every category, another taking its sort order, and brings it back to its old places', async () => {
      const [mains, popular] = [
        await createCategory('Հիմնական'),
        await createCategory('Հանրաճանաչ'),
      ];
      const soup = await createDish({
        name: 'Ապուր',
        price: 1200,
        categoryId: mains,
      });
      const barbecue = await createDish({
        name: 'Խորոված',
        price: 2500,
        categoryId: mains,
      });
      const kebab = await createDish({
        name: 'Քյաբաբ',
        price: 2000,
        categoryId: mains,
      });
      const popularFirst: string[] = [];
      for (const name of ['Թան', 'Լավաշ', 'Գաթա']) {
        popularFirst.push(
          await createDish({ name, price: 500, categoryId: popular }),
        );
      }
      await placeLast(popular, barbecue);
      await expect(sortOrdersIn(popular)).resolves.toMatchObject({
        [barbecue]: 4,
      });

      await call('delete', `/staff/dishes/${barbecue}`).expect(204);

      // While deleted: in neither, kebab at 2 in Mains, and still stored.
      await expect(sortOrdersIn(mains)).resolves.toEqual({
        [soup]: 1,
        [barbecue]: 2,
        [kebab]: 2,
      });
      const listed = (await call('get', '/staff/dishes').expect(200)).body.data
        .dishes as { id: string }[];
      expect(listed.map((dish) => dish.id)).not.toContain(barbecue);
      await expect(
        call('get', '/staff/dishes/deleted').expect(200),
      ).resolves.toMatchObject({
        body: {
          data: {
            dishes: [
              { id: barbecue, name: 'Խորոված', deletedAt: expect.any(String) },
            ],
          },
        },
      });
      await expect(owner.dish.count({ where: { id: barbecue } })).resolves.toBe(
        1,
      );
      const [deleteHistory] = await historyOf('staffDish.delete');
      expect(deleteHistory.recordsAfter).toEqual({
        dishes: [
          expect.objectContaining({
            id: barbecue,
            deletedAt: expect.any(String),
          }),
        ],
        dish_categories: [
          expect.objectContaining({ dishId: kebab, sortOrder: 2 }),
        ],
      });

      await call('post', `/staff/dishes/${barbecue}/restore`).expect(204);

      await expect(sortOrdersIn(mains)).resolves.toEqual({
        [soup]: 1,
        [barbecue]: 2,
        [kebab]: 3,
      });
      await expect(sortOrdersIn(popular)).resolves.toEqual({
        [popularFirst[0]]: 1,
        [popularFirst[1]]: 2,
        [popularFirst[2]]: 3,
        [barbecue]: 4,
      });
      const [restoreHistory] = await historyOf('staffDish.restore');
      expect(restoreHistory.recordsAfter).toEqual({
        dishes: [expect.objectContaining({ id: barbecue, deletedAt: null })],
        dish_categories: [
          expect.objectContaining({ dishId: kebab, sortOrder: 3 }),
        ],
      });
    });

    it('answers 404 to bringing back a dish that is not deleted', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });

      await call('post', `/staff/dishes/${id}/restore`).expect(404, notFound);
    });

    it('answers 404 to any edit of a deleted dish', async () => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });
      await call('delete', `/staff/dishes/${id}`).expect(204);

      await call('post', `/staff/dishes/${id}/hide`, 'kolya').expect(
        404,
        notFound,
      );
      await call('put', `/staff/dishes/${id}/price`)
        .send({ price: 100 })
        .expect(404, notFound);
      await call('get', `/staff/dishes/${id}/texts`).expect(404, notFound);
    });
  });

  // Every row has a body, if only `undefined`: a shorter row would make Jest pass its `done`.
  const routesNamingADish: [HttpMethod, string, object | undefined][] = [
    ['get', '/texts', undefined],
    ['put', '/texts/en', { name: 'Barbecue' }],
    ['delete', '/texts/en', undefined],
    ['put', '/price', { price: 100 }],
    ['post', '/show', undefined],
    ['post', '/hide', undefined],
    ['delete', '', undefined],
    ['post', '/restore', undefined],
  ];

  // AC12
  it.each(routesNamingADish)(
    "answers 404 to %s …%s of another restaurant's dish",
    async (method, suffix, body) => {
      const id = await createDish({ name: 'Խորոված', price: 2500 });
      if (suffix === '/restore') {
        // Only a deleted dish can be brought back: deleted, it is still A1's.
        await call('delete', `/staff/dishes/${id}`).expect(204);
      }
      await staff
        .callAsAnnaAtA2(method, `/staff/dishes/${id}${suffix}`)
        .send(body)
        .expect(404, notFound);
    },
  );

  const everyDishRoute: [HttpMethod, string][] = [
    ['get', '/staff/dishes'],
    ['get', '/staff/dishes/deleted'],
    ['post', '/staff/dishes'],
    ...routesNamingADish.map(
      ([method, suffix]) =>
        [method, `/staff/dishes/${unknownId}${suffix}`] as [HttpMethod, string],
    ),
  ];

  // AC8
  it.each(
    everyDishRoute.filter(
      ([, path]) => !path.endsWith('/show') && !path.endsWith('/hide'),
    ),
  )('refuses the cook %s %s with 403', async (method, path) => {
    await call(method, path, 'kolya').expect(403, forbidden);
  });

  // AC8
  it.each(everyDishRoute)(
    'refuses the accountant %s %s with 403',
    async (method, path) => {
      await call(method, path, 'alla').expect(403, forbidden);
    },
  );
});
