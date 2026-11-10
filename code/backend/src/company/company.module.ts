import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { companyRepositoryToken } from './company.repository';
import { CompanyService } from './company.service';
import { PrismaCompanyRepository } from './prisma-company.repository';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: companyRepositoryToken, useClass: PrismaCompanyRepository },
    CompanyService,
  ],
  exports: [CompanyService],
})
export class CompanyModule {}
