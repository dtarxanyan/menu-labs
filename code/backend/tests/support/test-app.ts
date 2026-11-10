import type { INestApplication } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { allowCrossOriginWhenLocal } from '../../src/app/cross-origin';
import { globalPrefix } from '../../src/app/global-prefix';

/** The compiled module as a running application, shaped as `main.ts` shapes the real one. */
export async function startTestApp(
  testingModule: TestingModule,
): Promise<INestApplication> {
  const app = testingModule.createNestApplication();
  app.setGlobalPrefix(globalPrefix);
  allowCrossOriginWhenLocal(app);
  // Listening once: given a server that is not, supertest starts it again for every
  // request, and many requests at once overload its listeners.
  await app.listen(0);
  return app;
}
