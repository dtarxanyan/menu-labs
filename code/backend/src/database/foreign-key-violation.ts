import { Prisma } from '../generated/prisma/client';
import type { DriverAdapterErrorMeta } from './unique-violation';

/**
 * Whether `error` is a write refused by the foreign key `constraintName` — a row pointed at
 * that is gone, or a row removed while another still points at it — for a repository to
 * turn into its module's own error (nest-dev.md, Data Access). What a service checked
 * before the write may change before it; the key is the final check.
 */
export function isForeignKeyViolation(
  error: unknown,
  constraintName: string,
): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2003' &&
    (error.meta as DriverAdapterErrorMeta | undefined)?.driverAdapterError
      ?.cause?.constraint?.index === constraintName
  );
}
