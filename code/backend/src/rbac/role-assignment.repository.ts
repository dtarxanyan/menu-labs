export interface RoleAssignmentRepository {
  /**
   * A new role assignment under the partner in scope. `restaurantId` is null for the
   * whole company; it is never taken from the scope (nest-dev.md, Multi-Tenancy Scoping).
   */
  createRoleAssignment(roleAssignment: {
    identityId: string;
    companyId: string;
    restaurantId: string | null;
    roleId: string;
  }): Promise<{ id: string }>;

  /**
   * Whether `identityId` holds any role assignment in `companyId` that the current scope
   * may see — at a restaurant's address, a company-level one or that restaurant's.
   */
  hasAssignmentInCompany(
    identityId: string,
    companyId: string,
  ): Promise<boolean>;

  /**
   * The company in which `identityId` holds a company-level assignment under the partner
   * in scope, or null. A person has one company per partner (ADR-0018).
   */
  findCompanyIdOfCompanyLevelAssignment(
    identityId: string,
  ): Promise<string | null>;
}

export const roleAssignmentRepositoryToken = Symbol('RoleAssignmentRepository');
