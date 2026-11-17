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
const forbidden = { statusCode: 403, message: 'forbidden' };

describe('reading the menus as staff: the home page and the deleted list', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  // Partner P, one company with restaurant A1 ("Test Restaurant", Armenian). Anna owns
  // the company, Kolya cooks there, Alla keeps its books — all company-level.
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
    for (const [person, role] of [
      ['anna', 'owner'],
      ['kolya', 'cook'],
      ['alla', 'accountant'],
    ]) {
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

  const asStaff = (path: string, person = 'anna') =>
    asGuest(path).set('Cookie', `${accessTokenCookieName}=${tokens[person]}`);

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

  describe('GET /api/staff/menus', () => {
    // AC5, AC6
    it('lists every menu not deleted, published or not, with the restaurant marked not published', async () => {
      const bar = await createMenu('Բար', { published: true });
      const lunch = await createMenu('Ճաշ');
      const deleted = await createMenu('Նախաճաշ');
      await owner.menu.update({
        where: { id: deleted },
        data: { deletedAt: new Date() },
      });
      await owner.restaurant.update({
        where: { id: restaurant.id },
        data: { published: false },
      });

      await asStaff('/staff/menus').expect(200, {
        data: {
          restaurant: {
            name: 'Test Restaurant',
            language: 'hy',
            published: false,
          },
          menus: [
            {
              id: bar,
              slug: 'bar',
              name: 'Բար',
              description: 'Բար description',
              published: true,
              sortOrder: 1,
            },
            {
              id: lunch,
              slug: 'chash',
              name: 'Ճաշ',
              description: 'Ճաշ description',
              published: false,
              sortOrder: 2,
            },
          ],
          // AC11 — spec AC25: no variant chosen, the default of every kind.
          componentVariants: {
            menuList: 'standard',
            header: 'standard',
            dishList: 'standard',
            dish: 'standard',
            image: 'standard',
          },
        },
      });
    });

    it('gives the name and description of one language together', async () => {
      await createMenu('Բար', { englishName: 'Bar' });

      const response = await asStaff('/staff/menus')
        .set('Accept-Language', 'en')
        .expect(200);

      expect(response.body.data.menus[0]).toMatchObject({
        name: 'Bar',
        description: null,
      });
    });

    // AC7
    it('lets the cook read it, and refuses the accountant with 403', async () => {
      await asStaff('/staff/menus', 'kolya').expect(200);
      await asStaff('/staff/menus', 'alla').expect(403, forbidden);
    });

    it('answers 401 with no sign-in', async () => {
      await asGuest('/staff/menus').expect(401);
    });
  });

  describe('GET /api/staff/menus/deleted', () => {
    it('lists the deleted menus, the last deleted first, with when', async () => {
      const bar = await createMenu('Բար');
      const lunch = await createMenu('Ճաշ');
      await createMenu('Նախաճաշ');
      const barDeletedAt = new Date('2026-11-01T10:00:00.000Z');
      const lunchDeletedAt = new Date('2026-11-02T10:00:00.000Z');
      await owner.menu.update({
        where: { id: bar },
        data: { deletedAt: barDeletedAt },
      });
      await owner.menu.update({
        where: { id: lunch },
        data: { deletedAt: lunchDeletedAt },
      });

      await asStaff('/staff/menus/deleted').expect(200, {
        data: {
          menus: [
            {
              id: lunch,
              slug: 'chash',
              name: 'Ճաշ',
              deletedAt: lunchDeletedAt.toISOString(),
            },
            {
              id: bar,
              slug: 'bar',
              name: 'Բար',
              deletedAt: barDeletedAt.toISOString(),
            },
          ],
        },
      });
    });

    // AC7
    it.each([['kolya'], ['alla']])(
      'refuses %s, a cook or an accountant, with 403',
      async (person) => {
        await asStaff('/staff/menus/deleted', person).expect(403, forbidden);
      },
    );
  });
});
