import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import { Client } from 'pg';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const sorted = (ids: string[]) => [...ids].sort();

describe('the areas and spots tables (ML-0027)', () => {
  const owner = createOwnerPrisma();
  let ownerSql: Client;
  let api: Client;
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;

  let partnerId: string;
  let restaurantA: string;
  let restaurantB: string;
  let menuA: string;
  let menuB: string;
  let areaA: string;
  let areaB: string;
  let spotA: string;
  let deletedSpotA: string;
  let spotB: string;

  const createMenu = async (restaurantId: string) => {
    const { id } = await owner.menu.create({
      data: {
        partnerId,
        restaurantId,
        slug: `m-${randomUUID()}`,
        published: true,
        sortOrder: 1,
      },
      select: { id: true },
    });
    return id;
  };

  const createArea = async (restaurantId: string, name: string) => {
    const { id } = await owner.area.create({
      data: { partnerId, restaurantId, name },
      select: { id: true },
    });
    return id;
  };

  const createSpot = async (
    restaurantId: string,
    number: number,
    code: string,
    deletedAt: Date | null = null,
  ) => {
    const { id } = await owner.spot.create({
      data: { partnerId, restaurantId, number, code, deletedAt },
      select: { id: true },
    });
    return id;
  };

  async function asApiWithContext<Row extends object>(
    context: { partnerId?: string; restaurantId?: string },
    statement: string,
    values: unknown[] = [],
  ): Promise<Row[]> {
    await api.query('begin');
    try {
      await api.query(
        "select set_config('app.current_partner_id', $1, true), set_config('app.current_restaurant_id', $2, true)",
        [context.partnerId ?? '', context.restaurantId ?? ''],
      );
      return (await api.query<Row>(statement, values)).rows;
    } finally {
      await api.query('rollback');
    }
  }

  beforeAll(async () => {
    ownerSql = new Client({
      connectionString: process.env.MIGRATION_DATABASE_URL,
    });
    await ownerSql.connect();
    api = new Client({ connectionString: process.env.DATABASE_URL });
    await api.connect();
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);

    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId: restaurantA } = await createTestRestaurant(
      owner,
      partnerId,
    ));
    ({ restaurantId: restaurantB } = await createTestRestaurant(
      owner,
      partnerId,
    ));
    menuA = await createMenu(restaurantA);
    menuB = await createMenu(restaurantB);
    areaA = await createArea(restaurantA, 'Garden');
    areaB = await createArea(restaurantB, 'Garden');
    spotA = await createSpot(restaurantA, 1, 'abc234');
    deletedSpotA = await createSpot(restaurantA, 2, 'def567', new Date());
    spotB = await createSpot(restaurantB, 1, 'abc234');
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await ownerSql.end();
    await api.end();
    await testingModule.close();
  });

  describe('an area', () => {
    // AC1
    it('refuses a second name of its restaurant that differs only in letter case', async () => {
      await expect(
        ownerSql.query(
          `insert into areas (partner_id, restaurant_id, name) values ($1, $2, 'garden')`,
          [partnerId, restaurantA],
        ),
      ).rejects.toThrow('areas_restaurant_id_lower_name_key');
    });

    // AC9
    it('cannot point at another restaurant’s menu', async () => {
      await expect(
        ownerSql.query(`update areas set menu_id = $1 where id = $2`, [
          menuB,
          areaA,
        ]),
      ).rejects.toThrow('areas_menu_id_restaurant_id_fkey');
    });

    it('takes a menu of its own restaurant', async () => {
      await ownerSql.query(`update areas set menu_id = $1 where id = $2`, [
        menuA,
        areaA,
      ]);

      const area = await owner.area.findUniqueOrThrow({
        where: { id: areaA },
        select: { menuId: true },
      });
      expect(area.menuId).toBe(menuA);
    });
  });

  describe('a spot', () => {
    // AC3, AC6
    it('refuses a number another table of its restaurant had, a deleted one included', async () => {
      await expect(
        ownerSql.query(
          `insert into spots (partner_id, restaurant_id, number, code) values ($1, $2, 2, 'ghj789')`,
          [partnerId, restaurantA],
        ),
      ).rejects.toThrow('spots_restaurant_id_number_key');
    });

    // AC6
    it('refuses a code another table of its restaurant had, a deleted one included', async () => {
      await expect(
        ownerSql.query(
          `insert into spots (partner_id, restaurant_id, number, code) values ($1, $2, 3, 'def567')`,
          [partnerId, restaurantA],
        ),
      ).rejects.toThrow('spots_restaurant_id_code_key');
    });

    it.each([
      ['a capital letter', 'Abc234'],
      ['a dash', 'abc-23'],
      ['nothing', ''],
      ['seventeen characters', 'a'.repeat(17)],
    ])('refuses a code with %s', async (_label, code) => {
      await expect(
        ownerSql.query(
          `insert into spots (partner_id, restaurant_id, number, code) values ($1, $2, 3, $3)`,
          [partnerId, restaurantA, code],
        ),
      ).rejects.toThrow('spots_code_letters_and_digits');
    });

    it('refuses a number below 1', async () => {
      await expect(
        ownerSql.query(
          `insert into spots (partner_id, restaurant_id, number, code) values ($1, $2, 0, 'ghj789')`,
          [partnerId, restaurantA],
        ),
      ).rejects.toThrow('spots_number_from_one');
    });

    // AC9
    it('cannot point at another restaurant’s area or menu', async () => {
      await expect(
        ownerSql.query(`update spots set area_id = $1 where id = $2`, [
          areaB,
          spotA,
        ]),
      ).rejects.toThrow('spots_area_id_restaurant_id_fkey');
      await expect(
        ownerSql.query(`update spots set menu_id = $1 where id = $2`, [
          menuB,
          spotA,
        ]),
      ).rejects.toThrow('spots_menu_id_restaurant_id_fkey');
    });

    it('is never removed by the API', async () => {
      await expect(
        asApiWithContext(
          { partnerId, restaurantId: restaurantA },
          'delete from spots where id = $1',
          [spotA],
        ),
      ).rejects.toThrow('permission denied');
    });
  });

  describe('isolation', () => {
    // AC9
    it('shows a restaurant only its own areas and spots, through the database’s policy', async () => {
      const areasOfA = await asApiWithContext<{ id: string }>(
        { partnerId, restaurantId: restaurantA },
        'select id from areas',
      );
      const spotsOfA = await asApiWithContext<{ id: string }>(
        { partnerId, restaurantId: restaurantA },
        'select id from spots',
      );
      const spotsWithNoRestaurant = await asApiWithContext<{ id: string }>(
        { partnerId },
        'select id from spots',
      );

      expect(areasOfA.map((row) => row.id)).toEqual([areaA]);
      expect(sorted(spotsOfA.map((row) => row.id))).toEqual(
        sorted([spotA, deletedSpotA]),
      );
      expect(spotsWithNoRestaurant).toEqual([]);
    });

    // AC9
    it('shows a restaurant only its own live spots and areas, through the application', async () => {
      const [spotsOfB, areasOfB] = await scopeContext.runWithScope(
        { partnerId, restaurantId: restaurantB },
        async () => [
          await prisma.client.spot.findMany({ select: { id: true } }),
          await prisma.client.area.findMany({ select: { id: true } }),
        ],
      );
      const spotsOfA = await scopeContext.runWithScope(
        { partnerId, restaurantId: restaurantA },
        () => prisma.client.spot.findMany({ select: { id: true } }),
      );

      expect(spotsOfB.map((row) => row.id)).toEqual([spotB]);
      expect(areasOfB.map((row) => row.id)).toEqual([areaB]);
      // The deleted table is hidden by the soft-delete extension.
      expect(spotsOfA.map((row) => row.id)).toEqual([spotA]);
    });
  });
});
