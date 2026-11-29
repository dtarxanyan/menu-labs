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
import { hashSecretToken } from '../../../src/auth/secret-token';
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
const wrongEmailOrPassword = {
  statusCode: 401,
  message: 'wrongEmailOrPassword',
};

describe('POST /api/auth/sign-in, on the real application', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;

  // Partner P: company A with the older restaurant A1 and the newer A2, company B with B1.
  // Partner Q: Q1.
  let partnerP: { partnerId: string; hostname: string };
  let partnerQ: { partnerId: string; hostname: string };
  let restaurantA1: { id: string; address: string };
  let restaurantA2: { id: string; address: string };
  let restaurantB1Address: string;
  let restaurantQ1Address: string;

  const email = (name: string) => `${name}@${emailDomain}`;
  const passwordOf = (name: string) => `${name} password`;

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

  const createPerson = async (
    name: string,
    assignment: {
      partnerId: string;
      companyId: string;
      restaurantId: string | null;
      roleName: string;
    },
  ) => {
    const identity = await owner.identity.create({
      data: {
        email: email(name),
        passwordHash: await hashPassword(passwordOf(name)),
      },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId: assignment.partnerId,
        companyId: assignment.companyId,
        restaurantId: assignment.restaurantId,
        identityId: identity.id,
        roleId: await findRoleId(owner, assignment.roleName),
      },
    });
    return identity.id;
  };

  let annaId: string;
  // A guest of partner P, in the database beside the staff (ML-0026).
  let guestIdentityId: string;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    partnerP = await createTestPartner(owner);
    partnerQ = await createTestPartner(owner);
    const { companyId: companyA } = await createTestCompany(
      owner,
      partnerP.partnerId,
    );
    // The newer one is created first, so "oldest" cannot come from the order of writing.
    restaurantA2 = await createRestaurantIn(partnerP, companyA);
    restaurantA1 = await createRestaurantIn(partnerP, companyA);
    await owner.restaurant.update({
      where: { id: restaurantA1.id },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    const restaurantB1 = await createRestaurantIn(partnerP);
    restaurantB1Address = restaurantB1.address;
    ({ address: restaurantQ1Address } = await createRestaurantIn(partnerQ));
    const { companyId: companyB } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantB1.id },
    });

    annaId = await createPerson('anna', {
      partnerId: partnerP.partnerId,
      companyId: companyA,
      restaurantId: null,
      roleName: 'owner',
    });
    await createPerson('boris', {
      partnerId: partnerP.partnerId,
      companyId: companyA,
      restaurantId: restaurantA1.id,
      roleName: 'cook',
    });
    await createPerson('vera', {
      partnerId: partnerP.partnerId,
      companyId: companyB,
      restaurantId: null,
      roleName: 'owner',
    });
    ({ id: guestIdentityId } = await owner.identity.create({
      data: { audience: 'public' },
      select: { id: true },
    }));
    await owner.guest.create({
      data: {
        partnerId: partnerP.partnerId,
        identityId: guestIdentityId,
        secretHash: randomUUID(),
      },
    });
  });

  afterAll(async () => {
    await owner.failedSignIn.deleteMany({
      where: { email: { endsWith: `@${emailDomain}` } },
    });
    await removeTestPartner(owner, partnerP.partnerId);
    await removeTestPartner(owner, partnerQ.partnerId);
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await owner.$disconnect();
    await app.close();
  });

  const signIn = (body: object, address?: string) =>
    request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set(requestHostHeader, address ?? partnerP.hostname)
      .send(body);

  const asAnna = (extra: object = {}) => ({
    email: email('anna'),
    password: passwordOf('anna'),
    ...extra,
  });

  const failuresOf = async (name: string) =>
    (await owner.failedSignIn.findUnique({ where: { email: email(name) } }))
      ?.failureCount ?? 0;

  // The restaurant a redirect leads to, and the code it carries.
  const redirectOf = (response: request.Response) => {
    const redirectUrl = new URL(response.body.data.redirectUrl);
    return {
      host: redirectUrl.hostname,
      origin: redirectUrl.origin,
      pathname: redirectUrl.pathname,
      parameters: [...redirectUrl.searchParams.keys()],
      code: redirectUrl.searchParams.get(codeParameter) as string,
    };
  };

  // AC2, AC6
  it("starts an SSO session, sets its cookie, and sends the Owner to the company's oldest restaurant with a code", async () => {
    const response = await signIn({
      ...asAnna(),
      email: `  ANNA@${emailDomain.toUpperCase()} `,
    }).expect(200);

    expect(Object.keys(response.body)).toEqual(['data']);
    const redirect = redirectOf(response);
    expect(redirect.origin).toBe(`http://${restaurantA1.address}:4400`);
    expect(redirect.pathname).toBe('/admin');
    expect(redirect.parameters).toEqual([codeParameter]);

    expect(setCookieLine(response, ssoTokenCookieName)).toMatch(
      new RegExp(
        `^${ssoTokenCookieName}=[A-Za-z0-9_-]{43}; Max-Age=${longestCookieLifetimeSeconds}; Path=/api; Expires=[^;]+; HttpOnly; SameSite=Lax$`,
      ),
    );
    const ssoToken = await owner.token.findUniqueOrThrow({
      where: {
        tokenHash: hashSecretToken(
          setCookieValue(response, ssoTokenCookieName) as string,
        ),
      },
      include: { signIn: true },
    });
    expect(ssoToken).toMatchObject({ kind: 'sso', expiresAt: null });
    expect(ssoToken.signIn).toMatchObject({
      identityId: annaId,
      revokedAt: null,
    });
    await expect(
      owner.oneTimeCode.findUniqueOrThrow({
        where: { codeHash: hashOneTimeCode(redirect.code) },
        select: { identityId: true, restaurantId: true, signInId: true },
      }),
    ).resolves.toEqual({
      identityId: annaId,
      restaurantId: restaurantA1.id,
      signInId: ssoToken.signInId,
    });
  });

  // AC2 — the address as resolved: lower case, no port
  it('sends the Owner to the restaurant of their company that asked', async () => {
    const response = await signIn(
      asAnna({ restaurant: `${restaurantA2.address.toUpperCase()}:4400` }),
    ).expect(200);

    expect(redirectOf(response).origin).toBe(
      `http://${restaurantA2.address}:4400`,
    );
  });

  // AC10
  it.each([
    ['a restaurant of another company', () => restaurantB1Address],
    ['a restaurant of another partner', () => restaurantQ1Address],
    ['an address that resolves to nothing', () => 'nowhere.example'],
    ['something that is not an address', () => 'https://evil.example/steal'],
  ])(
    'ignores %s, and sends the Owner to their own restaurant',
    async (_case, restaurant) => {
      const response = await signIn(
        asAnna({
          restaurant: restaurant(),
          redirectUrl: 'https://evil.example',
        }),
      ).expect(200);

      const redirect = redirectOf(response);
      expect(redirect.origin).toBe(`http://${restaurantA1.address}:4400`);
      expect(redirect.parameters).toEqual([codeParameter]);
      expect(response.body.data.redirectUrl).not.toContain(restaurantParameter);
    },
  );

  // AC3
  it.each([
    [
      'an unknown email',
      { email: email('nobody'), password: 'whatever' },
      'nobody',
    ],
    [
      'a wrong password',
      { email: email('anna'), password: 'not hers' },
      'anna',
    ],
    [
      'staff of one restaurant only, with the right password',
      { email: email('boris'), password: passwordOf('boris') },
      'boris',
    ],
  ])(
    'answers %s with the same 401, and counts it',
    async (_case, body, name) => {
      const failuresBefore = await failuresOf(name);

      await signIn(body).expect(401, wrongEmailOrPassword);

      await expect(failuresOf(name)).resolves.toBe(failuresBefore + 1);
    },
  );

  // AC5
  it('never reaches a guest: with one in the database, staff sign in as before and an empty email is refused', async () => {
    const response = await signIn(asAnna()).expect(200);

    expect(redirectOf(response).host).toBe(restaurantA1.address);
    await signIn({ email: '', password: '' }).expect(400);
    await expect(
      owner.signIn.count({ where: { identityId: guestIdentityId } }),
    ).resolves.toBe(0);
  });

  it('answers 401 to an Owner of a company under another partner', async () => {
    await signIn(asAnna(), partnerQ.hostname).expect(401, wrongEmailOrPassword);
  });

  // AC4
  it('blocks an email after 5 failures, even for the right password, and starts again after a success', async () => {
    const vera = { email: email('vera'), password: passwordOf('vera') };
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await signIn({ ...vera, password: 'wrong' }).expect(
        401,
        wrongEmailOrPassword,
      );
    }

    await signIn(vera).expect(429, {
      statusCode: 429,
      message: 'tooManyAttempts',
    });

    // The block over, the right password signs her in and her failures are forgotten.
    await owner.failedSignIn.update({
      where: { email: vera.email },
      data: { blockedUntil: new Date(Date.now() - 1000) },
    });
    await signIn({ ...vera, password: 'wrong' }).expect(401);
    await signIn(vera).expect(200);
    await expect(
      owner.failedSignIn.count({ where: { email: vera.email } }),
    ).resolves.toBe(0);
  });

  it('answers 400 to a form error, and does not count it', async () => {
    const failuresBefore = await failuresOf('anna');

    await signIn({ email: email('anna') }).expect(400, {
      statusCode: 400,
      message: 'validationFailed',
      fields: { password: ['required'] },
    });
    await signIn({ email: 'not-an-email', password: 'x' }).expect(400);

    await expect(failuresOf('anna')).resolves.toBe(failuresBefore);
  });

  // ML-0007 step 8 — a hidden form on another site, sent as a browser sends it
  it('refuses a form post with no header, and sets no cookie', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/sign-in')
      .set('Host', `${partnerP.hostname}:3000`)
      .type('form')
      .send({ email: email('anna'), password: passwordOf('anna') })
      .expect(404, { statusCode: 404, message: 'notFound' });

    expect(setCookieLine(response, ssoTokenCookieName)).toBeUndefined();
  });

  it("answers 401 on a restaurant's address — sign-in is public on a partner domain only", async () => {
    await signIn(asAnna(), restaurantA1.address).expect(401, {
      statusCode: 401,
      message: 'unauthorized',
    });
  });
});
