import type { ComponentVariant } from '../generated/prisma/client';

export interface ComponentVariantRepository {
  /** The variants the restaurant in scope chose itself, one per kind at most. */
  listChosenVariants(): Promise<ComponentVariant[]>;
}

export const componentVariantRepositoryToken = Symbol(
  'ComponentVariantRepository',
);
