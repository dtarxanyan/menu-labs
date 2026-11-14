import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsNotEmpty, IsString } from 'class-validator';
import request from 'supertest';
import { seedDatabase } from '../../../prisma/seed';
import { AppModule } from '../../../src/app/app.module';
import {
  publicEndpoint,
  publicEndpointsToken,
} from '../../../src/auth/public-endpoints';
import { ApiError } from '../../../src/common/errors/api-error';
import { createOwnerPrisma } from '../../support/owner-prisma';
import { startTestApp } from '../../support/test-app';
import { removeTestPartner } from '../../support/test-data';

// The global setup copies it from code/backend/.env.example.
const requestHostHeader = process.env.REQUEST_HOST_HEADER as string;

class SampleTakenError extends ApiError {
  constructor() {
    super(HttpStatus.CONFLICT, 'restaurantAddressTaken', { name: ['taken'] });
  }
}

class EchoRequest {
  @IsNotEmpty()
  @IsString()
  name!: string;
}

/** Stands in for real endpoints: each one ends in a different kind of answer. */
@Controller('error-check')
class ErrorCheckController {
  @Get('api-error')
  throwApiError(): never {
    throw new SampleTakenError();
  }

  @Get('unexpected')
  throwUnexpected(): never {
    throw new Error('relation "identities" violates something secret');
  }

  @Post('echo')
  @HttpCode(HttpStatus.OK)
  echo(@Body() echoRequest: EchoRequest): EchoRequest {
    return echoRequest;
  }
}

describe('ApiErrorFilter and the validation pipe, on the real application', () => {
  const owner = createOwnerPrisma();
  let app: INestApplication;
  let menuLabsPartnerId: string;

  beforeAll(async () => {
    const testingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ErrorCheckController],
    })
      .overrideProvider(publicEndpointsToken)
      .useValue(
        (['throwApiError', 'throwUnexpected', 'echo'] as const).map((method) =>
          publicEndpoint({
            controller: ErrorCheckController,
            method,
            publicOn: 'partnerDomain',
          }),
        ),
      )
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

  const get = (path: string) =>
    request(app.getHttpServer())
      .get(`/api/${path}`)
      .set(requestHostHeader, 'menulabs.localhost');

  const postEcho = (body: object) =>
    request(app.getHttpServer())
      .post('/api/error-check/echo')
      .set(requestHostHeader, 'menulabs.localhost')
      .send(body);

  it("sends an ApiError's own body", async () => {
    await get('error-check/api-error').expect(409, {
      statusCode: 409,
      message: 'restaurantAddressTaken',
      fields: { name: ['taken'] },
    });
  });

  it("gives Nest's own exception — an unknown route — the code for its status", async () => {
    await get('error-check/nothing-here').expect(404, {
      statusCode: 404,
      message: 'notFound',
    });
  });

  it('answers an unexpected error with 500 and none of its text', async () => {
    const response = await get('error-check/unexpected').expect(500);

    expect(response.body).toEqual({
      statusCode: 500,
      message: 'internalError',
    });
    expect(response.text).not.toContain('identities');
  });

  // AC2
  it('answers a body that fails its DTO with 400 and the failing fields', async () => {
    await postEcho({ name: '' }).expect(400, {
      statusCode: 400,
      message: 'validationFailed',
      fields: { name: ['required'] },
    });
  });

  it("answers a body too large for Express's parser with 413, not as an unexpected error", async () => {
    await postEcho({ name: 'x'.repeat(200_000) }).expect(413, {
      statusCode: 413,
      message: 'payloadTooLarge',
    });
  });

  // AC6
  it('drops a body field the DTO does not name', async () => {
    await postEcho({
      name: 'Ararat',
      redirectUrl: 'https://elsewhere.example',
    }).expect(200, { name: 'Ararat' });
  });
});
