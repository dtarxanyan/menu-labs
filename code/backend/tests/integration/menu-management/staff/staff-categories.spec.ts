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

describe('categories, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let staff: StaffAtRestaurants;
  let menuSlugNumber = 0;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    staff = await setUpStaffAtRestaurants(app, owner);
  });

  afterEach(async () => {
    const { partnerId } = staff;
    await owner.menuHistory.deleteMany({ where: { partnerId } });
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

  /** A menu of A1, named in Armenian and English, written as the owner. */
  const createMenu = async (restaurant = staff.restaurantA1) => {
    menuSlugNumber += 1;
    const menu = await owner.menu.create({
      data: {
        partnerId: staff.partnerId,
        restaurantId: restaurant.id,
        slug: `menu-${menuSlugNumber}`,
        published: true,
        sortOrder: menuSlugNumber,
        translations: {
          create: [
            {
              partnerId: staff.partnerId,
              language: 'hy',
              name: `Մենյու ${menuSlugNumber}`,
            },
            {
              partnerId: staff.partnerId,
              language: 'en',
              name: `Menu ${menuSlugNumber}`,
            },
          ],
        },
      },
      select: { id: true, slug: true },
    });
    return menu;
  };

  const createCategory = async (body: object) =>
    (await call('post', '/staff/categories').send(body).expect(201)).body.data
      .id as string;

  /** Puts a category into one more menu, last there, as the owner. */
  const placeLast = async (menuId: string, categoryId: string) => {
    const count = await owner.menuCategory.count({ where: { menuId } });
    await owner.menuCategory.create({
      data: {
        partnerId: staff.partnerId,
        restaurantId: staff.restaurantA1.id,
        menuId,
        categoryId,
        sortOrder: count + 1,
        shown: true,
      },
    });
  };

  /** Every place of `menuId`, deleted categories too, as categoryId → sort order. */
  const sortOrdersIn = async (menuId: string) =>
    Object.fromEntries(
      (
        await owner.menuCategory.findMany({
          where: { menuId },
          select: { categoryId: true, sortOrder: true },
        })
      ).map((place) => [place.categoryId, place.sortOrder]),
    );

  const historyOf = (actionName: string) =>
    owner.menuHistory.findMany({
      where: { partnerId: staff.partnerId, actionName },
    });

  describe('POST /api/staff/categories', () => {
    it('creates a shown category with no window, its texts in the restaurant’s language', async () => {
      const response = await call('post', '/staff/categories')
        .send({ name: 'Աղցաններ', description: '  Թարմ  ' })
        .expect(201);

      expect(response.body).toEqual({ data: { id: expect.any(String) } });
      await expect(
        owner.category.findUniqueOrThrow({
          where: { id: response.body.data.id },
          select: {
            restaurantId: true,
            shown: true,
            windowStartsAt: true,
            translations: {
              select: { language: true, name: true, description: true },
            },
          },
        }),
      ).resolves.toEqual({
        restaurantId: staff.restaurantA1.id,
        shown: true,
        windowStartsAt: null,
        translations: [
          { language: 'hy', name: 'Աղցաններ', description: 'Թարմ' },
        ],
      });
    });

    it('puts it last in the menu named, in the same edit', async () => {
      const menu = await createMenu();
      const first = await createCategory({ name: 'Ապուրներ', menuId: menu.id });

      const second = await createCategory({
        name: 'Աղցաններ',
        menuId: menu.id,
      });

      await expect(sortOrdersIn(menu.id)).resolves.toEqual({
        [first]: 1,
        [second]: 2,
      });
      const [history] = (await historyOf('staffCategory.create')).filter(
        (row) =>
          (row.recordsAfter as { categories: { id: string }[] }).categories[0]
            .id === second,
      );
      expect(history.recordsAfter).toEqual({
        categories: [expect.objectContaining({ id: second, shown: true })],
        category_translations: [
          expect.objectContaining({ categoryId: second, name: 'Աղցաններ' }),
        ],
        menu_categories: [
          expect.objectContaining({
            categoryId: second,
            menuId: menu.id,
            sortOrder: 2,
          }),
        ],
      });
    });

    // AC12
    it("answers 404 for an unknown menu or another restaurant's, and creates nothing", async () => {
      const elsewhere = await createMenu(staff.restaurantA2);

      for (const menuId of [unknownId, elsewhere.id]) {
        await call('post', '/staff/categories')
          .send({ name: 'Աղցաններ', menuId })
          .expect(404, notFound);
      }

      await expect(
        owner.category.count({ where: { partnerId: staff.partnerId } }),
      ).resolves.toBe(0);
    });

    // AC1, AC13
    it.each([
      ['no name', {}, { name: ['required'] }],
      [
        'a 121-character name',
        { name: 'n'.repeat(121) },
        { name: ['tooLong'] },
      ],
      [
        'a 501-character description',
        { name: 'Աղցաններ', description: 'd'.repeat(501) },
        { description: ['tooLong'] },
      ],
      ['an emoji for a name', { name: '🍔' }, { name: ['invalidCharacters'] }],
      [
        'a menu id that is not one',
        { name: 'Աղցաններ', menuId: 'bar' },
        { menuId: ['isUuid'] },
      ],
    ])(
      'answers 400 naming the field, and creates nothing, for %s',
      async (_case, body, fields) => {
        await call('post', '/staff/categories')
          .send(body)
          .expect(400, validationFailed(fields));

        await expect(
          owner.category.count({ where: { partnerId: staff.partnerId } }),
        ).resolves.toBe(0);
      },
    );

    // AC13
    it('saves "Сок 100%"', async () => {
      const id = await createCategory({ name: 'Сок 100%' });

      await expect(
        owner.categoryTranslation.findFirstOrThrow({
          where: { categoryId: id },
          select: { name: true },
        }),
      ).resolves.toEqual({ name: 'Сок 100%' });
    });

    it('lets an admin create a category', async () => {
      await call('post', '/staff/categories', 'olga')
        .send({ name: 'Աղցաններ' })
        .expect(201);
    });
  });

  describe('GET /api/staff/categories', () => {
    it('lists every category not deleted, the oldest first, with the menus it stands in as links', async () => {
      const [main, bar] = [await createMenu(), await createMenu()];
      const drinks = await createCategory({
        name: 'Ըմպելիքներ',
        menuId: main.id,
      });
      await placeLast(bar.id, drinks);
      const kids = await createCategory({ name: 'Մանկական' });
      await call('put', `/staff/categories/${kids}/time-window`)
        .send({ startsAt: '08:00', endsAt: '12:00' })
        .expect(204);

      const response = await call('get', '/staff/categories')
        .set('Accept-Language', 'en')
        .expect(200);

      // No English name: the restaurant's, Armenian. The menus have English ones.
      expect(response.body).toEqual({
        data: {
          categories: [
            {
              id: drinks,
              name: 'Ըմպելիքներ',
              shown: true,
              timeWindow: null,
              menus: [
                {
                  id: main.id,
                  slug: main.slug,
                  name: expect.stringMatching(/^Menu /),
                },
                {
                  id: bar.id,
                  slug: bar.slug,
                  name: expect.stringMatching(/^Menu /),
                },
              ],
            },
            {
              id: kids,
              name: 'Մանկական',
              shown: true,
              timeWindow: { startsAt: '08:00', endsAt: '12:00' },
              menus: [],
            },
          ],
        },
      });
    });

    it('keeps only those in no menu with inMenu=false, and only those in one with inMenu=true', async () => {
      const menu = await createMenu();
      const placed = await createCategory({
        name: 'Ըմպելիքներ',
        menuId: menu.id,
      });
      const unplaced = await createCategory({ name: 'Մանկական' });

      const ids = async (query: string) =>
        (
          (await call('get', `/staff/categories${query}`).expect(200)).body.data
            .categories as { id: string }[]
        ).map((category) => category.id);

      await expect(ids('?inMenu=false')).resolves.toEqual([unplaced]);
      await expect(ids('?inMenu=true')).resolves.toEqual([placed]);
    });

    it('counts a category whose only menu is deleted as in no menu', async () => {
      const menu = await createMenu();
      const category = await createCategory({
        name: 'Ըմպելիքներ',
        menuId: menu.id,
      });
      await owner.menu.update({
        where: { id: menu.id },
        data: { deletedAt: new Date() },
      });

      const response = await call(
        'get',
        '/staff/categories?inMenu=false',
      ).expect(200);

      expect(response.body.data.categories).toEqual([
        expect.objectContaining({ id: category, menus: [] }),
      ]);
    });

    it('answers 400 to a filter that is not true or false', async () => {
      await call('get', '/staff/categories?inMenu=maybe').expect(
        400,
        validationFailed({ inMenu: ['isBoolean'] }),
      );
    });
  });

  describe('the texts of a category', () => {
    it('saves, reads and removes a language, but refuses to remove the restaurant’s own', async () => {
      const id = await createCategory({ name: 'Աղցաններ' });

      await call('put', `/staff/categories/${id}/texts/ru`)
        .send({ name: 'Салаты', description: 'Свежие' })
        .expect(204);
      await call('get', `/staff/categories/${id}/texts`).expect(200, {
        data: {
          texts: {
            hy: { name: 'Աղցաններ', description: null },
            ru: { name: 'Салаты', description: 'Свежие' },
          },
        },
      });

      await call('delete', `/staff/categories/${id}/texts/ru`).expect(204);
      await call('delete', `/staff/categories/${id}/texts/hy`).expect(
        400,
        validationFailed({ language: ['required'] }),
      );
      await expect(
        owner.categoryTranslation.count({ where: { categoryId: id } }),
      ).resolves.toBe(1);
    });

    // AC1
    it('answers 400 to a save with no name', async () => {
      const id = await createCategory({ name: 'Աղցաններ' });

      await call('put', `/staff/categories/${id}/texts/en`)
        .send({ description: 'Fresh' })
        .expect(400, validationFailed({ name: ['required'] }));
    });
  });

  describe('showing, hiding and the time window', () => {
    it('hides and shows a category, each kept in the history', async () => {
      const id = await createCategory({ name: 'Աղցաններ' });

      await call('post', `/staff/categories/${id}/hide`).expect(204);
      await expect(
        owner.category.findUniqueOrThrow({
          where: { id },
          select: { shown: true },
        }),
      ).resolves.toEqual({ shown: false });
      await call('post', `/staff/categories/${id}/hide`).expect(204);
      await call('post', `/staff/categories/${id}/show`).expect(204);

      // The second hide changed nothing, so it left no history.
      await expect(historyOf('staffCategory.hide')).resolves.toHaveLength(1);
      await expect(historyOf('staffCategory.show')).resolves.toHaveLength(1);
    });

    it('sets a window across midnight, and clears it', async () => {
      const id = await createCategory({ name: 'Կոկտեյլներ' });

      await call('put', `/staff/categories/${id}/time-window`)
        .send({ startsAt: '22:00', endsAt: '02:00' })
        .expect(204);
      const [stored] = (await call('get', '/staff/categories').expect(200)).body
        .data.categories as { timeWindow: unknown }[];
      expect(stored.timeWindow).toEqual({ startsAt: '22:00', endsAt: '02:00' });

      await call('delete', `/staff/categories/${id}/time-window`).expect(204);
      await expect(
        owner.category.findUniqueOrThrow({
          where: { id },
          select: { windowStartsAt: true, windowEndsAt: true },
        }),
      ).resolves.toEqual({ windowStartsAt: null, windowEndsAt: null });
    });

    // AC4
    it.each([
      [
        'a start equal to its end',
        { startsAt: '08:00', endsAt: '08:00' },
        { endsAt: ['sameAsStart'] },
      ],
      [
        'a time that is not one',
        { startsAt: '25:00', endsAt: '08:00' },
        { startsAt: ['invalidTime'] },
      ],
      ['no end', { startsAt: '08:00' }, { endsAt: ['required'] }],
    ])(
      'answers 400 naming the field to %s, and keeps no window',
      async (_case, body, fields) => {
        const id = await createCategory({ name: 'Նախաճաշ' });

        await call('put', `/staff/categories/${id}/time-window`)
          .send(body)
          .expect(400, validationFailed(fields));

        await expect(
          owner.category.findUniqueOrThrow({
            where: { id },
            select: { windowStartsAt: true },
          }),
        ).resolves.toEqual({ windowStartsAt: null });
      },
    );
  });

  describe('deleting and bringing back', () => {
    it('takes a category out of every menu, closing the gap in each, and brings it back to its old places', async () => {
      const [main, bar] = [await createMenu(), await createMenu()];
      const soups = await createCategory({ name: 'Ապուրներ', menuId: main.id });
      const desserts = await createCategory({
        name: 'Աղանդեր',
        menuId: main.id,
      });
      const drinks = await createCategory({
        name: 'Ըմպելիքներ',
        menuId: main.id,
      });
      await placeLast(bar.id, desserts);
      const beer = await createCategory({ name: 'Գարեջուր', menuId: bar.id });

      await call('delete', `/staff/categories/${desserts}`).expect(204);

      await expect(sortOrdersIn(main.id)).resolves.toEqual({
        [soups]: 1,
        [desserts]: 2,
        [drinks]: 2,
      });
      await expect(sortOrdersIn(bar.id)).resolves.toEqual({
        [desserts]: 1,
        [beer]: 1,
      });
      const listed = (await call('get', '/staff/categories').expect(200)).body
        .data.categories as { id: string }[];
      expect(listed.map((category) => category.id)).not.toContain(desserts);
      const deletedList = await call('get', '/staff/categories/deleted').expect(
        200,
      );
      expect(deletedList.body.data.categories).toEqual([
        { id: desserts, name: 'Աղանդեր', deletedAt: expect.any(String) },
      ]);
      const [deleteHistory] = await historyOf('staffCategory.delete');
      expect(deleteHistory.recordsAfter).toEqual({
        categories: [
          expect.objectContaining({
            id: desserts,
            deletedAt: expect.any(String),
          }),
        ],
        menu_categories: expect.arrayContaining([
          expect.objectContaining({ categoryId: drinks, sortOrder: 2 }),
          expect.objectContaining({ categoryId: beer, sortOrder: 1 }),
        ]),
      });

      await call('post', `/staff/categories/${desserts}/restore`).expect(204);

      await expect(sortOrdersIn(main.id)).resolves.toEqual({
        [soups]: 1,
        [desserts]: 2,
        [drinks]: 3,
      });
      await expect(sortOrdersIn(bar.id)).resolves.toEqual({
        [desserts]: 1,
        [beer]: 2,
      });
    });

    it('answers 404 to bringing back a category that is not deleted', async () => {
      const id = await createCategory({ name: 'Աղցաններ' });

      await call('post', `/staff/categories/${id}/restore`).expect(
        404,
        notFound,
      );
    });

    it('answers 404 to any edit of a deleted category', async () => {
      const id = await createCategory({ name: 'Աղցաններ' });
      await call('delete', `/staff/categories/${id}`).expect(204);

      await call('post', `/staff/categories/${id}/hide`).expect(404, notFound);
      await call('get', `/staff/categories/${id}/texts`).expect(404, notFound);
    });
  });

  // Every row has a body, if only `undefined`: a shorter row would make Jest pass its `done`.
  const routesNamingACategory: [HttpMethod, string, object | undefined][] = [
    ['get', '/texts', undefined],
    ['put', '/texts/en', { name: 'Salads' }],
    ['delete', '/texts/en', undefined],
    ['post', '/show', undefined],
    ['post', '/hide', undefined],
    ['put', '/time-window', { startsAt: '08:00', endsAt: '12:00' }],
    ['delete', '/time-window', undefined],
    ['delete', '', undefined],
    ['post', '/restore', undefined],
  ];

  // AC12
  it.each(routesNamingACategory)(
    "answers 404 to %s …%s of another restaurant's category",
    async (method, suffix, body) => {
      const id = await createCategory({ name: 'Աղցաններ' });
      if (suffix === '/restore') {
        // Only a deleted category can be brought back: deleted, it is still A1's.
        await call('delete', `/staff/categories/${id}`).expect(204);
      }
      await staff
        .callAsAnnaAtA2(method, `/staff/categories/${id}${suffix}`)
        .send(body)
        .expect(404, notFound);
    },
  );

  // AC8
  it.each([
    ['get', '/staff/categories'],
    ['get', '/staff/categories/deleted'],
    ['post', '/staff/categories'],
    ...routesNamingACategory.map(
      ([method, suffix]) =>
        [method, `/staff/categories/${unknownId}${suffix}`] as [
          HttpMethod,
          string,
        ],
    ),
  ] as [HttpMethod, string][])(
    'refuses the cook and the accountant %s %s with 403',
    async (method, path) => {
      for (const person of ['kolya', 'alla'] as const) {
        await call(method, path, person).expect(403, forbidden);
      }
    },
  );
});
