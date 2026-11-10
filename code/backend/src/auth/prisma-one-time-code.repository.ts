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
    signInId: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.prisma.client.oneTimeCode.create({
      data: oneTimeCode,
      select: { id: true },
    });
  }

  async consumeOneTimeCode(
    codeHash: string,
    restaurantId: string,
    now: Date,
  ): Promise<{ identityId: string; signInId: string } | null> {
    const [consumed] = await this.prisma.client.oneTimeCode.updateManyAndReturn(
      {
        where: {
          codeHash,
          restaurantId,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
        select: { identityId: true, signInId: true },
      },
    );
    return consumed ?? null;
  }
}
