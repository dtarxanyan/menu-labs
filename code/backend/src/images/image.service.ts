import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../common/clock';
import { NotFoundError } from '../common/errors/not-found.error';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import type { Image } from '../generated/prisma/client';
import type { DiskName } from '../storage/storage.config';
import {
  StorageUnavailableError,
  type StorageDisk,
} from '../storage/storage-disk';
import { StorageManager } from '../storage/storage-manager';
import {
  imageProportionRepositoryToken,
  type ImageProportionRepository,
} from './image-proportion.repository';
import {
  defaultImageProportions,
  imagePresets,
  type ImageKind,
  type ImagePresetName,
  type Proportion,
} from './image-presets';
import { imageRepositoryToken, type ImageRepository } from './image.repository';
import { ImageServiceUnavailableError } from './image-service-unavailable.error';

// How long the browser has to upload to the address it is given (ADR-0024).
const uploadAddressLifetimeMilliseconds = 5 * 60 * 1000;

/**
 * Every image of a restaurant: its row, its status, its sizes — on the disk `IMAGES_DISK`
 * names, whatever its provider (ADR-0024, ADR-0029). A plain module's service: attaching
 * an image to a dish or a category is `menu-management`'s.
 */
@Injectable()
export class ImageService {
  private readonly logger = new Logger(ImageService.name);
  private readonly disk: StorageDisk;

  constructor(
    @Inject(imageRepositoryToken)
    private readonly images: ImageRepository,
    @Inject(imageProportionRepositoryToken)
    private readonly proportions: ImageProportionRepository,
    storageManager: StorageManager,
    configService: ConfigService,
    private readonly clock: Clock,
  ) {
    this.disk = storageManager.disk(
      configService.getOrThrow<DiskName>('IMAGES_DISK'),
    );
  }

  /**
   * A new image of the restaurant in scope, pending, and the one-time address the
   * browser uploads it to, valid 5 minutes (ADR-0024, step 2). Asking writes no history:
   * nothing in the menu has changed (ML-0017 planning).
   */
  async createUpload(
    uploaderIdentityId: string,
  ): Promise<{ id: string; uploadAddress: string }> {
    const expiresAt = new Date(
      this.clock.now().getTime() + uploadAddressLifetimeMilliseconds,
    );
    const { fileId, uploadAddress } = await this.callDisk(() =>
      this.disk.createUploadAddress(expiresAt),
    );
    const image = await this.images.createPendingImage({
      fileId,
      identityId: uploaderIdentityId,
    });
    return { id: image.id, uploadAddress };
  }

  /**
   * A pending image of the restaurant in scope whose file its disk has, complete
   * (ADR-0024, step 4): an unknown image, another restaurant's or one confirmed already is
   * not found; one not uploaded — missing, or a draft — is refused on `imageId`. Asked
   * before the transaction that attaches it: the disk's provider may take up to 10
   * seconds, too long to hold a transaction open (nest-dev.md, a unit of work).
   */
  async findUploadedImage(imageId: string): Promise<Image> {
    const image = await this.images.findPendingImage(imageId);
    if (!image) {
      throw new NotFoundError();
    }
    const uploaded = await this.callDisk(() =>
      this.disk.isUploaded(image.fileId),
    );
    if (!uploaded) {
      throw new ValidationFailedError({ imageId: ['imageNotUploaded'] });
    }
    return image;
  }

  /**
   * Marks an image `findUploadedImage` gave ready, inside the transaction that attaches it;
   * not found when another request confirmed it in between. The rows before and after, for
   * the history of the edit.
   */
  async confirmUpload(image: Image): Promise<{ before: Image; after: Image }> {
    const after = await this.images.markReady(image.id);
    if (!after) {
      throw new NotFoundError();
    }
    return { before: image, after };
  }

  /** The proportion of each kind: the restaurant's own where it chose one, else the default. */
  async findProportions(): Promise<Record<ImageKind, Proportion>> {
    const chosen = await this.proportions.listChosenProportions();
    return {
      ...defaultImageProportions,
      ...Object.fromEntries(
        chosen.map((proportion) => [
          proportion.kind,
          { width: proportion.width, height: proportion.height },
        ]),
      ),
    };
  }

  /**
   * An image's addresses at every preset (ADR-0024): `thumbnail` and `card` in
   * `proportion` — its kind's — the height counted from the width; `full` in its own. No
   * call to the disk's provider: an address is built, not fetched.
   */
  addressesOf(
    fileId: string,
    proportion: Proportion,
  ): Record<ImagePresetName, string> {
    const addressAt = (name: ImagePresetName) => {
      const preset = imagePresets[name];
      return this.disk.publicAddress(fileId, {
        width: preset.width,
        ...(preset.inKindProportion
          ? {
              height: Math.round(
                (preset.width * proportion.height) / proportion.width,
              ),
            }
          : {}),
        fit: preset.fit,
      });
    };
    return {
      thumbnail: addressAt('thumbnail'),
      card: addressAt('card'),
      full: addressAt('full'),
    };
  }

  // A disk's failure becomes the API's 502; its details go to the log, never the answer
  // (nest-dev.md, Calling outside services).
  private async callDisk<Result>(work: () => Promise<Result>): Promise<Result> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof StorageUnavailableError) {
        this.logger.error(error);
        throw new ImageServiceUnavailableError();
      }
      throw error;
    }
  }
}
