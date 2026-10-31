import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';

/** Whose data the current work may touch: a partner, and optionally one restaurant. */
export type Scope = {
  partnerId: string;
  restaurantId?: string;
};

/**
 * Carries the scope through everything one piece of work calls, without passing it as
 * a parameter (nest-dev.md, Multi-Tenancy Scoping).
 */
@Injectable()
export class ScopeContextService {
  private readonly scopeStorage = new AsyncLocalStorage<Scope>();

  runWithScope<Result>(
    scope: Scope,
    work: () => PromiseLike<Result>,
  ): Promise<Result> {
    // Awaited inside the scope: a Prisma query is lazy and only runs when awaited, so
    // returning it unawaited would run it after the scope is gone.
    return this.scopeStorage.run(scope, async () => await work());
  }

  currentScope(): Scope | undefined {
    return this.scopeStorage.getStore();
  }
}
