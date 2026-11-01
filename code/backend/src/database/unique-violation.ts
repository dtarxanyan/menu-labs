import { Prisma } from '../generated/prisma/client';

type DriverAdapterErrorMeta = {
  driverAdapterError?: { cause?: { constraint?: { index?: string } } };
};

/**
 * Whether `error` is a write refused by the unique index `indexName` — for a repository
 * to turn into its module's own error (nest-dev.md, Data Access). Through the Postgres
 * driver adapter, Prisma names the index, not the columns.
 */
export function isUniqueViolation(error: unknown, indexName: string): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    (error.meta as DriverAdapterErrorMeta | undefined)?.driverAdapterError
      ?.cause?.constraint?.index === indexName
  );
}
