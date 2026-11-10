import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { hashPassword } from '../../../src/auth/password';
import { codeParameter } from '../../../src/auth/redirect-addresses';
import { hashSecretToken } from '../../../src/auth/secret-token';
import {
  accessTokenCookieName,
  refreshTokenCookieName,
  ssoTokenCookieName,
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
const sessionLifetimeSeconds = Number(process.env.SESSION_LIFETIME_SECONDS);
const graceSeconds = Number(process.env.REFRESH_REUSE_GRACE_SECONDS);
const millisecondsPerSecond = 1000;
const millisecondsPerDay = 24 * 60 * 60 * millisecondsPerSecond;
const unauthorized = { statusCode: 401, message: 'unauthorized' };

describe('Refreshing tokens in the guard, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;
  let partnerP: { partnerId: string; hostname: string };
  let restaurantA1: { id: string; address: string };
  let restaurantA2: { id: string; address: string };

  const createRestaurantIn = async (companyId: string) => {
    const { restaurantId } = await createTestRestaurant(
      owner,
      partnerP.partnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    return { id: restaurantId, address: `${slug}.${partnerP.hostname}` };
  };

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    partnerP = await createTestPartner(owner);
    const { companyId } = await createTestCompany(owner, partnerP.partnerId);
    restaurantA1 = await createRestaurantIn(companyId);
    restaurantA2 = await createRestaurantIn(companyId);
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

  const codeIn = (response: request.Response, location?: string) =>
    new URL(location ?? response.body.data.redirectUrl).searchParams.get(
      codeParameter,
    ) as string;

  const exchangeAt = async (address: string, code: string) => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/exchange')
      .set(requestHostHeader, address)
      .send({ code })
      .expect(204);
    return {
      accessToken: setCookieValue(response, accessTokenCookieName) as string,
      refreshToken: setCookieValue(response, refreshTokenCookieName) as string,
    };
  };

  // Anna signed in at A1 — through the real sign-in and exchange — with her session's
  // `ssoToken`.
  const signInAtA1 = async () => {
    const signIn = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerP.hostname)
      .send({
        email: `anna@${emailDomain}`,
        password: 'anna password',
        restaurant: restaurantA1.address,
      })
      .expect(200);
    const tokens = await exchangeAt(restaurantA1.address, codeIn(signIn));
    const { signInId } = await owner.token.findUniqueOrThrow({
      where: { tokenHash: hashSecretToken(tokens.accessToken) },
    });
    return {
      ...tokens,
      ssoToken: setCookieValue(signIn, ssoTokenCookieName) as string,
      signInId,
    };
  };

  const expireAccessToken = (accessToken: string) =>
    owner.token.update({
      where: { tokenHash: hashSecretToken(accessToken) },
      data: { expiresAt: new Date(Date.now() - millisecondsPerSecond) },
    });

  const sessionAt = (
    address: string,
    cookies: { accessToken?: string; refreshToken?: string },
  ) =>
    request(app.getHttpServer())
      .get('/api/auth/session')
      .set(requestHostHeader, address)
      .set(
        'Cookie',
        [
          cookies.accessToken &&
            `${accessTokenCookieName}=${cookies.accessToken}`,
          cookies.refreshToken &&
            `${refreshTokenCookieName}=${cookies.refreshToken}`,
        ]
          .filter(Boolean)
          .join('; '),
      );

  const refreshTokenRows = (signInId: string) =>
    owner.token.count({ where: { signInId, kind: 'refresh' } });

  const clearedCookie = (response: request.Response, cookieName: string) =>
    setCookieLine(response, cookieName)?.startsWith(`${cookieName}=;`) &&
    setCookieLine(response, cookieName)?.includes('Expires=Thu, 01 Jan 1970');

  // AC1
  it('refreshes an expired access token on the same request: both cookies new, the old refresh token replaced, the session slid', async () => {
    const signedIn = await signInAtA1();
    await expireAccessToken(signedIn.accessToken);
    // One day left, so sliding is visible.
    await owner.signIn.update({
      where: { id: signedIn.signInId },
      data: { expiresAt: new Date(Date.now() + millisecondsPerDay) },
    });

    const response = await sessionAt(restaurantA1.address, signedIn).expect(
      200,
    );

    expect(response.body.data.email).toBe(`anna@${emailDomain}`);
    const newAccessToken = setCookieValue(response, accessTokenCookieName);
    const newRefreshToken = setCookieValue(response, refreshTokenCookieName);
    expect(newAccessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newRefreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newRefreshToken).not.toBe(signedIn.refreshToken);
    await expect(
      owner.token.findUniqueOrThrow({
        where: { tokenHash: hashSecretToken(signedIn.refreshToken) },
      }),
    ).resolves.toMatchObject({ replacedAt: expect.any(Date) });
    await expect(
      owner.token.findUniqueOrThrow({
        where: { tokenHash: hashSecretToken(newRefreshToken as string) },
      }),
    ).resolves.toMatchObject({
      signInId: signedIn.signInId,
      replacedAt: null,
    });
    const { expiresAt } = await owner.signIn.findUniqueOrThrow({
      where: { id: signedIn.signInId },
    });
    const secondsLeft = (expiresAt.getTime() - Date.now()) / 1000;
    expect(secondsLeft).toBeGreaterThan(sessionLifetimeSeconds - 60);
    // The new access token works on its own.
    await sessionAt(restaurantA1.address, {
      accessToken: newAccessToken,
    }).expect(200);
  });

  it('refreshes with the refresh cookie alone, once the access cookie has gone', async () => {
    const signedIn = await signInAtA1();

    const response = await sessionAt(restaurantA1.address, {
      refreshToken: signedIn.refreshToken,
    }).expect(200);

    expect(setCookieValue(response, refreshTokenCookieName)).toBeDefined();
  });

  // AC7
  it('lets a request a moment late through with a new access cookie only, the session alive', async () => {
    const signedIn = await signInAtA1();
    await sessionAt(restaurantA1.address, {
      refreshToken: signedIn.refreshToken,
    }).expect(200);
    const refreshRowsAfterFirst = await refreshTokenRows(signedIn.signInId);

    const late = await sessionAt(restaurantA1.address, {
      refreshToken: signedIn.refreshToken,
    }).expect(200);

    expect(setCookieValue(late, accessTokenCookieName)).toBeDefined();
    expect(setCookieLine(late, refreshTokenCookieName)).toBeUndefined();
    await expect(refreshTokenRows(signedIn.signInId)).resolves.toBe(
      refreshRowsAfterFirst,
    );
    await expect(
      owner.signIn.findUniqueOrThrow({ where: { id: signedIn.signInId } }),
    ).resolves.toMatchObject({ revokedAt: null });
  });

  // AC7 — a page loading in parallel
  it('lets requests sent at once with one refresh token all through, and rotates it once', async () => {
    const signedIn = await signInAtA1();
    await expireAccessToken(signedIn.accessToken);
    const refreshRowsBefore = await refreshTokenRows(signedIn.signInId);

    const responses = await Promise.all(
      Array.from({ length: 3 }, () =>
        sessionAt(restaurantA1.address, signedIn),
      ),
    );

    expect(responses.map((response) => response.status)).toEqual([
      200, 200, 200,
    ]);
    expect(
      responses.filter((response) =>
        setCookieLine(response, refreshTokenCookieName),
      ),
    ).toHaveLength(1);
    await expect(refreshTokenRows(signedIn.signInId)).resolves.toBe(
      refreshRowsBefore + 1,
    );
  });

  // AC2
  it(`revokes the whole session for a refresh token replaced more than ${graceSeconds} seconds ago`, async () => {
    const signedIn = await signInAtA1();
    // A second restaurant of the same session, through the SSO endpoint.
    const sso = await request(app.getHttpServer())
      .get('/api/auth/sso')
      .query({ restaurant: restaurantA2.address })
      .set(requestHostHeader, partnerP.hostname)
      .set('Cookie', `${ssoTokenCookieName}=${signedIn.ssoToken}`)
      .expect(302);
    const atA2 = await exchangeAt(
      restaurantA2.address,
      codeIn(sso, sso.headers.location as string),
    );
    await sessionAt(restaurantA1.address, {
      refreshToken: signedIn.refreshToken,
    }).expect(200);
    await owner.token.update({
      where: { tokenHash: hashSecretToken(signedIn.refreshToken) },
      data: {
        replacedAt: new Date(
          Date.now() - (graceSeconds + 1) * millisecondsPerSecond,
        ),
      },
    });

    const copied = await sessionAt(restaurantA1.address, {
      refreshToken: signedIn.refreshToken,
    }).expect(401, unauthorized);

    expect(clearedCookie(copied, accessTokenCookieName)).toBe(true);
    expect(clearedCookie(copied, refreshTokenCookieName)).toBe(true);
    await expect(
      owner.signIn.findUniqueOrThrow({ where: { id: signedIn.signInId } }),
    ).resolves.toMatchObject({ revokedAt: expect.any(Date) });
    // Every restaurant of the session, and its partner-domain cookie, are out too.
    await sessionAt(restaurantA2.address, {
      accessToken: atA2.accessToken,
    }).expect(401);
    const ssoAfter = await request(app.getHttpServer())
      .get('/api/auth/sso')
      .set(requestHostHeader, partnerP.hostname)
      .set('Cookie', `${ssoTokenCookieName}=${signedIn.ssoToken}`)
      .expect(302);
    expect(ssoAfter.headers.location).toBe(
      `http://${partnerP.hostname}:4200/login`,
    );
  });

  // AC3
  it.each([
    ['ended', { expiresAt: new Date(Date.now() - millisecondsPerSecond) }],
    ['revoked', { revokedAt: new Date() }],
  ])(
    'refuses a refresh token whose session has %s: 401, cookies cleared, no new tokens',
    async (_case, change) => {
      const signedIn = await signInAtA1();
      await owner.signIn.update({
        where: { id: signedIn.signInId },
        data: change,
      });
      const tokensBefore = await owner.token.count({
        where: { signInId: signedIn.signInId },
      });

      const response = await sessionAt(restaurantA1.address, {
        refreshToken: signedIn.refreshToken,
      }).expect(401, unauthorized);

      expect(clearedCookie(response, accessTokenCookieName)).toBe(true);
      expect(clearedCookie(response, refreshTokenCookieName)).toBe(true);
      await expect(
        owner.token.count({ where: { signInId: signedIn.signInId } }),
      ).resolves.toBe(tokensBefore);
    },
  );

  it('answers 401 without touching cookies when the request carries none', async () => {
    const response = await sessionAt(restaurantA1.address, {}).expect(401);

    expect(response.headers['set-cookie']).toBeUndefined();
  });
});
