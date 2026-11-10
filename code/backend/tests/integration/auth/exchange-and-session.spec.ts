import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { hashOneTimeCode } from '../../../src/auth/one-time-code';
import { hashPassword } from '../../../src/auth/password';
import { codeParameter } from '../../../src/auth/redirect-addresses';
import { hashSecretToken } from '../../../src/auth/secret-token';
import {
  accessTokenCookieName,
  longestCookieLifetimeSeconds,
  refreshTokenCookieName,
} from '../../../src/auth/session-cookies';
import { setCookieLine, setCookieValue } from '../../support/cookies';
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
const accessTokenLifetimeSeconds = Number(
  process.env.ACCESS_TOKEN_LIFETIME_SECONDS,
);
const invalidCode = { statusCode: 401, message: 'invalidCode' };
const unauthorized = { statusCode: 401, message: 'unauthorized' };

describe('POST /api/auth/exchange and GET /api/auth/session, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;

  // Partner P: company A with restaurants A1 and A2, company B with B1. Anna owns A.
  let partnerP: { partnerId: string; hostname: string };
  let restaurantA1: { id: string; address: string; name: string };
  let restaurantA2: { id: string; address: string; name: string };
  let restaurantB1: { id: string; address: string; name: string };

  const createRestaurantIn = async (companyId?: string) => {
    const { restaurantId } = await createTestRestaurant(
      owner,
      partnerP.partnerId,
      companyId,
    );
    const name = `Restaurant ${randomUUID()}`;
    const { slug } = await owner.restaurant.update({
      where: { id: restaurantId },
      data: { name },
    });
    return { id: restaurantId, address: `${slug}.${partnerP.hostname}`, name };
  };

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    partnerP = await createTestPartner(owner);
    const { companyId: companyA } = await createTestCompany(
      owner,
      partnerP.partnerId,
    );
    restaurantA1 = await createRestaurantIn(companyA);
    restaurantA2 = await createRestaurantIn(companyA);
    restaurantB1 = await createRestaurantIn();
    const anna = await owner.identity.create({
      data: {
        email: `anna@${emailDomain}`,
        passwordHash: await hashPassword('anna password'),
      },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId: partnerP.partnerId,
        companyId: companyA,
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

  // A fresh code for Anna at `restaurantAddress`, through the real sign-in.
  const annasCodeFor = async (restaurantAddress: string) => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerP.hostname)
      .send({
        email: `anna@${emailDomain}`,
        password: 'anna password',
        restaurant: restaurantAddress,
      })
      .expect(200);
    return new URL(response.body.data.redirectUrl).searchParams.get(
      codeParameter,
    ) as string;
  };

  const exchange = (code: unknown, address: string) =>
    request(app.getHttpServer())
      .post('/api/auth/exchange')
      .set(requestHostHeader, address)
      .send({ code });

  const sessionOf = (code: string) =>
    owner.oneTimeCode
      .findUniqueOrThrow({ where: { codeHash: hashOneTimeCode(code) } })
      .then((oneTimeCode) => oneTimeCode.signInId);

  // Anna's access token at A1, through the real exchange.
  const annasAccessToken = async () => {
    const response = await exchange(
      await annasCodeFor(restaurantA1.address),
      restaurantA1.address,
    ).expect(204);
    return setCookieValue(response, accessTokenCookieName) as string;
  };

  const session = (address: string, accessToken?: string) => {
    const call = request(app.getHttpServer())
      .get('/api/auth/session')
      .set(requestHostHeader, address);
    return accessToken
      ? call.set('Cookie', `${accessTokenCookieName}=${accessToken}`)
      : call;
  };

  describe('exchange', () => {
    // AC8
    it("sets the restaurant's access and refresh cookies, both in the code's session", async () => {
      const code = await annasCodeFor(restaurantA1.address);
      const signInId = await sessionOf(code);

      const response = await exchange(code, restaurantA1.address).expect(204);

      expect(setCookieLine(response, accessTokenCookieName)).toMatch(
        new RegExp(
          `^${accessTokenCookieName}=[A-Za-z0-9_-]{43}; Max-Age=${accessTokenLifetimeSeconds}; Path=/api; Expires=[^;]+; HttpOnly; SameSite=Lax$`,
        ),
      );
      expect(setCookieLine(response, refreshTokenCookieName)).toMatch(
        new RegExp(
          `^${refreshTokenCookieName}=[A-Za-z0-9_-]{43}; Max-Age=${longestCookieLifetimeSeconds}; Path=/api; Expires=[^;]+; HttpOnly; SameSite=Lax$`,
        ),
      );
      const tokenOf = (cookieName: string) =>
        owner.token.findUniqueOrThrow({
          where: {
            tokenHash: hashSecretToken(
              setCookieValue(response, cookieName) as string,
            ),
          },
        });
      const accessToken = await tokenOf(accessTokenCookieName);
      const refreshToken = await tokenOf(refreshTokenCookieName);
      expect(accessToken).toMatchObject({ signInId, kind: 'access' });
      expect(refreshToken).toMatchObject({
        signInId,
        kind: 'refresh',
        expiresAt: null,
      });
      const secondsLeft =
        ((accessToken.expiresAt as Date).getTime() - Date.now()) / 1000;
      expect(secondsLeft).toBeGreaterThan(accessTokenLifetimeSeconds - 60);
      expect(secondsLeft).toBeLessThanOrEqual(accessTokenLifetimeSeconds);
      // No new session: the tokens joined the one the code came from.
      await expect(
        owner.signIn.count({ where: { id: signInId } }),
      ).resolves.toBe(1);
    });

    // AC8
    it('refuses the same code a second time', async () => {
      const code = await annasCodeFor(restaurantA1.address);
      await exchange(code, restaurantA1.address).expect(204);

      await exchange(code, restaurantA1.address).expect(401, invalidCode);
    });

    // AC8
    it('refuses a code at another restaurant, and leaves it for its own', async () => {
      const code = await annasCodeFor(restaurantA1.address);

      await exchange(code, restaurantA2.address).expect(401, invalidCode);
      await exchange(code, restaurantA1.address).expect(204);
    });

    // AC8
    it('refuses a code after its 60 seconds', async () => {
      const code = await annasCodeFor(restaurantA1.address);
      await owner.oneTimeCode.update({
        where: { codeHash: hashOneTimeCode(code) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await exchange(code, restaurantA1.address).expect(401, invalidCode);
    });

    it('refuses a code whose session is over', async () => {
      const code = await annasCodeFor(restaurantA1.address);
      await owner.signIn.update({
        where: { id: await sessionOf(code) },
        data: { revokedAt: new Date() },
      });

      await exchange(code, restaurantA1.address).expect(401, invalidCode);
    });

    it.each([
      ['an unknown code', 'no-such-code', 401],
      ['no code', undefined, 400],
    ])('answers %s', async (_case, code, status) => {
      await exchange(code, restaurantA1.address).expect(status);
    });

    it("answers 401 on a partner domain — exchange is public on a restaurant's address only", async () => {
      await exchange('any', partnerP.hostname).expect(401, unauthorized);
    });
  });

  describe('session — the guard at a restaurant', () => {
    // AC9
    it("answers the email and the restaurant's name at a restaurant of the company", async () => {
      const accessToken = await annasAccessToken();

      await session(restaurantA1.address, accessToken).expect(200, {
        data: {
          email: `anna@${emailDomain}`,
          restaurant: { name: restaurantA1.name },
        },
      });
      // The same tokens reach the company's other restaurant, through the company-level role.
      await session(restaurantA2.address, accessToken).expect(200, {
        data: {
          email: `anna@${emailDomain}`,
          restaurant: { name: restaurantA2.name },
        },
      });
    });

    // AC9
    it("answers 403 at another company's restaurant of the same partner", async () => {
      await session(restaurantB1.address, await annasAccessToken()).expect(
        403,
        { statusCode: 403, message: 'forbidden' },
      );
    });

    it('answers 401 with no access token, or one that is not valid', async () => {
      await session(restaurantA1.address).expect(401, unauthorized);
      await session(restaurantA1.address, 'not-a-token').expect(
        401,
        unauthorized,
      );
    });

    it('answers 401 once the access token has expired', async () => {
      const accessToken = await annasAccessToken();
      await owner.token.update({
        where: { tokenHash: hashSecretToken(accessToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await session(restaurantA1.address, accessToken).expect(
        401,
        unauthorized,
      );
    });

    it('answers 401 once its SSO session is revoked', async () => {
      const accessToken = await annasAccessToken();
      const { signInId } = await owner.token.findUniqueOrThrow({
        where: { tokenHash: hashSecretToken(accessToken) },
      });
      await owner.signIn.update({
        where: { id: signInId },
        data: { revokedAt: new Date() },
      });

      await session(restaurantA1.address, accessToken).expect(
        401,
        unauthorized,
      );
    });

    it('answers 401 on a partner domain, even with a valid token', async () => {
      await session(partnerP.hostname, await annasAccessToken()).expect(
        401,
        unauthorized,
      );
    });
  });
});
