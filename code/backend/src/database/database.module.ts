import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { ScopeContextService } from './scope-context.service';

@Module({
  providers: [ScopeContextService, PrismaService],
  exports: [ScopeContextService, PrismaService],
})
export class DatabaseModule {}
