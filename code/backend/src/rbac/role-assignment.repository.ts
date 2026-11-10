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
}

export const roleAssignmentRepositoryToken = Symbol('RoleAssignmentRepository');
