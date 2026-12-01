import type { TestingModule } from '@nestjs/testing';
import {
  areaRepositoryToken,
  type AreaRepository,
} from '../../../src/area/area.repository';
import { AreaModule } from '../../../src/area/area.module';
import { AreaHasSpotsError } from '../../../src/area/errors/area-has-spots.error';
import { AreaNameTakenError } from '../../../src/area/errors/area-name-taken.error';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaAreaRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let areas: AreaRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;

  const inRestaurant = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(AreaModule);
    await testingModule.init();
    areas = testingModule.get(areaRepositoryToken);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // AC1
  it('throws AreaNameTakenError for a name another area has, letter case aside — made or renamed', async () => {
    await inRestaurant(() =>
      areas.createArea({ name: 'Terrace', menuId: null }),
    );
    const hall = await inRestaurant(() =>
      areas.createArea({ name: 'Hall', menuId: null }),
    );

    await expect(
      inRestaurant(() => areas.createArea({ name: 'terrace', menuId: null })),
    ).rejects.toBeInstanceOf(AreaNameTakenError);
    await expect(
      inRestaurant(() => areas.renameArea(hall.id, 'TERRACE')),
    ).rejects.toBeInstanceOf(AreaNameTakenError);
  });

  it('lists the areas in the order they were made', async () => {
    await expect(
      inRestaurant(async () =>
        (await areas.listAreas()).map((area) => area.name),
      ),
    ).resolves.toEqual(['Terrace', 'Hall']);
  });

  // A table put in the area after the caller found it empty: the key refuses the removal.
  it('throws AreaHasSpotsError when a table is still in the area', async () => {
    const garden = await inRestaurant(() =>
      areas.createArea({ name: 'Garden', menuId: null }),
    );
    await owner.spot.create({
      data: {
        partnerId,
        restaurantId,
        number: 1,
        code: 'abc234',
        areaId: garden.id,
      },
    });

    await expect(
      inRestaurant(() => areas.deleteArea(garden.id)),
    ).rejects.toBeInstanceOf(AreaHasSpotsError);
    await expect(owner.area.count({ where: { id: garden.id } })).resolves.toBe(
      1,
    );
  });
});
