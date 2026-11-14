import { Inject, Injectable } from '@nestjs/common';
import { ScopeContextService } from '../database/scope-context.service';
import { RestaurantService } from '../restaurant/restaurant.service';
import {
  roleAssignmentRepositoryToken,
  type RoleAssignmentRepository,
} from './role-assignment.repository';
import { PermissionGate } from './permission-gate';
import type { PersonHere } from './policies';
import { roleRepositoryToken, type RoleRepository } from './role.repository';

const ownerRoleName = 'owner';

/**
 * Who holds which role where, and every check of what they may do (ADR-0018, ADR-0022).
 * The only module that touches roles, role assignments and permissions.
 */
@Injectable()
export class RbacService {
  constructor(
    @Inject(roleRepositoryToken)
    private readonly roles: RoleRepository,
    @Inject(roleAssignmentRepositoryToken)
    private readonly roleAssignments: RoleAssignmentRepository,
    private readonly restaurantService: RestaurantService,
    private readonly scopeContext: ScopeContextService,
    private readonly permissionGate: PermissionGate,
  ) {}

  /**
   * `identityId` at the restaurant in scope, with the permissions of their role
   * assignments in that restaurant's company — at company level or for this restaurant
   * (ADR-0018, ADR-0022). None when they hold no role there.
   */
  async findPersonHere(identityId: string): Promise<PersonHere> {
    const restaurantId = this.scopeContext.currentScope()?.restaurantId;
    if (!restaurantId) {
      // Permissions are asked only at a restaurant's address; reaching here without one is
      // a bug.
      throw new Error('Permissions are read only with a restaurant in scope');
    }
    const companyId =
      await this.restaurantService.findCompanyIdOfRestaurant(restaurantId);
    const permissionNames = companyId
      ? await this.roleAssignments.findPermissionNamesInCompany(
          identityId,
          companyId,
        )
      : [];
    return { identityId, permissions: new Set(permissionNames) };
  }

  /**
   * Every action `identityId` may perform at the restaurant in scope — what their
   * policies allow, checked by the same gate the guard runs (ADR-0022).
   */
  async findAllowedActions(identityId: string): Promise<string[]> {
    return this.permissionGate.allowedActions(
      await this.findPersonHere(identityId),
    );
  }

  /**
   * The company in which `identityId` holds a company-level assignment under the partner
   * in scope, or null — only such people sign in on the partner's domain (ADR-0019).
   */
  findCompanyOfCompanyLevelAssignment(
    identityId: string,
  ): Promise<string | null> {
    return this.roleAssignments.findCompanyIdOfCompanyLevelAssignment(
      identityId,
    );
  }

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
