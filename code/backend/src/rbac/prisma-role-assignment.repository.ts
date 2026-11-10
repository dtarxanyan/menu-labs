import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { RoleAssignmentRepository } from './role-assignment.repository';

@Injectable()
export class PrismaRoleAssignmentRepository implements RoleAssignmentRepository {
  constructor(private readonly prisma: PrismaService) {}

  createRoleAssignment(roleAssignment: {
    identityId: string;
    companyId: string;
    restaurantId: string | null;
    roleId: string;
  }): Promise<{ id: string }> {
    // No partnerId: the scope gives it (nest-dev.md, Multi-Tenancy Scoping).
    return this.prisma.client.roleAssignment.create({
      data: roleAssignment,
      select: { id: true },
    });
  }
}
