import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Image } from '../generated/prisma/client';
import type { ImageRepository } from './image.repository';

@Injectable()
export class PrismaImageRepository implements ImageRepository {
  constructor(private readonly prisma: PrismaService) {}

  createPendingImage(image: {
    fileId: string;
    identityId: string;
  }): Promise<Image> {
    // No partnerId or restaurantId: the scope gives them.
    return this.prisma.client.image.create({
      data: { ...image, status: 'pending' },
    });
  }
}
