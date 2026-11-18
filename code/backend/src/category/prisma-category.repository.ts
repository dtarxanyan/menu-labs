import { Injectable } from '@nestjs/common';
import { timeWindowColumns, type TimeWindow } from '../common/time-of-day';
import { PrismaService } from '../database/prisma.service';
import type { Category } from '../generated/prisma/client';
import type {
  CategoryRepository,
  CategoryWithTranslations,
} from './category.repository';

// Through the relation: a category's translations are tied to it by (category,
// restaurant), so they are never wider than the category (nest-dev.md, Nested relations).
const withTranslations = {
  translations: { orderBy: { language: 'asc' } },
} as const;

@Injectable()
export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  findCategory(categoryId: string): Promise<CategoryWithTranslations | null> {
    return this.prisma.client.category.findFirst({
      where: { id: categoryId },
      include: withTranslations,
    });
  }

  listCategories(): Promise<CategoryWithTranslations[]> {
    return this.prisma.client.category.findMany({
      include: withTranslations,
      // Ids are UUID v7, ordered by the time they were made.
      orderBy: { id: 'asc' },
    });
  }

  listDeletedCategories(): Promise<CategoryWithTranslations[]> {
    return this.prisma.client.category.findMany({
      // Naming `deletedAt` lets the deleted categories in (nest-dev.md, Soft deletes).
      where: { deletedAt: { not: null } },
      include: withTranslations,
      orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
    });
  }

  findDeletedCategory(categoryId: string): Promise<Category | null> {
    return this.prisma.client.category.findFirst({
      where: { id: categoryId, deletedAt: { not: null } },
    });
  }

  createCategory(category: { shown: boolean }): Promise<Category> {
    // No partnerId or restaurantId: the scope gives them.
    return this.prisma.client.category.create({ data: category });
  }

  setShown(categoryId: string, shown: boolean): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id: categoryId },
      data: { shown },
    });
  }

  setTimeWindow(
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id: categoryId },
      data: timeWindowColumns(window),
    });
  }

  setImage(categoryId: string, imageId: string): Promise<Category> {
    return this.prisma.client.category.update({
      where: { id: categoryId },
      data: { imageId },
    });
  }

  deleteCategory(categoryId: string): Promise<Category> {
    // The soft-delete extension turns this into an update marking `deletedAt`.
    return this.prisma.client.category.delete({ where: { id: categoryId } });
  }

  restoreCategory(categoryId: string): Promise<Category> {
    return this.prisma.client.category.update({
      // Naming `deletedAt` reaches the deleted row (nest-dev.md, Soft deletes).
      where: { id: categoryId, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
  }
}
