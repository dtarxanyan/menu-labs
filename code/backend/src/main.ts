/**
 * This is not a production server yet!
 * This is only a minimal backend to get started.
 */

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';
import { allowCrossOriginWhenLocal } from './app/cross-origin';
import { globalPrefix } from './app/global-prefix';

// Proves this app reaches `shared` through the workspace package, never a relative
// path (ML-0001). A re-export, because an unused import fails `noUnusedLocals`.
export type { SharedTypeCheck } from '@menu-labs/shared';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Without this the API ignores SIGTERM and stops without releasing what it holds.
  app.enableShutdownHooks();
  app.setGlobalPrefix(globalPrefix);
  allowCrossOriginWhenLocal(app);
  const port = process.env.PORT || 3000;
  await app.listen(port);
  Logger.log(
    `🚀 Application is running on: http://localhost:${port}/${globalPrefix}`,
  );
}

bootstrap();
