import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../src/app/app.module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  setUpStaffAtRestaurants,
  type HttpMethod,
  type StaffAtRestaurants,
} from '../../support/staff-at-restaurants';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

const notFound = { statusCode: 404, message: 'notFound' };
const forbidden = { statusCode: 403, message: 'forbidden' };
const areaNameTaken = { statusCode: 409, message: 'areaNameTaken' };
const areaHasSpots = { statusCode: 409, message: 'areaHasSpots' };
// Any UUID v7 no row has.
const unknownId = '01936d5e-0000-7000-8000-000000000000';

describe('a restaurant’s areas, through the staff routes (ML-0027)', () => {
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
    await owner.spot.deleteMany({ where: { partnerId } });
    await owner.area.deleteMany({ where: { partnerId } });
    await owner.menuTranslation.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, staff.partnerId);
    await owner.$disconnect();
    await app.close();
  });

  let sortOrder = 0;

  const createMenu = async (
    slug: string,
    restaurantId = staff.restaurantA1.id,
  ) =>
    (
      await owner.menu.create({
        data: {
          partnerId: staff.partnerId,
          restaurantId,
          slug,
          published: true,
          sortOrder: (sortOrder += 1),
          translations: {
            create: [
              {
                partnerId: staff.partnerId,
                language: 'hy',
                name: `Մենյու ${slug}`,
              },
            ],
          },
        },
      })
    ).id;

  const createArea = async (body: object) =>
    (await staff.call('post', '/staff/areas').send(body).expect(201)).body.data
      .id as string;

  const createSpots = async (body: object) =>
    (await staff.call('post', '/staff/spots').send(body).expect(201)).body.data
      .spots as { id: string; number: number }[];

  const list = async () =>
    (await staff.call('get', '/staff/spots').expect(200)).body.data;

  const areaRow = (areaId: string) =>
    owner.area.findUnique({ where: { id: areaId } });

  describe('creating, renaming and giving a menu', () => {
    // AC1
    it('reads "Terrace" back as "Garden" with its menu, and refuses a second "Garden" whatever its letter case', async () => {
      const garden = await createMenu('garden');
      const terrace = await createArea({ name: 'Terrace' });

      await staff
        .call('put', `/staff/areas/${terrace}/name`)
        .send({ name: '  Garden ' })
        .expect(204);
      await staff
        .call('put', `/staff/areas/${terrace}/menu`)
        .send({ menuId: garden })
        .expect(204);
      const second = await staff
        .call('post', '/staff/areas')
        .send({ name: 'garden' })
        .expect(409);

      expect((await list()).areas).toEqual([
        {
          id: terrace,
          name: 'Garden',
          menu: { id: garden, name: 'Մենյու garden', slug: 'garden' },
          spots: [],
        },
      ]);
      expect(second.body).toEqual(areaNameTaken);
    });

    // AC1
    it('refuses renaming to another area’s name', async () => {
      await createArea({ name: 'Garden' });
      const hall = await createArea({ name: 'Hall' });

      const response = await staff
        .call('put', `/staff/areas/${hall}/name`)
        .send({ name: 'GARDEN' })
        .expect(409);

      expect(response.body).toEqual(areaNameTaken);
      expect((await areaRow(hall))?.name).toBe('Hall');
    });

    it('is made with a menu, and its menu removed', async () => {
      const bar = await createMenu('bar');
      const area = await createArea({ name: 'Bar', menuId: bar });
      expect((await areaRow(area))?.menuId).toBe(bar);

      await staff.call('delete', `/staff/areas/${area}/menu`).expect(204);

      expect((await areaRow(area))?.menuId).toBeNull();
    });

    it.each([
      ['an empty name', { name: '   ' }, { name: ['required'] }],
      ['a name too long', { name: 'a'.repeat(121) }, { name: ['tooLong'] }],
    ])('refuses %s', async (_label, body, fields) => {
      const response = await staff
        .call('post', '/staff/areas')
        .send(body)
        .expect(400);

      expect(response.body).toEqual({
        statusCode: 400,
        message: 'validationFailed',
        fields,
      });
    });
  });

  describe('a deleted menu', () => {
    it('is refused for an area', async () => {
      const old = await createMenu('old');
      await owner.menu.update({
        where: { id: old },
        data: { deletedAt: new Date() },
      });
      const terrace = await createArea({ name: 'Terrace' });

      const response = await staff
        .call('put', `/staff/areas/${terrace}/menu`)
        .send({ menuId: old })
        .expect(404);

      expect(response.body).toEqual(notFound);
      expect((await areaRow(terrace))?.menuId).toBeNull();
    });
  });

  describe('deleting', () => {
    // AC2
    it('removes an empty area at once', async () => {
      const terrace = await createArea({ name: 'Terrace' });

      await staff.call('delete', `/staff/areas/${terrace}`).expect(204);

      expect(await areaRow(terrace)).toBeNull();
      expect((await list()).areas).toEqual([]);
    });

    // AC2
    it('moves the tables first, with the chosen menus, numbers and codes unchanged, then removes the area', async () => {
      const own = await createMenu('own');
      const main = await createMenu('main');
      const terrace = await createArea({ name: 'Terrace' });
      const hall = await createArea({ name: 'Hall', menuId: main });
      const [first, second] = await createSpots({
        quantity: 2,
        areaId: terrace,
      });
      const [third] = await createSpots({
        quantity: 1,
        areaId: terrace,
        menuId: own,
      });
      const codesBefore = await owner.spot.findMany({
        where: { areaId: terrace },
        select: { id: true, number: true, code: true },
        orderBy: { number: 'asc' },
      });

      const tooEarly = await staff
        .call('delete', `/staff/areas/${terrace}`)
        .expect(409);
      await staff
        .call('post', `/staff/areas/${terrace}/move-spots`)
        .send({ areaId: hall, keepOwnMenus: false })
        .expect(204);
      await staff.call('delete', `/staff/areas/${terrace}`).expect(204);

      expect(tooEarly.body).toEqual(areaHasSpots);
      expect(await areaRow(terrace)).toBeNull();
      const mainMenu = { id: main, name: 'Մենյու main', slug: 'main' };
      expect((await list()).areas).toEqual([
        {
          id: hall,
          name: 'Hall',
          menu: mainMenu,
          spots: [first, second, third].map((spot) => ({
            ...spot,
            menu: mainMenu,
            menuFrom: 'area',
          })),
        },
      ]);
      await expect(
        owner.spot.findMany({
          where: { areaId: hall },
          select: { id: true, number: true, code: true },
          orderBy: { number: 'asc' },
        }),
      ).resolves.toEqual(codesBefore);
    });

    // AC2
    it('keeps the tables’ own menus when asked, and moves them to "No area" with null', async () => {
      const own = await createMenu('own');
      const terrace = await createArea({ name: 'Terrace' });
      const [spot] = await createSpots({
        quantity: 1,
        areaId: terrace,
        menuId: own,
      });

      await staff
        .call('post', `/staff/areas/${terrace}/move-spots`)
        .send({ areaId: null, keepOwnMenus: true })
        .expect(204);
      await staff.call('delete', `/staff/areas/${terrace}`).expect(204);

      expect((await list()).spotsWithoutArea).toEqual([
        {
          ...spot,
          menu: { id: own, name: 'Մենյու own', slug: 'own' },
          menuFrom: 'spot',
        },
      ]);
    });

    it('moves nothing, and clears no menu, when the tables are moved into their own area', async () => {
      const own = await createMenu('own');
      const terrace = await createArea({ name: 'Terrace' });
      const [spot] = await createSpots({
        quantity: 1,
        areaId: terrace,
        menuId: own,
      });

      await staff
        .call('post', `/staff/areas/${terrace}/move-spots`)
        .send({ areaId: terrace, keepOwnMenus: false })
        .expect(204);

      const row = await owner.spot.findUniqueOrThrow({
        where: { id: spot.id },
      });
      expect(row.areaId).toBe(terrace);
      expect(row.menuId).toBe(own);
    });

    it('removes an area whose only table is deleted, and takes the area off that table', async () => {
      const terrace = await createArea({ name: 'Terrace' });
      const [spot] = await createSpots({ quantity: 1, areaId: terrace });
      await staff.call('delete', `/staff/spots/${spot.id}`).expect(204);

      await staff.call('delete', `/staff/areas/${terrace}`).expect(204);

      expect(await areaRow(terrace)).toBeNull();
      const row = await owner.spot.findUniqueOrThrow({
        where: { id: spot.id },
      });
      expect(row.areaId).toBeNull();
      expect(row.deletedAt).not.toBeNull();
    });
  });

  describe('who may', () => {
    const routes: [HttpMethod, string, object?][] = [
      ['post', '/staff/areas', { name: 'Terrace' }],
      ['put', `/staff/areas/${unknownId}/name`, { name: 'Terrace' }],
      ['put', `/staff/areas/${unknownId}/menu`, { menuId: unknownId }],
      ['delete', `/staff/areas/${unknownId}/menu`],
      [
        'post',
        `/staff/areas/${unknownId}/move-spots`,
        { areaId: null, keepOwnMenus: true },
      ],
      ['delete', `/staff/areas/${unknownId}`],
    ];

    // AC8
    it.each(
      routes.flatMap(([method, path, body]) =>
        (['kolya', 'alla'] as const).map(
          (person) => [person, method, path, body] as const,
        ),
      ),
    )('refuses %s on %s %s', async (person, method, path, body) => {
      const response = await staff
        .call(method, path, person)
        .send(body)
        .expect(403);

      expect(response.body).toEqual(forbidden);
    });

    it('lets the Admin in', async () => {
      await staff
        .call('post', '/staff/areas', 'olga')
        .send({ name: 'Terrace' })
        .expect(201);
    });
  });

  describe('another restaurant', () => {
    // AC9
    it('never changes or deletes this restaurant’s areas', async () => {
      const terrace = await createArea({ name: 'Terrace' });

      for (const [method, path, body] of [
        ['put', `/staff/areas/${terrace}/name`, { name: 'Garden' }],
        ['delete', `/staff/areas/${terrace}/menu`, undefined],
        [
          'post',
          `/staff/areas/${terrace}/move-spots`,
          { areaId: null, keepOwnMenus: true },
        ],
        ['delete', `/staff/areas/${terrace}`, undefined],
      ] as [HttpMethod, string, object | undefined][]) {
        const response = await staff
          .callAsAnnaAtA2(method, path)
          .send(body)
          .expect(404);
        expect(response.body).toEqual(notFound);
      }

      expect((await areaRow(terrace))?.name).toBe('Terrace');
    });

    // AC9
    it('cannot lend this restaurant’s area its menu, nor take its tables', async () => {
      const otherMenu = await createMenu('other', staff.restaurantA2.id);
      const otherArea = (
        await owner.area.create({
          data: {
            partnerId: staff.partnerId,
            restaurantId: staff.restaurantA2.id,
            name: 'Hall',
          },
        })
      ).id;
      const terrace = await createArea({ name: 'Terrace' });
      await createSpots({ quantity: 1, areaId: terrace });

      await staff
        .call('put', `/staff/areas/${terrace}/menu`)
        .send({ menuId: otherMenu })
        .expect(404);
      await staff
        .call('post', `/staff/areas/${terrace}/move-spots`)
        .send({ areaId: otherArea, keepOwnMenus: true })
        .expect(404);
      await staff
        .call('post', '/staff/areas')
        .send({ name: 'Bar', menuId: otherMenu })
        .expect(404);

      expect((await areaRow(terrace))?.menuId).toBeNull();
      await expect(
        owner.spot.count({ where: { areaId: terrace } }),
      ).resolves.toBe(1);
    });
  });
});
