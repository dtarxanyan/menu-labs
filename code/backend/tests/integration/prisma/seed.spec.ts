import { seedDatabase } from '../../../prisma/seed';
import { createOwnerPrisma } from '../../support/owner-prisma';

describe('the seed', () => {
  const owner = createOwnerPrisma();

  afterAll(async () => {
    const menuLabs = await owner.domain.findUnique({
      where: { hostname: 'menulabs.localhost' },
    });
    if (menuLabs) {
      await owner.restaurant.deleteMany({
        where: { partnerId: menuLabs.partnerId },
      });
      await owner.domain.deleteMany({
        where: { partnerId: menuLabs.partnerId },
      });
      await owner.partner.delete({ where: { id: menuLabs.partnerId } });
    }
    await owner.$disconnect();
  });

  // AC2
  it('creates MenuLabs with menulabs.localhost, and Demo Restaurant at demo', async () => {
    await seedDatabase(owner);

    const menuLabs = await owner.partner.findFirstOrThrow({
      where: { domains: { some: { hostname: 'menulabs.localhost' } } },
      include: { domains: true, restaurants: true },
    });
    expect(menuLabs.name).toBe('MenuLabs');
    expect(menuLabs.domains.map((domain) => domain.hostname)).toEqual([
      'menulabs.localhost',
    ]);
    expect(
      menuLabs.restaurants.map(({ name, slug }) => ({ name, slug })),
    ).toEqual([{ name: 'Demo Restaurant', slug: 'demo' }]);
  });

  // AC2 — run again, as a developer would after resetting nothing
  it('creates nothing new when run a second time', async () => {
    await seedDatabase(owner);

    const partners = await owner.partner.findMany({
      where: { domains: { some: { hostname: 'menulabs.localhost' } } },
      include: { domains: true, restaurants: true },
    });
    expect(partners).toHaveLength(1);
    expect(partners[0].domains).toHaveLength(1);
    expect(partners[0].restaurants).toHaveLength(1);
  });
});
