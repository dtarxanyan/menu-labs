import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import { RegistriesModule } from '../../../src/app/registries.module';
import { AuthModule } from '../../../src/auth/auth.module';
import { EmailAlreadyRegisteredError } from '../../../src/auth/errors/email-already-registered.error';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from '../../../src/auth/identity.repository';
import {
  failedSignInRepositoryToken,
  type FailedSignInRepository,
} from '../../../src/auth/failed-sign-in.repository';
import {
  oneTimeCodeRepositoryToken,
  type OneTimeCodeRepository,
} from '../../../src/auth/one-time-code.repository';
import {
  signInRepositoryToken,
  type SignInRepository,
} from '../../../src/auth/sign-in.repository';
import {
  tokenRepositoryToken,
  type TokenRepository,
} from '../../../src/auth/token.repository';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestIdentitiesByEmail,
  removeTestPartner,
} from '../../support/test-data';

const minuteInMilliseconds = 60_000;
const minuteFromNow = () => new Date(Date.now() + minuteInMilliseconds);
const minuteAgo = () => new Date(Date.now() - minuteInMilliseconds);

describe('the auth repositories, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let testingModule: TestingModule;
  let identities: IdentityRepository;
  let oneTimeCodes: OneTimeCodeRepository;
  let signIns: SignInRepository;
  let tokens: TokenRepository;
  let failedSignIns: FailedSignInRepository;
  let partnerId: string;
  let restaurantId: string;
  let otherRestaurantId: string;

  beforeAll(async () => {
    // The guard `AuthModule` provides reads the application's registries (ADR-0027).
    testingModule = await createDatabaseTestingModule(
      AuthModule,
      RegistriesModule,
    );
    await testingModule.init();
    identities = testingModule.get(identityRepositoryToken);
    oneTimeCodes = testingModule.get(oneTimeCodeRepositoryToken);
    signIns = testingModule.get(signInRepositoryToken);
    tokens = testingModule.get(tokenRepositoryToken);
    failedSignIns = testingModule.get(failedSignInRepositoryToken);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
    ({ restaurantId: otherRestaurantId } = await createTestRestaurant(
      owner,
      partnerId,
    ));
  });

  // An identity with a live SSO session, as sign-up and sign-in leave them.
  const createSignedIn = async (label: string) => {
    const { id: identityId } = await identities.createIdentity({
      email: `${label}@${emailDomain}`,
      passwordHash: 'hash',
    });
    const { id: signInId } = await signIns.createSignIn({
      identityId,
      expiresAt: minuteFromNow(),
    });
    return { identityId, signInId };
  };

  afterAll(async () => {
    await owner.failedSignIn.deleteMany({
      where: { email: { endsWith: `@${emailDomain}` } },
    });
    await removeTestIdentitiesByEmail(owner, `@${emailDomain}`);
    await removeTestPartner(owner, partnerId);
    await owner.$disconnect();
    await testingModule.close();
  });

  // Platform-level tables: written with no scope at all (ADR-0017).
  it('creates an identity with no partner in scope', async () => {
    const { id } = await identities.createIdentity({
      email: `owner@${emailDomain}`,
      passwordHash: 'scrypt$32768$8$3$salt$hash',
    });

    await expect(
      owner.identity.findUniqueOrThrow({ where: { id } }),
    ).resolves.toMatchObject({
      email: `owner@${emailDomain}`,
      passwordHash: 'scrypt$32768$8$3$salt$hash',
    });
  });

  // AC3
  it('turns an email that is already there into EmailAlreadyRegisteredError', async () => {
    await identities.createIdentity({
      email: `taken@${emailDomain}`,
      passwordHash: 'hash',
    });

    await expect(
      identities.createIdentity({
        email: `taken@${emailDomain}`,
        passwordHash: 'hash',
      }),
    ).rejects.toThrow(EmailAlreadyRegisteredError);
  });

  // AC5
  it('creates a staff identity, and finds only staff by email', async () => {
    const { id } = await identities.createIdentity({
      email: `staff-only@${emailDomain}`,
      passwordHash: 'hash',
    });
    const guestIdentity = await owner.identity.create({
      data: { audience: 'public' },
      select: { id: true },
    });

    try {
      await expect(
        owner.identity.findUniqueOrThrow({
          where: { id },
          select: { audience: true },
        }),
      ).resolves.toEqual({ audience: 'staff' });
      await expect(
        identities.findIdentityByEmail(`staff-only@${emailDomain}`),
      ).resolves.toEqual({ id, passwordHash: 'hash' });
      await expect(identities.findEmailById(guestIdentity.id)).resolves.toBe(
        null,
      );
    } finally {
      await owner.identity.delete({ where: { id: guestIdentity.id } });
    }
  });

  it('finds an identity by its email, and its email by its id', async () => {
    const { id } = await identities.createIdentity({
      email: `found@${emailDomain}`,
      passwordHash: 'stored-hash',
    });

    await expect(
      identities.findIdentityByEmail(`found@${emailDomain}`),
    ).resolves.toEqual({ id, passwordHash: 'stored-hash' });
    await expect(
      identities.findIdentityByEmail(`nobody@${emailDomain}`),
    ).resolves.toBeNull();
    await expect(identities.findEmailById(id)).resolves.toBe(
      `found@${emailDomain}`,
    );
  });

  describe('one-time codes', () => {
    it("stores a code's hash for one identity at one restaurant, in its session", async () => {
      const { identityId, signInId } = await createSignedIn('with-code');
      const expiresAt = minuteFromNow();

      await oneTimeCodes.createOneTimeCode({
        codeHash: `hash-${randomUUID()}`,
        identityId,
        restaurantId,
        signInId,
        expiresAt,
      });

      await expect(
        owner.oneTimeCode.findMany({
          where: { identityId },
          select: {
            restaurantId: true,
            signInId: true,
            expiresAt: true,
            usedAt: true,
          },
        }),
      ).resolves.toEqual([{ restaurantId, signInId, expiresAt, usedAt: null }]);
    });

    it('uses a code up once, only at its restaurant, only before it expires', async () => {
      const { identityId, signInId } = await createSignedIn('consumed');
      const codeHash = `hash-${randomUUID()}`;
      const expiredCodeHash = `hash-${randomUUID()}`;
      await oneTimeCodes.createOneTimeCode({
        codeHash,
        identityId,
        restaurantId,
        signInId,
        expiresAt: minuteFromNow(),
      });
      await oneTimeCodes.createOneTimeCode({
        codeHash: expiredCodeHash,
        identityId,
        restaurantId,
        signInId,
        expiresAt: minuteAgo(),
      });

      // At another restaurant it is refused and left unused.
      await expect(
        oneTimeCodes.consumeOneTimeCode(
          codeHash,
          otherRestaurantId,
          new Date(),
        ),
      ).resolves.toBeNull();
      await expect(
        oneTimeCodes.consumeOneTimeCode(codeHash, restaurantId, new Date()),
      ).resolves.toEqual({ identityId, signInId });
      await expect(
        oneTimeCodes.consumeOneTimeCode(codeHash, restaurantId, new Date()),
      ).resolves.toBeNull();
      await expect(
        oneTimeCodes.consumeOneTimeCode(
          expiredCodeHash,
          restaurantId,
          new Date(),
        ),
      ).resolves.toBeNull();
    });

    it('lets only one of two exchanges of the same code at the same moment through', async () => {
      const { identityId, signInId } = await createSignedIn('raced-code');
      const codeHash = `hash-${randomUUID()}`;
      await oneTimeCodes.createOneTimeCode({
        codeHash,
        identityId,
        restaurantId,
        signInId,
        expiresAt: minuteFromNow(),
      });

      const results = await Promise.all([
        oneTimeCodes.consumeOneTimeCode(codeHash, restaurantId, new Date()),
        oneTimeCodes.consumeOneTimeCode(codeHash, restaurantId, new Date()),
      ]);

      expect(results.filter((result) => result !== null)).toHaveLength(1);
    });
  });

  describe('SSO sessions', () => {
    it('finds a live session, and not one revoked or ended', async () => {
      const { identityId, signInId } = await createSignedIn('live');
      const { signInId: endedSignInId } = await createSignedIn('ended');
      const { signInId: revokedSignInId } = await createSignedIn('revoked');
      await owner.signIn.update({
        where: { id: endedSignInId },
        data: { expiresAt: minuteAgo() },
      });
      await owner.signIn.update({
        where: { id: revokedSignInId },
        data: { revokedAt: new Date() },
      });

      await expect(
        signIns.findLiveSignIn(signInId, new Date()),
      ).resolves.toEqual({ identityId });
      await expect(
        signIns.findLiveSignIn(endedSignInId, new Date()),
      ).resolves.toBeNull();
      await expect(
        signIns.findLiveSignIn(revokedSignInId, new Date()),
      ).resolves.toBeNull();
    });

    it('slides a live session, and never brings an ended one back', async () => {
      const { signInId } = await createSignedIn('slid');
      const { signInId: endedSignInId } = await createSignedIn('not-slid');
      await owner.signIn.update({
        where: { id: endedSignInId },
        data: { expiresAt: minuteAgo() },
      });
      const newEnd = new Date(Date.now() + 10 * minuteInMilliseconds);

      await expect(
        signIns.slideSignIn(signInId, new Date(), newEnd),
      ).resolves.toBe(true);
      await expect(
        signIns.slideSignIn(endedSignInId, new Date(), newEnd),
      ).resolves.toBe(false);
      await expect(
        owner.signIn.findUniqueOrThrow({ where: { id: signInId } }),
      ).resolves.toMatchObject({ expiresAt: newEnd });
      await expect(
        signIns.findLiveSignIn(endedSignInId, new Date()),
      ).resolves.toBeNull();
    });
  });

  describe('tokens', () => {
    it('finds a usable token by its hash and kind, and not one expired, replaced or of another kind', async () => {
      const { signInId } = await createSignedIn('tokens');
      const ssoHash = `hash-${randomUUID()}`;
      const expiredAccessHash = `hash-${randomUUID()}`;
      const replacedRefreshHash = `hash-${randomUUID()}`;
      await tokens.createToken({
        signInId,
        kind: 'sso',
        tokenHash: ssoHash,
        expiresAt: null,
      });
      await tokens.createToken({
        signInId,
        kind: 'access',
        tokenHash: expiredAccessHash,
        expiresAt: minuteAgo(),
      });
      await tokens.createToken({
        signInId,
        kind: 'refresh',
        tokenHash: replacedRefreshHash,
        expiresAt: null,
      });
      await owner.token.update({
        where: { tokenHash: replacedRefreshHash },
        data: { replacedAt: new Date() },
      });

      await expect(
        tokens.findUsableToken(ssoHash, 'sso', new Date()),
      ).resolves.toEqual({ signInId });
      await expect(
        tokens.findUsableToken(ssoHash, 'access', new Date()),
      ).resolves.toBeNull();
      await expect(
        tokens.findUsableToken(expiredAccessHash, 'access', new Date()),
      ).resolves.toBeNull();
      await expect(
        tokens.findUsableToken(replacedRefreshHash, 'refresh', new Date()),
      ).resolves.toBeNull();
    });
  });

  describe('refresh tokens and revoking sessions', () => {
    it('finds a refresh token, replaced or not, and only of that kind', async () => {
      const { signInId } = await createSignedIn('refresh-found');
      const refreshHash = `hash-${randomUUID()}`;
      const accessHash = `hash-${randomUUID()}`;
      await tokens.createToken({
        signInId,
        kind: 'refresh',
        tokenHash: refreshHash,
        expiresAt: null,
      });
      await tokens.createToken({
        signInId,
        kind: 'access',
        tokenHash: accessHash,
        expiresAt: minuteFromNow(),
      });

      const found = await tokens.findRefreshToken(refreshHash);
      expect(found).toEqual({
        id: expect.any(String),
        signInId,
        replacedAt: null,
      });
      await expect(tokens.findRefreshToken(accessHash)).resolves.toBeNull();

      const replacedAt = new Date();
      await expect(
        tokens.replaceToken((found as { id: string }).id, replacedAt),
      ).resolves.toBe(true);
      await expect(tokens.findRefreshToken(refreshHash)).resolves.toMatchObject(
        { replacedAt },
      );
    });

    it('replaces a token once only, also when two try at the same moment', async () => {
      const { signInId } = await createSignedIn('refresh-raced');
      const tokenHash = `hash-${randomUUID()}`;
      await tokens.createToken({
        signInId,
        kind: 'refresh',
        tokenHash,
        expiresAt: null,
      });
      const { id } = (await tokens.findRefreshToken(tokenHash)) as {
        id: string;
      };

      const results = await Promise.all([
        tokens.replaceToken(id, new Date()),
        tokens.replaceToken(id, new Date()),
      ]);

      expect([...results].sort()).toEqual([false, true]);
      await expect(tokens.replaceToken(id, new Date())).resolves.toBe(false);
    });

    it('revokes one session, and leaves the others of the identity', async () => {
      const { identityId, signInId } = await createSignedIn('revoked-one');
      const { id: otherSignInId } = await signIns.createSignIn({
        identityId,
        expiresAt: minuteFromNow(),
      });

      await signIns.revokeSignIn(signInId, new Date());

      await expect(
        signIns.findLiveSignIn(signInId, new Date()),
      ).resolves.toBeNull();
      await expect(
        signIns.findLiveSignIn(otherSignInId, new Date()),
      ).resolves.toEqual({ identityId });
    });

    // AC4
    it("revokes every session of an identity, and nobody else's", async () => {
      const { identityId, signInId } = await createSignedIn('signed-out');
      const { id: secondDevice } = await signIns.createSignIn({
        identityId,
        expiresAt: minuteFromNow(),
      });
      const { signInId: someoneElses } = await createSignedIn('stays-in');

      await signIns.revokeSignInsOfIdentity(identityId, new Date());

      for (const revoked of [signInId, secondDevice]) {
        await expect(
          signIns.findLiveSignIn(revoked, new Date()),
        ).resolves.toBeNull();
      }
      await expect(
        signIns.findLiveSignIn(someoneElses, new Date()),
      ).resolves.not.toBeNull();
    });
  });

  describe('failed sign-ins', () => {
    it('counts every failure, also when they come at the same moment', async () => {
      const email = `counted@${emailDomain}`;

      await expect(failedSignIns.countFailure(email)).resolves.toBe(1);
      const counts = await Promise.all(
        Array.from({ length: 4 }, () => failedSignIns.countFailure(email)),
      );

      expect([...counts].sort()).toEqual([2, 3, 4, 5]);
    });

    it('blocks an email and starts its count again, and forgets it after a success', async () => {
      const email = `blocked@${emailDomain}`;
      const blockedUntil = minuteFromNow();
      await failedSignIns.countFailure(email);

      await failedSignIns.blockEmail(email, blockedUntil);

      await expect(failedSignIns.findBlockedUntil(email)).resolves.toEqual(
        blockedUntil,
      );
      await expect(failedSignIns.countFailure(email)).resolves.toBe(1);
      await failedSignIns.clearFailures(email);
      await expect(failedSignIns.findBlockedUntil(email)).resolves.toBeNull();
      await expect(
        owner.failedSignIn.count({ where: { email } }),
      ).resolves.toBe(0);
    });
  });
});
