import { randomUUID } from 'node:crypto';
import type { TestingModule } from '@nestjs/testing';
import { AuthModule } from '../../../src/auth/auth.module';
import { EmailAlreadyRegisteredError } from '../../../src/auth/errors/email-already-registered.error';
import {
  identityRepositoryToken,
  type IdentityRepository,
} from '../../../src/auth/identity.repository';
import {
  oneTimeCodeRepositoryToken,
  type OneTimeCodeRepository,
} from '../../../src/auth/one-time-code.repository';
import { createDatabaseTestingModule } from '../../support/database-module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import {
  createTestPartner,
  createTestRestaurant,
  removeTestPartner,
} from '../../support/test-data';

describe('the auth repositories, on the real database as the API role', () => {
  const owner = createOwnerPrisma();
  const emailDomain = `${randomUUID()}.example.com`;
  let testingModule: TestingModule;
  let identities: IdentityRepository;
  let oneTimeCodes: OneTimeCodeRepository;
  let partnerId: string;
  let restaurantId: string;

  beforeAll(async () => {
    testingModule = await createDatabaseTestingModule(AuthModule);
    await testingModule.init();
    identities = testingModule.get(identityRepositoryToken);
    oneTimeCodes = testingModule.get(oneTimeCodeRepositoryToken);
    ({ partnerId } = await createTestPartner(owner));
    ({ restaurantId } = await createTestRestaurant(owner, partnerId));
  });

  afterAll(async () => {
    const testIdentities = { email: { endsWith: `@${emailDomain}` } };
    await owner.oneTimeCode.deleteMany({
      where: { identity: testIdentities },
    });
    await owner.identity.deleteMany({ where: testIdentities });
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

  it("stores a one-time code's hash for one identity at one restaurant", async () => {
    const { id: identityId } = await identities.createIdentity({
      email: `with-code@${emailDomain}`,
      passwordHash: 'hash',
    });
    const expiresAt = new Date(Date.now() + 60_000);

    await oneTimeCodes.createOneTimeCode({
      codeHash: `hash-${randomUUID()}`,
      identityId,
      restaurantId,
      expiresAt,
    });

    await expect(
      owner.oneTimeCode.findMany({
        where: { identityId },
        select: { restaurantId: true, expiresAt: true, usedAt: true },
      }),
    ).resolves.toEqual([{ restaurantId, expiresAt, usedAt: null }]);
  });
});
