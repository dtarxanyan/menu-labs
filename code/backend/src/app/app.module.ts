import {
  Module,
  RequestMethod,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { AuthModule } from '../auth/auth.module';
import { ApiErrorFilter } from '../common/api-error.filter';
import { RequestContextMiddleware } from '../common/request-context.middleware';
import { createValidationPipe } from '../common/validation.pipe';
import { localSettingsFiles, validateSettings } from '../config/configuration';
import { DatabaseModule } from '../database/database.module';
import { MenuManagementModule } from '../menu-management/menu-management.module';
import { PagesModule } from '../pages/pages.module';
import { StorageManagementModule } from '../storage-management/storage-management.module';
import { SpotManagementModule } from '../spot-management/spot-management.module';
import { RegistriesModule } from './registries.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: localSettingsFiles,
      validate: validateSettings,
    }),
    DatabaseModule,
    RegistriesModule,
    AuthModule,
    // Their own routes, not only what auth imports from them (ADR-0026).
    PagesModule,
    MenuManagementModule,
    StorageManagementModule,
    SpotManagementModule,
  ],
  // Registered here rather than in main.ts, so the tests' application gets them too.
  providers: [
    { provide: APP_FILTER, useClass: ApiErrorFilter },
    { provide: APP_PIPE, useFactory: createValidationPipe },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Every route, root included. Under the `/api` prefix, Nest 11 matches `/api/...`
    // with `{*path}` and the bare `/api` only with `/`; `*` alone misses deeper routes.
    // Cookies are read first, so the guard and `@RequestCookie()` find them (ML-0007).
    consumer
      .apply(cookieParser(), RequestContextMiddleware)
      .forRoutes(
        { path: '/', method: RequestMethod.ALL },
        { path: '{*path}', method: RequestMethod.ALL },
      );
  }
}
