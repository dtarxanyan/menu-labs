import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { accessTokenCookieName } from '../../src/auth/session-cookies';
import { codeParameter } from '../../src/pages/page-addresses';
import { setCookieValue } from './cookies';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

/**
 * An access token at `restaurantAddress`, through the real sign-in on the partner's
 * domain and the real exchange — for a person with a company-level role assignment.
 */
export async function accessTokenAt(
  app: INestApplication,
  signIn: {
    partnerHost: string;
    restaurantAddress: string;
    email: string;
    password: string;
  },
): Promise<string> {
  const signInResponse = await request(app.getHttpServer())
    .post('/api/auth/sign-in')
    .set(requestHostHeader, signIn.partnerHost)
    .send({
      email: signIn.email,
      password: signIn.password,
      restaurant: signIn.restaurantAddress,
    })
    .expect(200);
  const code = new URL(signInResponse.body.data.redirectUrl).searchParams.get(
    codeParameter,
  );
  const exchange = await request(app.getHttpServer())
    .post('/api/auth/exchange')
    .set(requestHostHeader, signIn.restaurantAddress)
    .send({ code })
    .expect(204);
  return setCookieValue(exchange, accessTokenCookieName) as string;
}
