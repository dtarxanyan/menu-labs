import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { TokenKind } from '../generated/prisma/client';
import type { TokenRepository } from './token.repository';

@Injectable()
export class PrismaTokenRepository implements TokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createToken(token: {
    signInId: string;
    kind: TokenKind;
    tokenHash: string;
    expiresAt: Date | null;
  }): Promise<void> {
    await this.prisma.client.token.create({
      data: token,
      select: { id: true },
    });
  }

  findUsableToken(
    tokenHash: string,
    kind: TokenKind,
    now: Date,
  ): Promise<{ signInId: string } | null> {
    return this.prisma.client.token.findFirst({
      where: {
        tokenHash,
        kind,
        replacedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: { signInId: true },
    });
  }

  findRefreshToken(
    tokenHash: string,
  ): Promise<{ id: string; signInId: string; replacedAt: Date | null } | null> {
    return this.prisma.client.token.findFirst({
      where: { tokenHash, kind: 'refresh' },
      select: { id: true, signInId: true, replacedAt: true },
    });
  }

  async replaceToken(tokenId: string, now: Date): Promise<boolean> {
    const { count } = await this.prisma.client.token.updateMany({
      where: { id: tokenId, replacedAt: null },
      data: { replacedAt: now },
    });
    return count === 1;
  }
}
