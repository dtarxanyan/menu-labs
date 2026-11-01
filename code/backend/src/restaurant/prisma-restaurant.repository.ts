import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Restaurant } from '../generated/prisma/client';
import type { RestaurantRepository } from './restaurant.repository';

@Injectable()
export class PrismaRestaurantRepository implements RestaurantRepository {
  constructor(private readonly prisma: PrismaService) {}

  listRestaurants(): Promise<Restaurant[]> {
    // No filter here on purpose: the scoping extension and the table's policy decide
    // which rows the scope may see.
    return this.prisma.client.restaurant.findMany({ orderBy: { name: 'asc' } });
  }

  async findRestaurantIdBySlug(slug: string): Promise<string | null> {
    const restaurant = await this.prisma.client.restaurant.findFirst({
      where: { slug },
      select: { id: true },
    });
    return restaurant?.id ?? null;
  }
}
