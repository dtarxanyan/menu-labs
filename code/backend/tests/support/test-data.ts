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

export async function createTestRestaurant(
  owner: PrismaClient,
  partnerId: string,
): Promise<{ restaurantId: string }> {
  const restaurant = await owner.restaurant.create({
    data: { partnerId, name: 'Test Restaurant', slug: `r-${randomUUID()}` },
    select: { id: true },
  });
  return { restaurantId: restaurant.id };
}

/** Removes a test partner with everything under it. */
export async function removeTestPartner(
  owner: PrismaClient,
  partnerId: string,
): Promise<void> {
  await owner.restaurant.deleteMany({ where: { partnerId } });
  await owner.domain.deleteMany({ where: { partnerId } });
  await owner.partner.delete({ where: { id: partnerId } });
}
