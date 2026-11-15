import { createHash, randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import { PrismaRoleAssignmentRepository } from '../../../src/rbac/prisma-role-assignment.repository';
import { roleAssignmentRepositoryToken } from '../../../src/rbac/role-assignment.repository';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { hashSecretToken } from '../../../src/auth/secret-token';
import {
  longestCookieLifetimeSeconds,
  ssoTokenCookieName,
} from '../../../src/auth/session-cookies';
import { setCookieLine, setCookieValue } from '../../support/cookies';
import { startTestApp } from '../../support/test-app';
import {
  removeTestIdentitiesByEmail,
  removeTestPartner,
} from '../../support/test-data';

// The global setup copies it from code/backend/.env.example.
const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

/**
 * The real role assignment repository, made to fail once on demand — a sign-up broken
 * half-way, after the identity, the company and the restaurant are written.
 */
class FailingOnceRoleAssignmentRepository extends PrismaRoleAssignmentRepository {
  static failNextWrite = false;

  override async createRoleAssignment(roleAssignment: {
    identityId: string;
    companyId: string;
    restaurantId: string | null;
    roleId: string;
  }): Promise<{ id: string }> {
    if (FailingOnceRoleAssignmentRepository.failNextWrite) {
      FailingOnceRoleAssignmentRepository.failNextWrite = false;
      throw new Error('the role assignment write failed');
    }
    return super.createRoleAssignment(roleAssignment);
  }
}

describe('POST /api/auth/sign-up, on the real application', () => {
  const owner = createOwnerPrisma();
  // Every email of this run ends with it, so they are easy to find and remove.
  const emailDomain = `${randomUUID()}.example.com`;
  let app: INestApplication;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(roleAssignmentRepositoryToken)
      .useClass(FailingOnceRoleAssignmentRepository)
      .compile();
    app = await startTestApp(testingModule);

    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await owner.$disconnect();
    await app.close();
  });

  const signUp = (body: object, address = 'menulabs.localhost', path = '') =>
    request(app.getHttpServer())
      .post(`/api/auth/sign-up${path}`)
      .set(requestHostHeader, address)
      .send(body);

  const validBody = (label: string) => ({
    restaurantName: `Restaurant ${label}`,
    email: `${label}@${emailDomain}`,
    password: 'correct horse',
    passwordConfirmation: 'correct horse',
  });

  // What exists now, to prove a refused sign-up left nothing behind.
  const countRows = async () => ({
    identities: await owner.identity.count(),
    companies: await owner.company.count(),
    restaurants: await owner.restaurant.count(),
    roleAssignments: await owner.roleAssignment.count(),
    oneTimeCodes: await owner.oneTimeCode.count(),
  });

  // AC1; ML-0011 AC1; ML-0007 AC1
  it("creates the identity, a company named after the restaurant, the restaurant in it and the company's Owner, and answers with the admin address and a code", async () => {
    const response = await signUp({
      ...validBody('first'),
      restaurantName: '  Ararat Grill  ',
      email: '  First@' + emailDomain.toUpperCase() + ' ',
    }).expect(201);

    expect(Object.keys(response.body)).toEqual(['data']);
    const redirectUrl = new URL(response.body.data.redirectUrl);
    expect(redirectUrl.origin).toBe(
      'http://ararat-grill.menulabs.localhost:4400',
    );
    expect(redirectUrl.pathname).toBe('/admin');
    expect([...redirectUrl.searchParams.keys()]).toEqual(['code']);
    const code = redirectUrl.searchParams.get('code') as string;
    expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const identity = await owner.identity.findUniqueOrThrow({
      where: { email: `first@${emailDomain}` },
    });
    expect(identity.passwordHash).toMatch(/^scrypt\$32768\$8\$3\$/);
    const restaurant = await owner.restaurant.findFirstOrThrow({
      where: { partnerId: menuLabsPartnerId, slug: 'ararat-grill' },
    });
    expect(restaurant.name).toBe('Ararat Grill');
    const company = await owner.company.findUniqueOrThrow({
      where: { id: restaurant.companyId },
    });
    expect(company).toMatchObject({
      partnerId: menuLabsPartnerId,
      name: 'Ararat Grill',
    });
    // Company-level only: no assignment names the restaurant.
    await expect(
      owner.roleAssignment.findMany({
        where: { identityId: identity.id },
        select: {
          partnerId: true,
          companyId: true,
          restaurantId: true,
          role: { select: { name: true } },
        },
      }),
    ).resolves.toEqual([
      {
        partnerId: menuLabsPartnerId,
        companyId: company.id,
        restaurantId: null,
        role: { name: 'owner' },
      },
    ]);

    const oneTimeCode = await owner.oneTimeCode.findUniqueOrThrow({
      where: { codeHash: createHash('sha256').update(code).digest('hex') },
    });
    expect(oneTimeCode).toMatchObject({
      identityId: identity.id,
      restaurantId: restaurant.id,
      usedAt: null,
    });
    // ML-0007: the new Owner is signed in at once, and the code carries them into that
    // SSO session, which lives 30 days.
    const signIn = await owner.signIn.findUniqueOrThrow({
      where: { id: oneTimeCode.signInId },
    });
    expect(signIn).toMatchObject({ identityId: identity.id, revokedAt: null });
    const secondsToSessionEnd =
      (signIn.expiresAt.getTime() - Date.now()) / 1000;
    expect(secondsToSessionEnd).toBeGreaterThan(
      Number(process.env.SESSION_LIFETIME_SECONDS) - 60,
    );
    expect(secondsToSessionEnd).toBeLessThanOrEqual(
      Number(process.env.SESSION_LIFETIME_SECONDS),
    );

    // ML-0007 AC1: the session's cookie, on the partner's host alone.
    expect(setCookieLine(response, ssoTokenCookieName)).toMatch(
      new RegExp(
        `^${ssoTokenCookieName}=[A-Za-z0-9_-]{43}; Max-Age=${longestCookieLifetimeSeconds}; Path=/api; Expires=[^;]+; HttpOnly; SameSite=Lax$`,
      ),
    );
    const ssoToken = setCookieValue(response, ssoTokenCookieName) as string;
    await expect(
      owner.token.findUniqueOrThrow({
        where: { tokenHash: hashSecretToken(ssoToken) },
        select: { signInId: true, kind: true, expiresAt: true },
      }),
    ).resolves.toEqual({ signInId: signIn.id, kind: 'sso', expiresAt: null });
    const secondsToExpiry =
      (oneTimeCode.expiresAt.getTime() - Date.now()) / 1000;
    expect(secondsToExpiry).toBeGreaterThan(50);
    expect(secondsToExpiry).toBeLessThanOrEqual(60);
  });

  // AC2
  it.each([
    [
      'every field missing',
      {},
      {
        restaurantName: ['required'],
        email: ['required'],
        password: ['required'],
        passwordConfirmation: ['required'],
      },
    ],
    [
      'a name of spaces only',
      { restaurantName: '   ' },
      { restaurantName: ['required'] },
    ],
    [
      'a name longer than 120 characters',
      { restaurantName: 'n'.repeat(121) },
      { restaurantName: ['tooLong'] },
    ],
    // AC11
    [
      'a name of emoji only',
      { restaurantName: '🍔🍔' },
      { restaurantName: ['invalidCharacters'] },
    ],
    [
      'a name of signs only',
      { restaurantName: '!!!' },
      { restaurantName: ['invalidCharacters'] },
    ],
    [
      'an invalid email',
      { email: 'not-an-email' },
      { email: ['invalidEmail'] },
    ],
    [
      'a password shorter than 8',
      { password: 'seven77', passwordConfirmation: 'seven77' },
      { password: ['tooShort'] },
    ],
    [
      'a password longer than 128',
      { password: 'p'.repeat(129), passwordConfirmation: 'p'.repeat(129) },
      { password: ['tooLong'] },
    ],
    [
      'a confirmation that differs',
      { passwordConfirmation: 'something else' },
      { passwordConfirmation: ['doesNotMatch'] },
    ],
  ])(
    'answers 400 naming the failing fields, and creates nothing, for %s',
    async (_case, changes, fields) => {
      const rowsBefore = await countRows();
      const body = Object.keys(changes).length
        ? { ...validBody(`invalid-${randomUUID()}`), ...changes }
        : changes;

      await signUp(body).expect(400, {
        statusCode: 400,
        message: 'validationFailed',
        fields,
      });

      await expect(countRows()).resolves.toEqual(rowsBefore);
    },
  );

  // ML-0015 AC1 — spec AC1, the restaurant's half
  it('gives the new restaurant the time zone Asia/Yerevan, AMD, Armenian, and leaves it unpublished', async () => {
    await signUp({
      ...validBody('settings'),
      restaurantName: 'Settings Grill',
    }).expect(201);

    await expect(
      owner.restaurant.findFirstOrThrow({
        where: { partnerId: menuLabsPartnerId, slug: 'settings-grill' },
        select: {
          timeZone: true,
          currency: true,
          language: true,
          published: true,
        },
      }),
    ).resolves.toEqual({
      timeZone: 'Asia/Yerevan',
      currency: 'AMD',
      language: 'hy',
      published: false,
    });
  });

  // ML-0015 AC1 — spec AC1, the menu's half
  it('gives the new restaurant one unpublished "Main menu" at main, in three languages, with no history', async () => {
    await signUp({
      ...validBody('main-menu'),
      restaurantName: 'Main Menu Grill',
    }).expect(201);
    const restaurant = await owner.restaurant.findFirstOrThrow({
      where: { partnerId: menuLabsPartnerId, slug: 'main-menu-grill' },
      select: { id: true },
    });

    await expect(
      owner.menu.findMany({
        where: { restaurantId: restaurant.id },
        select: {
          slug: true,
          published: true,
          sortOrder: true,
          deletedAt: true,
          translations: {
            select: { language: true, name: true, description: true },
            orderBy: { language: 'asc' },
          },
        },
      }),
    ).resolves.toEqual([
      {
        slug: 'main',
        published: false,
        sortOrder: 1,
        deletedAt: null,
        translations: [
          { language: 'hy', name: 'Հիմնական մենյու', description: null },
          { language: 'en', name: 'Main menu', description: null },
          { language: 'ru', name: 'Основное меню', description: null },
        ],
      },
    ]);
    await expect(
      owner.menuHistory.count({ where: { restaurantId: restaurant.id } }),
    ).resolves.toBe(0);
  });

  // AC3
  it('answers 409 to an email already on the platform, in any letter case, and creates nothing', async () => {
    await signUp(validBody('taken')).expect(201);
    const rowsBefore = await countRows();

    await signUp({
      ...validBody('taken-again'),
      email: `TAKEN@${emailDomain.toUpperCase()}`,
    }).expect(409, { statusCode: 409, message: 'emailAlreadyRegistered' });

    await expect(countRows()).resolves.toEqual(rowsBefore);
  });

  // SPEC-0001 §11 — the second insert waits for the first and then breaks the unique rule
  it('lets only one of two sign-ups with the same email at the same moment through', async () => {
    const statuses = await Promise.all([
      signUp({ ...validBody('race-1'), email: `race@${emailDomain}` }),
      signUp({ ...validBody('race-2'), email: `race@${emailDomain}` }),
    ]).then((responses) => responses.map((response) => response.status));

    expect(statuses.sort()).toEqual([201, 409]);
    await expect(
      owner.identity.count({ where: { email: `race@${emailDomain}` } }),
    ).resolves.toBe(1);
    await expect(
      owner.restaurant.count({
        where: {
          partnerId: menuLabsPartnerId,
          slug: { startsWith: 'restaurant-race' },
        },
      }),
    ).resolves.toBe(1);
  });

  // AC4
  it('numbers the slug of a name the partner already has', async () => {
    const first = await signUp({
      ...validBody('burger-1'),
      restaurantName: 'Burger House',
    }).expect(201);
    const second = await signUp({
      ...validBody('burger-2'),
      restaurantName: 'Burger House',
    }).expect(201);

    expect(new URL(first.body.data.redirectUrl).hostname).toBe(
      'burger-house.menulabs.localhost',
    );
    expect(new URL(second.body.data.redirectUrl).hostname).toBe(
      'burger-house-2.menulabs.localhost',
    );
  });

  // AC5; ML-0011 AC5
  it('leaves nothing behind when it fails after the identity, the company and the restaurant are written, and works when retried', async () => {
    const body = { ...validBody('half-way'), restaurantName: 'Half Way' };
    const rowsBefore = await countRows();
    FailingOnceRoleAssignmentRepository.failNextWrite = true;

    await signUp(body).expect(500, {
      statusCode: 500,
      message: 'internalError',
    });

    await expect(countRows()).resolves.toEqual(rowsBefore);
    await expect(
      owner.identity.count({ where: { email: body.email } }),
    ).resolves.toBe(0);
    await expect(
      owner.restaurant.count({
        where: { partnerId: menuLabsPartnerId, slug: 'half-way' },
      }),
    ).resolves.toBe(0);
    await expect(
      owner.company.count({
        where: { partnerId: menuLabsPartnerId, name: 'Half Way' },
      }),
    ).resolves.toBe(0);

    const retried = await signUp(body).expect(201);
    expect(new URL(retried.body.data.redirectUrl).hostname).toBe(
      'half-way.menulabs.localhost',
    );
  });

  // AC6
  it('builds the address only from the setting, ignoring one sent in the body or the query', async () => {
    const response = await signUp(
      {
        ...validBody('elsewhere'),
        restaurantName: 'Elsewhere',
        redirectUrl: 'https://evil.example/steal',
      },
      'menulabs.localhost',
      '?redirectUrl=https%3A%2F%2Fevil.example%2Fsteal',
    ).expect(201);

    const redirectUrl = new URL(response.body.data.redirectUrl);
    expect(redirectUrl.origin).toBe('http://elsewhere.menulabs.localhost:4400');
    expect([...redirectUrl.searchParams.keys()]).toEqual(['code']);
  });

  // AC7
  it("answers 401 on a restaurant's address, and creates nothing", async () => {
    const rowsBefore = await countRows();

    await signUp(validBody('on-restaurant'), 'demo.menulabs.localhost').expect(
      401,
      { statusCode: 401, message: 'unauthorized' },
    );

    await expect(countRows()).resolves.toEqual(rowsBefore);
  });
});
