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

describe("a category's places in menus, on the real application", () => {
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

  const createMenu = async (name: string) =>
    (await call('post', '/staff/menus').send({ name }).expect(201)).body.data
      .id as string;

  const createCategory = async (name: string, menuId?: string) =>
    (await call('post', '/staff/categories').send({ name, menuId }).expect(201))
      .body.data.id as string;

  const placePath = (menuId: string, categoryId: string) =>
    `/staff/menus/${menuId}/categories/${categoryId}`;

  /** The categories of `menuId` in order, deleted ones left out. */
  const categoriesIn = async (menuId: string) =>
    (
      await owner.menuCategory.findMany({
        where: { menuId, category: { deletedAt: null } },
        orderBy: { sortOrder: 'asc' },
        select: { categoryId: true, sortOrder: true },
      })
    ).map((place) => [place.categoryId, place.sortOrder]);

  describe('putting a category in and taking it out', () => {
    it('puts it last; putting it again changes nothing', async () => {
      const menu = await createMenu('Բար');
      const beer = await createCategory('Գարեջուր', menu);
      const snacks = await createCategory('Խորտիկներ');

      await call('put', placePath(menu, snacks)).expect(204);
      await call('put', placePath(menu, snacks)).expect(204);

      await expect(categoriesIn(menu)).resolves.toEqual([
        [beer, 1],
        [snacks, 2],
      ]);
      await expect(
        owner.menuCategory.findFirstOrThrow({
          where: { menuId: menu, categoryId: snacks },
          select: { shown: true, windowStartsAt: true },
        }),
      ).resolves.toEqual({ shown: true, windowStartsAt: null });
      await expect(
        owner.menuHistory.count({
          where: {
            partnerId: staff.partnerId,
            actionName: 'staffMenuCategory.add',
          },
        }),
      ).resolves.toBe(1);
    });

    it('takes it out, closing the gap; the category stays, under "No menu"', async () => {
      const menu = await createMenu('Բար');
      const [beer, wine, snacks] = [
        await createCategory('Գարեջուր', menu),
        await createCategory('Գինի', menu),
        await createCategory('Խորտիկներ', menu),
      ];

      await call('delete', placePath(menu, beer)).expect(204);

      await expect(categoriesIn(menu)).resolves.toEqual([
        [wine, 1],
        [snacks, 2],
      ]);
      const inNoMenu = await call(
        'get',
        '/staff/categories?inMenu=false',
      ).expect(200);
      expect(inNoMenu.body.data.categories).toEqual([
        expect.objectContaining({ id: beer, menus: [] }),
      ]);
    });

    it('answers 404 to taking out a category that is not in the menu', async () => {
      const menu = await createMenu('Բար');
      const category = await createCategory('Գարեջուր');

      await call('delete', placePath(menu, category)).expect(404, notFound);
    });

    it('answers 404 to putting a deleted category in, or into a deleted menu', async () => {
      const [menu, deletedMenu] = [
        await createMenu('Բար'),
        await createMenu('Ճաշ'),
      ];
      const [deletedCategory, category] = [
        await createCategory('Գարեջուր'),
        await createCategory('Գինի'),
      ];
      await call('delete', `/staff/categories/${deletedCategory}`).expect(204);
      await call('delete', `/staff/menus/${deletedMenu}`).expect(204);

      await call('put', placePath(menu, deletedCategory)).expect(404, notFound);
      await call('put', placePath(deletedMenu, category)).expect(404, notFound);
    });
  });

  describe('moving a category in a menu', () => {
    // AC2 — spec AC5, for categories
    it('moves it in one menu and leaves its place in another as it was', async () => {
      const [main, bar] = [await createMenu('Ճաշ'), await createMenu('Բար')];
      const desserts = await createCategory('Աղանդեր', main);
      const soups = await createCategory('Ապուրներ', main);
      const [beer, wine] = [
        await createCategory('Գարեջուր', bar),
        await createCategory('Գինի', bar),
      ];
      await call('put', placePath(bar, desserts)).expect(204);

      await call('put', `${placePath(main, desserts)}/sort-order`)
        .send({ sortOrder: 2 })
        .expect(204);

      await expect(categoriesIn(main)).resolves.toEqual([
        [soups, 1],
        [desserts, 2],
      ]);
      await expect(categoriesIn(bar)).resolves.toEqual([
        [beer, 1],
        [wine, 2],
        [desserts, 3],
      ]);
    });

    it('puts one past the end last and one below 1 first', async () => {
      const menu = await createMenu('Ճաշ');
      const [first, second, third] = [
        await createCategory('Ապուրներ', menu),
        await createCategory('Աղցաններ', menu),
        await createCategory('Աղանդեր', menu),
      ];

      await call('put', `${placePath(menu, first)}/sort-order`)
        .send({ sortOrder: 9 })
        .expect(204);
      await call('put', `${placePath(menu, third)}/sort-order`)
        .send({ sortOrder: 0 })
        .expect(204);

      await expect(categoriesIn(menu)).resolves.toEqual([
        [third, 1],
        [second, 2],
        [first, 3],
      ]);
    });

    it('answers 400 to a sort order that is not a whole number', async () => {
      const menu = await createMenu('Ճաշ');
      const category = await createCategory('Ապուրներ', menu);

      await call('put', `${placePath(menu, category)}/sort-order`)
        .send({ sortOrder: 1.5 })
        .expect(400, validationFailed({ sortOrder: ['isInt'] }));
    });
  });

  describe('the flag and the window of a place', () => {
    it('hides a category in one menu only, and shows it again', async () => {
      const [main, bar] = [await createMenu('Ճաշ'), await createMenu('Բար')];
      const breakfast = await createCategory('Նախաճաշ', main);
      await call('put', placePath(bar, breakfast)).expect(204);

      await call('post', `${placePath(bar, breakfast)}/hide`).expect(204);

      const shownIn = async () =>
        Object.fromEntries(
          (
            await owner.menuCategory.findMany({
              where: { categoryId: breakfast },
              select: { menuId: true, shown: true },
            })
          ).map((place) => [place.menuId, place.shown]),
        );
      await expect(shownIn()).resolves.toEqual({ [main]: true, [bar]: false });
      await expect(
        owner.category.findUniqueOrThrow({
          where: { id: breakfast },
          select: { shown: true },
        }),
      ).resolves.toEqual({ shown: true });

      await call('post', `${placePath(bar, breakfast)}/show`).expect(204);
      await expect(shownIn()).resolves.toEqual({ [main]: true, [bar]: true });
    });

    it('sets a window of its own in one menu, and clears it', async () => {
      const hotel = await createMenu('Հյուրանոց');
      const breakfast = await createCategory('Նախաճաշ', hotel);

      await call('put', `${placePath(hotel, breakfast)}/time-window`)
        .send({ startsAt: '07:00', endsAt: '11:00' })
        .expect(204);
      const windowOfPlace = () =>
        owner.$queryRaw<{ starts: string; ends: string }[]>`
          select window_starts_at::text as starts, window_ends_at::text as ends
          from menu_categories where menu_id = ${hotel}::uuid`;
      await expect(windowOfPlace()).resolves.toEqual([
        { starts: '07:00:00', ends: '11:00:00' },
      ]);

      await call('delete', `${placePath(hotel, breakfast)}/time-window`).expect(
        204,
      );
      await expect(windowOfPlace()).resolves.toEqual([
        { starts: null, ends: null },
      ]);
    });

    // AC4 — for a place's window too
    it('answers 400 to a window whose start equals its end', async () => {
      const hotel = await createMenu('Հյուրանոց');
      const breakfast = await createCategory('Նախաճաշ', hotel);

      await call('put', `${placePath(hotel, breakfast)}/time-window`)
        .send({ startsAt: '07:00', endsAt: '07:00' })
        .expect(400, validationFailed({ endsAt: ['sameAsStart'] }));
    });
  });

  // AC10 — spec AC23
  it('keeps the categories of a deleted menu, and brings them back in their old order', async () => {
    const [main, bar] = [await createMenu('Ճաշ'), await createMenu('Բար')];
    const [soups, salads, drinks] = [
      await createCategory('Ապուրներ', main),
      await createCategory('Աղցաններ', main),
      await createCategory('Ըմպելիքներ', main),
    ];
    await call('put', placePath(bar, drinks)).expect(204);

    await call('delete', `/staff/menus/${main}`).expect(204);

    const listed = (await call('get', '/staff/categories').expect(200)).body
      .data.categories as { id: string; menus: { id: string }[] }[];
    expect(
      listed.map((category) => [
        category.id,
        category.menus.map((menu) => menu.id),
      ]),
    ).toEqual([
      [soups, []],
      [salads, []],
      [drinks, [bar]],
    ]);

    await call('post', `/staff/menus/${main}/restore`).expect(204);

    await expect(categoriesIn(main)).resolves.toEqual([
      [soups, 1],
      [salads, 2],
      [drinks, 3],
    ]);
  });

  it('numbers the categories of a menu brought back 1, 2, 3, when one was deleted while it was', async () => {
    const menu = await createMenu('Ճաշ');
    const [soups, salads, drinks] = [
      await createCategory('Ապուրներ', menu),
      await createCategory('Աղցաններ', menu),
      await createCategory('Ըմպելիքներ', menu),
    ];
    await call('delete', `/staff/menus/${menu}`).expect(204);
    await call('delete', `/staff/categories/${salads}`).expect(204);

    await call('post', `/staff/menus/${menu}/restore`).expect(204);

    await expect(categoriesIn(menu)).resolves.toEqual([
      [soups, 1],
      [drinks, 2],
    ]);
    const [history] = await owner.menuHistory.findMany({
      where: { partnerId: staff.partnerId, actionName: 'staffMenu.restore' },
    });
    expect(history.recordsAfter).toMatchObject({
      menu_categories: [
        expect.objectContaining({ categoryId: drinks, sortOrder: 2 }),
      ],
    });
  });

  // Every row has a body, if only `undefined`: a shorter row would make Jest pass its `done`.
  const routesOfAPlace: [HttpMethod, string, object | undefined][] = [
    ['put', '', undefined],
    ['delete', '', undefined],
    ['put', '/sort-order', { sortOrder: 1 }],
    ['post', '/show', undefined],
    ['post', '/hide', undefined],
    ['put', '/time-window', { startsAt: '08:00', endsAt: '12:00' }],
    ['delete', '/time-window', undefined],
  ];

  // AC12
  it.each(routesOfAPlace)(
    "answers 404 to %s …%s of another restaurant's menu and category",
    async (method, suffix, body) => {
      const menu = await createMenu('Բար');
      const category = await createCategory('Գարեջուր', menu);

      await staff
        .callAsAnnaAtA2(method, `${placePath(menu, category)}${suffix}`)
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

  it('lets an admin put a category in', async () => {
    const menu = await createMenu('Բար');
    const category = await createCategory('Գարեջուր');

    await call('put', placePath(menu, category), 'olga').expect(204);
  });
});
