import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { OneTimeCodeRepository } from './one-time-code.repository';

@Injectable()
export class PrismaOneTimeCodeRepository implements OneTimeCodeRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createOneTimeCode(oneTimeCode: {
    codeHash: string;
    identityId: string;
    restaurantId: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.prisma.client.oneTimeCode.create({
      data: oneTimeCode,
      select: { id: true },
    });
  }
}
