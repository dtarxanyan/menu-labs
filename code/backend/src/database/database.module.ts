import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { ScopeContextService } from './scope-context.service';
import { TransactionService } from './transaction.service';

@Module({
  providers: [ScopeContextService, PrismaService, TransactionService],
  exports: [ScopeContextService, PrismaService, TransactionService],
})
export class DatabaseModule {}
