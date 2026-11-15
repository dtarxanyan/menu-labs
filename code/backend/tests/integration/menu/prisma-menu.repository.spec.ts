import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { MenuAddressTakenError } from '../../../src/menu/errors/menu-address-taken.error';
import {
  menuRepositoryToken,
  type MenuRepository,
} from '../../../src/menu/menu.repository';
import { MenuModule } from '../../../src/menu/menu.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaMenuRepository, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let menus: MenuRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(MenuModule);
    await testingModule.init();
    menus = testingModule.get(menuRepositoryToken);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // Two menus created at the same moment both find `bar` free; the database lets one in.
  it('throws MenuAddressTakenError when the restaurant already has the slug', async () => {
    const createBar = () =>
      scopeContext.runWithScope({ partnerId, restaurantId }, () =>
        menus.createMenu({ slug: 'bar', published: false, sortOrder: 1 }),
      );
    await createBar();

    await expect(createBar()).rejects.toBeInstanceOf(MenuAddressTakenError);
    await expect(owner.menu.count({ where: { restaurantId } })).resolves.toBe(
      1,
    );
  });
});
