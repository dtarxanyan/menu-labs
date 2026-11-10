import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { SignInRepository } from './sign-in.repository';

@Injectable()
export class PrismaSignInRepository implements SignInRepository {
  constructor(private readonly prisma: PrismaService) {}

  createSignIn(signIn: {
    identityId: string;
    expiresAt: Date;
  }): Promise<{ id: string }> {
    return this.prisma.client.signIn.create({
      data: signIn,
      select: { id: true },
    });
  }

  findLiveSignIn(
    signInId: string,
    now: Date,
  ): Promise<{ identityId: string } | null> {
    return this.prisma.client.signIn.findFirst({
      where: { id: signInId, revokedAt: null, expiresAt: { gt: now } },
      select: { identityId: true },
    });
  }

  async slideSignIn(
    signInId: string,
    now: Date,
    expiresAt: Date,
  ): Promise<boolean> {
    // One statement, so a session revoked or ended in between is never brought back.
    const { count } = await this.prisma.client.signIn.updateMany({
      where: { id: signInId, revokedAt: null, expiresAt: { gt: now } },
      data: { expiresAt },
    });
    return count === 1;
  }

  async revokeSignIn(signInId: string, now: Date): Promise<void> {
    await this.prisma.client.signIn.updateMany({
      where: { id: signInId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  async revokeSignInsOfIdentity(identityId: string, now: Date): Promise<void> {
    await this.prisma.client.signIn.updateMany({
      where: { identityId, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}
