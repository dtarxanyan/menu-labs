import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoints';
import { RequestCookie } from '../../../src/common/request-cookie.decorator';
import {
  ResponseCookies,
  type ResponseCookies as ResponseCookiesType,
} from '../../../src/common/response-cookies.decorator';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

const testCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/api',
  secure: true,
};

/** Stands in for real endpoints: reads one cookie, sets one, clears one. */
@Controller('cookie-check')
class CookieCheckController {
  @Get('read')
  @HttpCode(HttpStatus.OK)
  read(@RequestCookie('flavour') flavour: string | undefined) {
    return { flavour: flavour ?? null };
  }

  @Get('write')
  @HttpCode(HttpStatus.NO_CONTENT)
  write(@ResponseCookies() responseCookies: ResponseCookiesType) {
    responseCookies.set('flavour', 'oat', {
      ...testCookieOptions,
      maxAgeSeconds: 60,
    });
    responseCookies.clear('stale', testCookieOptions);
  }
}

describe('@RequestCookie and @ResponseCookies, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [CookieCheckController],
    })
      .overrideProvider(publicEndpointsToken)
      .useValue([
        publicEndpoint({
          controller: CookieCheckController,
          method: 'read',
          publicOn: 'partnerDomain',
        }),
        publicEndpoint({
          controller: CookieCheckController,
          method: 'write',
          publicOn: 'partnerDomain',
        }),
      ])
      .compile();
    app = await startTestApp(testingModule);
    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
  });

  afterAll(async () => {
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
    await app.close();
  });

  it('reads one cookie of the request', async () => {
    await request(app.getHttpServer())
      .get('/api/cookie-check/read')
      .set(requestHostHeader, 'menulabs.localhost')
      .set('Cookie', 'other=1; flavour=rye')
      .expect(200, { flavour: 'rye' });
  });

  it('gives nothing for a cookie the request does not carry', async () => {
    await request(app.getHttpServer())
      .get('/api/cookie-check/read')
      .set(requestHostHeader, 'menulabs.localhost')
      .expect(200, { flavour: null });
  });

  it('sets and clears cookies on the host alone, with the options given', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/cookie-check/write')
      .set(requestHostHeader, 'menulabs.localhost')
      .expect(204);

    const setCookies = response.headers['set-cookie'] as unknown as string[];
    const flavour = setCookies.find((cookie) => cookie.startsWith('flavour='));
    expect(flavour).toMatch(
      /^flavour=oat; Max-Age=60; Path=\/api; Expires=[^;]+; HttpOnly; Secure; SameSite=Lax$/,
    );
    const stale = setCookies.find((cookie) => cookie.startsWith('stale='));
    expect(stale).toMatch(/^stale=; Path=\/api; Expires=Thu, 01 Jan 1970/);
    expect(setCookies.join(';')).not.toMatch(/Domain=/i);
  });
});
