import { randomUUID } from 'node:crypto';
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { hashPassword } from '../../../src/auth/password';
import { accessTokenCookieName } from '../../../src/auth/session-cookies';
import { codeParameter } from '../../../src/pages/page-addresses';
import { basePolicy } from '../../../src/rbac/policies';
import { routePolicies } from '../../../src/rbac/route-policies';
import {
  routePoliciesToken,
  routePolicy,
} from '../../../src/rbac/route-policy';
import { setCookieValue } from '../../support/cookies';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  findRoleId,
  removeTestIdentitiesByEmail,
  removeTestPartner,
} from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const forbidden = { statusCode: 403, message: 'forbidden' };

// Which of the test's handlers ran, so a refusal can be shown to stop the handler.
const handlersThatRan = new Set<string>();

/** Closed routes of the test's own, beside the application's. */
@Controller('gate-check')
class GateCheckController {
  @Get('refused')
  @HttpCode(HttpStatus.OK)
  refused() {
    handlersThatRan.add('refused');
    return { reached: true };
  }

  @Get('allowed')
  @HttpCode(HttpStatus.OK)
  allowed() {
    handlersThatRan.add('allowed');
    return { reached: true };
  }

  @Get('without-policy')
  @HttpCode(HttpStatus.OK)
  withoutPolicy() {
    handlersThatRan.add('withoutPolicy');
    return { reached: true };
  }
}

@Module({ controllers: [GateCheckController] })
class GateCheckModule {}

describe('the gate on closed routes, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;
  let partnerP: { partnerId: string; hostname: string };
  let restaurantAddress: string;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({
        imports: [AppModule, GateCheckModule],
      })
        // The real config, plus the test's routes; `withoutPolicy` stays out of it.
        .overrideProvider(routePoliciesToken)
        .useValue([
          ...routePolicies,
          routePolicy({
            controller: GateCheckController,
            method: 'refused',
            policy: () => false,
          }),
          routePolicy({
            controller: GateCheckController,
            method: 'allowed',
            policy: basePolicy,
          }),
        ])
        .compile(),
    );
    partnerP = await createTestPartner(owner);
    const { companyId } = await createTestCompany(owner, partnerP.partnerId);
    const { restaurantId } = await createTestRestaurant(
      owner,
      partnerP.partnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    restaurantAddress = `${slug}.${partnerP.hostname}`;
    const anna = await owner.identity.create({
      data: {
        email: `anna@${emailDomain}`,
        passwordHash: await hashPassword('anna password'),
      },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId: partnerP.partnerId,
        companyId,
        restaurantId: null,
        identityId: anna.id,
        roleId: await findRoleId(owner, 'owner'),
      },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP.partnerId);
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await owner.$disconnect();
    await app.close();
  });

  beforeEach(() => {
    handlersThatRan.clear();
  });

  // Anna, the company's Owner, signed in at the restaurant through the real sign-in.
  const annasAccessToken = async () => {
    const signIn = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerP.hostname)
      .send({
        email: `anna@${emailDomain}`,
        password: 'anna password',
        restaurant: restaurantAddress,
      })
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

  const callAsAnna = (path: string, accessToken: string) =>
    request(app.getHttpServer())
      .get(path)
      .set(requestHostHeader, restaurantAddress)
      .set('Cookie', `${accessTokenCookieName}=${accessToken}`);

  // AC5
  it('refuses with 403 a route whose policy says no, and its handler does not run', async () => {
    await callAsAnna(
      '/api/gate-check/refused',
      await annasAccessToken(),
    ).expect(403, forbidden);
    expect(handlersThatRan).toEqual(new Set());
  });

  it('lets through a route whose policy says yes', async () => {
    await callAsAnna(
      '/api/gate-check/allowed',
      await annasAccessToken(),
    ).expect(200, {
      reached: true,
    });
    expect(handlersThatRan).toEqual(new Set(['allowed']));
  });

  it('refuses with 403 a closed route with no policy, and its handler does not run', async () => {
    await callAsAnna(
      '/api/gate-check/without-policy',
      await annasAccessToken(),
    ).expect(403, forbidden);
    expect(handlersThatRan).toEqual(new Set());
  });

  it('still answers 401 without a sign-in, before any policy', async () => {
    await request(app.getHttpServer())
      .get('/api/gate-check/allowed')
      .set(requestHostHeader, restaurantAddress)
      .expect(401, { statusCode: 401, message: 'unauthorized' });
    expect(handlersThatRan).toEqual(new Set());
  });
});
