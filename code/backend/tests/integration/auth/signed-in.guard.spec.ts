import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoints';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

// The global setup copies it from code/backend/.env.example.
const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

const unauthorizedBody = { statusCode: 401, message: 'unauthorized' };

/** Stands in for real endpoints: one open on partner domains, one closed. */
@Controller('guard-check')
class GuardCheckController {
  @Get('open')
  open() {
    return { reached: 'open' };
  }

  @Get('closed')
  closed() {
    return { reached: 'closed' };
  }
}

describe('SignedInGuard, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [GuardCheckController],
    })
      .overrideProvider(publicEndpointsToken)
      .useValue([
        publicEndpoint({
          controller: GuardCheckController,
          method: 'open',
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

  const call = (path: string, requestHost: string) =>
    request(app.getHttpServer())
      .get(`/api/guard-check/${path}`)
      .set(requestHostHeader, requestHost);

  // AC1
  it('answers a public endpoint on the kind of address it is public on', async () => {
    await call('open', 'menulabs.localhost').expect(200, { reached: 'open' });
  });

  // AC1
  it('answers 401 to a public endpoint on the other kind of address', async () => {
    await call('open', 'demo.menulabs.localhost').expect(401, unauthorizedBody);
  });

  // AC1
  it('answers 401 to an endpoint off the list, on both kinds of address', async () => {
    await call('closed', 'menulabs.localhost').expect(401, unauthorizedBody);
    await call('closed', 'demo.menulabs.localhost').expect(
      401,
      unauthorizedBody,
    );
  });
});
