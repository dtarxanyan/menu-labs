import type { RestaurantStaffRole } from '../generated/prisma/client';

export interface StaffRepository {
  /**
   * A staff account at the restaurant in scope, for `identityId`. Needs a restaurant in
   * scope.
   */
  createStaff(staffAccount: {
    identityId: string;
    role: RestaurantStaffRole;
  }): Promise<{ id: string }>;
}

export const staffRepositoryToken = Symbol('StaffRepository');
