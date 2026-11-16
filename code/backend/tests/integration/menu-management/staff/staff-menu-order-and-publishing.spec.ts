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
const forbidden = { statusCode: 403, message: 'forbidden' };

type Method = 'get' | 'post' | 'put' | 'delete';

describe('ordering, publishing, deleting and restoring menus; publishing the restaurant', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  // Partner P, one company with restaurants A1 and A2. Anna owns the company, Kolya cooks
  // there, Alla keeps its books — all company-level.
  let partnerHost: string;
  let partnerId: string;
  let restaurantA1: { id: string; address: string };
  let restaurantA2: { id: string; address: string };
  const tokens: Record<string, string> = {};
  let annasTokenAtA2: string;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    ({ partnerId, hostname: partnerHost } = await createTestPartner(owner));
    const { companyId } = await createTestCompany(owner, partnerId);
    const restaurantAt = async () => {
      const { restaurantId } = await createTestRestaurant(
        owner,
        partnerId,
        companyId,
      );
      const { slug } = await owner.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
      });
      return { id: restaurantId, address: `${slug}.${partnerHost}` };
    };
    restaurantA1 = await restaurantAt();
    restaurantA2 = await restaurantAt();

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
        restaurantAddress: restaurantA1.address,
        email,
        password,
      });
      if (person === 'anna') {
        annasTokenAtA2 = await accessTokenAt(app, {
          partnerHost,
          restaurantAddress: restaurantA2.address,
          email,
          password,
        });
      }
    }
  });

  beforeEach(async () => {
    await owner.restaurant.update({
      where: { id: restaurantA1.id },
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

  const call = (method: Method, path: string, person = 'anna') =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set(requestHostHeader, restaurantA1.address)
      .set('Cookie', `${accessTokenCookieName}=${tokens[person]}`);

  const createMenu = async (name: string) =>
    (await call('post', '/staff/menus').send({ name }).expect(201)).body
      .data as {
      id: string;
      slug: string;
    };

  /** Five menus, A to E, in that order. */
  const createFiveMenus = async () => {
    const ids: Record<string, string> = {};
    for (const name of ['A', 'B', 'C', 'D', 'E']) {
      ids[name] = (await createMenu(name)).id;
    }
    return ids;
  };

  /** The slugs of the menus not deleted, in order, as staff see them. */
  const order = async () =>
    (await call('get', '/staff/menus').expect(200)).body.data.menus.map(
      (menu: { slug: string }) => menu.slug,
    );

  const guestSlugs = async () => {
    const response = await request(app.getHttpServer())
      .get('/api/public/menus')
      .set(requestHostHeader, restaurantA1.address);
    return response.status === 200
      ? response.body.data.menus.map((menu: { slug: string }) => menu.slug)
      : response.status;
  };

  const lastHistory = async () =>
    owner.menuHistory.findFirstOrThrow({
      where: { partnerId },
      orderBy: { id: 'desc' },
    });

  describe('PUT /api/staff/menus/:id/sort-order', () => {
    it('moves a menu past the end to last, and below 1 to first', async () => {
      const ids = await createFiveMenus();

      await call('put', `/staff/menus/${ids.B}/sort-order`)
        .send({ sortOrder: 9 })
        .expect(204);
      expect(await order()).toEqual(['a', 'c', 'd', 'e', 'b']);

      await call('put', `/staff/menus/${ids.D}/sort-order`)
        .send({ sortOrder: 0 })
        .expect(204);
      expect(await order()).toEqual(['d', 'a', 'c', 'e', 'b']);
    });

    it('records every row the move shifted, before and after', async () => {
      const ids = await createFiveMenus();

      await call('put', `/staff/menus/${ids.D}/sort-order`)
        .send({ sortOrder: 2 })
        .expect(204);

      const history = await lastHistory();
      expect(history.actionName).toBe('staffMenu.move');
      const sortOrders = (records: unknown) =>
        Object.fromEntries(
          (
            records as { menus: { slug: string; sortOrder: number }[] }
          ).menus.map((menu) => [menu.slug, menu.sortOrder]),
        );
      expect(sortOrders(history.recordsBefore)).toEqual({ d: 4, b: 2, c: 3 });
      expect(sortOrders(history.recordsAfter)).toEqual({ d: 2, b: 3, c: 4 });
    });

    it.each([
      ['a fraction', { sortOrder: 1.5 }],
      ['no sort order', {}],
      ['text', { sortOrder: 'first' }],
    ])('answers 400 naming the sort order for %s', async (_case, body) => {
      const { id } = await createMenu('A');

      const response = await call('put', `/staff/menus/${id}/sort-order`)
        .send(body)
        .expect(400);

      expect(Object.keys(response.body.fields)).toEqual(['sortOrder']);
    });
  });

  describe('DELETE /api/staff/menus/:id and POST /api/staff/menus/:id/restore', () => {
    // AC4
    it('keeps a deleted menu’s slug, and gives it back on restore, at its old place', async () => {
      await createMenu('Бар');
      const bar = await createMenu('Bar');
      await createMenu('Ճաշ');
      expect(bar.slug).toBe('bar-2');
      const first = await owner.menu.findFirstOrThrow({
        where: { partnerId, slug: 'bar' },
      });

      await call('delete', `/staff/menus/${first.id}`).expect(204);
      expect(await order()).toEqual(['bar-2', 'chash']);
      await expect(createMenu('Bar')).resolves.toMatchObject({ slug: 'bar-3' });

      await call('post', `/staff/menus/${first.id}/restore`).expect(204);
      expect(await order()).toEqual(['bar', 'bar-2', 'chash', 'bar-3']);
    });

    it('brings a menu back last when fewer menus are left than its old place', async () => {
      const ids = await createFiveMenus();
      await call('delete', `/staff/menus/${ids.E}`).expect(204);
      await call('delete', `/staff/menus/${ids.D}`).expect(204);
      await call('delete', `/staff/menus/${ids.C}`).expect(204);

      await call('post', `/staff/menus/${ids.E}/restore`).expect(204);

      expect(await order()).toEqual(['a', 'b', 'e']);
    });

    it('lists the deleted menu, and takes it off the guest’s page', async () => {
      const { id } = await createMenu('Բար');
      await call('post', `/staff/menus/${id}/publish`).expect(204);
      expect(await guestSlugs()).toEqual(['bar']);

      await call('delete', `/staff/menus/${id}`).expect(204);

      expect(await guestSlugs()).toEqual([]);
      const deleted = await call('get', '/staff/menus/deleted').expect(200);
      expect(deleted.body.data.menus).toEqual([
        expect.objectContaining({ id, slug: 'bar' }),
      ]);
      expect((await lastHistory()).actionName).toBe('staffMenu.delete');
    });

    it('answers 404 to deleting a deleted menu, and to restoring a live one', async () => {
      const { id } = await createMenu('Բար');

      await call('post', `/staff/menus/${id}/restore`).expect(404, notFound);
      await call('delete', `/staff/menus/${id}`).expect(204);
      await call('delete', `/staff/menus/${id}`).expect(404, notFound);
    });
  });

  describe('publishing', () => {
    it('shows a menu to guests when published, and hides it when not', async () => {
      const { id } = await createMenu('Բար');
      expect(await guestSlugs()).toEqual([]);

      await call('post', `/staff/menus/${id}/publish`).expect(204);
      expect(await guestSlugs()).toEqual(['bar']);
      expect((await lastHistory()).actionName).toBe('staffMenu.publish');

      await call('post', `/staff/menus/${id}/unpublish`).expect(204);
      expect(await guestSlugs()).toEqual([]);
    });

    it('opens and closes the guest’s page with the restaurant, and keeps it in the history', async () => {
      await call('post', '/staff/restaurant/unpublish').expect(204);
      expect(await guestSlugs()).toBe(404);
      const unpublished = await lastHistory();
      expect(unpublished).toMatchObject({
        restaurantId: restaurantA1.id,
        actionName: 'staffRestaurant.unpublish',
        recordsBefore: {
          restaurants: [expect.objectContaining({ published: true })],
        },
        recordsAfter: {
          restaurants: [expect.objectContaining({ published: false })],
        },
      });

      await call('post', '/staff/restaurant/publish').expect(204);
      expect(await guestSlugs()).toEqual([]);
    });

    it('writes no history when nothing changes', async () => {
      const { id } = await createMenu('Բար');
      const historyBefore = await owner.menuHistory.count({
        where: { partnerId },
      });

      await call('post', `/staff/menus/${id}/unpublish`).expect(204);
      await call('post', '/staff/restaurant/publish').expect(204);

      await expect(
        owner.menuHistory.count({ where: { partnerId } }),
      ).resolves.toBe(historyBefore);
    });
  });

  // AC7
  it.each([['kolya'], ['alla']])(
    'refuses %s, a cook or an accountant, with 403 on every edit here',
    async (person) => {
      const { id } = await createMenu('Բար');

      await call('put', `/staff/menus/${id}/sort-order`, person)
        .send({ sortOrder: 1 })
        .expect(403, forbidden);
      for (const path of [
        `/staff/menus/${id}/publish`,
        `/staff/menus/${id}/unpublish`,
        `/staff/menus/${id}/restore`,
        '/staff/restaurant/publish',
        '/staff/restaurant/unpublish',
      ]) {
        await call('post', path, person).expect(403, forbidden);
      }
      await call('delete', `/staff/menus/${id}`, person).expect(403, forbidden);
    },
  );

  // AC9
  it('answers 404 for a menu of another restaurant, and leaves it as it was', async () => {
    const { id } = await createMenu('Բար');
    const atA2 = (method: Method, path: string) =>
      request(app.getHttpServer())
        [method](`/api${path}`)
        .set(requestHostHeader, restaurantA2.address)
        .set('Cookie', `${accessTokenCookieName}=${annasTokenAtA2}`);

    await atA2('put', `/staff/menus/${id}/sort-order`)
      .send({ sortOrder: 1 })
      .expect(404, notFound);
    await atA2('post', `/staff/menus/${id}/publish`).expect(404, notFound);
    await atA2('delete', `/staff/menus/${id}`).expect(404, notFound);
    await atA2('post', `/staff/menus/${id}/restore`).expect(404, notFound);

    await expect(
      owner.menu.findUniqueOrThrow({
        where: { id },
        select: { published: true, deletedAt: true },
      }),
    ).resolves.toEqual({ published: false, deletedAt: null });
  });
});
