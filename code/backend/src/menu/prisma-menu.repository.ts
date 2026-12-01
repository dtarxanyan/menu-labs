import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { isUniqueViolation } from '../database/unique-violation';
import type { Menu } from '../generated/prisma/client';
import { MenuAddressTakenError } from './errors/menu-address-taken.error';
import type { MenuRepository, MenuWithTranslations } from './menu.repository';

@Injectable()
export class PrismaMenuRepository implements MenuRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMenu(menuId: string): Promise<MenuWithTranslations | null> {
    // Through the relation: a menu's translations are tied to it by (menu, restaurant),
    // so they are never wider than the menu (nest-dev.md, Nested relations).
    return this.prisma.client.menu.findFirst({
      where: { id: menuId },
      include: { translations: { orderBy: { language: 'asc' } } },
    });
  }

  findMenuBySlug(slug: string): Promise<MenuWithTranslations | null> {
    return this.prisma.client.menu.findFirst({
      where: { slug },
      include: { translations: { orderBy: { language: 'asc' } } },
    });
  }

  listMenus(filter: {
    onlyPublished: boolean;
  }): Promise<MenuWithTranslations[]> {
    return this.prisma.client.menu.findMany({
      where: filter.onlyPublished ? { published: true } : {},
      include: { translations: { orderBy: { language: 'asc' } } },
      // Ids are UUID v7, ordered by time: they settle two at one sort order.
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  listMenusByIds(menuIds: string[]): Promise<MenuWithTranslations[]> {
    return this.prisma.client.menu.findMany({
      // Naming `deletedAt` lets the deleted menus in (nest-dev.md, Soft deletes).
      where: {
        id: { in: menuIds },
        OR: [{ deletedAt: null }, { deletedAt: { not: null } }],
      },
      include: { translations: { orderBy: { language: 'asc' } } },
    });
  }

  listDeletedMenus(): Promise<MenuWithTranslations[]> {
    return this.prisma.client.menu.findMany({
      // Naming `deletedAt` lets the deleted menus in (nest-dev.md, Soft deletes).
      where: { deletedAt: { not: null } },
      include: { translations: { orderBy: { language: 'asc' } } },
      orderBy: [{ deletedAt: 'desc' }, { id: 'asc' }],
    });
  }

  findDeletedMenu(menuId: string): Promise<Menu | null> {
    return this.prisma.client.menu.findFirst({
      where: { id: menuId, deletedAt: { not: null } },
    });
  }

  countMenus(): Promise<number> {
    return this.prisma.client.menu.count();
  }

  async listTakenSlugs(slugs: string[]): Promise<string[]> {
    const menus = await this.prisma.client.menu.findMany({
      // Naming `deletedAt` lets the deleted menus in: their slugs stay taken.
      where: {
        slug: { in: slugs },
        OR: [{ deletedAt: null }, { deletedAt: { not: null } }],
      },
      select: { slug: true },
    });
    return menus.map((menu) => menu.slug);
  }

  setSortOrder(menuId: string, sortOrder: number): Promise<Menu> {
    return this.prisma.client.menu.update({
      where: { id: menuId },
      data: { sortOrder },
    });
  }

  async shiftSortOrders(
    range: { from: number; to?: number },
    step: 1 | -1,
  ): Promise<void> {
    // One UPDATE for the whole range, never a row at a time (nest-dev.md, Data Access).
    await this.prisma.client.menu.updateMany({
      where: { sortOrder: { gte: range.from, lte: range.to } },
      data: { sortOrder: { increment: step } },
    });
  }

  setPublished(menuId: string, published: boolean): Promise<Menu> {
    return this.prisma.client.menu.update({
      where: { id: menuId },
      data: { published },
    });
  }

  deleteMenu(menuId: string): Promise<Menu> {
    // The soft-delete extension turns this into an update marking `deletedAt`.
    return this.prisma.client.menu.delete({ where: { id: menuId } });
  }

  restoreMenu(menuId: string, sortOrder: number): Promise<Menu> {
    return this.prisma.client.menu.update({
      // Naming `deletedAt` reaches the deleted row (nest-dev.md, Soft deletes).
      where: { id: menuId, deletedAt: { not: null } },
      data: { deletedAt: null, sortOrder },
    });
  }

  async createMenu(menu: {
    slug: string;
    published: boolean;
    sortOrder: number;
  }): Promise<Menu> {
    try {
      // No partnerId or restaurantId: the scope gives them (nest-dev.md, Multi-Tenancy
      // Scoping).
      return await this.prisma.client.menu.create({ data: menu });
    } catch (error) {
      if (isUniqueViolation(error, 'menus_restaurant_id_slug_key')) {
        throw new MenuAddressTakenError();
      }
      throw error;
    }
  }
}
