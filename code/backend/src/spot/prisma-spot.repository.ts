import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { NotFoundError } from '../common/errors/not-found.error';
import { isForeignKeyViolation } from '../database/foreign-key-violation';
import { isUniqueViolation } from '../database/unique-violation';
import type { Spot } from '../generated/prisma/client';
import { SpotNumbersTakenError } from './errors/spot-numbers-taken.error';
import type { NewSpot, SpotMove, SpotRepository } from './spot.repository';

// Naming `deletedAt` lets the deleted tables in (nest-dev.md, Soft deletes).
const deletedOnesIncluded = {
  OR: [{ deletedAt: null }, { deletedAt: { not: null } }],
};

// The key from a table to its area (ML-0027 migration).
const spotAreaKey = 'spots_area_id_restaurant_id_fkey';

/**
 * An area removed after the caller found it: the table cannot go there — as if it had not
 * been found (api-contracts.md, a deleted record is 404).
 */
function areaGoneAsNotFound(error: unknown): never {
  if (isForeignKeyViolation(error, spotAreaKey)) {
    throw new NotFoundError();
  }
  throw error;
}

@Injectable()
export class PrismaSpotRepository implements SpotRepository {
  constructor(private readonly prisma: PrismaService) {}

  listSpots(): Promise<Spot[]> {
    return this.prisma.client.spot.findMany({ orderBy: { number: 'asc' } });
  }

  findSpot(spotId: string): Promise<Spot | null> {
    return this.prisma.client.spot.findFirst({ where: { id: spotId } });
  }

  findSpotByCode(code: string): Promise<Spot | null> {
    return this.prisma.client.spot.findFirst({ where: { code } });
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
      return areaGoneAsNotFound(error);
    }
  }

  setMenu(spotId: string, menuId: string | null): Promise<Spot> {
    return this.prisma.client.spot.update({
      where: { id: spotId },
      data: { menuId },
    });
  }

  async moveSpot(spotId: string, move: SpotMove): Promise<Spot> {
    try {
      return await this.prisma.client.spot.update({
        where: { id: spotId },
        data: move.keepOwnMenu
          ? { areaId: move.areaId }
          : { areaId: move.areaId, menuId: null },
      });
    } catch (error) {
      return areaGoneAsNotFound(error);
    }
  }

  async moveAreaSpots(
    fromAreaId: string,
    move: { areaId: string | null; keepOwnMenus: boolean },
  ): Promise<void> {
    try {
      await this.prisma.client.spot.updateMany({
        where: { areaId: fromAreaId },
        data: move.keepOwnMenus
          ? { areaId: move.areaId }
          : { areaId: move.areaId, menuId: null },
      });
    } catch (error) {
      areaGoneAsNotFound(error);
    }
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
