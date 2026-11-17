import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../../src/app/app.module';
import { hashPassword } from '../../../../src/auth/password';
import { accessTokenCookieName } from '../../../../src/auth/session-cookies';
import { createOwnerPrisma } from '../../../support/owner-prisma';
import { accessTokenAt } from '../../../support/staff-sign-in';
import { startTestApp } from '../../../support/test-app';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestPartner,
} from '../../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const password = 'a-long-password';
const notFound = { statusCode: 404, message: 'notFound' };
// A restaurant that chose no variant gets the default of every kind (SPEC-0002, FR29).
const defaultVariants = {
  menuList: 'standard',
  header: 'standard',
  dishList: 'standard',
  dish: 'standard',
  image: 'standard',
};

describe('reading the menus as a guest', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  // Partner P, one company with restaurant A1 ("Test Restaurant", Armenian). Anna owns
  // the company and makes the menus guests then read.
  let partnerHost: string;
  let partnerId: string;
  let restaurant: { id: string; address: string };
  const tokens: Record<string, string> = {};

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    ({ partnerId, hostname: partnerHost } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerId);
    const { restaurantId } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    restaurant = { id: restaurantId, address: `${slug}.${partnerHost}` };

    const passwordHash = await hashPassword(password);
    for (const [person, role] of [['anna', 'owner']]) {
      const email = `${person}-${randomUUID()}@example.com`;
      const identity = await owner.identity.create({
        data: { email, passwordHash },
      });
      await owner.roleAssignment.create({
        data: {
          partnerId,
          companyId,
          restaurantId: null,
          identityId: identity.id,
          roleId: await findRoleId(owner, role),
        },
      });
      tokens[person] = await accessTokenAt(app, {
        partnerHost,
        restaurantAddress: restaurant.address,
        email,
        password,
      });
    }
  });

  beforeEach(async () => {
    await owner.restaurant.update({
      where: { id: restaurant.id },
      data: { published: true },
    });
  });

  afterEach(async () => {
    await owner.menuHistory.deleteMany({ where: { partnerId } });
    await owner.menuTranslation.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const asGuest = (path: string, address = restaurant.address) =>
    request(app.getHttpServer())
      .get(`/api${path}`)
      .set(requestHostHeader, address);

  /** A menu through the API, as staff make one; `published` and `en` set afterwards. */
  const createMenu = async (
    name: string,
    extra: { published?: boolean; englishName?: string } = {},
  ) => {
    const { id } = (
      await request(app.getHttpServer())
        .post('/api/staff/menus')
        .set(requestHostHeader, restaurant.address)
        .set('Cookie', `${accessTokenCookieName}=${tokens.anna}`)
        .send({ name, description: `${name} description` })
        .expect(201)
    ).body.data as { id: string };
    if (extra.englishName) {
      await request(app.getHttpServer())
        .put(`/api/staff/menus/${id}/texts/en`)
        .set(requestHostHeader, restaurant.address)
        .set('Cookie', `${accessTokenCookieName}=${tokens.anna}`)
        .send({ name: extra.englishName })
        .expect(204);
    }
    if (extra.published) {
      await owner.menu.update({ where: { id }, data: { published: true } });
    }
    return id;
  };

  describe('GET /api/public/menus, the guest’s', () => {
    // AC6
    it('lists only the published menus, in order, with no sign-in', async () => {
      await createMenu('Բար', { published: true });
      await createMenu('Ճաշ');
      await createMenu('Նախաճաշ', { published: true });

      await asGuest('/public/menus').expect(200, {
        data: {
          restaurant: { name: 'Test Restaurant' },
          menus: [
            { slug: 'bar', name: 'Բար' },
            { slug: 'nakhachash', name: 'Նախաճաշ' },
          ],
          componentVariants: defaultVariants,
        },
      });
    });

    // AC6
    it('answers an empty list when no menu is published', async () => {
      await createMenu('Բար');

      await asGuest('/public/menus').expect(200, {
        data: {
          restaurant: { name: 'Test Restaurant' },
          menus: [],
          componentVariants: defaultVariants,
        },
      });
    });

    // AC5
    it('answers a restaurant not published as an unknown address does', async () => {
      await createMenu('Բար', { published: true });
      await owner.restaurant.update({
        where: { id: restaurant.id },
        data: { published: false },
      });

      const unknown = await asGuest(
        '/public/menus',
        `nobody.${partnerHost}`,
      ).expect(404);
      await asGuest('/public/menus').expect(404, unknown.body);
      expect(unknown.body).toEqual(notFound);
    });

    it('gives each name in the language asked for, else in the restaurant’s', async () => {
      await createMenu('Բար', { published: true, englishName: 'Bar' });
      await createMenu('Ճաշ', { published: true });

      const response = await asGuest('/public/menus')
        .set('Accept-Language', 'en-US,en;q=0.9')
        .expect(200);

      expect(response.body.data.menus).toEqual([
        { slug: 'bar', name: 'Bar' },
        { slug: 'chash', name: 'Ճաշ' },
      ]);
    });

    // AC11 — spec AC25. Each kind has one variant yet, so a choice reads as the default;
    // the unit test of ComponentVariantService shows a choice laid over it.
    it('carries every kind once when the restaurant chose a variant of one', async () => {
      // Written as the owner: nothing chooses a variant yet (FR29).
      await owner.componentVariant.create({
        data: {
          partnerId,
          restaurantId: restaurant.id,
          kind: 'header',
          variant: 'standard',
        },
      });
      try {
        const response = await asGuest('/public/menus').expect(200);

        expect(response.body.data.componentVariants).toEqual(defaultVariants);
      } finally {
        await owner.componentVariant.deleteMany({ where: { partnerId } });
      }
    });

    it('is not open on the partner’s domain, where no restaurant is in scope', async () => {
      await asGuest('/public/menus', partnerHost).expect(401);
    });
  });
});
