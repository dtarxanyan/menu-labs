import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { RestaurantModule } from '../restaurant/restaurant.module';
import { PermissionGate } from './permission-gate';
import { PrismaRoleAssignmentRepository } from './prisma-role-assignment.repository';
import { PrismaRoleRepository } from './prisma-role.repository';
import { RbacController } from './rbac.controller';
import { RbacService } from './rbac.service';
import { roleAssignmentRepositoryToken } from './role-assignment.repository';
import { roleRepositoryToken } from './role.repository';
import { routePolicies } from './route-policies';
import { routePoliciesToken } from './route-policy';

@Module({
  imports: [DatabaseModule, RestaurantModule],
  controllers: [RbacController],
  providers: [
    { provide: roleRepositoryToken, useClass: PrismaRoleRepository },
    {
      provide: roleAssignmentRepositoryToken,
      useClass: PrismaRoleAssignmentRepository,
    },
    { provide: routePoliciesToken, useValue: routePolicies },
    PermissionGate,
    RbacService,
  ],
  exports: [RbacService, PermissionGate],
})
export class RbacModule {}
