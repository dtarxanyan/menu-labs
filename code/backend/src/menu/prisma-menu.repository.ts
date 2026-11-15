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

  async createMenu(menu: {
    slug: string;
    published: boolean;
    position: number;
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
