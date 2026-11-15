import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../common/errors/not-found.error';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import { slugBase, slugCandidate } from '../common/slug';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import type { Language } from '../generated/prisma/client';
import {
  MenuHistoryService,
  type Editor,
} from '../menu-history/menu-history.service';
import type { RestaurantSettings } from '../restaurant/restaurant.repository';
import { RestaurantService } from '../restaurant/restaurant.service';
import {
  menuRepositoryToken,
  type MenuRepository,
  type MenuWithTranslations,
} from './menu.repository';
import {
  menuTranslationRepositoryToken,
  type MenuTranslationRepository,
} from './menu-translation.repository';

// Candidates checked per query, as for a restaurant's slug.
const slugCandidatesPerQuery = 20;

// What every new restaurant starts with (SPEC-0002, FR2): one menu, not published, at
// `/menu/main` in every language — its slug fixed, not made from a name.
const mainMenuSlug = 'main';
const mainMenuNames: Record<Language, string> = {
  hy: 'Հիմնական մենյու',
  en: 'Main menu',
  ru: 'Основное меню',
};

/** A menu's name and description in one language, as an edit gives them. */
export type MenuTextsInput = { name: string; description?: string };

/** Every language filled in of one menu, for its edit form. */
export type MenuTextsByLanguage = Partial<
  Record<Language, { name: string; description: string | null }>
>;

/**
 * The restaurant's menus (SPEC-0002). Every edit is one unit of work with its history
 * (nest-dev.md, An edit's history).
 */
@Injectable()
export class MenuService {
  constructor(
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    @Inject(menuTranslationRepositoryToken)
    private readonly translations: MenuTranslationRepository,
    private readonly restaurantService: RestaurantService,
    private readonly menuHistory: MenuHistoryService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * "Main menu" for the restaurant in scope, just created by sign-up (SPEC-0002, FR2).
   * No history: no person's edit made it (ML-0015 planning).
   */
  async createMainMenu(): Promise<void> {
    const menu = await this.menus.createMenu({
      slug: mainMenuSlug,
      published: false,
      position: 1,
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

  /**
   * A new menu, last in order and not published, its texts in the restaurant's language
   * and its slug made from its name, `-2`, `-3` past the ones taken — by deleted menus
   * too (SPEC-0002, FR3, FR4, FR24).
   */
  create(
    editor: Editor,
    texts: MenuTextsInput,
  ): Promise<{ id: string; slug: string }> {
    return this.transaction.run(async () => {
      const { language } = await this.restaurantInScope();
      const slug = await this.findFreeSlug(slugBase(texts.name));
      const menu = await this.menus.createMenu({
        slug,
        published: false,
        position: (await this.menus.countMenus()) + 1,
      });
      const translation = await this.translations.saveTranslation({
        menuId: menu.id,
        language,
        name: texts.name,
        description: texts.description || null,
      });
      await this.menuHistory.record(
        editor,
        {},
        { menus: [menu], menu_translations: [translation] },
      );
      return { id: menu.id, slug: menu.slug };
    });
  }

  /** Every language filled in of the menu `menuId`, with no fallback (SPEC-0002, FR8). */
  async findTexts(menuId: string): Promise<MenuTextsByLanguage> {
    const menu = await this.findMenuOrThrow(menuId);
    return Object.fromEntries(
      menu.translations.map((translation) => [
        translation.language,
        { name: translation.name, description: translation.description },
      ]),
    );
  }

  /**
   * The menu's texts in `language`, written over if it had some. The slug stays: printed
   * QR codes point at it (SPEC-0002, FR4).
   */
  saveTexts(
    editor: Editor,
    menuId: string,
    language: Language,
    texts: MenuTextsInput,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const menu = await this.findMenuOrThrow(menuId);
      const saved = await this.translations.saveTranslation({
        menuId,
        language,
        name: texts.name,
        description: texts.description || null,
      });
      await this.menuHistory.record(
        editor,
        { menu_translations: this.translationsIn(menu, language) },
        { menu_translations: [saved] },
      );
    });
  }

  /**
   * Removes the menu's texts in `language`. The restaurant's language is required, so
   * its texts stay (SPEC-0002, FR8). A language with no texts changes nothing.
   */
  removeTexts(
    editor: Editor,
    menuId: string,
    language: Language,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const restaurant = await this.restaurantInScope();
      if (language === restaurant.language) {
        throw new ValidationFailedError({ language: ['required'] });
      }
      const menu = await this.findMenuOrThrow(menuId);
      const removed = this.translationsIn(menu, language);
      if (removed.length === 0) {
        return;
      }
      await this.translations.deleteTranslation(menuId, language);
      await this.menuHistory.record(editor, { menu_translations: removed }, {});
    });
  }

  private translationsIn(menu: MenuWithTranslations, language: Language) {
    return menu.translations.filter(
      (translation) => translation.language === language,
    );
  }

  private async findMenuOrThrow(menuId: string): Promise<MenuWithTranslations> {
    // Another restaurant's, a deleted one and an unknown one are all simply not here.
    const menu = await this.menus.findMenu(menuId);
    if (!menu) {
      throw new NotFoundError();
    }
    return menu;
  }

  private async restaurantInScope(): Promise<RestaurantSettings> {
    const restaurantId = this.scopeContext.currentScope()?.restaurantId;
    const restaurant = restaurantId
      ? await this.restaurantService.findRestaurantSettings(restaurantId)
      : null;
    if (!restaurant) {
      // The guard lets a closed menu route through only at a restaurant's address.
      throw new Error('The menus need a restaurant in scope, and none is set');
    }
    return restaurant;
  }

  private async findFreeSlug(base: string): Promise<string> {
    for (let firstNumber = 1; ; firstNumber += slugCandidatesPerQuery) {
      const candidates = Array.from(
        { length: slugCandidatesPerQuery },
        (_, offset) => slugCandidate(base, firstNumber + offset),
      );
      const takenSlugs = new Set(await this.menus.listTakenSlugs(candidates));
      const freeSlug = candidates.find(
        (candidate) => !takenSlugs.has(candidate),
      );
      if (freeSlug) {
        return freeSlug;
      }
    }
  }
}
