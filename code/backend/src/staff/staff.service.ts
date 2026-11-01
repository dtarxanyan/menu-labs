import { Inject, Injectable } from '@nestjs/common';
import { staffRepositoryToken, type StaffRepository } from './staff.repository';

@Injectable()
export class StaffService {
  constructor(
    @Inject(staffRepositoryToken)
    private readonly staff: StaffRepository,
  ) {}

  /**
   * Makes `identityId` the Owner of the restaurant in scope — the person who signed it up
   * (SPEC-0001, FR5). Needs a restaurant in scope.
   */
  async createOwner(identityId: string): Promise<void> {
    await this.staff.createStaff({ identityId, role: 'owner' });
  }
}
