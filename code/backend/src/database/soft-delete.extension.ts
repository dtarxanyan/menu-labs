import { Prisma } from '../generated/prisma/client';
import { softDeletedModels } from './scoped-models';

type OperationArguments = Record<string, unknown>;

/** The operation to run in place of the caller's, and its arguments. */
export type SoftDeleteCall = {
  operation: string;
  operationArguments: OperationArguments;
};

/**
 * Whatever reaches the models from outside this extension — the whole client, or the
 * unit of work's transaction — so a delete turned into an update goes through every
 * extension, and the same transaction, as the caller's own call would.
 */
export type ModelClient = Record<
  string,
  Record<string, (operationArguments: OperationArguments) => Promise<unknown>>
>;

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
  'upsert',
]);
const createOperations = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
]);
// A delete keeps the row: it becomes the update that marks it.
const softDeleteOperations: Record<string, string> = {
  delete: 'update',
  deleteMany: 'updateMany',
};

/** Whether `where`, at any depth of AND, OR and NOT, names `deletedAt` itself. */
export function namesDeletedAt(where: unknown): boolean {
  if (Array.isArray(where)) {
    return where.some(namesDeletedAt);
  }
  if (typeof where !== 'object' || where === null) {
    return false;
  }
  return Object.entries(where).some(
    ([key, value]) =>
      key === 'deletedAt' ||
      (['AND', 'OR', 'NOT'].includes(key) && namesDeletedAt(value)),
  );
}

// AND-ed onto the caller's filter, as the scope's is (scope.extension.ts).
function onlyLiveRows(where: unknown): Record<string, unknown> {
  const callerWhere = (where ?? {}) as Record<string, unknown>;
  if (namesDeletedAt(callerWhere)) {
    return callerWhere;
  }
  const callerAnd =
    callerWhere.AND === undefined
      ? []
      : Array.isArray(callerWhere.AND)
        ? callerWhere.AND
        : [callerWhere.AND];
  return { ...callerWhere, AND: [...callerAnd, { deletedAt: null }] };
}

/**
 * The call a soft-deleted model really gets: live rows only, unless the caller names
 * `deletedAt`; a delete becomes an update marking `deletedAt` with `now`.
 */
export function addSoftDeleteToCall(
  operation: string,
  operationArguments: OperationArguments,
  now: Date,
): SoftDeleteCall {
  if (createOperations.has(operation)) {
    return { operation, operationArguments };
  }
  if (filteredOperations.has(operation)) {
    return {
      operation,
      operationArguments: {
        ...operationArguments,
        where: onlyLiveRows(operationArguments.where),
      },
    };
  }
  const updateOperation = softDeleteOperations[operation];
  if (updateOperation) {
    return {
      operation: updateOperation,
      operationArguments: {
        ...operationArguments,
        where: onlyLiveRows(operationArguments.where),
        data: { deletedAt: now },
      },
    };
  }
  // An operation this list does not know could bring back deleted rows: refuse it.
  throw new Error(`Soft delete does not know how to handle "${operation}"`);
}

const modelProperty = (model: string) =>
  `${model.charAt(0).toLowerCase()}${model.slice(1)}`;

/**
 * Soft delete, as Eloquent's `SoftDeletes` does it (nest-dev.md, Migrations): on the
 * models in `softDeletedModels`, reads and updates see live rows only, and a delete marks
 * the row instead of removing it. A query whose `where` names `deletedAt` is left alone —
 * that is how deleted rows are listed and brought back.
 */
export function createSoftDeleteExtension(currentClient: () => ModelClient) {
  return Prisma.defineExtension((client) =>
    client.$extends({
      name: 'softDelete',
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            if (!softDeletedModels.has(model)) {
              return query(args);
            }
            const call = addSoftDeleteToCall(
              operation,
              args as OperationArguments,
              new Date(),
            );
            if (call.operation === operation) {
              return query(call.operationArguments as typeof args);
            }
            // Another operation than the caller's: called afresh, so the scope applies to
            // it too, inside the unit of work when one is open.
            return currentClient()[modelProperty(model)][call.operation](
              call.operationArguments,
            );
          },
        },
      },
    }),
  );
}
