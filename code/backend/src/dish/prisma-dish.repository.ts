import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { Dish } from '../generated/prisma/client';
import type { DishRepository, DishWithTranslations } from './dish.repository';

// Through the relation: a dish's translations are tied to it by (dish, restaurant), so
// they are never wider than the dish (nest-dev.md, Nested relations).
const withTranslations = {
  translations: { orderBy: { language: 'asc' } },
} as const;

@Injectable()
export class PrismaDishRepository implements DishRepository {
  constructor(private readonly prisma: PrismaService) {}

  findDish(dishId: string): Promise<DishWithTranslations | null> {
    return this.prisma.client.dish.findFirst({
      where: { id: dishId },
      include: withTranslations,
    });
  }

  listDishes(): Promise<DishWithTranslations[]> {
    return this.prisma.client.dish.findMany({
      include: withTranslations,
      // Ids are UUID v7, ordered by the time they were made.
      orderBy: { id: 'asc' },
    });
  }

  listDeletedDishes(): Promise<DishWithTranslations[]> {
    return this.prisma.client.dish.findMany({
      // Naming `deletedAt` lets the deleted dishes in (nest-dev.md, Soft deletes).
      where: { deletedAt: { not: null } },
      include: withTranslations,
      orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
    });
  }

  findDeletedDish(dishId: string): Promise<Dish | null> {
    return this.prisma.client.dish.findFirst({
      where: { id: dishId, deletedAt: { not: null } },
    });
  }

  createDish(dish: { price: number; shown: boolean }): Promise<Dish> {
    // No partnerId or restaurantId: the scope gives them.
    return this.prisma.client.dish.create({ data: dish });
  }

  setPrice(dishId: string, price: number): Promise<Dish> {
    return this.prisma.client.dish.update({
      where: { id: dishId },
      data: { price },
    });
  }

  setShown(dishId: string, shown: boolean): Promise<Dish> {
    return this.prisma.client.dish.update({
      where: { id: dishId },
      data: { shown },
    });
  }

  setImage(dishId: string, imageId: string): Promise<Dish> {
    return this.prisma.client.dish.update({
      where: { id: dishId },
      data: { imageId },
    });
  }

  deleteDish(dishId: string): Promise<Dish> {
    // The soft-delete extension turns this into an update marking `deletedAt`.
    return this.prisma.client.dish.delete({ where: { id: dishId } });
  }

  restoreDish(dishId: string): Promise<Dish> {
    return this.prisma.client.dish.update({
      // Naming `deletedAt` reaches the deleted row (nest-dev.md, Soft deletes).
      where: { id: dishId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  }
}
