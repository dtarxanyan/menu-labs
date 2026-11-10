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

  async hasAssignmentInCompany(
    identityId: string,
    companyId: string,
  ): Promise<boolean> {
    // The scope narrows to company-level rows and the restaurant's own; the company is
    // this filter's, because the scope does not know it (ADR-0018).
    const assignmentCount = await this.prisma.client.roleAssignment.count({
      where: { identityId, companyId },
    });
    return assignmentCount > 0;
  }

  async findCompanyIdOfCompanyLevelAssignment(
    identityId: string,
  ): Promise<string | null> {
    const roleAssignment = await this.prisma.client.roleAssignment.findFirst({
      where: { identityId, restaurantId: null },
      select: { companyId: true },
    });
    return roleAssignment?.companyId ?? null;
  }
}
