import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../../src/app/app.module';
import { spotCodeAlphabet } from '../../../src/spot/spot-code';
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
const newCode = new RegExp(`^[${spotCodeAlphabet}]{6}$`);
// Any UUID v7 no row has.
const unknownId = '01936d5e-0000-7000-8000-000000000000';

describe('a restaurant’s tables, through the staff routes (ML-0027)', () => {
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
    await owner.guest.updateMany({
      where: { partnerId },
      data: { currentSpotId: null },
    });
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

  // The rows below are written as the owner, straight, unless the route is under test.
  const ownerColumns = (restaurantId = staff.restaurantA1.id) => ({
    partnerId: staff.partnerId,
    restaurantId,
  });
  let sortOrder = 0;

  const createMenu = async (
    slug: string,
    options: { englishName?: string; restaurantId?: string } = {},
  ) =>
    (
      await owner.menu.create({
        data: {
          ...ownerColumns(options.restaurantId),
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
      })
    ).id;

  const createArea = async (
    name: string,
    options: { menuId?: string; restaurantId?: string } = {},
  ) =>
    (
      await owner.area.create({
        data: {
          ...ownerColumns(options.restaurantId),
          name,
          menuId: options.menuId ?? null,
        },
      })
    ).id;

  const createSpots = (body: object) =>
    staff.call('post', '/staff/spots').send(body);

  const spotRow = (spotId: string) =>
    owner.spot.findUniqueOrThrow({ where: { id: spotId } });

  describe('creating tables', () => {
    // AC3
    it('numbers a new table after the highest one ever, a deleted one included', async () => {
      const first = await createSpots({ quantity: 15 });
      const fifteenth = first.body.data.spots[14];
      await staff.call('delete', `/staff/spots/${fifteenth.id}`).expect(204);

      const next = await createSpots({ quantity: 1 }).expect(201);

      expect(
        first.body.data.spots.map((spot: { number: number }) => spot.number),
      ).toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
      expect(fifteenth.number).toBe(15);
      expect(next.body.data.spots).toEqual([
        { id: expect.any(String), number: 16 },
      ]);
      const numbers = (
        await owner.spot.findMany({
          where: { restaurantId: staff.restaurantA1.id },
          select: { number: true },
        })
      ).map((row) => row.number);
      expect(new Set(numbers).size).toBe(numbers.length);
    });

    // AC4
    it('makes the tables after 10 in the area with the menu, each with a code of its own', async () => {
      await createSpots({ quantity: 10 }).expect(201);
      const terrace = await createArea('Terrace');
      const bar = await createMenu('bar');

      const response = await createSpots({
        quantity: 5,
        areaId: terrace,
        menuId: bar,
      }).expect(201);

      expect(
        response.body.data.spots.map((spot: { number: number }) => spot.number),
      ).toEqual([11, 12, 13, 14, 15]);
      const rows = await owner.spot.findMany({
        where: { areaId: terrace },
        orderBy: { number: 'asc' },
      });
      expect(rows.map((row) => row.number)).toEqual([11, 12, 13, 14, 15]);
      for (const row of rows) {
        expect(row.menuId).toBe(bar);
        expect(row.code).toMatch(newCode);
      }
      expect(new Set(rows.map((row) => row.code)).size).toBe(5);
    });

    // AC4
    it.each([
      [0, 'min'],
      [101, 'max'],
      [2.5, 'isInt'],
    ])('refuses %p tables and makes none', async (quantity, code) => {
      const response = await createSpots({ quantity }).expect(400);

      expect(response.body).toEqual({
        statusCode: 400,
        message: 'validationFailed',
        fields: { quantity: [code] },
      });
      await expect(
        owner.spot.count({ where: { restaurantId: staff.restaurantA1.id } }),
      ).resolves.toBe(0);
    });

    // AC4 — the number is the only name: a name sent along is dropped.
    it('takes no name for a table', async () => {
      const response = await createSpots({ quantity: 1, name: 'VIP' }).expect(
        201,
      );

      const row = await spotRow(response.body.data.spots[0].id);
      expect(Object.keys(row)).not.toContain('name');
      expect(row.number).toBe(1);
    });

    // AC9
    it('refuses another restaurant’s area or menu, and an unknown one', async () => {
      const otherArea = await createArea('Hall', {
        restaurantId: staff.restaurantA2.id,
      });
      const otherMenu = await createMenu('other', {
        restaurantId: staff.restaurantA2.id,
      });

      for (const body of [
        { quantity: 1, areaId: otherArea },
        { quantity: 1, menuId: otherMenu },
        { quantity: 1, areaId: unknownId },
      ]) {
        const response = await createSpots(body).expect(404);
        expect(response.body).toEqual(notFound);
      }
      await expect(
        owner.spot.count({ where: { partnerId: staff.partnerId } }),
      ).resolves.toBe(0);
    });
  });

  describe('a table’s menu', () => {
    it('is set and removed', async () => {
      const bar = await createMenu('bar');
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      await staff
        .call('put', `/staff/spots/${spot.id}/menu`)
        .send({ menuId: bar })
        .expect(204);
      expect((await spotRow(spot.id)).menuId).toBe(bar);

      await staff.call('delete', `/staff/spots/${spot.id}/menu`).expect(204);
      expect((await spotRow(spot.id)).menuId).toBeNull();
    });

    it('refuses a deleted menu', async () => {
      const deleted = await createMenu('old');
      await owner.menu.update({
        where: { id: deleted },
        data: { deletedAt: new Date() },
      });
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      await staff
        .call('put', `/staff/spots/${spot.id}/menu`)
        .send({ menuId: deleted })
        .expect(404);
    });
  });

  describe('moving a table', () => {
    // AC5
    it('keeps its own menu, or clears it to read the new area’s, and never changes its code', async () => {
      const own = await createMenu('own');
      const garden = await createMenu('garden');
      const withMenu = await createArea('Garden', { menuId: garden });
      const withoutMenu = await createArea('Hall');
      const [kept, taken, removed] = (
        await createSpots({ quantity: 3, menuId: own })
      ).body.data.spots;
      const codes = await Promise.all(
        [kept, taken, removed].map(
          async (spot) => (await spotRow(spot.id)).code,
        ),
      );

      await staff
        .call('put', `/staff/spots/${kept.id}/area`)
        .send({ areaId: withMenu, keepOwnMenu: true })
        .expect(204);
      await staff
        .call('put', `/staff/spots/${taken.id}/area`)
        .send({ areaId: withMenu, keepOwnMenu: false })
        .expect(204);
      await staff
        .call('put', `/staff/spots/${removed.id}/area`)
        .send({ areaId: withoutMenu, keepOwnMenu: false })
        .expect(204);

      const list = (await staff.call('get', '/staff/spots').expect(200)).body
        .data;
      const spotsOf = (areaId: string) =>
        list.areas.find((area: { id: string }) => area.id === areaId).spots;
      expect(spotsOf(withMenu)).toEqual([
        {
          id: kept.id,
          number: 1,
          menu: { id: own, name: 'Մենյու own', slug: 'own' },
          menuFrom: 'spot',
        },
        {
          id: taken.id,
          number: 2,
          menu: { id: garden, name: 'Մենյու garden', slug: 'garden' },
          menuFrom: 'area',
        },
      ]);
      expect(spotsOf(withoutMenu)).toEqual([
        { id: removed.id, number: 3, menu: null, menuFrom: null },
      ]);
      await expect(
        Promise.all(
          [kept, taken, removed].map(
            async (spot) => (await spotRow(spot.id)).code,
          ),
        ),
      ).resolves.toEqual(codes);
    });

    // AC5
    it('reads the new area’s menu when it has none of its own, and goes to "No area" with null', async () => {
      const garden = await createMenu('garden');
      const withMenu = await createArea('Garden', { menuId: garden });
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      await staff
        .call('put', `/staff/spots/${spot.id}/area`)
        .send({ areaId: withMenu, keepOwnMenu: true })
        .expect(204);
      const inGarden = (await staff.call('get', '/staff/spots')).body.data;
      await staff
        .call('put', `/staff/spots/${spot.id}/area`)
        .send({ areaId: null, keepOwnMenu: true })
        .expect(204);
      const withNoArea = (await staff.call('get', '/staff/spots')).body.data;

      expect(inGarden.areas[0].spots[0]).toMatchObject({
        menu: { id: garden },
        menuFrom: 'area',
      });
      expect(withNoArea.spotsWithoutArea).toEqual([
        { id: spot.id, number: 1, menu: null, menuFrom: null },
      ]);
    });

    it('refuses a move that names no area at all', async () => {
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      const response = await staff
        .call('put', `/staff/spots/${spot.id}/area`)
        .send({ keepOwnMenu: true })
        .expect(400);

      expect(response.body.fields).toEqual({ areaId: ['required'] });
    });
  });

  describe('deleting a table', () => {
    // spec AC7 (ML-0028): the guest at a deleted table has no current table after.
    it('takes it from every guest whose current table it was, and from no other', async () => {
      const [gone, stays] = (await createSpots({ quantity: 2 })).body.data
        .spots;
      const guestAt = async (spotId: string) => {
        const identity = await owner.identity.create({
          data: { audience: 'public' },
        });
        return owner.guest.create({
          data: {
            partnerId: staff.partnerId,
            identityId: identity.id,
            secretHash: `hash-${spotId}`,
            currentSpotId: spotId,
          },
        });
      };
      const atGone = await guestAt(gone.id);
      const atStays = await guestAt(stays.id);

      await staff.call('delete', `/staff/spots/${gone.id}`).expect(204);

      await expect(
        owner.guest.findUniqueOrThrow({ where: { id: atGone.id } }),
      ).resolves.toMatchObject({ currentSpotId: null });
      await expect(
        owner.guest.findUniqueOrThrow({ where: { id: atStays.id } }),
      ).resolves.toMatchObject({ currentSpotId: stays.id });
    });

    // AC6
    it('takes it off the list and never gives its number or code again', async () => {
      const created = (await createSpots({ quantity: 3 })).body.data.spots;
      const deletedCode = (await spotRow(created[2].id)).code;

      await staff.call('delete', `/staff/spots/${created[2].id}`).expect(204);
      const [next] = (await createSpots({ quantity: 1 }).expect(201)).body.data
        .spots;

      const list = (await staff.call('get', '/staff/spots')).body.data;
      expect(
        list.spotsWithoutArea.map((spot: { number: number }) => spot.number),
      ).toEqual([1, 2, 4]);
      expect(next.number).toBe(4);
      expect((await spotRow(next.id)).code).not.toBe(deletedCode);
      expect((await spotRow(created[2].id)).deletedAt).not.toBeNull();
    });

    it('answers 404 for a table already deleted', async () => {
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;
      await staff.call('delete', `/staff/spots/${spot.id}`).expect(204);

      await staff.call('delete', `/staff/spots/${spot.id}`).expect(404);
    });
  });

  describe('the list', () => {
    // AC7
    it('gives the areas in the order they were made, the tables by number, those with no area last, each menu marked', async () => {
      const bar = await createMenu('bar', { englishName: 'Bar' });
      const main = await createMenu('main', { englishName: 'Main' });
      const terrace = await createArea('Terrace');
      const hall = await createArea('Hall', { menuId: main });
      const [ten, two, one, alone] = await Promise.all(
        [10, 2, 1, 3].map((number) =>
          owner.spot.create({
            data: {
              ...ownerColumns(),
              number,
              code: `code${number}`,
              areaId: number === 3 ? null : hall,
              menuId: number === 2 ? bar : null,
            },
          }),
        ),
      );

      const response = await staff
        .call('get', '/staff/spots')
        .set('Accept-Language', 'en')
        .expect(200);

      expect(response.body).toEqual({
        data: {
          areas: [
            { id: terrace, name: 'Terrace', menu: null, spots: [] },
            {
              id: hall,
              name: 'Hall',
              menu: { id: main, name: 'Main', slug: 'main' },
              spots: [
                {
                  id: one.id,
                  number: 1,
                  menu: { id: main, name: 'Main', slug: 'main' },
                  menuFrom: 'area',
                },
                {
                  id: two.id,
                  number: 2,
                  menu: { id: bar, name: 'Bar', slug: 'bar' },
                  menuFrom: 'spot',
                },
                {
                  id: ten.id,
                  number: 10,
                  menu: { id: main, name: 'Main', slug: 'main' },
                  menuFrom: 'area',
                },
              ],
            },
          ],
          spotsWithoutArea: [
            { id: alone.id, number: 3, menu: null, menuFrom: null },
          ],
        },
      });
    });

    it('still names a menu deleted after it was chosen', async () => {
      const old = await createMenu('old');
      const [spot] = (await createSpots({ quantity: 1, menuId: old })).body.data
        .spots;
      await owner.menu.update({
        where: { id: old },
        data: { deletedAt: new Date() },
      });

      const list = (await staff.call('get', '/staff/spots')).body.data;

      expect(list.spotsWithoutArea).toEqual([
        {
          id: spot.id,
          number: 1,
          menu: { id: old, name: 'Մենյու old', slug: 'old' },
          menuFrom: 'spot',
        },
      ]);
    });
  });

  describe('the cards (ML-0030)', () => {
    const tableLink = (link: string) => {
      const address = new URL(link);
      return {
        host: address.hostname,
        path: address.pathname,
        query: [...address.searchParams],
      };
    };

    // ML-0030 AC1, AC4
    it('gives the restaurant’s name and language and every live table by number, each with its link', async () => {
      const hall = await createArea('Hall');
      const [ten, one, alone, gone] = await Promise.all(
        [10, 1, 3, 4].map((number) =>
          owner.spot.create({
            data: {
              ...ownerColumns(),
              number,
              code: `code${number}`,
              areaId: number === 3 ? null : hall,
              deletedAt: number === 4 ? new Date() : null,
            },
          }),
        ),
      );
      const restaurant = await owner.restaurant.findUniqueOrThrow({
        where: { id: staff.restaurantA1.id },
      });

      const response = await staff
        .call('get', '/staff/spots/cards')
        .expect(200);

      expect(response.body.data.restaurant).toEqual({
        name: restaurant.name,
        language: restaurant.language,
      });
      expect(
        response.body.data.cards.map(
          (card: { id: string; number: number; areaId: string | null }) => ({
            id: card.id,
            number: card.number,
            areaId: card.areaId,
          }),
        ),
      ).toEqual([
        { id: one.id, number: 1, areaId: hall },
        { id: alone.id, number: 3, areaId: null },
        { id: ten.id, number: 10, areaId: hall },
      ]);
      expect(
        response.body.data.cards.map((card: { link: string }) =>
          tableLink(card.link),
        ),
      ).toEqual(
        ['code1', 'code3', 'code10'].map((code) => ({
          host: staff.restaurantA1.address,
          path: '/',
          query: [['table', code]],
        })),
      );
      expect(JSON.stringify(response.body)).not.toContain(gone.id);
    });

    // ML-0030 AC5
    it('lets the Admin in', async () => {
      await staff.call('get', '/staff/spots/cards', 'olga').expect(200);
    });

    // ML-0030 AC5
    it('gives another restaurant only its own tables', async () => {
      await createSpots({ quantity: 2 }).expect(201);

      const atA2 = await staff
        .callAsAnnaAtA2('get', '/staff/spots/cards')
        .expect(200);

      expect(atA2.body.data.cards).toEqual([]);
    });
  });

  describe('who may', () => {
    const routes: [HttpMethod, string, object?][] = [
      ['get', '/staff/spots'],
      // ML-0030 AC5
      ['get', '/staff/spots/cards'],
      ['post', '/staff/spots', { quantity: 1 }],
      ['put', `/staff/spots/${unknownId}/menu`, { menuId: unknownId }],
      ['delete', `/staff/spots/${unknownId}/menu`],
      [
        'put',
        `/staff/spots/${unknownId}/area`,
        { areaId: null, keepOwnMenu: true },
      ],
      ['delete', `/staff/spots/${unknownId}`],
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
        .call('post', '/staff/spots', 'olga')
        .send({ quantity: 1 })
        .expect(201);
    });
  });

  describe('another restaurant', () => {
    // AC9
    it('never sees, changes or deletes this restaurant’s tables', async () => {
      const bar = await createMenu('bar');
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      const listAtA2 = await staff
        .callAsAnnaAtA2('get', '/staff/spots')
        .expect(200);
      const menuAtA2 = await staff
        .callAsAnnaAtA2('put', `/staff/spots/${spot.id}/menu`)
        .send({ menuId: bar })
        .expect(404);
      const moveAtA2 = await staff
        .callAsAnnaAtA2('put', `/staff/spots/${spot.id}/area`)
        .send({ areaId: null, keepOwnMenu: true })
        .expect(404);
      await staff
        .callAsAnnaAtA2('delete', `/staff/spots/${spot.id}`)
        .expect(404);

      expect(listAtA2.body.data).toEqual({ areas: [], spotsWithoutArea: [] });
      expect(menuAtA2.body).toEqual(notFound);
      expect(moveAtA2.body).toEqual(notFound);
      const row = await spotRow(spot.id);
      expect(row.menuId).toBeNull();
      expect(row.deletedAt).toBeNull();
    });

    // AC9
    it('cannot lend this restaurant’s table its menu or area', async () => {
      const otherMenu = await createMenu('other', {
        restaurantId: staff.restaurantA2.id,
      });
      const otherArea = await createArea('Hall', {
        restaurantId: staff.restaurantA2.id,
      });
      const [spot] = (await createSpots({ quantity: 1 })).body.data.spots;

      await staff
        .call('put', `/staff/spots/${spot.id}/menu`)
        .send({ menuId: otherMenu })
        .expect(404);
      await staff
        .call('put', `/staff/spots/${spot.id}/area`)
        .send({ areaId: otherArea, keepOwnMenu: true })
        .expect(404);

      const row = await spotRow(spot.id);
      expect(row.menuId).toBeNull();
      expect(row.areaId).toBeNull();
    });
  });
});
