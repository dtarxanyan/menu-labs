import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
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
const unauthorized = { statusCode: 401, message: 'unauthorized' };

describe('POST /api/auth/sign-out and GET /api/auth/sign-in-address, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;
  let partnerP: { partnerId: string; hostname: string };
  let restaurantAddress: string;
  let menuLabsPartnerId: string;

  const createOwnerOf = async (name: string, companyId: string) => {
    const identity = await owner.identity.create({
      data: {
        email: `${name}@${emailDomain}`,
        passwordHash: await hashPassword(`${name} password`),
      },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId: partnerP.partnerId,
        companyId,
        restaurantId: null,
        identityId: identity.id,
        roleId: await findRoleId(owner, 'owner'),
      },
    });
  };

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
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
    await createOwnerOf('anna', companyId);
    await createOwnerOf('boris', companyId);

    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP.partnerId);
    await removeTestPartner(owner, menuLabsPartnerId);
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await owner.$disconnect();
    await app.close();
  });

  // One device signed in at the restaurant: its own SSO session and tokens.
  const signInDevice = async (name: string) => {
    const signIn = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerP.hostname)
      .send({ email: `${name}@${emailDomain}`, password: `${name} password` })
      .expect(200);
    const code = new URL(signIn.body.data.redirectUrl).searchParams.get(
      codeParameter,
    ) as string;
    const exchange = await request(app.getHttpServer())
      .post('/api/auth/exchange')
      .set(requestHostHeader, restaurantAddress)
      .send({ code })
      .expect(204);
    return {
      ssoToken: setCookieValue(signIn, ssoTokenCookieName) as string,
      accessToken: setCookieValue(exchange, accessTokenCookieName) as string,
      refreshToken: setCookieValue(exchange, refreshTokenCookieName) as string,
    };
  };

  const withCookies = (
    call: request.Test,
    device: { accessToken?: string; refreshToken?: string },
  ) =>
    call.set(
      'Cookie',
      [
        device.accessToken && `${accessTokenCookieName}=${device.accessToken}`,
        device.refreshToken &&
          `${refreshTokenCookieName}=${device.refreshToken}`,
      ]
        .filter(Boolean)
        .join('; '),
    );

  const sessionAt = (device: { accessToken?: string; refreshToken?: string }) =>
    withCookies(
      request(app.getHttpServer())
        .get('/api/auth/session')
        .set(requestHostHeader, restaurantAddress),
      device,
    );

  const signOut = (device: { accessToken?: string; refreshToken?: string }) =>
    withCookies(
      request(app.getHttpServer())
        .post('/api/auth/sign-out')
        .set(requestHostHeader, restaurantAddress),
      device,
    );

  const clearedCookie = (response: request.Response, cookieName: string) =>
    setCookieLine(response, cookieName)?.startsWith(`${cookieName}=;`) &&
    setCookieLine(response, cookieName)?.includes('Expires=Thu, 01 Jan 1970');

  describe('sign-out', () => {
    // AC4
    it("signs the person out on every device, clears this one's cookies, and leaves others signed in", async () => {
      const firstDevice = await signInDevice('anna');
      const secondDevice = await signInDevice('anna');
      const someoneElse = await signInDevice('boris');

      const response = await signOut(firstDevice).expect(204);

      expect(clearedCookie(response, accessTokenCookieName)).toBe(true);
      expect(clearedCookie(response, refreshTokenCookieName)).toBe(true);
      for (const device of [firstDevice, secondDevice]) {
        await sessionAt({ accessToken: device.accessToken }).expect(401);
        await sessionAt({ refreshToken: device.refreshToken }).expect(401);
        const sso = await request(app.getHttpServer())
          .get('/api/auth/sso')
          .set(requestHostHeader, partnerP.hostname)
          .set('Cookie', `${ssoTokenCookieName}=${device.ssoToken}`)
          .expect(302);
        expect(sso.headers.location).toBe(
          `http://${partnerP.hostname}:4200/login`,
        );
      }
      await sessionAt({ accessToken: someoneElse.accessToken }).expect(200);
    });

    it('signs out after refreshing, when the access token has expired', async () => {
      const device = await signInDevice('anna');
      await owner.token.update({
        where: { tokenHash: hashSecretToken(device.accessToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      await signOut(device).expect(204);

      await sessionAt({ refreshToken: device.refreshToken }).expect(401);
    });

    it('answers 401 with no sign-in, and on a partner domain', async () => {
      await signOut({}).expect(401, unauthorized);
      const device = await signInDevice('anna');
      await withCookies(
        request(app.getHttpServer())
          .post('/api/auth/sign-out')
          .set(requestHostHeader, partnerP.hostname),
        device,
      ).expect(401, unauthorized);
    });
  });

  describe('sign-in-address', () => {
    // AC5
    it("answers MenuLabs' SSO endpoint carrying demo.menulabs.localhost, with no sign-in", async () => {
      await request(app.getHttpServer())
        .get('/api/auth/sign-in-address')
        .set(requestHostHeader, 'demo.menulabs.localhost')
        .expect(200, {
          data: {
            signInUrl:
              'http://menulabs.localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost',
          },
        });
    });

    // AC6 — public on a restaurant's address only
    it('answers 401 on a partner domain', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/sign-in-address')
        .set(requestHostHeader, 'menulabs.localhost')
        .expect(401, unauthorized);
    });
  });
});
