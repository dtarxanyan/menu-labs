import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { ComponentVariant } from '../generated/prisma/client';
import type { ComponentVariantRepository } from './component-variant.repository';

@Injectable()
export class PrismaComponentVariantRepository implements ComponentVariantRepository {
  constructor(private readonly prisma: PrismaService) {}

  listChosenVariants(): Promise<ComponentVariant[]> {
    return this.prisma.client.componentVariant.findMany();
  }
}
