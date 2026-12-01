import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../src/generated/prisma/client';

// Every name is unique per call, so rows left behind by a failed test never clash with the next one.

export async function createTestPartner(
  owner: PrismaClient,
): Promise<{ partnerId: string; hostname: string }> {
  const hostname = `partner-${randomUUID()}.localhost`;
  const partner = await owner.partner.create({
    data: { name: 'Test Partner', domains: { create: { hostname } } },
    select: { id: true },
  });
  return { partnerId: partner.id, hostname };
}

export async function createTestCompany(
  owner: PrismaClient,
  partnerId: string,
): Promise<{ companyId: string }> {
  const company = await owner.company.create({
    data: { partnerId, name: 'Test Company' },
    select: { id: true },
  });
  return { companyId: company.id };
}

/**
 * The settings a restaurant row must have (SPEC-0002, FR1) — what sign-up gives, written
 * here for rows a test inserts itself.
 */
export const testRestaurantSettings = {
  timeZone: 'Asia/Yerevan',
  currency: 'AMD',
  language: 'hy',
  published: false,
} as const;

/** The same settings, as columns and values for a test's own SQL insert. */
export const testRestaurantSettingsSql = {
  columns: 'time_zone, currency, language, published',
  values: "'Asia/Yerevan', 'AMD', 'hy', false",
};

/** A restaurant in `companyId`, or in a company of its own when none is given. */
export async function createTestRestaurant(
  owner: PrismaClient,
  partnerId: string,
  companyId?: string,
): Promise<{ restaurantId: string; companyId: string }> {
  const restaurantCompanyId =
    companyId ?? (await createTestCompany(owner, partnerId)).companyId;
  const restaurant = await owner.restaurant.create({
    data: {
      partnerId,
      companyId: restaurantCompanyId,
      name: 'Test Restaurant',
      slug: `r-${randomUUID()}`,
      ...testRestaurantSettings,
    },
    select: { id: true },
  });
  return { restaurantId: restaurant.id, companyId: restaurantCompanyId };
}

export async function findRoleId(
  owner: PrismaClient,
  roleName: string,
): Promise<string> {
  const role = await owner.role.findUniqueOrThrow({
    where: { name: roleName },
    select: { id: true },
  });
  return role.id;
}

/**
 * Removes identities with everything that hangs on them — their one-time codes, their
 * SSO sessions and those sessions' tokens, a guest's row. Their role assignments go with
 * their partner.
 */
export async function removeTestIdentities(
  owner: PrismaClient,
  identityIds: string[],
): Promise<void> {
  await owner.guest.deleteMany({ where: { identityId: { in: identityIds } } });
  await owner.oneTimeCode.deleteMany({
    where: { identityId: { in: identityIds } },
  });
  await owner.token.deleteMany({
    where: { signIn: { identityId: { in: identityIds } } },
  });
  await owner.signIn.deleteMany({
    where: { identityId: { in: identityIds } },
  });
  await owner.identity.deleteMany({ where: { id: { in: identityIds } } });
}

/** `removeTestIdentities` for every identity whose email ends with `emailEnding`. */
export async function removeTestIdentitiesByEmail(
  owner: PrismaClient,
  emailEnding: string,
): Promise<void> {
  const identities = await owner.identity.findMany({
    where: { email: { endsWith: emailEnding } },
    select: { id: true },
  });
  await removeTestIdentities(
    owner,
    identities.map((identity) => identity.id),
  );
}

/**
 * Removes a test partner with everything under it, and the identities that hold a role
 * there or are its guests — test identities belong to no other partner.
 */
export async function removeTestPartner(
  owner: PrismaClient,
  partnerId: string,
): Promise<void> {
  const roleAssignments = await owner.roleAssignment.findMany({
    where: { partnerId },
    select: { identityId: true },
  });
  const guests = await owner.guest.findMany({
    where: { partnerId },
    select: { identityId: true },
  });
  await owner.oneTimeCode.deleteMany({
    where: { restaurant: { partnerId } },
  });
  // Before the identities they name and the restaurants they belong to.
  await owner.menuHistory.deleteMany({ where: { partnerId } });
  // A guest points at its current table; the guest goes with its identity, below.
  await owner.guest.updateMany({
    where: { partnerId },
    data: { currentSpotId: null },
  });
  await owner.spot.deleteMany({ where: { partnerId } });
  await owner.area.deleteMany({ where: { partnerId } });
  await owner.componentVariant.deleteMany({ where: { partnerId } });
  await owner.imageProportion.deleteMany({ where: { partnerId } });
  await owner.dishCategory.deleteMany({ where: { partnerId } });
  await owner.dishTranslation.deleteMany({ where: { partnerId } });
  await owner.dish.deleteMany({ where: { partnerId } });
  await owner.menuCategory.deleteMany({ where: { partnerId } });
  await owner.categoryTranslation.deleteMany({ where: { partnerId } });
  await owner.category.deleteMany({ where: { partnerId } });
  await owner.image.deleteMany({ where: { partnerId } });
  await owner.menuTranslation.deleteMany({ where: { partnerId } });
  await owner.menu.deleteMany({ where: { partnerId } });
  await owner.roleAssignment.deleteMany({ where: { partnerId } });
  await removeTestIdentities(owner, [
    ...roleAssignments.map((roleAssignment) => roleAssignment.identityId),
    ...guests.map((guest) => guest.identityId),
  ]);
  await owner.restaurant.deleteMany({ where: { partnerId } });
  await owner.company.deleteMany({ where: { partnerId } });
  await owner.domain.deleteMany({ where: { partnerId } });
  await owner.partner.delete({ where: { id: partnerId } });
}
