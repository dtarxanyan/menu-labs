import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * A unit of work for services, which never depend on `PrismaService` itself
 * (nest-dev.md, Multi-Tenancy Scoping).
 */
@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Everything `work` writes is kept together, or nothing is. Joins an open one. */
  run<Result>(work: () => Promise<Result>): Promise<Result> {
    return this.prisma.runInTransaction(work);
  }
}
