import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { hashPassword } from '../../src/auth/password';
import { accessTokenCookieName } from '../../src/auth/session-cookies';
import type { PrismaClient } from '../../src/generated/prisma/client';
import { accessTokenAt } from './staff-sign-in';
import {
  createTestCompany,
  createTestPartner,
  createTestRestaurant,
  findRoleId,
} from './test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const password = 'a-long-password';

/** Who signs in, by the one role each holds at company level. */
export type StaffMember = 'anna' | 'olga' | 'kolya' | 'alla';
const roleOf: Record<StaffMember, string> = {
  anna: 'owner',
  olga: 'admin',
  kolya: 'cook',
  alla: 'accountant',
};

export type HttpMethod = 'get' | 'post' | 'put' | 'delete';

export type StaffAtRestaurants = {
  partnerId: string;
  restaurantA1: { id: string; address: string };
  restaurantA2: { id: string; address: string };
  /** A request at A1, signed in as `person` — Anna, the owner, unless named. */
  call: (
    method: HttpMethod,
    path: string,
    person?: StaffMember,
  ) => request.Test;
  /** A request at A2 as Anna, for what one restaurant must not see of another. */
  callAsAnnaAtA2: (method: HttpMethod, path: string) => request.Test;
};

/**
 * Partner P with one company holding restaurants A1 and A2; Anna owns the company, Olga
 * is its admin, Kolya its cook, Alla its accountant — all at company level, each signed
 * in at A1 through the real sign-in, Anna at A2 too. Removed with `removeTestPartner`.
 */
export async function setUpStaffAtRestaurants(
  app: INestApplication,
  owner: PrismaClient,
): Promise<StaffAtRestaurants> {
  const { partnerId, hostname: partnerHost } = await createTestPartner(owner);
  const { companyId } = await createTestCompany(owner, partnerId);
  const restaurantAt = async () => {
    const { restaurantId } = await createTestRestaurant(
      owner,
      partnerId,
      companyId,
    );
    const { slug } = await owner.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
    });
    return { id: restaurantId, address: `${slug}.${partnerHost}` };
  };
  const restaurantA1 = await restaurantAt();
  const restaurantA2 = await restaurantAt();

  const passwordHash = await hashPassword(password);
  const tokens = {} as Record<StaffMember, string>;
  let annasTokenAtA2 = '';
  for (const person of Object.keys(roleOf) as StaffMember[]) {
    const email = `${person}-${randomUUID()}@example.com`;
    const identity = await owner.identity.create({
      data: { email, passwordHash },
    });
    await owner.roleAssignment.create({
      data: {
        partnerId,
        companyId,
        restaurantId: null,
        identityId: identity.id,
        roleId: await findRoleId(owner, roleOf[person]),
      },
    });
    tokens[person] = await accessTokenAt(app, {
      partnerHost,
      restaurantAddress: restaurantA1.address,
      email,
      password,
    });
    if (person === 'anna') {
      annasTokenAtA2 = await accessTokenAt(app, {
        partnerHost,
        restaurantAddress: restaurantA2.address,
        email,
        password,
      });
    }
  }

  return {
    partnerId,
    restaurantA1,
    restaurantA2,
    call: (method, path, person = 'anna') =>
      request(app.getHttpServer())
        [method](`/api${path}`)
        .set(requestHostHeader, restaurantA1.address)
        .set('Cookie', `${accessTokenCookieName}=${tokens[person]}`),
    callAsAnnaAtA2: (method, path) =>
      request(app.getHttpServer())
        [method](`/api${path}`)
        .set(requestHostHeader, restaurantA2.address)
        .set('Cookie', `${accessTokenCookieName}=${annasTokenAtA2}`),
  };
}
