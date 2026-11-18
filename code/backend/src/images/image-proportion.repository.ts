import type { ImageProportion } from '../generated/prisma/client';

export interface ImageProportionRepository {
  /** The proportions the restaurant in scope chose itself, one per kind at most. */
  listChosenProportions(): Promise<ImageProportion[]>;
}

export const imageProportionRepositoryToken = Symbol(
  'ImageProportionRepository',
);
