import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { createScopeExtension, type RawSqlClient } from './scope.extension';
import { ScopeContextService } from './scope-context.service';
import {
  createSoftDeleteExtension,
  type ModelClient,
} from './soft-delete.extension';

function createScopedPrismaClient(
  databaseUrl: string,
  scopeContext: ScopeContextService,
  currentTransaction: () => RawSqlClient | undefined,
  currentClient: () => ModelClient,
) {
  return (
    new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }),
    })
      // Soft delete first, so it sees the caller's call before the scope wraps it in a
      // transaction: a delete it turns into an update is called afresh, and must not be
      // started from inside that transaction.
      .$extends(createSoftDeleteExtension(currentClient))
      .$extends(createScopeExtension(scopeContext, currentTransaction))
  );
}

export type ScopedPrismaClient = ReturnType<typeof createScopedPrismaClient>;

/** The client a unit of work's statements go through: every model, inside one transaction. */
export type ScopedTransactionClient = Parameters<
  Parameters<ScopedPrismaClient['$transaction']>[0]
>[0];

/**
 * The API's only way to the database. It connects as the API's role, which Row-Level
 * Security applies to, and every query through `client` is scoped and skips soft-deleted
 * rows.
 */
@Injectable()
export class PrismaService implements OnApplicationShutdown {
  private readonly scopedClient: ScopedPrismaClient;
  private readonly transactionStorage =
    new AsyncLocalStorage<ScopedTransactionClient>();

  constructor(configService: ConfigService, scopeContext: ScopeContextService) {
    this.scopedClient = createScopedPrismaClient(
      configService.getOrThrow<string>('DATABASE_URL'),
      scopeContext,
      () => this.transactionStorage.getStore(),
      () => this.client as unknown as ModelClient,
    );
  }

  /**
   * Inside a unit of work, that transaction's client; otherwise the usual one. Read on
   * every call, so a repository never needs to know which (nest-dev.md, Multi-Tenancy
   * Scoping).
   */
  get client(): ScopedPrismaClient | ScopedTransactionClient {
    return this.transactionStorage.getStore() ?? this.scopedClient;
  }

  /**
   * Runs `work` in one transaction: everything it writes is kept, or nothing is. Called
   * inside an open one, it joins it.
   */
  runInTransaction<Result>(work: () => Promise<Result>): Promise<Result> {
    if (this.transactionStorage.getStore()) {
      return work();
    }
    return this.scopedClient.$transaction((transactionClient) =>
      this.transactionStorage.run(transactionClient, work),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.scopedClient.$disconnect();
  }
}
