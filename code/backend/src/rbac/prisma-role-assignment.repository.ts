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

  async findPermissionNamesInCompany(
    identityId: string,
    companyId: string,
  ): Promise<string[]> {
    // The scope narrows to company-level rows and the restaurant's own; the company is
    // this filter's, because the scope does not know it (ADR-0018). Roles and permissions
    // are platform-level, so reading them through the relations loses no scoping
    // (nest-dev.md, Multi-Tenancy Scoping).
    const roleAssignments = await this.prisma.client.roleAssignment.findMany({
      where: { identityId, companyId },
      select: {
        role: {
          select: {
            rolePermissions: {
              select: { permission: { select: { name: true } } },
            },
          },
        },
      },
    });
    return roleAssignments.flatMap((roleAssignment) =>
      roleAssignment.role.rolePermissions.map(
        (rolePermission) => rolePermission.permission.name,
      ),
    );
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
