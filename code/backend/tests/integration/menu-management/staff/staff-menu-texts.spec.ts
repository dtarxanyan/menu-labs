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
const unknownMenuId = '01900000-0000-7000-8000-000000000000';

type Method = 'get' | 'post' | 'put' | 'delete';

describe('creating a menu and its texts, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  // Partner P, one company with restaurants A1 and A2. Anna owns the company; Olga is its
  // admin, Kolya its cook, Alla its accountant — all company-level, so they sign in.
  let partnerHost: string;
  let partnerId: string;
  let restaurantA1: { id: string; address: string };
  let restaurantA2: { id: string; address: string };
  const tokens: Record<string, string> = {};
  // Anna signed in at A2 too, for what one restaurant must not see of another.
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
      ['olga', 'admin'],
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

  afterEach(async () => {
    await owner.menuHistory.deleteMany({ where: { partnerId } });
    await owner.menuTranslation.deleteMany({ where: { partnerId } });
    await owner.menu.deleteMany({ where: { partnerId } });
  });

  afterAll(async () => {
    // Every person goes with the partner, as each holds a role there.
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await app.close();
  });

  const call = (method: Method, path: string, person = 'anna') =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set(requestHostHeader, restaurantA1.address)
      .set('Cookie', `${accessTokenCookieName}=${tokens[person]}`);

  const callAsAnnaAtA2 = (method: Method, path: string) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set(requestHostHeader, restaurantA2.address)
      .set('Cookie', `${accessTokenCookieName}=${annasTokenAtA2}`);

  const createMenu = async (body: object) =>
    (await call('post', '/staff/menus').send(body).expect(201)).body.data as {
      id: string;
      slug: string;
    };

  const storedTexts = (menuId: string) =>
    owner.menuTranslation.findMany({
      where: { menuId },
      select: { language: true, name: true, description: true },
      orderBy: { language: 'asc' },
    });

  describe('POST /api/staff/menus', () => {
    it('creates an unpublished menu, last, with its texts in the restaurant’s language', async () => {
      await createMenu({ name: 'Բար' });

      const response = await call('post', '/staff/menus')
        .send({ name: 'Ճաշ', description: '  Ամեն օր  ' })
        .expect(201);

      expect(response.body).toEqual({
        data: { id: expect.any(String), slug: 'chash' },
      });
      await expect(
        owner.menu.findUniqueOrThrow({
          where: { id: response.body.data.id },
          select: { restaurantId: true, published: true, sortOrder: true },
        }),
      ).resolves.toEqual({
        restaurantId: restaurantA1.id,
        published: false,
        sortOrder: 2,
      });
      await expect(storedTexts(response.body.data.id)).resolves.toEqual([
        { language: 'hy', name: 'Ճաշ', description: 'Ամեն օր' },
      ]);
    });

    // AC10
    it('makes the slug from the name, accents dropped', async () => {
      await expect(createMenu({ name: 'Café' })).resolves.toMatchObject({
        slug: 'cafe',
      });
    });

    it('numbers the slug of a name the restaurant already has, but not one of another restaurant', async () => {
      await createMenu({ name: 'Бар' });

      await expect(createMenu({ name: 'Бар' })).resolves.toMatchObject({
        slug: 'bar-2',
      });
      const elsewhere = await callAsAnnaAtA2('post', '/staff/menus')
        .send({ name: 'Бар' })
        .expect(201);
      expect(elsewhere.body.data.slug).toBe('bar');
    });

    // AC2, AC10
    it.each([
      ['no name', {}, { name: ['required'] }],
      ['a name of only spaces', { name: '   ' }, { name: ['required'] }],
      [
        'a 121-character name',
        { name: 'n'.repeat(121) },
        { name: ['tooLong'] },
      ],
      [
        'a name with a sign not allowed',
        { name: 'Бар!' },
        { name: ['invalidCharacters'] },
      ],
      [
        'a 501-character description',
        { name: 'Бар', description: 'd'.repeat(501) },
        { description: ['tooLong'] },
      ],
    ])(
      'answers 400 naming the field, and creates nothing, for %s',
      async (_case, body, fields) => {
        await call('post', '/staff/menus').send(body).expect(400, {
          statusCode: 400,
          message: 'validationFailed',
          fields,
        });

        await expect(owner.menu.count({ where: { partnerId } })).resolves.toBe(
          0,
        );
      },
    );

    it('lets an admin create a menu', async () => {
      await call('post', '/staff/menus', 'olga')
        .send({ name: 'Бар' })
        .expect(201);
    });

    // AC7
    it.each([['kolya'], ['alla']])(
      'refuses %s, a cook or an accountant, with 403',
      async (person) => {
        await call('post', '/staff/menus', person)
          .send({ name: 'Бар' })
          .expect(403, forbidden);
      },
    );

    // AC8
    it('writes the new menu and its texts into the history', async () => {
      const { id } = await createMenu({ name: 'Բար' });

      const [history] = await owner.menuHistory.findMany({
        where: { partnerId },
      });
      expect(history).toMatchObject({
        restaurantId: restaurantA1.id,
        actionName: 'staffMenu.create',
        recordsBefore: {},
        recordsAfter: {
          menus: [expect.objectContaining({ id, slug: 'bar' })],
          menu_translations: [
            expect.objectContaining({
              menuId: id,
              language: 'hy',
              name: 'Բար',
            }),
          ],
        },
      });
    });
  });

  describe('the texts of a menu', () => {
    // AC3
    it('keeps the slug when the menu is renamed', async () => {
      const { id, slug } = await createMenu({ name: 'Бар' });

      await call('put', `/staff/menus/${id}/texts/hy`)
        .send({ name: 'Night bar' })
        .expect(204);

      expect(slug).toBe('bar');
      await expect(
        owner.menu.findUniqueOrThrow({ where: { id }, select: { slug: true } }),
      ).resolves.toEqual({ slug: 'bar' });
      await expect(storedTexts(id)).resolves.toEqual([
        { language: 'hy', name: 'Night bar', description: null },
      ]);
    });

    it('reads every language filled in, and only those', async () => {
      const { id } = await createMenu({ name: 'Բար', description: 'Երեկոյան' });
      await call('put', `/staff/menus/${id}/texts/en`)
        .send({ name: 'Bar' })
        .expect(204);

      await call('get', `/staff/menus/${id}/texts`).expect(200, {
        data: {
          texts: {
            hy: { name: 'Բար', description: 'Երեկոյան' },
            en: { name: 'Bar', description: null },
          },
        },
      });
    });

    it('removes a language, but refuses the restaurant’s own with 400', async () => {
      const { id } = await createMenu({ name: 'Բար' });
      await call('put', `/staff/menus/${id}/texts/ru`)
        .send({ name: 'Бар' })
        .expect(204);

      await call('delete', `/staff/menus/${id}/texts/ru`).expect(204);
      await call('delete', `/staff/menus/${id}/texts/hy`).expect(400, {
        statusCode: 400,
        message: 'validationFailed',
        fields: { language: ['required'] },
      });

      await expect(storedTexts(id)).resolves.toEqual([
        { language: 'hy', name: 'Բար', description: null },
      ]);
    });

    // AC2, AC10
    it.each([
      ['no name', { description: 'Только описание' }, { name: ['required'] }],
      [
        'a name with a sign not allowed',
        { name: 'Бар!' },
        { name: ['invalidCharacters'] },
      ],
    ])(
      'answers 400 to a save with %s, and changes nothing',
      async (_case, body, fields) => {
        const { id } = await createMenu({ name: 'Բար' });

        await call('put', `/staff/menus/${id}/texts/ru`)
          .send(body)
          .expect(400, {
            statusCode: 400,
            message: 'validationFailed',
            fields,
          });

        await expect(storedTexts(id)).resolves.toHaveLength(1);
      },
    );

    it('answers 400 to a language the platform does not keep', async () => {
      const { id } = await createMenu({ name: 'Բար' });

      const response = await call('put', `/staff/menus/${id}/texts/fr`)
        .send({ name: 'Bar' })
        .expect(400);

      expect(Object.keys(response.body.fields)).toEqual(['language']);
    });

    // AC8
    it('keeps both of two renames in the history, with who, when, and the texts before and after', async () => {
      const { id } = await createMenu({ name: 'Բար' });
      const annasIdentity = await owner.roleAssignment.findFirstOrThrow({
        where: { partnerId, role: { name: 'owner' } },
        select: { identityId: true },
      });

      await call('put', `/staff/menus/${id}/texts/hy`)
        .send({ name: 'Գիշերային բար' })
        .expect(204);
      await call('put', `/staff/menus/${id}/texts/hy`, 'olga')
        .send({ name: 'Բար' })
        .expect(204);

      const renames = await owner.menuHistory.findMany({
        where: { partnerId, actionName: 'staffMenu.saveTexts' },
        orderBy: { id: 'asc' },
      });
      expect(renames).toHaveLength(2);
      expect(renames[0]).toMatchObject({
        identityId: annasIdentity.identityId,
        createdAt: expect.any(Date),
        recordsBefore: {
          menu_translations: [expect.objectContaining({ name: 'Բար' })],
        },
        recordsAfter: {
          menu_translations: [
            expect.objectContaining({ name: 'Գիշերային բար' }),
          ],
        },
      });
      expect(renames[1].identityId).not.toBe(annasIdentity.identityId);
      expect(renames[1]).toMatchObject({
        recordsBefore: {
          menu_translations: [
            expect.objectContaining({ name: 'Գիշերային բար' }),
          ],
        },
        recordsAfter: {
          menu_translations: [expect.objectContaining({ name: 'Բար' })],
        },
      });
    });

    // AC7
    it.each([['kolya'], ['alla']])(
      'refuses %s, a cook or an accountant, with 403 on every texts route',
      async (person) => {
        const { id } = await createMenu({ name: 'Բար' });

        await call('get', `/staff/menus/${id}/texts`, person).expect(
          403,
          forbidden,
        );
        await call('put', `/staff/menus/${id}/texts/en`, person)
          .send({ name: 'Bar' })
          .expect(403, forbidden);
        await call('delete', `/staff/menus/${id}/texts/en`, person).expect(
          403,
          forbidden,
        );
      },
    );

    // AC9
    it('answers 404 for a menu of another restaurant, a deleted one and an unknown one', async () => {
      const ofA1 = await createMenu({ name: 'Բար' });
      const deleted = await createMenu({ name: 'Ճաշ' });
      await owner.menu.update({
        where: { id: deleted.id },
        data: { deletedAt: new Date() },
      });
      await callAsAnnaAtA2('get', `/staff/menus/${ofA1.id}/texts`).expect(
        404,
        notFound,
      );
      await callAsAnnaAtA2('put', `/staff/menus/${ofA1.id}/texts/en`)
        .send({ name: 'Bar' })
        .expect(404, notFound);
      await call('get', `/staff/menus/${deleted.id}/texts`).expect(
        404,
        notFound,
      );
      await call('get', `/staff/menus/${unknownMenuId}/texts`).expect(
        404,
        notFound,
      );
      // The restaurant's own language too: the menu is looked for first.
      await call('delete', `/staff/menus/${unknownMenuId}/texts/hy`).expect(
        404,
        notFound,
      );
      await expect(storedTexts(ofA1.id)).resolves.toHaveLength(1);
    });
  });
});
