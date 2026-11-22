import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { domainRepositoryToken } from './domain.repository';
import { PageAddresses } from './page-addresses';
import { partnerRepositoryToken } from './partner.repository';
import { PagesController } from './pages.controller';
import { PagesService } from './pages.service';
import { PrismaDomainRepository } from './prisma-domain.repository';
import { PrismaPartnerRepository } from './prisma-partner.repository';

@Module({
  imports: [DatabaseModule],
  controllers: [PagesController],
  providers: [
    { provide: domainRepositoryToken, useClass: PrismaDomainRepository },
    { provide: partnerRepositoryToken, useClass: PrismaPartnerRepository },
    PageAddresses,
    PagesService,
  ],
  exports: [PageAddresses, PagesService],
})
export class PagesModule {}
