import {
  Module,
  RequestMethod,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { RequestContextMiddleware } from '../common/request-context.middleware';
import { localSettingsFiles, validateSettings } from '../config/configuration';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: localSettingsFiles,
      validate: validateSettings,
    }),
    DatabaseModule,
    DomainModule,
    AuthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Every route, root included. Under the `/api` prefix, Nest 11 matches `/api/...`
    // with `{*path}` and the bare `/api` only with `/`; `*` alone misses deeper routes.
    consumer
      .apply(RequestContextMiddleware)
      .forRoutes(
        { path: '/', method: RequestMethod.ALL },
        { path: '{*path}', method: RequestMethod.ALL },
      );
  }
}
