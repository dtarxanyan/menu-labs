import type { INestApplication } from '@nestjs/common';
import type * as NestTesting from '@nestjs/testing';
import request from 'supertest';
import type * as AppModuleFile from '../../../src/app/app.module';
import type * as TestAppFile from '../../support/test-app';

const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;
const adminPageOrigin = 'http://demo.menulabs.localhost:4400';

/**
 * The real application, started with the given APP_ENV. The settings are validated once,
 * when AppModule is first loaded, and a value in the environment wins over .env — so
 * each case loads the modules afresh with its own value, then puts the old one back.
 */
async function startAppIn(appEnvironment: string): Promise<INestApplication> {
  const previousAppEnvironment = process.env.APP_ENV;
  process.env.APP_ENV = appEnvironment;
  try {
    let nestTesting: typeof NestTesting | undefined;
    let appModuleFile: typeof AppModuleFile | undefined;
    let testAppFile: typeof TestAppFile | undefined;
    jest.isolateModules(() => {
      nestTesting = jest.requireActual<typeof NestTesting>('@nestjs/testing');
      appModuleFile = jest.requireActual<typeof AppModuleFile>(
        '../../../src/app/app.module',
      );
      testAppFile = jest.requireActual<typeof TestAppFile>(
        '../../support/test-app',
      );
    });
    if (!nestTesting || !appModuleFile || !testAppFile) {
      throw new Error('The application modules did not load');
    }
    const testingModule = await nestTesting.Test.createTestingModule({
      imports: [appModuleFile.AppModule],
    }).compile();
    return await testAppFile.startTestApp(testingModule);
  } finally {
    process.env.APP_ENV = previousAppEnvironment;
  }
}

// What a browser sends before a cross-origin POST that carries our header.
function preflight(app: INestApplication) {
  return request(app.getHttpServer())
    .options('/api/auth/sign-up')
    .set('Origin', adminPageOrigin)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', `${requestHostHeader},content-type`);
}

// The answer's status does not matter here — only whether the browser may read it. No
// request-host header, so the API refuses it before any database lookup: a second Prisma
// client, loaded in the isolated modules, fails to decode what the database sends.
function crossOriginPost(app: INestApplication) {
  return request(app.getHttpServer())
    .post('/api/auth/sign-up')
    .set('Origin', adminPageOrigin)
    .send({});
}

describe('cross-origin calls with APP_ENV=local', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startAppIn('local');
  });

  afterAll(async () => {
    await app.close();
  });

  // AC6
  it('allows the preflight from the calling origin, with credentials and the header', async () => {
    const response = await preflight(app);

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe(
      adminPageOrigin,
    );
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['access-control-allow-headers']).toContain(
      requestHostHeader,
    );
  });

  // AC6
  it('lets the browser read the answer to the call itself', async () => {
    const response = await crossOriginPost(app);

    expect(response.headers['access-control-allow-origin']).toBe(
      adminPageOrigin,
    );
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('cross-origin calls with any other APP_ENV', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startAppIn('dev');
  });

  afterAll(async () => {
    await app.close();
  });

  // AC6
  it('does not allow the preflight', async () => {
    const response = await preflight(app);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
    expect(
      response.headers['access-control-allow-credentials'],
    ).toBeUndefined();
  });

  // AC6
  it('does not let the browser read the answer', async () => {
    const response = await crossOriginPost(app);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
