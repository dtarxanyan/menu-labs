import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { RestaurantStaffRole } from '../generated/prisma/client';
import type { StaffRepository } from './staff.repository';

@Injectable()
export class PrismaStaffRepository implements StaffRepository {
  constructor(private readonly prisma: PrismaService) {}

  createStaff(staffAccount: {
    identityId: string;
    role: RestaurantStaffRole;
  }): Promise<{ id: string }> {
    // No partnerId or restaurantId: the scope gives them (nest-dev.md, Multi-Tenancy
    // Scoping).
    return this.prisma.client.restaurantStaff.create({
      data: staffAccount,
      select: { id: true },
    });
  }
}
