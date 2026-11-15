import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PrismaRoleAssignmentRepository } from './prisma-role-assignment.repository';
import { PrismaRoleRepository } from './prisma-role.repository';
import { RbacService } from './rbac.service';
import { roleAssignmentRepositoryToken } from './role-assignment.repository';
import { roleRepositoryToken } from './role.repository';

@Module({
  imports: [DatabaseModule],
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
