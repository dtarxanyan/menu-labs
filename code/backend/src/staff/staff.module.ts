import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PrismaStaffRepository } from './prisma-staff.repository';
import { staffRepositoryToken } from './staff.repository';
import { StaffService } from './staff.service';

@Module({
  imports: [DatabaseModule],
  providers: [
    { provide: staffRepositoryToken, useClass: PrismaStaffRepository },
    StaffService,
  ],
  exports: [StaffService],
})
export class StaffModule {}
