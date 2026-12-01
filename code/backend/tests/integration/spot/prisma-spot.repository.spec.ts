import type { TestingModule } from '@nestjs/testing';
import { NotFoundError } from '../../../src/common/errors/not-found.error';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { SpotNumbersTakenError } from '../../../src/spot/errors/spot-numbers-taken.error';
import {
  spotRepositoryToken,
  type NewSpot,
  type SpotRepository,
} from '../../../src/spot/spot.repository';
import { SpotModule } from '../../../src/spot/spot.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const spot = (number: number, code: string): NewSpot => ({
  number,
  code,
  areaId: null,
  menuId: null,
});

describe('PrismaSpotRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let spots: SpotRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(SpotModule);
    await testingModule.init();
    spots = testingModule.get(spotRepositoryToken);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  it('answers 0 for a restaurant that never had a table', async () => {
    await expect(inRestaurant(() => spots.findHighestNumber())).resolves.toBe(
      0,
    );
  });

  // AC3, AC6
  it('counts a deleted table in the highest number, and hides it from the list', async () => {
    const created = await inRestaurant(() =>
      spots.createSpots([
        spot(2, 'bbb222'),
        spot(1, 'aaa222'),
        spot(3, 'ccc222'),
      ]),
    );
    await inRestaurant(() => spots.deleteSpot(created[2].id));

    expect(created.map((row) => row.number)).toEqual([1, 2, 3]);
    await expect(inRestaurant(() => spots.findHighestNumber())).resolves.toBe(
      3,
    );
    await expect(
      inRestaurant(async () =>
        (await spots.listSpots()).map((row) => row.number),
      ),
    ).resolves.toEqual([1, 2]);
  });

  // AC6
  it('throws SpotNumbersTakenError for a number or a code taken, a deleted table’s included, and makes none', async () => {
    await expect(
      inRestaurant(() =>
        spots.createSpots([spot(4, 'ddd222'), spot(3, 'eee222')]),
      ),
    ).rejects.toBeInstanceOf(SpotNumbersTakenError);
    await expect(
      inRestaurant(() => spots.createSpots([spot(5, 'ccc222')])),
    ).rejects.toBeInstanceOf(SpotNumbersTakenError);
    await expect(owner.spot.count({ where: { restaurantId } })).resolves.toBe(
      3,
    );
  });

  // An area removed after the caller found it: the key refuses the write.
  it('throws NotFoundError when the area a table goes to is gone', async () => {
    const goneAreaId = '01936d5e-0000-7000-8000-000000000000';
    const [table] = await inRestaurant(() => spots.listSpots());

    await expect(
      inRestaurant(() =>
        spots.createSpots([{ ...spot(9, 'fff222'), areaId: goneAreaId }]),
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      inRestaurant(() =>
        spots.moveSpot(table.id, { areaId: goneAreaId, keepOwnMenu: true }),
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when the area an area’s tables go to is gone', async () => {
    const { id: areaId } = await owner.area.create({
      data: { partnerId, restaurantId, name: 'Hall' },
    });
    await owner.spot.updateMany({ where: { restaurantId }, data: { areaId } });

    await expect(
      inRestaurant(() =>
        spots.moveAreaSpots(areaId, {
          areaId: '01936d5e-0000-7000-8000-000000000000',
          keepOwnMenus: true,
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
