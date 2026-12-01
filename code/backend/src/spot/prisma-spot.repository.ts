import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { isUniqueViolation } from '../database/unique-violation';
import type { Spot } from '../generated/prisma/client';
import { SpotNumbersTakenError } from './errors/spot-numbers-taken.error';
import type { NewSpot, SpotMove, SpotRepository } from './spot.repository';

// Naming `deletedAt` lets the deleted tables in (nest-dev.md, Soft deletes).
const deletedOnesIncluded = {
  OR: [{ deletedAt: null }, { deletedAt: { not: null } }],
};

@Injectable()
export class PrismaSpotRepository implements SpotRepository {
  constructor(private readonly prisma: PrismaService) {}

  listSpots(): Promise<Spot[]> {
    return this.prisma.client.spot.findMany({ orderBy: { number: 'asc' } });
  }

  findSpot(spotId: string): Promise<Spot | null> {
    return this.prisma.client.spot.findFirst({ where: { id: spotId } });
  }

  async findHighestNumber(): Promise<number> {
    const highest = await this.prisma.client.spot.aggregate({
      where: deletedOnesIncluded,
      _max: { number: true },
    });
    return highest._max.number ?? 0;
  }

  async createSpots(spots: NewSpot[]): Promise<Spot[]> {
    try {
      // No partnerId or restaurantId: the scope gives them.
      const created = await this.prisma.client.spot.createManyAndReturn({
        data: spots,
      });
      return created.sort((first, second) => first.number - second.number);
    } catch (error) {
      if (
        isUniqueViolation(error, 'spots_restaurant_id_number_key') ||
        isUniqueViolation(error, 'spots_restaurant_id_code_key')
      ) {
        throw new SpotNumbersTakenError();
      }
      throw error;
    }
  }

  setMenu(spotId: string, menuId: string | null): Promise<Spot> {
    return this.prisma.client.spot.update({
      where: { id: spotId },
      data: { menuId },
    });
  }

  moveSpot(spotId: string, move: SpotMove): Promise<Spot> {
    return this.prisma.client.spot.update({
      where: { id: spotId },
      data: move.keepOwnMenu
        ? { areaId: move.areaId }
        : { areaId: move.areaId, menuId: null },
    });
  }

  async moveAreaSpots(
    fromAreaId: string,
    move: { areaId: string | null; keepOwnMenus: boolean },
  ): Promise<void> {
    await this.prisma.client.spot.updateMany({
      where: { areaId: fromAreaId },
      data: move.keepOwnMenus
        ? { areaId: move.areaId }
        : { areaId: move.areaId, menuId: null },
    });
  }

  countAreaSpots(areaId: string): Promise<number> {
    return this.prisma.client.spot.count({ where: { areaId } });
  }

  async releaseDeletedSpotsOfArea(areaId: string): Promise<void> {
    await this.prisma.client.spot.updateMany({
      where: { areaId, deletedAt: { not: null } },
      data: { areaId: null },
    });
  }

  deleteSpot(spotId: string): Promise<Spot> {
    // The soft-delete extension turns this into an update marking `deletedAt`.
    return this.prisma.client.spot.delete({ where: { id: spotId } });
  }
}
