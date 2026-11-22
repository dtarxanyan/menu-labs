import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../../src/app/app.module';
import { hashOneTimeCode } from '../../../src/auth/one-time-code';
import { hashPassword } from '../../../src/auth/password';
import {
  codeParameter,
  restaurantParameter,
} from '../../../src/pages/page-addresses';
import {
  createSecretToken,
  hashSecretToken,
} from '../../../src/auth/secret-token';
import {
  longestCookieLifetimeSeconds,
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
const millisecondsPerDay = 24 * 60 * 60 * 1000;

describe('GET /api/auth/sso, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;

  // Partner P: company A with the older restaurant A1 and the newer A2, company B with B1.
  // Partner Q: Q1.
  let partnerP: { partnerId: string; hostname: string };
  let restaurantA1: { id: string; address: string };
  let restaurantA2: { id: string; address: string };
  let restaurantB1Address: string;
  let restaurantQ1Address: string;
  let partnerQId: string;
  let borisId: string;

  const createRestaurantIn = async (
    partner: { partnerId: string; hostname: string },
    companyId?: string,
  ) => {
    const { restaurantId } = await createTestRestaurant(
      owner,
      partner.partnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    return { id: restaurantId, address: `${slug}.${partner.hostname}` };
  };

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    partnerP = await createTestPartner(owner);
    const partnerQ = await createTestPartner(owner);
    const { companyId: companyA } = await createTestCompany(
      owner,
      partnerP.partnerId,
    );
    restaurantA2 = await createRestaurantIn(partnerP, companyA);
    restaurantA1 = await createRestaurantIn(partnerP, companyA);
    await owner.restaurant.update({
      where: { id: restaurantA1.id },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    ({ address: restaurantB1Address } = await createRestaurantIn(partnerP));
    ({ address: restaurantQ1Address } = await createRestaurantIn(partnerQ));
    partnerQId = partnerQ.partnerId;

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
    const boris = await owner.identity.create({
      data: { email: `boris@${emailDomain}`, passwordHash: 'hash' },
    });
    borisId = boris.id;
    await owner.roleAssignment.create({
      data: {
        partnerId: partnerP.partnerId,
        companyId: companyA,
        restaurantId: restaurantA1.id,
        identityId: boris.id,
        roleId: await findRoleId(owner, 'cook'),
      },
    });
  });

  afterAll(async () => {
    await removeTestPartner(owner, partnerP.partnerId);
    await removeTestPartner(owner, partnerQId);
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await owner.$disconnect();
    await app.close();
  });

  // A live SSO session of Anna's, through the real sign-in.
  const annasSsoToken = async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, partnerP.hostname)
      .send({ email: `anna@${emailDomain}`, password: 'anna password' })
      .expect(200);
    return setCookieValue(response, ssoTokenCookieName) as string;
  };

  const sso = (options: {
    ssoToken?: string;
    restaurant?: string;
    address?: string;
  }) => {
    const call = request(app.getHttpServer())
      .get('/api/auth/sso')
      .query(options.restaurant ? { restaurant: options.restaurant } : {})
      .set(requestHostHeader, options.address ?? partnerP.hostname);
    return options.ssoToken
      ? call.set('Cookie', `${ssoTokenCookieName}=${options.ssoToken}`)
      : call;
  };

  const signInPage = (restaurantAddress?: string) =>
    restaurantAddress
      ? `http://${partnerP.hostname}:4200/?${restaurantParameter}=${restaurantAddress}#signin`
      : `http://${partnerP.hostname}:4200/#signin`;

  const adminOf = (response: request.Response) => {
    const location = new URL(response.headers.location as string);
    return {
      origin: location.origin,
      pathname: location.pathname,
      parameters: [...location.searchParams.keys()],
      code: location.searchParams.get(codeParameter) as string,
    };
  };

  const signInIdOf = async (ssoToken: string) =>
    (
      await owner.token.findUniqueOrThrow({
        where: { tokenHash: hashSecretToken(ssoToken) },
      })
    ).signInId;

  describe('with no live session', () => {
    // AC5
    it('sends the person to sign in, carrying the restaurant asked for', async () => {
      const response = await sso({ restaurant: restaurantA2.address }).expect(
        302,
      );

      expect(response.headers.location).toBe(signInPage(restaurantA2.address));
      expect(setCookieLine(response, ssoTokenCookieName)).toBeUndefined();
    });

    // AC5, AC10 — the address as resolved, never as it came
    it('carries the restaurant as resolved — lower case, no port', async () => {
      const response = await sso({
        restaurant: `${restaurantA2.address.toUpperCase()}:4400`,
      }).expect(302);

      expect(response.headers.location).toBe(signInPage(restaurantA2.address));
    });

    // AC10
    it.each([
      ["another partner's restaurant", () => restaurantQ1Address],
      ['an address that resolves to nothing', () => 'nowhere.example'],
      ['something that is not an address', () => 'https://evil.example/steal'],
    ])('never carries %s', async (_case, restaurant) => {
      const response = await sso({ restaurant: restaurant() }).expect(302);

      expect(response.headers.location).toBe(signInPage());
    });

    it.each([
      ['no cookie', undefined],
      ['a cookie that is no token', 'not-a-token'],
      ['a token nobody issued', createSecretToken().secret],
    ])('treats %s as signed out', async (_case, ssoToken) => {
      const response = await sso({ ssoToken }).expect(302);

      expect(response.headers.location).toBe(signInPage());
    });

    it('treats a revoked session as signed out', async () => {
      const ssoToken = await annasSsoToken();
      await owner.signIn.update({
        where: { id: await signInIdOf(ssoToken) },
        data: { revokedAt: new Date() },
      });

      const response = await sso({ ssoToken }).expect(302);

      expect(response.headers.location).toBe(signInPage());
    });

    it('treats a session of someone with no company-level role as signed out', async () => {
      const { secret, secretHash } = createSecretToken();
      const signIn = await owner.signIn.create({
        data: {
          identityId: borisId,
          expiresAt: new Date(Date.now() + millisecondsPerDay),
        },
      });
      await owner.token.create({
        data: { signInId: signIn.id, kind: 'sso', tokenHash: secretHash },
      });

      const response = await sso({ ssoToken: secret }).expect(302);

      expect(response.headers.location).toBe(signInPage());
    });
  });

  describe('with a live session', () => {
    // AC5
    it('sends the person to the restaurant of their company that asked, with a code of their session', async () => {
      const ssoToken = await annasSsoToken();

      const response = await sso({
        ssoToken,
        restaurant: restaurantA2.address,
      }).expect(302);

      const admin = adminOf(response);
      expect(admin.origin).toBe(`http://${restaurantA2.address}:4400`);
      expect(admin.pathname).toBe('/admin');
      expect(admin.parameters).toEqual([codeParameter]);
      await expect(
        owner.oneTimeCode.findUniqueOrThrow({
          where: { codeHash: hashOneTimeCode(admin.code) },
          select: { restaurantId: true, signInId: true },
        }),
      ).resolves.toEqual({
        restaurantId: restaurantA2.id,
        signInId: await signInIdOf(ssoToken),
      });
    });

    // AC5, AC6, AC10
    it.each([
      ['no restaurant', () => undefined],
      ['a restaurant of another company', () => restaurantB1Address],
      ['a restaurant of another partner', () => restaurantQ1Address],
      ['something that is not an address', () => 'https://evil.example/steal'],
    ])(
      "sends the person, for %s, to their company's oldest restaurant",
      async (_case, restaurant) => {
        const response = await sso({
          ssoToken: await annasSsoToken(),
          restaurant: restaurant(),
        }).expect(302);

        const admin = adminOf(response);
        expect(admin.origin).toBe(`http://${restaurantA1.address}:4400`);
        expect(admin.parameters).toEqual([codeParameter]);
      },
    );

    // AC7
    it('slides a session last used 29 days ago to 30 days from now, and sets its cookie again', async () => {
      const ssoToken = await annasSsoToken();
      const signInId = await signInIdOf(ssoToken);
      // Last used 29 days ago: one day of its 30 is left.
      await owner.signIn.update({
        where: { id: signInId },
        data: { expiresAt: new Date(Date.now() + millisecondsPerDay) },
      });

      const response = await sso({ ssoToken }).expect(302);

      expect(adminOf(response).origin).toBe(
        `http://${restaurantA1.address}:4400`,
      );
      const { expiresAt } = await owner.signIn.findUniqueOrThrow({
        where: { id: signInId },
      });
      const secondsLeft = (expiresAt.getTime() - Date.now()) / 1000;
      expect(secondsLeft).toBeGreaterThan(sessionLifetimeSeconds - 60);
      expect(secondsLeft).toBeLessThanOrEqual(sessionLifetimeSeconds);
      expect(setCookieLine(response, ssoTokenCookieName)).toMatch(
        new RegExp(
          `^${ssoTokenCookieName}=${ssoToken}; Max-Age=${longestCookieLifetimeSeconds}; Path=/api;`,
        ),
      );
    });

    // AC7
    it('treats a session unused for more than 30 days as none', async () => {
      const ssoToken = await annasSsoToken();
      await owner.signIn.update({
        where: { id: await signInIdOf(ssoToken) },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      const response = await sso({
        ssoToken,
        restaurant: restaurantA2.address,
      }).expect(302);

      expect(response.headers.location).toBe(signInPage(restaurantA2.address));
    });
  });

  // ML-0007 review: a browser comes here as a whole page, with no header of ours
  it("works as a browser reaches it — no header, the partner's domain as its own host", async () => {
    const response = await request(app.getHttpServer())
      .get('/api/auth/sso')
      .query({ restaurant: restaurantA2.address })
      .set('Host', `${partnerP.hostname}:3000`)
      .set('Cookie', `${ssoTokenCookieName}=${await annasSsoToken()}`)
      .expect(302);

    expect(adminOf(response).origin).toBe(
      `http://${restaurantA2.address}:4400`,
    );
  });

  it("answers 401 on a restaurant's address — the SSO endpoint lives on the partner's domain", async () => {
    await sso({ address: restaurantA1.address }).expect(401, {
      statusCode: 401,
      message: 'unauthorized',
    });
  });
});
