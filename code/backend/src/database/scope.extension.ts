import { Prisma, type PrismaClient } from '../generated/prisma/client';
import { ScopeContextService, type Scope } from './scope-context.service';
import { scopeRules, type ScopeRule } from './scoped-models';

/** A scoped table was queried with no scope: a bug in the caller, never a normal case. */
export class MissingScopeError extends Error {
  constructor(model: string, operation: string) {
    super(`${model}.${operation} needs a scope, and none is set`);
    this.name = 'MissingScopeError';
  }
}

type OperationArguments = Record<string, unknown>;

/** What the extension needs from an open unit of work's transaction: raw SQL. */
export type RawSqlClient = Pick<PrismaClient, '$executeRaw'>;

const filteredOperations = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'delete',
  'deleteMany',
]);
const createOperations = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
]);
const updateOperations = new Set([
  'update',
  'updateMany',
  'updateManyAndReturn',
]);

// The scalar keys and the relations that would move a row to another owner.
const ownershipKeys = ['partnerId', 'partner', 'restaurantId', 'restaurant'];

// A row never moves to another partner or restaurant (ADR-0010). The table's policy would
// refuse it too, but here the caller gets a clear error instead of a database one.
function refuseOwnershipChange(operation: string, data: unknown): void {
  const changedKeys = ownershipKeys.filter(
    (key) => typeof data === 'object' && data !== null && key in data,
  );
  if (changedKeys.length > 0) {
    throw new Error(
      `${operation} may not change ${changedKeys.join(', ')}: a row never moves to another partner or restaurant`,
    );
  }
}

function scopeFilter(rule: ScopeRule, scope: Scope): Record<string, unknown> {
  switch (rule) {
    case 'partner':
      return { id: scope.partnerId };
    case 'restaurant':
      return scope.restaurantId
        ? { partnerId: scope.partnerId, id: scope.restaurantId }
        : { partnerId: scope.partnerId };
    case 'partnerOwned':
      return { partnerId: scope.partnerId };
    case 'restaurantOwned':
      if (!scope.restaurantId) {
        throw new Error('A restaurant-owned table needs a restaurant in scope');
      }
      return { partnerId: scope.partnerId, restaurantId: scope.restaurantId };
    case 'partnerOwnedNarrowedByRestaurant':
      // An empty restaurant is a company-level row, which reaches every restaurant of
      // its company — so a restaurant sees those too (ADR-0018). Which company is the
      // application's check, not the scope's.
      return scope.restaurantId
        ? {
            partnerId: scope.partnerId,
            OR: [{ restaurantId: null }, { restaurantId: scope.restaurantId }],
          }
        : { partnerId: scope.partnerId };
    case 'platform':
      return {};
  }
}

function ownershipFields(
  rule: ScopeRule,
  scope: Scope,
): Record<string, string> {
  switch (rule) {
    case 'restaurant':
    case 'partnerOwned':
      return { partnerId: scope.partnerId };
    // The caller gives the restaurant, or leaves it empty for the whole company: taking
    // it from the scope would silently tie a company-level row to one restaurant
    // (ML-0011 planning). The table's policy still refuses another restaurant's row.
    case 'partnerOwnedNarrowedByRestaurant':
      return { partnerId: scope.partnerId };
    case 'restaurantOwned':
      if (!scope.restaurantId) {
        throw new Error('A restaurant-owned table needs a restaurant in scope');
      }
      return { partnerId: scope.partnerId, restaurantId: scope.restaurantId };
    case 'partner':
    case 'platform':
      // Partners are created by hand; the database refuses the API's role anyway.
      return {};
  }
}

// AND-ed onto whatever the caller asked for, never merged into it: a caller asking for
// another partner's row gets nothing, rather than having its filter overwritten.
function withScopeFilter(
  where: unknown,
  filter: Record<string, unknown>,
): Record<string, unknown> {
  const callerWhere = (where ?? {}) as Record<string, unknown>;
  const callerAnd =
    callerWhere.AND === undefined
      ? []
      : Array.isArray(callerWhere.AND)
        ? callerWhere.AND
        : [callerWhere.AND];
  return { ...callerWhere, AND: [...callerAnd, filter] };
}

function withOwnership(
  data: unknown,
  ownership: Record<string, string>,
): unknown {
  return Array.isArray(data)
    ? data.map((row: Record<string, unknown>) => ({ ...row, ...ownership }))
    : { ...(data as Record<string, unknown>), ...ownership };
}

/** The caller's arguments, narrowed to the scope: filters on reads, ownership on writes. */
export function addScopeToArguments(
  rule: ScopeRule,
  scope: Scope,
  operation: string,
  operationArguments: OperationArguments,
): OperationArguments {
  if (updateOperations.has(operation)) {
    refuseOwnershipChange(operation, operationArguments.data);
  }
  if (operation === 'upsert') {
    refuseOwnershipChange(operation, operationArguments.update);
  }
  if (filteredOperations.has(operation)) {
    return {
      ...operationArguments,
      where: withScopeFilter(
        operationArguments.where,
        scopeFilter(rule, scope),
      ),
    };
  }
  if (createOperations.has(operation)) {
    return {
      ...operationArguments,
      data: withOwnership(
        operationArguments.data,
        ownershipFields(rule, scope),
      ),
    };
  }
  if (operation === 'upsert') {
    return {
      ...operationArguments,
      where: withScopeFilter(
        operationArguments.where,
        scopeFilter(rule, scope),
      ),
      create: withOwnership(
        operationArguments.create,
        ownershipFields(rule, scope),
      ),
    };
  }
  // An operation this list does not know could slip past the scope: refuse it.
  throw new Error(`The scope does not know how to narrow "${operation}"`);
}

/**
 * The application half of isolation (ADR-0007): every operation on a scoped table is
 * narrowed to the current scope, and runs in a transaction that hands the same scope to
 * Postgres for Row-Level Security, the backstop (ADR-0008). Inside a unit of work that
 * transaction is the unit of work's own.
 */
export function createScopeExtension(
  scopeContext: ScopeContextService,
  currentTransaction: () => RawSqlClient | undefined,
) {
  return Prisma.defineExtension((client) =>
    client.$extends({
      name: 'scope',
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const rule = scopeRules[model];
            if (rule === 'platform') {
              return query(args);
            }
            const scope = scopeContext.currentScope();
            if (!scope) {
              throw new MissingScopeError(model, operation);
            }
            const scopedArguments = addScopeToArguments(
              rule,
              scope,
              operation,
              args as OperationArguments,
            );
            // Raw SQL because Prisma has no call for set_config. With `true` it is
            // SET LOCAL: it ends with this transaction, so it cannot leak to the next
            // user of a pooled connection (ADR-0008).
            const transaction = currentTransaction();
            if (transaction) {
              // Set before every statement, because the scope may change between them.
              // The operation was called on the transaction's client, so `query` runs
              // inside the same transaction, after these.
              await transaction.$executeRaw`SELECT set_config('app.current_partner_id', ${scope.partnerId}, true)`;
              await transaction.$executeRaw`SELECT set_config('app.current_restaurant_id', ${scope.restaurantId ?? ''}, true)`;
              return query(scopedArguments as typeof args);
            }
            const [, , result] = await client.$transaction([
              client.$executeRaw`SELECT set_config('app.current_partner_id', ${scope.partnerId}, true)`,
              client.$executeRaw`SELECT set_config('app.current_restaurant_id', ${scope.restaurantId ?? ''}, true)`,
              query(scopedArguments as typeof args),
            ]);
            return result;
          },
        },
      },
    }),
  );
}
