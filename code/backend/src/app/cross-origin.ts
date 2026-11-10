import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { localAppEnvironment } from '../config/configuration';

/**
 * Locally a page and the API share a host but not a port, so every call a page makes is
 * cross-origin; on AWS they share one domain and none is (ADR-0016, SPEC-0001 FR20). So
 * only a developer's machine allows them — from any origin, with cookies. The calling
 * origin is reflected because browsers refuse `*` when cookies are sent.
 */
export function allowCrossOriginWhenLocal(app: INestApplication): void {
  const appEnvironment = app.get(ConfigService).getOrThrow<string>('APP_ENV');
  if (appEnvironment !== localAppEnvironment) {
    return;
  }
  app.enableCors({ origin: true, credentials: true });
}
