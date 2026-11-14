import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

// The local base addresses come from code/backend/.env.example (ADR-0026).
const menuLabsPartnerLinks = {
  homeUrl: 'http://menulabs.localhost:4200/',
  signUpUrl: 'http://menulabs.localhost:4200/signup',
  signInUrl: 'http://menulabs.localhost:4200/login',
};

describe('GET /api/pages/links, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    app = await startTestApp(
      await Test.createTestingModule({ imports: [AppModule] }).compile(),
    );
    await seedDatabase(owner);
    ({ partnerId: menuLabsPartnerId } = await owner.domain.findUniqueOrThrow({
      where: { hostname: 'menulabs.localhost' },
    }));
  });

  afterAll(async () => {
    await app.close();
    await removeTestPartner(owner, menuLabsPartnerId);
    await owner.$disconnect();
  });

  // AC1
  it("answers the partner's pages on its domain, with no restaurant block and no sign-in", async () => {
    await request(app.getHttpServer())
      .get('/api/pages/links')
      .set(requestHostHeader, 'menulabs.localhost')
      .expect(200, { data: { partner: menuLabsPartnerLinks } });
  });

  // AC2
  it("adds the restaurant's pages on its address, signing in through MenuLabs' SSO endpoint", async () => {
    await request(app.getHttpServer())
      .get('/api/pages/links')
      .set(requestHostHeader, 'demo.menulabs.localhost')
      .expect(200, {
        data: {
          partner: menuLabsPartnerLinks,
          restaurant: {
            homeUrl: 'http://demo.menulabs.localhost:4300/',
            adminUrl: 'http://demo.menulabs.localhost:4400/admin',
            signInUrl:
              'http://menulabs.localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost',
          },
        },
      });
  });

  // AC2 — a GET with no header is resolved from its own host (ADR-0016)
  it("answers from the request's own host when no header is sent", async () => {
    const response = await request(app.getHttpServer())
      .get('/api/pages/links')
      .set('Host', 'demo.menulabs.localhost:3000')
      .expect(200);

    expect(response.body.data.restaurant.adminUrl).toBe(
      'http://demo.menulabs.localhost:4400/admin',
    );
  });

  it('answers 404 on an address that belongs to no partner', async () => {
    await request(app.getHttpServer())
      .get('/api/pages/links')
      .set(requestHostHeader, 'nowhere.example.com')
      .expect(404);
  });
});
