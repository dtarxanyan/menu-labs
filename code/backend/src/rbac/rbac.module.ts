import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { PrismaRoleAssignmentRepository } from './prisma-role-assignment.repository';
import { PrismaRoleRepository } from './prisma-role.repository';
import { RbacService } from './rbac.service';
import { roleAssignmentRepositoryToken } from './role-assignment.repository';
import { roleRepositoryToken } from './role.repository';

@Module({
  imports: [DatabaseModule, RestaurantModule],
  providers: [
    { provide: roleRepositoryToken, useClass: PrismaRoleRepository },
    {
      provide: roleAssignmentRepositoryToken,
      useClass: PrismaRoleAssignmentRepository,
    },
    RbacService,
  ],
  exports: [RbacService],
})
export class RbacModule {}
