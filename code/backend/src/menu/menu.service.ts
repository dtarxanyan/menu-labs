import { Inject, Injectable } from '@nestjs/common';
import type { Language } from '../generated/prisma/client';
import { menuRepositoryToken, type MenuRepository } from './menu.repository';
import {
  menuTranslationRepositoryToken,
  type MenuTranslationRepository,
} from './menu-translation.repository';

// What every new restaurant starts with (SPEC-0002, FR2): one menu, not published, at
// `/menu/main` in every language — its slug fixed, not made from a name.
const mainMenuSlug = 'main';
const mainMenuNames: Record<Language, string> = {
  hy: 'Հիմնական մենյու',
  en: 'Main menu',
  ru: 'Основное меню',
};

/**
 * The menu's own rules. Edits — with their history, across menus and the restaurant —
 * are `menu-management`'s (ADR-0027).
 */
@Injectable()
export class MenuService {
  constructor(
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    @Inject(menuTranslationRepositoryToken)
    private readonly translations: MenuTranslationRepository,
  ) {}

  /**
   * "Main menu" for the restaurant in scope, just created by sign-up (SPEC-0002, FR2).
   * No history: no person's edit made it (ML-0015 planning).
   */
  async createMainMenu(): Promise<void> {
    const menu = await this.menus.createMenu({
      slug: mainMenuSlug,
      published: false,
      sortOrder: 1,
    });
    await this.translations.createTranslations(
      Object.entries(mainMenuNames).map(([language, name]) => ({
        menuId: menu.id,
        language: language as Language,
        name,
        description: null,
      })),
    );
  }
}
