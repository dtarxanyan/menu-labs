import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { domainRepositoryToken } from './domain.repository';
import { PrismaDomainRepository } from './prisma-domain.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: domainRepositoryToken, useClass: PrismaDomainRepository },
  ],
  exports: [domainRepositoryToken],
})
export class DomainModule {}
