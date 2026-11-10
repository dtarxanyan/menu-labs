import { Inject, Injectable } from '@nestjs/common';
import {
  roleAssignmentRepositoryToken,
  type RoleAssignmentRepository,
} from './role-assignment.repository';
import { roleRepositoryToken, type RoleRepository } from './role.repository';

const ownerRoleName = 'owner';

/**
 * Who holds which role where, and every check of what they may do (ADR-0018). The only
 * module that touches roles and role assignments.
 */
@Injectable()
export class RbacService {
  constructor(
    @Inject(roleRepositoryToken)
    private readonly roles: RoleRepository,
    @Inject(roleAssignmentRepositoryToken)
    private readonly roleAssignments: RoleAssignmentRepository,
  ) {}

  /**
   * Makes `identityId` the Owner of `companyId`, under the partner in scope — the person
   * who signed it up (SPEC-0001, FR5). The only way to create an `owner` assignment, and
   * it is always company-level: a check across two tables would need a trigger, which
   * the database may not hold (ML-0011 planning).
   */
  async assignCompanyOwner(
    identityId: string,
    companyId: string,
  ): Promise<void> {
    const ownerRoleId = await this.roles.findRoleIdByName(ownerRoleName);
    if (!ownerRoleId) {
      // The migrations create it; without it the database is not migrated.
      throw new Error(`The role "${ownerRoleName}" does not exist`);
    }
    await this.roleAssignments.createRoleAssignment({
      identityId,
      companyId,
      restaurantId: null,
      roleId: ownerRoleId,
    });
  }
}
