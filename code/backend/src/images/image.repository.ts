import type { Image } from '../generated/prisma/client';

export interface ImageRepository {
  /** A new image of the restaurant in scope, waiting for its upload (ADR-0024). */
  createPendingImage(image: {
    fileId: string;
    identityId: string;
  }): Promise<Image>;
}

export const imageRepositoryToken = Symbol('ImageRepository');
