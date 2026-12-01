import { createHash, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { guestSecretCookieName } from '../../../src/auth/guest-cookie';
import { restaurantAddressPlaceholder } from '../../../src/config/configuration';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const restaurantSiteTemplate = process.env
  .RESTAURANT_SITE_ADDRESS_TEMPLATE as string;

/** A guest page's address, as the API builds it from the template. */
const pageAt = (restaurantAddress: string, path = '/') =>
  `${restaurantSiteTemplate.replaceAll(restaurantAddressPlaceholder, restaurantAddress)}${path}`;

const sha256 = (secret: string) =>
  createHash('sha256').update(secret).digest('hex');

describe('the table scan and the current table, on the real application (ML-0028)', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let partnerId: string;
  let partnerHost: string;
  let restaurantA: { id: string; address: string };
  let restaurantB: { id: string; address: string };

  const restaurantAt = async () => {
    const { restaurantId } = await createTestRestaurant(owner, partnerId);
    const { slug } = await owner.restaurant.update({
      where: { id: restaurantId },
      data: { published: true },
    });
    return { id: restaurantId, address: `${slug}.${partnerHost}` };
  };

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    ({ partnerId, hostname: partnerHost } = await createTestPartner(owner));
    restaurantA = await restaurantAt();
    restaurantB = await restaurantAt();
  });

  afterEach(async () => {
    const guests = await owner.guest.findMany({
      where: { partnerId },
      select: { identityId: true },
    });
    await owner.guest.deleteMany({ where: { partnerId } });
    await owner.identity.deleteMany({
      where: { id: { in: guests.map((guest) => guest.identityId) } },
    });
    await owner.spot.deleteMany({ where: { partnerId } });
    await owner.area.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
    await owner.restaurant.updateMany({
      where: { partnerId },
      data: { published: true },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await app.close();
  });

  let sortOrder = 0;
  const createMenu = async (
    slug: string,
    options: { published?: boolean; restaurantId?: string } = {},
  ) =>
    (
      await owner.menu.create({
        data: {
          partnerId,
          restaurantId: options.restaurantId ?? restaurantA.id,
          slug,
          published: options.published ?? true,
          sortOrder: (sortOrder += 1),
        },
      })
    ).id;

  const createTable = async (
    number: number,
    code: string,
    options: {
      menuId?: string;
      areaId?: string;
      restaurantId?: string;
      deleted?: boolean;
    } = {},
  ) =>
    owner.spot.create({
      data: {
        partnerId,
        restaurantId: options.restaurantId ?? restaurantA.id,
        number,
        code,
        menuId: options.menuId ?? null,
        areaId: options.areaId ?? null,
        deletedAt: options.deleted ? new Date() : null,
      },
    });

  const scan = (
    table: string | undefined,
    options: { address?: string; guestSecret?: string } = {},
  ) => {
    const call = request(app.getHttpServer())
      .get('/api/public/spots/scan')
      .query(table === undefined ? {} : { table })
      .set(requestHostHeader, options.address ?? restaurantA.address);
    return options.guestSecret
      ? call.set('Cookie', `${guestSecretCookieName}=${options.guestSecret}`)
      : call;
  };

  const currentAt = (address: string, guestSecret?: string) => {
    const call = request(app.getHttpServer())
      .get('/api/public/spots/current')
      .set(requestHostHeader, address);
    return guestSecret
      ? call.set('Cookie', `${guestSecretCookieName}=${guestSecret}`)
      : call;
  };

  /** The guest cookie a response set, with its attributes, or undefined. */
  const guestCookieOf = (response: request.Response) => {
    const cookies = (response.headers['set-cookie'] ??
      []) as unknown as string[];
    const cookie = cookies.find((line) =>
      line.startsWith(`${guestSecretCookieName}=`),
    );
    if (!cookie) {
      return undefined;
    }
    const [pair, ...attributes] = cookie.split('; ');
    return {
      secret: decodeURIComponent(pair.slice(guestSecretCookieName.length + 1)),
      attributes,
    };
  };

  const guestsOfPartner = () =>
    owner.guest.findMany({
      where: { partnerId },
      include: { identity: true },
    });

  describe('a scan', () => {
    // AC1
    it('makes a guest with a public identity, sets its cookie on the partner’s domain, and keeps the table', async () => {
      const table = await createTable(1, 'abc234');

      const response = await scan('abc234').expect(302);

      expect(response.headers.location).toBe(pageAt(restaurantA.address));
      const cookie = guestCookieOf(response);
      expect(cookie?.attributes).toEqual(
        expect.arrayContaining([
          `Domain=${partnerHost}`,
          'Path=/api',
          'HttpOnly',
          'SameSite=Lax',
        ]),
      );
      const guests = await guestsOfPartner();
      expect(guests).toHaveLength(1);
      expect(guests[0]).toMatchObject({
        secretHash: sha256(cookie?.secret ?? ''),
        currentSpotId: table.id,
        identity: { audience: 'public', email: null, passwordHash: null },
      });
    });

    // AC1
    it('knows the guest by the cookie: no new guest, the new table is the current one', async () => {
      await createTable(1, 'abc234');
      const second = await createTable(2, 'def567');
      const guestSecret = guestCookieOf(await scan('abc234'))?.secret;

      const response = await scan('def567', { guestSecret }).expect(302);

      expect(guestCookieOf(response)).toBeUndefined();
      const guests = await guestsOfPartner();
      expect(guests).toHaveLength(1);
      expect(guests[0].currentSpotId).toBe(second.id);
    });

    // AC1 — a cookie no guest has is a guest to make.
    it('makes a new guest for a cookie it does not know', async () => {
      await createTable(1, 'abc234');

      const response = await scan('abc234', {
        guestSecret: 'nobody-has-this',
      }).expect(302);

      expect(guestCookieOf(response)).toBeDefined();
      await expect(guestsOfPartner()).resolves.toHaveLength(1);
    });

    // AC2
    it('opens the table’s own published menu, else its area’s, else the home page', async () => {
      const bar = await createMenu('bar');
      const terraceMenu = await createMenu('terrace');
      const hidden = await createMenu('hidden', { published: false });
      const withMenu = await owner.area.create({
        data: {
          partnerId,
          restaurantId: restaurantA.id,
          name: 'Terrace',
          menuId: terraceMenu,
        },
      });
      await createTable(10, 'bar010', { menuId: bar });
      await createTable(11, 'hid011', { menuId: hidden, areaId: withMenu.id });
      await createTable(12, 'non012', { menuId: hidden });
      await createTable(13, 'non013');

      const locations = await Promise.all(
        ['bar010', 'hid011', 'non012', 'non013'].map(
          async (code) => (await scan(code).expect(302)).headers.location,
        ),
      );

      expect(locations).toEqual([
        pageAt(restaurantA.address, '/menu/bar'),
        pageAt(restaurantA.address, '/menu/terrace'),
        pageAt(restaurantA.address),
        pageAt(restaurantA.address),
      ]);
    });

    // AC2 — a deleted menu is skipped as an unpublished one is.
    it('skips a deleted menu', async () => {
      const old = await createMenu('old');
      await owner.menu.update({
        where: { id: old },
        data: { deletedAt: new Date() },
      });
      await createTable(1, 'abc234', { menuId: old });

      const response = await scan('abc234').expect(302);

      expect(response.headers.location).toBe(pageAt(restaurantA.address));
    });

    // AC3
    it.each([
      ['an unknown code', 'zzz999'],
      ['another restaurant’s code', 'oth234'],
      ['a deleted table’s code', 'del234'],
      ['a garbled code', 'ABC-234'],
      ['a code too long', 'a'.repeat(17)],
      ['no code', undefined],
    ])(
      'opens the home page for %s, making no guest and no cookie',
      async (_label, code) => {
        await createTable(1, 'oth234', { restaurantId: restaurantB.id });
        await createTable(2, 'del234', { deleted: true });

        const response = await scan(code).expect(302);

        expect(response.headers.location).toBe(pageAt(restaurantA.address));
        expect(guestCookieOf(response)).toBeUndefined();
        await expect(guestsOfPartner()).resolves.toHaveLength(0);
      },
    );

    // AC5
    it('names no table’s code or id in its answer', async () => {
      const bar = await createMenu('bar');
      const table = await createTable(1, 'abc234', { menuId: bar });

      const response = await scan('abc234').expect(302);

      const answer = `${response.headers.location} ${response.text}`;
      expect(answer).not.toContain('abc234');
      expect(answer).not.toContain(table.id);
    });

    // AC7
    it('opens the home page of an unpublished restaurant, and makes nothing', async () => {
      await createTable(1, 'abc234');
      await owner.restaurant.update({
        where: { id: restaurantA.id },
        data: { published: false },
      });

      const response = await scan('abc234').expect(302);

      expect(response.headers.location).toBe(pageAt(restaurantA.address));
      expect(guestCookieOf(response)).toBeUndefined();
      await expect(guestsOfPartner()).resolves.toHaveLength(0);
    });

    // A partner whose main domain is not decided (ADR-0012): the scan fails before it
    // writes, so no guest is left without a cookie (ML-0028 review).
    it('makes no guest when the partner’s domain for the cookie cannot be told', async () => {
      await createTable(1, 'abc234');
      const secondDomain = await owner.domain.create({
        data: { partnerId, hostname: `second-${randomUUID()}.localhost` },
      });
      try {
        await scan('abc234').expect(500);

        await expect(guestsOfPartner()).resolves.toHaveLength(0);
      } finally {
        await owner.domain.delete({ where: { id: secondDomain.id } });
      }
    });

    it('answers 404 on an address that names no restaurant', async () => {
      await scan('abc234', {
        address: `nowhere-${randomUUID()}.${partnerHost}`,
      }).expect(404);
    });
  });

  describe('the current table', () => {
    // AC4, AC5
    it('is the table’s number in its restaurant, and none in another, with no cookie or an unknown one', async () => {
      await createTable(8, 'abc234');
      const guestSecret = guestCookieOf(await scan('abc234'))?.secret;

      const here = await currentAt(restaurantA.address, guestSecret).expect(
        200,
      );
      const elsewhere = await currentAt(
        restaurantB.address,
        guestSecret,
      ).expect(200);
      const noCookie = await currentAt(restaurantA.address).expect(200);
      const unknown = await currentAt(
        restaurantA.address,
        'nobody-has-this',
      ).expect(200);

      expect(here.body).toEqual({ data: { spot: { number: 8 } } });
      expect(elsewhere.body).toEqual({ data: { spot: null } });
      expect(noCookie.body).toEqual({ data: { spot: null } });
      expect(unknown.body).toEqual({ data: { spot: null } });
    });

    // AC4 — a scan in another restaurant of the partner moves it there.
    it('moves to another restaurant of the partner with a scan there', async () => {
      await createTable(8, 'abc234');
      await createTable(3, 'def567', { restaurantId: restaurantB.id });
      const guestSecret = guestCookieOf(await scan('abc234'))?.secret;

      await scan('def567', {
        address: restaurantB.address,
        guestSecret,
      }).expect(302);

      expect((await currentAt(restaurantA.address, guestSecret)).body).toEqual({
        data: { spot: null },
      });
      expect((await currentAt(restaurantB.address, guestSecret)).body).toEqual({
        data: { spot: { number: 3 } },
      });
      await expect(guestsOfPartner()).resolves.toHaveLength(1);
    });

    it('is none once the table is deleted', async () => {
      const table = await createTable(8, 'abc234');
      const guestSecret = guestCookieOf(await scan('abc234'))?.secret;
      await owner.spot.update({
        where: { id: table.id },
        data: { deletedAt: new Date() },
      });

      expect((await currentAt(restaurantA.address, guestSecret)).body).toEqual({
        data: { spot: null },
      });
    });
  });

  describe('the guest cookie on staff routes', () => {
    // AC6
    it.each([
      '/api/staff/spots',
      '/api/auth/session',
      '/api/rbac/allowed-actions',
    ])('is no sign-in on %s', async (path) => {
      await createTable(1, 'abc234');
      const guestSecret = guestCookieOf(await scan('abc234'))?.secret;

      const response = await request(app.getHttpServer())
        .get(path)
        .set(requestHostHeader, restaurantA.address)
        .set('Cookie', `${guestSecretCookieName}=${guestSecret}`)
        .expect(401);

      expect(response.body).toEqual({
        statusCode: 401,
        message: 'unauthorized',
      });
    });
  });
});
