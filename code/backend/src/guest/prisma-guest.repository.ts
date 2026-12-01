import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Guest } from '../generated/prisma/client';
import type { GuestRepository } from './guest.repository';

@Injectable()
export class PrismaGuestRepository implements GuestRepository {
  constructor(private readonly prisma: PrismaService) {}

  findGuestBySecretHash(secretHash: string): Promise<Guest | null> {
    return this.prisma.client.guest.findUnique({ where: { secretHash } });
  }

  createGuest(guest: {
    identityId: string;
    secretHash: string;
    currentSpotId: string;
  }): Promise<Guest> {
    // No partnerId: the scope gives it. The identity's audience is `public` by default.
    return this.prisma.client.guest.create({ data: guest });
  }

  setCurrentSpot(guestId: string, spotId: string): Promise<Guest> {
    return this.prisma.client.guest.update({
      where: { id: guestId },
      data: { currentSpotId: spotId },
    });
  }

  async clearCurrentSpot(spotId: string): Promise<void> {
    await this.prisma.client.guest.updateMany({
      where: { currentSpotId: spotId },
      data: { currentSpotId: null },
    });
  }
}
