import { randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { seedDatabase } from '../../../prisma/seed';
import { seedSettingNames, seedSettings } from '../../../prisma/seed-settings';
import { verifyPassword } from '../../../src/auth/password';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { removeTestPartner } from '../../support/test-data';

describe('the seed', () => {
  const owner = createOwnerPrisma();
  const { demoOwnerEmail, demoOwnerPassword } = seedSettings();

  afterAll(async () => {
    const menuLabs = await owner.domain.findUnique({
      where: { hostname: 'menulabs.localhost' },
    });
    if (menuLabs) {
      await removeTestPartner(owner, menuLabs.partnerId);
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
    // In a company of its own, named after it (ADR-0018).
    await expect(
      owner.company.findUniqueOrThrow({
        where: { id: menuLabs.restaurants[0].companyId },
        select: { partnerId: true, name: true },
      }),
    ).resolves.toEqual({ partnerId: menuLabs.id, name: 'Demo Restaurant' });
  });

  // ML-0011 planning — someone to sign in as locally
  it("makes owner@demo.localhost the Owner of Demo's company, at company level", async () => {
    await seedDatabase(owner);

    const demo = await owner.restaurant.findFirstOrThrow({
      where: {
        slug: 'demo',
        partner: { domains: { some: { hostname: 'menulabs.localhost' } } },
      },
    });
    const identity = await owner.identity.findUniqueOrThrow({
      where: { email: demoOwnerEmail },
      include: {
        roleAssignments: {
          select: {
            partnerId: true,
            companyId: true,
            restaurantId: true,
            role: { select: { name: true } },
          },
        },
      },
    });
    expect(identity.roleAssignments).toEqual([
      {
        partnerId: demo.partnerId,
        companyId: demo.companyId,
        restaurantId: null,
        role: { name: 'owner' },
      },
    ]);
  });

  // The API has no password check yet (ML-0007), so the stored hash is checked here by
  // its own parameters: scrypt$N$r$p$<salt>$<hash>.
  it('stores the password as an scrypt hash that the password matches', async () => {
    await seedDatabase(owner);

    const { passwordHash } = await owner.identity.findUniqueOrThrow({
      where: { email: demoOwnerEmail },
    });
    // A staff identity always has a hash (identities_sign_in_by_audience, ML-0026).
    const [scheme, cost, blockSize, parallelization, salt, hash] = (
      passwordHash ?? ''
    ).split('$');
    const storedKey = Buffer.from(hash, 'base64');
    const derivedKey = scryptSync(
      demoOwnerPassword,
      Buffer.from(salt, 'base64'),
      storedKey.length,
      {
        N: Number(cost),
        r: Number(blockSize),
        p: Number(parallelization),
        maxmem: 2 * 128 * Number(cost) * Number(blockSize),
      },
    );
    expect(scheme).toBe('scrypt');
    expect(timingSafeEqual(derivedKey, storedKey)).toBe(true);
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
    await expect(
      owner.company.count({ where: { partnerId: partners[0].id } }),
    ).resolves.toBe(1);
    await expect(
      owner.identity.count({ where: { email: demoOwnerEmail } }),
    ).resolves.toBe(1);
    await expect(
      owner.roleAssignment.count({ where: { partnerId: partners[0].id } }),
    ).resolves.toBe(1);
  });

  // SPEC-0002 FR1 — published on every run, as the migration left it unpublished
  it('publishes Demo Restaurant, and publishes it again when run once more', async () => {
    await seedDatabase(owner);
    const demo = await owner.restaurant.findFirstOrThrow({
      where: {
        slug: 'demo',
        partner: { domains: { some: { hostname: 'menulabs.localhost' } } },
      },
      select: {
        id: true,
        published: true,
        timeZone: true,
        currency: true,
        language: true,
      },
    });
    expect(demo).toMatchObject({
      published: true,
      timeZone: 'Asia/Yerevan',
      currency: 'AMD',
      language: 'hy',
    });

    await owner.restaurant.update({
      where: { id: demo.id },
      data: { published: false },
    });
    await seedDatabase(owner);

    await expect(
      owner.restaurant.findUniqueOrThrow({
        where: { id: demo.id },
        select: { published: true },
      }),
    ).resolves.toEqual({ published: true });
  });

  // SPEC-0002 FR2, FR35 — Demo's menus, published, in the three languages, on every run
  it('gives Demo Restaurant its three published menus, once, on every run', async () => {
    await seedDatabase(owner);
    await seedDatabase(owner);

    const menus = await owner.menu.findMany({
      where: {
        restaurant: {
          slug: 'demo',
          partner: { domains: { some: { hostname: 'menulabs.localhost' } } },
        },
      },
      select: {
        slug: true,
        published: true,
        sortOrder: true,
        translations: {
          select: { language: true, name: true },
          orderBy: { language: 'asc' },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
    expect(menus).toEqual([
      {
        slug: 'main',
        published: true,
        sortOrder: 1,
        translations: [
          { language: 'hy', name: 'Հիմնական մենյու' },
          { language: 'en', name: 'Main menu' },
          { language: 'ru', name: 'Основное меню' },
        ],
      },
      {
        slug: 'bar',
        published: true,
        sortOrder: 2,
        translations: [
          { language: 'hy', name: 'Բար' },
          { language: 'en', name: 'Bar' },
          { language: 'ru', name: 'Бар' },
        ],
      },
      {
        slug: 'hotel',
        published: true,
        sortOrder: 3,
        translations: [
          { language: 'hy', name: 'Հյուրանոց' },
          { language: 'en', name: 'Hotel' },
          { language: 'ru', name: 'Отель' },
        ],
      },
    ]);
  });

  // ML-0027, AC10
  it('gives Demo "Hall" 1–6, "Terrace" 7–9 and table 10 with the menu "Bar", the same after a second run', async () => {
    const readDemoAreasAndTables = async () => {
      const demo = await owner.restaurant.findFirstOrThrow({
        where: {
          slug: 'demo',
          partner: { domains: { some: { hostname: 'menulabs.localhost' } } },
        },
      });
      const areas = await owner.area.findMany({
        where: { restaurantId: demo.id },
        orderBy: { id: 'asc' },
      });
      const spots = await owner.spot.findMany({
        where: { restaurantId: demo.id },
        include: { area: true, menu: true },
        orderBy: { number: 'asc' },
      });
      return {
        areas: areas.map((area) => ({
          id: area.id,
          name: area.name,
          menuId: area.menuId,
        })),
        spots: spots.map((spot) => ({
          id: spot.id,
          number: spot.number,
          code: spot.code,
          area: spot.area?.name ?? null,
          menu: spot.menu?.slug ?? null,
          deleted: spot.deletedAt !== null,
        })),
      };
    };

    await seedDatabase(owner);
    const first = await readDemoAreasAndTables();
    await seedDatabase(owner);
    const second = await readDemoAreasAndTables();

    expect(first.areas.map((area) => area.name)).toEqual(['Hall', 'Terrace']);
    expect(first.areas.every((area) => area.menuId === null)).toBe(true);
    expect(
      first.spots.map(({ number, code, area, menu, deleted }) => ({
        number,
        code,
        area,
        menu,
        deleted,
      })),
    ).toEqual(
      Array.from({ length: 10 }, (_, index) => {
        const number = index + 1;
        return {
          number,
          code: `demo${String(number).padStart(2, '0')}`,
          area: number <= 6 ? 'Hall' : number <= 9 ? 'Terrace' : null,
          menu: number === 10 ? 'bar' : null,
          deleted: false,
        };
      }),
    );
    expect(second).toEqual(first);
  });

  // ML-0028 — a guest at a Demo table does not stop the seed writing Demo's tables anew.
  it('runs again with a guest at one of Demo’s tables, and leaves that guest without one', async () => {
    await seedDatabase(owner);
    const table = await owner.spot.findFirstOrThrow({
      where: {
        code: 'demo08',
        restaurant: {
          slug: 'demo',
          partner: { domains: { some: { hostname: 'menulabs.localhost' } } },
        },
      },
    });
    const identity = await owner.identity.create({
      data: { audience: 'public' },
    });
    const guest = await owner.guest.create({
      data: {
        partnerId: table.partnerId,
        identityId: identity.id,
        secretHash: 'a-seed-test-hash',
        currentSpotId: table.id,
      },
    });

    await seedDatabase(owner);

    await expect(
      owner.guest.findUniqueOrThrow({ where: { id: guest.id } }),
    ).resolves.toMatchObject({ currentSpotId: null });
  });
});

describe("the seed's settings", () => {
  const owner = createOwnerPrisma();
  const settingsOfTheRun = seedSettingNames.map(
    (name) => [name, process.env[name]] as const,
  );

  afterEach(() => {
    for (const [name, value] of settingsOfTheRun) {
      process.env[name] = value;
    }
  });

  afterAll(async () => {
    await owner.$disconnect();
  });

  // AC5 (ML-0038) — each environment has its own domain and its own demo owner; a run with
  // other settings changes them and adds no second MenuLabs or owner
  it('moves MenuLabs to the domain, and Demo to the email and password, that the settings name', async () => {
    const firstDomain = process.env.SEED_PARTNER_DOMAIN as string;
    const firstEmail = process.env.SEED_DEMO_OWNER_EMAIL as string;
    await seedDatabase(owner);
    const { partnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: firstDomain },
    });

    try {
      const { id: ownerId } = await owner.identity.findUniqueOrThrow({
        where: { email: firstEmail },
      });
      const partnerDomain = `seed-${randomUUID()}.example`;
      const demoOwnerEmail = `owner@${partnerDomain}`;
      process.env.SEED_PARTNER_DOMAIN = partnerDomain;
      process.env.SEED_DEMO_OWNER_EMAIL = demoOwnerEmail;
      process.env.SEED_DEMO_OWNER_PASSWORD = 'another-password';
      await seedDatabase(owner);

      await expect(
        owner.partner.findUniqueOrThrow({
          where: { id: partnerId },
          select: {
            name: true,
            domains: { select: { hostname: true } },
            restaurants: { select: { slug: true } },
            roleAssignments: { select: { identityId: true } },
          },
        }),
      ).resolves.toEqual({
        name: 'MenuLabs',
        domains: [{ hostname: partnerDomain }],
        restaurants: [{ slug: 'demo' }],
        roleAssignments: [{ identityId: ownerId }],
      });
      const { email, passwordHash } = await owner.identity.findUniqueOrThrow({
        where: { id: ownerId },
      });
      expect(email).toBe(demoOwnerEmail);
      await expect(
        verifyPassword('another-password', passwordHash ?? ''),
      ).resolves.toBe(true);
    } finally {
      await removeTestPartner(owner, partnerId);
    }
  });

  // ML-0038 review — the database takes an email in lower case only
  it('writes nothing when the database refuses a setting', async () => {
    const partnersBefore = await owner.partner.count();
    process.env.SEED_DEMO_OWNER_EMAIL = 'Owner@demo.localhost';

    await expect(seedDatabase(owner)).rejects.toThrow(
      'identities_email_lowercase',
    );

    await expect(owner.partner.count()).resolves.toBe(partnersBefore);
  });

  // AC5 (ML-0038) — an empty value counts as missing, as for the API's settings
  it('stops by name when settings are missing, with nothing written', async () => {
    const partnersBefore = await owner.partner.count();
    delete process.env.SEED_PARTNER_DOMAIN;
    process.env.SEED_DEMO_OWNER_PASSWORD = '';

    await expect(seedDatabase(owner)).rejects.toThrow(
      'Missing required settings: SEED_PARTNER_DOMAIN, SEED_DEMO_OWNER_PASSWORD',
    );

    await expect(owner.partner.count()).resolves.toBe(partnersBefore);
  });
});
