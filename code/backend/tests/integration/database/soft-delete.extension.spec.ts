import type { TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../src/database/prisma.service';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import { TransactionService } from '../../../src/database/transaction.service';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('soft delete, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let prisma: PrismaService;
  let scopeContext: ScopeContextService;
  let transaction: TransactionService;
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule();
    await testingModule.init();
    prisma = testingModule.get(PrismaService);
    scopeContext = testingModule.get(ScopeContextService);
    transaction = testingModule.get(TransactionService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  beforeEach(async () => {
    await owner.menu.deleteMany({ where: { restaurantId } });
  });

  const inScope = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  const createMenu = (slug: string, sortOrder: number) =>
    inScope(() =>
      prisma.client.menu.create({
        data: { slug, published: false, sortOrder } as never,
        select: { id: true },
      }),
    );

  const deleteMenu = (id: string) =>
    inScope(() => prisma.client.menu.delete({ where: { id } }));

  it('keeps a deleted row in the table, marked, instead of removing it', async () => {
    const { id } = await createMenu('bar', 1);

    await deleteMenu(id);

    const stored = await owner.menu.findUniqueOrThrow({ where: { id } });
    expect(stored.deletedAt).toBeInstanceOf(Date);
  });

  it('hides a deleted row from every read and count', async () => {
    const { id: deletedId } = await createMenu('bar', 1);
    const { id: liveId } = await createMenu('main', 2);
    await deleteMenu(deletedId);

    await inScope(async () => {
      await expect(
        prisma.client.menu.findMany({ select: { id: true } }),
      ).resolves.toEqual([{ id: liveId }]);
      await expect(
        prisma.client.menu.findUnique({ where: { id: deletedId } }),
      ).resolves.toBeNull();
      await expect(prisma.client.menu.count()).resolves.toBe(1);
    });
  });

  it('changes nothing on a deleted row through an update', async () => {
    const { id } = await createMenu('bar', 1);
    await deleteMenu(id);

    await expect(
      inScope(() =>
        prisma.client.menu.updateMany({
          where: { id },
          data: { published: true },
        }),
      ),
    ).resolves.toEqual({ count: 0 });
    await expect(
      inScope(() => prisma.client.menu.delete({ where: { id } })),
    ).rejects.toThrow();
  });

  // AC4 — the mechanism: deleted rows are listed and brought back by naming deletedAt
  it('lists deleted rows and brings one back when the where names deletedAt', async () => {
    const { id } = await createMenu('bar', 1);
    await deleteMenu(id);

    await inScope(async () => {
      await expect(
        prisma.client.menu.findMany({
          where: { deletedAt: { not: null } },
          select: { id: true },
        }),
      ).resolves.toEqual([{ id }]);
      await prisma.client.menu.update({
        where: { id, deletedAt: { not: null } },
        data: { deletedAt: null },
      });
      await expect(prisma.client.menu.count()).resolves.toBe(1);
    });
  });

  it("keeps the scope on a delete: another restaurant's menu is not touched", async () => {
    const { restaurantId: otherRestaurantId } = await createTestRestaurant(
      owner,
      partnerId,
    );
    const other = await owner.menu.create({
      data: {
        partnerId,
        restaurantId: otherRestaurantId,
        slug: 'bar',
        published: false,
        sortOrder: 1,
      },
    });

    await expect(deleteMenu(other.id)).rejects.toThrow();
    await expect(
      owner.menu.findUniqueOrThrow({ where: { id: other.id } }),
    ).resolves.toMatchObject({ deletedAt: null });
  });

  it('deletes inside a unit of work, and undoes it with the rest when the work fails', async () => {
    const { id } = await createMenu('bar', 1);

    await expect(
      inScope(() =>
        transaction.run(async () => {
          await prisma.client.menu.delete({ where: { id } });
          throw new Error('the work fails after the delete');
        }),
      ),
    ).rejects.toThrow('the work fails after the delete');

    await expect(
      owner.menu.findUniqueOrThrow({ where: { id } }),
    ).resolves.toMatchObject({ deletedAt: null });
  });

  it('leaves models that are not soft-deleted as they were: a translation is removed', async () => {
    const { id } = await createMenu('bar', 1);
    const translation = await owner.menuTranslation.create({
      data: {
        partnerId,
        restaurantId,
        menuId: id,
        language: 'en',
        name: 'Bar',
      },
    });

    await inScope(() =>
      prisma.client.menuTranslation.delete({ where: { id: translation.id } }),
    );

    await expect(
      owner.menuTranslation.findUnique({ where: { id: translation.id } }),
    ).resolves.toBeNull();
  });
});
