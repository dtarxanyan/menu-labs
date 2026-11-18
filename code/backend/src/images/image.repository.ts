import type { Image } from '../generated/prisma/client';

export interface ImageRepository {
  /** A new image of the restaurant in scope, waiting for its upload (ADR-0024). */
  createPendingImage(image: {
    fileId: string;
    identityId: string;
  }): Promise<Image>;

  /**
   * The image `imageId` of the restaurant in scope while it waits for its upload, or null
   * — also when it is confirmed already.
   */
  findPendingImage(imageId: string): Promise<Image | null>;

  /**
   * Marks the image ready while it is still pending, in one statement; null when it is not
   * any more — another request confirmed it first.
   */
  markReady(imageId: string): Promise<Image | null>;
}

export const imageRepositoryToken = Symbol('ImageRepository');
