import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { DomainModule } from '../domain/domain.module';
import { PageAddresses } from './page-addresses';
import { PagesController } from './pages.controller';
import { PagesService } from './pages.service';

@Module({
  imports: [DatabaseModule, DomainModule],
  controllers: [PagesController],
  providers: [PageAddresses, PagesService],
  exports: [PageAddresses],
})
export class PagesModule {}
