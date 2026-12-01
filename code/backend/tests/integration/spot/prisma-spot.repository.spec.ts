import type { TestingModule } from '@nestjs/testing';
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
});
