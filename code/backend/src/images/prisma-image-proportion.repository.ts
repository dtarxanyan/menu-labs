import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { ImageProportion } from '../generated/prisma/client';
import type { ImageProportionRepository } from './image-proportion.repository';

@Injectable()
export class PrismaImageProportionRepository implements ImageProportionRepository {
  constructor(private readonly prisma: PrismaService) {}

  listChosenProportions(): Promise<ImageProportion[]> {
    return this.prisma.client.imageProportion.findMany();
  }
}
