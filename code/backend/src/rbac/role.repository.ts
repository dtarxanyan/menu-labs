export interface RoleRepository {
  /** The id of the role called `roleName`, or null. Roles are platform-level. */
  findRoleIdByName(roleName: string): Promise<string | null>;
}

export const roleRepositoryToken = Symbol('RoleRepository');
