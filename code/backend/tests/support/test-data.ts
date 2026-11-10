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
 * Removes a test partner with everything under it, and the identities that hold a role
 * there — test identities belong to no other partner.
 */
export async function removeTestPartner(
  owner: PrismaClient,
  partnerId: string,
): Promise<void> {
  const roleAssignments = await owner.roleAssignment.findMany({
    where: { partnerId },
    select: { identityId: true },
  });
  const identityIds = roleAssignments.map(
    (roleAssignment) => roleAssignment.identityId,
  );
  await owner.oneTimeCode.deleteMany({
    where: {
      OR: [{ restaurant: { partnerId } }, { identityId: { in: identityIds } }],
    },
  });
  await owner.roleAssignment.deleteMany({ where: { partnerId } });
  await owner.identity.deleteMany({ where: { id: { in: identityIds } } });
  await owner.restaurant.deleteMany({ where: { partnerId } });
  await owner.company.deleteMany({ where: { partnerId } });
  await owner.domain.deleteMany({ where: { partnerId } });
  await owner.partner.delete({ where: { id: partnerId } });
}
