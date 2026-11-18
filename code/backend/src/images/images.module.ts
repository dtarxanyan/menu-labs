import { Module } from '@nestjs/common';
import { Clock } from '../common/clock';
import { DatabaseModule } from '../database/database.module';
import { StorageModule } from '../storage/storage.module';
import { imageProportionRepositoryToken } from './image-proportion.repository';
import { imageRepositoryToken } from './image.repository';
import { ImageService } from './image.service';
import { PrismaImageProportionRepository } from './prisma-image-proportion.repository';
import { PrismaImageRepository } from './prisma-image.repository';

/**
 * A restaurant's images: their rows, statuses, proportions and sizes, on a `storage` disk
 * (ADR-0024, ADR-0029). A plain module (ADR-0027): the route that asks for an upload is
 * `storage-management`'s, attaching an image to a dish or a category `menu-management`'s.
 */
@Module({
  imports: [DatabaseModule, StorageModule],
  providers: [
    // How long an upload address lives is counted from it (nest-dev.md, The current time).
    Clock,
    { provide: imageRepositoryToken, useClass: PrismaImageRepository },
    {
      provide: imageProportionRepositoryToken,
      useClass: PrismaImageProportionRepository,
    },
    ImageService,
  ],
  exports: [ImageService],
})
export class ImagesModule {}
