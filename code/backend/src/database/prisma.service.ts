import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { createScopeExtension } from './scope.extension';
import { ScopeContextService } from './scope-context.service';

function createScopedPrismaClient(
  databaseUrl: string,
  scopeContext: ScopeContextService,
) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  }).$extends(createScopeExtension(scopeContext));
}

export type ScopedPrismaClient = ReturnType<typeof createScopedPrismaClient>;

/**
 * The API's only way to the database. It connects as the API's role, which Row-Level
 * Security applies to, and every query through `client` is scoped.
 */
@Injectable()
export class PrismaService implements OnApplicationShutdown {
  readonly client: ScopedPrismaClient;

  constructor(configService: ConfigService, scopeContext: ScopeContextService) {
    this.client = createScopedPrismaClient(
      configService.getOrThrow<string>('DATABASE_URL'),
      scopeContext,
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.$disconnect();
  }
}
