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
   * The names of the permissions `identityId` holds through its role assignments in
   * `companyId` that the current scope may see — at a restaurant's address, the
   * company-level ones and that restaurant's. A name may repeat when two roles share it.
   */
  findPermissionNamesInCompany(
    identityId: string,
    companyId: string,
  ): Promise<string[]>;

  /**
   * The company in which `identityId` holds a company-level assignment under the partner
   * in scope, or null. A person has one company per partner (ADR-0018).
   */
  findCompanyIdOfCompanyLevelAssignment(
    identityId: string,
  ): Promise<string | null>;
}

export const roleAssignmentRepositoryToken = Symbol('RoleAssignmentRepository');
