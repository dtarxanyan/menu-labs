import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { isForeignKeyViolation } from '../database/foreign-key-violation';
import { isUniqueViolation } from '../database/unique-violation';
import type { Area } from '../generated/prisma/client';
import type { AreaRepository } from './area.repository';
import { AreaHasSpotsError } from './errors/area-has-spots.error';
import { AreaNameTakenError } from './errors/area-name-taken.error';

// Hand-written in the migration, on `lower(name)` (ML-0027 planning).
const nameIndex = 'areas_restaurant_id_lower_name_key';
// The key from a table to its area (ML-0027 migration).
const spotAreaKey = 'spots_area_id_restaurant_id_fkey';

@Injectable()
export class PrismaAreaRepository implements AreaRepository {
  constructor(private readonly prisma: PrismaService) {}

  listAreas(): Promise<Area[]> {
    // Ids are UUID v7, ordered by the time they were made.
    return this.prisma.client.area.findMany({ orderBy: { id: 'asc' } });
  }

  findArea(areaId: string): Promise<Area | null> {
    return this.prisma.client.area.findFirst({ where: { id: areaId } });
  }

  async createArea(area: {
    name: string;
    menuId: string | null;
  }): Promise<Area> {
    try {
      // No partnerId or restaurantId: the scope gives them.
      return await this.prisma.client.area.create({ data: area });
    } catch (error) {
      if (isUniqueViolation(error, nameIndex)) {
        throw new AreaNameTakenError();
      }
      throw error;
    }
  }

  async renameArea(areaId: string, name: string): Promise<Area> {
    try {
      return await this.prisma.client.area.update({
        where: { id: areaId },
        data: { name },
      });
    } catch (error) {
      if (isUniqueViolation(error, nameIndex)) {
        throw new AreaNameTakenError();
      }
      throw error;
    }
  }

  setMenu(areaId: string, menuId: string | null): Promise<Area> {
    return this.prisma.client.area.update({
      where: { id: areaId },
      data: { menuId },
    });
  }

  async deleteArea(areaId: string): Promise<void> {
    try {
      await this.prisma.client.area.delete({ where: { id: areaId } });
    } catch (error) {
      // A table put in the area after the caller found it empty.
      if (isForeignKeyViolation(error, spotAreaKey)) {
        throw new AreaHasSpotsError();
      }
      throw error;
    }
  }
}
