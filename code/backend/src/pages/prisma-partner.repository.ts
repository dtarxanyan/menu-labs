import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { PartnerRepository } from './partner.repository';

@Injectable()
export class PrismaPartnerRepository implements PartnerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findName(partnerId: string): Promise<string> {
    const partner = await this.prisma.client.partner.findUniqueOrThrow({
      where: { id: partnerId },
      select: { name: true },
    });
    return partner.name;
  }
}
