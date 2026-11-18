import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { TransactionService } from '../../../src/database/transaction.service';
import { MenuHistoryModule } from '../../../src/menu-history/menu-history.module';
import {
  MenuHistoryService,
  type Editor,
} from '../../../src/menu-history/menu-history.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  removeTestIdentities,
  removeTestPartner,
} from '../../support/test-data';

class StopHere extends Error {}

describe('MenuHistoryService, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let scopeContext: ScopeContextService;
  let transaction: TransactionService;
  let menuHistory: MenuHistoryService;
  let partnerId: string;
  let restaurantA1: string;
  let restaurantA2: string;
  let editor: Editor;

  const recordsBefore = {
    menus: [{ id: 'menu-1', sortOrder: 2 }],
    menu_translations: [{ menuId: 'menu-1', language: 'en', name: 'Bar' }],
  };
  const recordsAfter = {
    menus: [{ id: 'menu-1', sortOrder: 1 }],
    menu_translations: [
      { menuId: 'menu-1', language: 'en', name: 'Night bar' },
    ],
  };

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(MenuHistoryModule);
    await testingModule.init();
    scopeContext = testingModule.get(ScopeContextService);
    transaction = testingModule.get(TransactionService);
    menuHistory = testingModule.get(MenuHistoryService);
    ({ partnerId } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerId);
    ({ restaurantId: restaurantA1 } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    ({ restaurantId: restaurantA2 } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    ));
    const identity = await owner.identity.create({
      data: { email: `editor-${partnerId}@example.com`, passwordHash: 'hash' },
      select: { id: true },
    });
    editor = { identityId: identity.id, actionName: 'menu.saveTexts' };
  });

  afterEach(async () => {
    await owner.menuHistory.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await removeTestIdentities(owner, [editor.identityId]);
    await owner.$disconnect();
    await testingModule.close();
  });

  const historyRows = () =>
    owner.menuHistory.findMany({
      where: { partnerId },
      select: {
        partnerId: true,
        restaurantId: true,
        identityId: true,
        actionName: true,
        recordsBefore: true,
        recordsAfter: true,
      },
    });

  // AC8 — the mechanism
  it('writes one row with the editor, the action and both sides, in the restaurant in scope', async () => {
    await scopeContext.runWithScope(
      { partnerId, restaurantId: restaurantA1 },
      () =>
        transaction.run(() =>
          menuHistory.record(editor, recordsBefore, recordsAfter),
        ),
    );

    expect(await historyRows()).toEqual([
      {
        partnerId,
        restaurantId: restaurantA1,
        identityId: editor.identityId,
        actionName: 'menu.saveTexts',
        recordsBefore,
        recordsAfter,
      },
    ]);
  });

  it('leaves out a table with no row on that side', async () => {
    await scopeContext.runWithScope(
      { partnerId, restaurantId: restaurantA1 },
      () =>
        menuHistory.record(
          editor,
          { menus: [], menu_categories: [{ id: 'place-1', sortOrder: 2 }] },
          { menus: [{ id: 'menu-1' }], menu_categories: [] },
        ),
    );

    const [row] = await historyRows();
    expect(row.recordsBefore).toEqual({
      menu_categories: [{ id: 'place-1', sortOrder: 2 }],
    });
    expect(row.recordsAfter).toEqual({ menus: [{ id: 'menu-1' }] });
  });

  it('keeps nothing when the unit of work rolls back', async () => {
    await expect(
      scopeContext.runWithScope({ partnerId, restaurantId: restaurantA1 }, () =>
        transaction.run(async () => {
          await menuHistory.record(editor, recordsBefore, recordsAfter);
          throw new StopHere();
        }),
      ),
    ).rejects.toThrow(StopHere);

    expect(await historyRows()).toEqual([]);
  });

  it('writes into the restaurant in scope, not another of the same partner', async () => {
    await scopeContext.runWithScope(
      { partnerId, restaurantId: restaurantA2 },
      () => menuHistory.record(editor, recordsBefore, recordsAfter),
    );

    expect((await historyRows()).map((row) => row.restaurantId)).toEqual([
      restaurantA2,
    ]);
  });
});
