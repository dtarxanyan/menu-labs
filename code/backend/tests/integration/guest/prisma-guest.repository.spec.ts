import type { TestingModule } from '@nestjs/testing';
import { ScopeContextService } from '../../../src/database/scope-context.service';
import {
  guestRepositoryToken,
  type GuestRepository,
} from '../../../src/guest/guest.repository';
import { GuestModule } from '../../../src/guest/guest.module';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('PrismaGuestRepository, on the real database as the API role (ML-0028)', () => {
  const owner = createOwnerPrisma();
  let testingModule: TestingModule;
  let guests: GuestRepository;
  let scopeContext: ScopeContextService;
  let partnerId: string;
  let restaurantId: string;
  let tableOne: string;
  let tableTwo: string;

  const inPartner = <Result>(work: () => Promise<Result>) =>
    scopeContext.runWithScope({ partnerId, restaurantId }, work);

  const createIdentity = async () =>
    (await owner.identity.create({ data: { audience: 'public' } })).id;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(GuestModule);
    await testingModule.init();
    guests = testingModule.get(guestRepositoryToken);
    scopeContext = testingModule.get(ScopeContextService);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    [tableOne, tableTwo] = await Promise.all(
      [1, 2].map(
        async (number) =>
          (
            await owner.spot.create({
              data: { partnerId, restaurantId, number, code: `table${number}` },
            })
          ).id,
      ),
    );
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  it('makes a guest in the partner, finds it by its hash, and moves its current table', async () => {
    const identityId = await createIdentity();

    const made = await inPartner(() =>
      guests.createGuest({
        identityId,
        secretHash: 'hash-one',
        currentSpotId: tableOne,
      }),
    );
    await inPartner(() => guests.setCurrentSpot(made.id, tableTwo));
    const found = await inPartner(() =>
      guests.findGuestBySecretHash('hash-one'),
    );

    expect(made.partnerId).toBe(partnerId);
    expect(found).toMatchObject({ id: made.id, currentSpotId: tableTwo });
    await expect(
      inPartner(() => guests.findGuestBySecretHash('another-hash')),
    ).resolves.toBeNull();
  });

  it('clears a table from every guest who has it, and only that table', async () => {
    const [first, second, third] = await Promise.all(
      ['a', 'b', 'c'].map(async (label) =>
        inPartner(async () =>
          guests.createGuest({
            identityId: await createIdentity(),
            secretHash: `hash-${label}`,
            currentSpotId: label === 'c' ? tableTwo : tableOne,
          }),
        ),
      ),
    );

    await inPartner(() => guests.clearCurrentSpot(tableOne));

    const rows = await owner.guest.findMany({
      where: { id: { in: [first.id, second.id, third.id] } },
      select: { id: true, currentSpotId: true },
    });
    expect(
      Object.fromEntries(rows.map((row) => [row.id, row.currentSpotId])),
    ).toEqual({
      [first.id]: null,
      [second.id]: null,
      [third.id]: tableTwo,
    });
  });
});
