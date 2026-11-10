import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { FailedSignInRepository } from './failed-sign-in.repository';

@Injectable()
export class PrismaFailedSignInRepository implements FailedSignInRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findBlockedUntil(email: string): Promise<Date | null> {
    const failedSignIn = await this.prisma.client.failedSignIn.findUnique({
      where: { email },
      select: { blockedUntil: true },
    });
    return failedSignIn?.blockedUntil ?? null;
  }

  async countFailure(email: string): Promise<number> {
    // Prisma runs this as one INSERT … ON CONFLICT, so the increment is the database's
    // and two failures at once both count.
    const failedSignIn = await this.prisma.client.failedSignIn.upsert({
      where: { email },
      create: { email, failureCount: 1 },
      update: { failureCount: { increment: 1 } },
      select: { failureCount: true },
    });
    return failedSignIn.failureCount;
  }

  async blockEmail(email: string, blockedUntil: Date): Promise<void> {
    await this.prisma.client.failedSignIn.update({
      where: { email },
      data: { blockedUntil, failureCount: 0 },
      select: { id: true },
    });
  }

  async clearFailures(email: string): Promise<void> {
    await this.prisma.client.failedSignIn.deleteMany({ where: { email } });
  }
}
