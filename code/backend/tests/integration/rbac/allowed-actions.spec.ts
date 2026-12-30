import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { seedSettings } from '../../../prisma/seed-settings';
import { AppModule } from '../../../src/app/app.module';
import { hashPassword } from '../../../src/auth/password';
import { accessTokenCookieName } from '../../../src/auth/session-cookies';
import { codeParameter } from '../../../src/pages/page-addresses';
import { setCookieValue } from '../../support/cookies';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import {
  createTestCompany,
  createTestRestaurant,
  findRoleId,
  removeTestPartner,
} from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const partnerHost = 'menulabs.localhost';
const demoAddress = 'demo.menulabs.localhost';

describe('GET /api/rbac/allowed-actions, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;
  // Vera owns another company of the same partner, with her own restaurant.
  const veraEmail = `vera@${randomUUID()}.example.com`;
  let verasAddress: string;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: partnerHost },
    }));

    const { companyId } = await createTestCompany(owner, menuLabsPartnerId);
    const { restaurantId } = await createTestRestaurant(
      owner,
      menuLabsPartnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    verasAddress = `${slug}.${partnerHost}`;
    const vera = await owner.identity.create({
      data: {
        email: veraEmail,
        passwordHash: await hashPassword('vera password'),
      },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId: menuLabsPartnerId,
        companyId,
        restaurantId: null,
        identityId: vera.id,
        roleId: await findRoleId(owner, 'owner'),
      },
    });
  });

  afterAll(async () => {
    // The seeded Owner and Vera go with the partner, as every identity holding a role there.
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
    await app.close();
  });

  // An access token at `restaurantAddress`, through the real sign-in and exchange.
  const accessTokenOf = async (
    email: string,
    password: string,
    restaurantAddress: string,
  ) => {
    const signIn = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerHost)
      .send({ email, password, restaurant: restaurantAddress })
      .expect(200);
    const code = new URL(signIn.body.data.redirectUrl).searchParams.get(
      codeParameter,
    );
    const exchange = await request(app.getHttpServer())
      .post('/api/auth/exchange')
      .set(requestHostHeader, restaurantAddress)
      .send({ code })
      .expect(204);
    return setCookieValue(exchange, accessTokenCookieName) as string;
  };

  const allowedActionsAt = (address: string, accessToken?: string) => {
    const call = request(app.getHttpServer())
      .get('/api/rbac/allowed-actions')
      .set(requestHostHeader, address);
    return accessToken
      ? call.set('Cookie', `${accessTokenCookieName}=${accessToken}`)
      : call;
  };

  // AC3
  it("lists every action the Owner's policies allow, by Nest-derived name", async () => {
    const { demoOwnerEmail, demoOwnerPassword } = seedSettings();
    const accessToken = await accessTokenOf(
      demoOwnerEmail,
      demoOwnerPassword,
      demoAddress,
    );

    const response = await allowedActionsAt(demoAddress, accessToken).expect(
      200,
    );

    expect(Object.keys(response.body)).toEqual(['data']);
    expect([...response.body.data.actions].sort()).toEqual([
      'auth.session',
      'auth.signOut',
      'rbac.allowedActions',
      'staffArea.create',
      'staffArea.delete',
      'staffArea.moveSpots',
      'staffArea.removeMenu',
      'staffArea.rename',
      'staffArea.setMenu',
      'staffCategory.clearTimeWindow',
      'staffCategory.create',
      'staffCategory.delete',
      'staffCategory.findTexts',
      'staffCategory.hide',
      'staffCategory.list',
      'staffCategory.listDeleted',
      'staffCategory.removeTexts',
      'staffCategory.restore',
      'staffCategory.saveTexts',
      'staffCategory.setImage',
      'staffCategory.setTimeWindow',
      'staffCategory.show',
      'staffCategoryDish.add',
      'staffCategoryDish.move',
      'staffCategoryDish.remove',
      'staffDish.create',
      'staffDish.delete',
      'staffDish.findTexts',
      'staffDish.hide',
      'staffDish.list',
      'staffDish.listDeleted',
      'staffDish.removeTexts',
      'staffDish.restore',
      'staffDish.saveTexts',
      'staffDish.setImage',
      'staffDish.setPrice',
      'staffDish.show',
      'staffImage.create',
      'staffMenu.create',
      'staffMenu.delete',
      'staffMenu.findTexts',
      'staffMenu.list',
      'staffMenu.listDeleted',
      'staffMenu.move',
      'staffMenu.publish',
      'staffMenu.removeTexts',
      'staffMenu.restore',
      'staffMenu.saveTexts',
      'staffMenu.unpublish',
      'staffMenuCategory.add',
      'staffMenuCategory.clearTimeWindow',
      'staffMenuCategory.hide',
      'staffMenuCategory.move',
      'staffMenuCategory.remove',
      'staffMenuCategory.setTimeWindow',
      'staffMenuCategory.show',
      'staffRestaurant.publish',
      'staffRestaurant.unpublish',
      'staffSpot.cards',
      'staffSpot.create',
      'staffSpot.delete',
      'staffSpot.list',
      'staffSpot.move',
      'staffSpot.removeMenu',
      'staffSpot.setMenu',
    ]);
  });

  // AC4
  it('answers 401 with no sign-in', async () => {
    await allowedActionsAt(demoAddress).expect(401, {
      statusCode: 401,
      message: 'unauthorized',
    });
  });

  // AC4 — spec AC15, API side
  it("answers 403 to a person with no role in the restaurant's company", async () => {
    const verasAccessToken = await accessTokenOf(
      veraEmail,
      'vera password',
      verasAddress,
    );

    await allowedActionsAt(verasAddress, verasAccessToken).expect(200);
    await allowedActionsAt(demoAddress, verasAccessToken).expect(403, {
      statusCode: 403,
      message: 'forbidden',
    });
  });

  it("answers 401 on the partner's domain, where no restaurant is in scope", async () => {
    await allowedActionsAt(partnerHost).expect(401, {
      statusCode: 401,
      message: 'unauthorized',
    });
  });
});
