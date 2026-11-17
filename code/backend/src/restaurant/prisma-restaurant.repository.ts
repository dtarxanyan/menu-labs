import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { isUniqueViolation } from '../database/unique-violation';
import type { Language, Restaurant } from '../generated/prisma/client';
import { RestaurantAddressTakenError } from './errors/restaurant-address-taken.error';
import type {
  RestaurantRepository,
  RestaurantSettings,
} from './restaurant.repository';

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

  async findCompanyIdOfRestaurant(
    restaurantId: string,
  ): Promise<string | null> {
    const restaurant = await this.prisma.client.restaurant.findFirst({
      where: { id: restaurantId },
      select: { companyId: true },
    });
    return restaurant?.companyId ?? null;
  }

  async findRestaurantName(restaurantId: string): Promise<string | null> {
    const restaurant = await this.prisma.client.restaurant.findFirst({
      where: { id: restaurantId },
      select: { name: true },
    });
    return restaurant?.name ?? null;
  }

  findRestaurantSettings(
    restaurantId: string,
  ): Promise<RestaurantSettings | null> {
    return this.prisma.client.restaurant.findFirst({
      where: { id: restaurantId },
      select: {
        name: true,
        language: true,
        published: true,
        timeZone: true,
        currency: true,
      },
    });
  }

  findRestaurant(restaurantId: string): Promise<Restaurant | null> {
    return this.prisma.client.restaurant.findFirst({
      where: { id: restaurantId },
    });
  }

  setPublished(restaurantId: string, published: boolean): Promise<Restaurant> {
    return this.prisma.client.restaurant.update({
      where: { id: restaurantId },
      data: { published },
    });
  }

  listRestaurantsOfCompany(
    companyId: string,
  ): Promise<{ id: string; slug: string }[]> {
    // Ids are UUID v7, ordered by time too: they settle two made in the same instant.
    return this.prisma.client.restaurant.findMany({
      where: { companyId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, slug: true },
    });
  }

  async listTakenSlugs(slugs: string[]): Promise<string[]> {
    const restaurants = await this.prisma.client.restaurant.findMany({
      where: { slug: { in: slugs } },
      select: { slug: true },
    });
    return restaurants.map((restaurant) => restaurant.slug);
  }

  async createRestaurant(restaurant: {
    name: string;
    slug: string;
    companyId: string;
    timeZone: string;
    currency: string;
    language: Language;
    published: boolean;
  }): Promise<{ id: string; slug: string }> {
    try {
      // No partnerId: the scope gives it (nest-dev.md, Multi-Tenancy Scoping).
      return await this.prisma.client.restaurant.create({
        data: restaurant,
        select: { id: true, slug: true },
      });
    } catch (error) {
      if (isUniqueViolation(error, 'restaurants_partner_id_slug_key')) {
        throw new RestaurantAddressTakenError();
      }
      throw error;
    }
  }
}
