import type {
  DeletedMenusData,
  GuestMenusData,
  LocalizedTexts,
  StaffMenusData,
} from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import { NotFoundError } from '../common/errors/not-found.error';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import { slugBase, slugCandidate } from '../common/slug';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import type {
  Language,
  Menu,
  MenuTranslation,
} from '../generated/prisma/client';
import {
  MenuHistoryService,
  type Editor,
} from '../menu-history/menu-history.service';
import {
  menuRepositoryToken,
  type MenuRepository,
  type MenuWithTranslations,
} from '../menu/menu.repository';
import {
  menuTranslationRepositoryToken,
  type MenuTranslationRepository,
} from '../menu/menu-translation.repository';
import {
  restaurantRepositoryToken,
  type RestaurantRepository,
  type RestaurantSettings,
} from '../restaurant/restaurant.repository';
import { RestaurantService } from '../restaurant/restaurant.service';

// Candidates checked per query, as for a restaurant's slug.
const slugCandidatesPerQuery = 20;

/** A menu's name and description in one language, as an edit gives them. */
export type MenuTextsInput = { name: string; description?: string };

/** A menu's own row, without its texts — what the history keeps of `menus`. */
function menuRow(menu: MenuWithTranslations): Menu {
  const row: Partial<MenuWithTranslations> = { ...menu };
  delete row.translations;
  return row as Menu;
}

function idOf(menu: Menu): string {
  return menu.id;
}

/**
 * The restaurant's menus and its publishing, put together from `menu`, `restaurant` and
 * `menu-history` (SPEC-0002; ADR-0027). Every edit is one unit of work with its history
 * (nest-dev.md, An edit's history).
 */
@Injectable()
export class MenuManagementService {
  constructor(
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    @Inject(menuTranslationRepositoryToken)
    private readonly translations: MenuTranslationRepository,
    @Inject(restaurantRepositoryToken)
    private readonly restaurants: RestaurantRepository,
    private readonly restaurantService: RestaurantService,
    private readonly menuHistory: MenuHistoryService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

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
        sortOrder: (await this.menus.countMenus()) + 1,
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

  /**
   * The guest's home page: the restaurant's name and its published menus in order
   * (SPEC-0002, FR13). A restaurant not published answers as an unknown address does
   * (FR16).
   */
  async listForGuests(language?: Language): Promise<GuestMenusData> {
    const restaurant = await this.restaurantInScope();
    if (!restaurant.published) {
      throw new NotFoundError();
    }
    const menus = await this.menus.listMenus({ onlyPublished: true });
    return {
      restaurant: { name: restaurant.name },
      menus: menus.map((menu) => ({
        slug: menu.slug,
        name: this.textsToShow(menu, language, restaurant.language).name,
      })),
    };
  }

  /**
   * The staff's home page: every menu not deleted, published or not, and the
   * restaurant's language and "published" flag (SPEC-0002, FR20).
   */
  async listForStaff(language?: Language): Promise<StaffMenusData> {
    const restaurant = await this.restaurantInScope();
    const menus = await this.menus.listMenus({ onlyPublished: false });
    return {
      restaurant: {
        name: restaurant.name,
        language: restaurant.language,
        published: restaurant.published,
      },
      menus: menus.map((menu) => {
        const texts = this.textsToShow(menu, language, restaurant.language);
        return {
          id: menu.id,
          slug: menu.slug,
          name: texts.name,
          description: texts.description,
          published: menu.published,
          sortOrder: menu.sortOrder,
        };
      }),
    };
  }

  /** The deleted menus, the last deleted first, for staff to bring one back (FR24). */
  async listDeleted(language?: Language): Promise<DeletedMenusData> {
    const restaurant = await this.restaurantInScope();
    const menus = await this.menus.listDeletedMenus();
    return {
      menus: menus.map((menu) => ({
        id: menu.id,
        slug: menu.slug,
        name: this.textsToShow(menu, language, restaurant.language).name,
        // Listed only when deleted, so the mark is there.
        deletedAt: (menu.deletedAt as Date).toISOString(),
      })),
    };
  }

  /**
   * Puts the menu at `sortOrder` among the menus not deleted: below 1 first, past the end
   * last; the menus between move by one (SPEC-0002, FR23; nest-dev.md, Order among
   * siblings).
   */
  move(editor: Editor, menuId: string, sortOrder: number): Promise<void> {
    return this.transaction.run(async () => {
      const moved = await this.findMenuOrThrow(menuId);
      const menus = await this.listMenuRows();
      const target = Math.min(Math.max(sortOrder, 1), menus.length);
      if (target === moved.sortOrder) {
        return;
      }
      // Moving down, the ones it passes go up by one; moving up, down by one.
      const [range, step]: [{ from: number; to: number }, 1 | -1] =
        target > moved.sortOrder
          ? [{ from: moved.sortOrder + 1, to: target }, -1]
          : [{ from: target, to: moved.sortOrder - 1 }, 1];
      const passed = menus.filter(
        (menu) => menu.sortOrder >= range.from && menu.sortOrder <= range.to,
      );
      await this.menus.shiftSortOrders(range, step);
      await this.menus.setSortOrder(menuId, target);
      await this.menuHistory.record(
        editor,
        { menus: [menuRow(moved), ...passed] },
        { menus: await this.listMenuRows([menuId, ...passed.map(idOf)]) },
      );
    });
  }

  /** Shows the menu to guests, or hides it (SPEC-0002, FR3, FR22). */
  setPublished(
    editor: Editor,
    menuId: string,
    published: boolean,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const menu = await this.findMenuOrThrow(menuId);
      if (menu.published === published) {
        return;
      }
      const after = await this.menus.setPublished(menuId, published);
      await this.menuHistory.record(
        editor,
        { menus: [menuRow(menu)] },
        { menus: [after] },
      );
    });
  }

  /**
   * Deletes the menu softly: it keeps its sort order and slug, and the menus after it move
   * up to close the gap (SPEC-0002, FR24).
   */
  delete(editor: Editor, menuId: string): Promise<void> {
    return this.transaction.run(async () => {
      const deleted = await this.findMenuOrThrow(menuId);
      const following = (await this.listMenuRows()).filter(
        (menu) => menu.sortOrder > deleted.sortOrder,
      );
      const deletedAfter = await this.menus.deleteMenu(menuId);
      await this.menus.shiftSortOrders({ from: deleted.sortOrder + 1 }, -1);
      await this.menuHistory.record(
        editor,
        { menus: [menuRow(deleted), ...following] },
        {
          menus: [
            deletedAfter,
            ...(await this.listMenuRows(following.map(idOf))),
          ],
        },
      );
    });
  }

  /**
   * Brings a deleted menu back at its old sort order — or last, when fewer menus are left
   * — and moves the ones from there down by one (SPEC-0002, FR24).
   */
  restore(editor: Editor, menuId: string): Promise<void> {
    return this.transaction.run(async () => {
      const deleted = await this.menus.findDeletedMenu(menuId);
      if (!deleted) {
        throw new NotFoundError();
      }
      const menus = await this.listMenuRows();
      const target = Math.min(deleted.sortOrder, menus.length + 1);
      const following = menus.filter((menu) => menu.sortOrder >= target);
      // While it is still deleted, so the shift leaves it alone.
      await this.menus.shiftSortOrders({ from: target }, 1);
      await this.menus.restoreMenu(menuId, target);
      await this.menuHistory.record(
        editor,
        { menus: [deleted, ...following] },
        { menus: await this.listMenuRows([menuId, ...following.map(idOf)]) },
      );
    });
  }

  /**
   * Shows the restaurant in scope to guests, or hides it: unpublished, its pages answer
   * as an unknown address does (SPEC-0002, FR16, FR22). Kept in the menu's history.
   */
  setRestaurantPublished(editor: Editor, published: boolean): Promise<void> {
    return this.transaction.run(async () => {
      const restaurantId = this.scopeContext.currentScope()?.restaurantId;
      const before = restaurantId
        ? await this.restaurants.findRestaurant(restaurantId)
        : null;
      if (!before) {
        // The guard lets a closed restaurant route through only at its address.
        throw new Error('No restaurant is in scope');
      }
      if (before.published === published) {
        return;
      }
      const after = await this.restaurants.setPublished(before.id, published);
      await this.menuHistory.record(
        editor,
        { restaurants: [before] },
        { restaurants: [after] },
      );
    });
  }

  /** Every language filled in of the menu `menuId`, with no fallback (SPEC-0002, FR8). */
  async findTexts(menuId: string): Promise<LocalizedTexts> {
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
      // The menu first, as every operation: one not here is 404, whatever the language.
      const menu = await this.findMenuOrThrow(menuId);
      const restaurant = await this.restaurantInScope();
      if (language === restaurant.language) {
        throw new ValidationFailedError({ language: ['required'] });
      }
      const removed = this.translationsIn(menu, language);
      if (removed.length === 0) {
        return;
      }
      await this.translations.deleteTranslation(menuId, language);
      await this.menuHistory.record(editor, { menu_translations: removed }, {});
    });
  }

  /**
   * The texts a reader gets: in the language asked for, else in the restaurant's — the
   * name and description of one language together (nest-dev.md, Texts in several
   * languages).
   */
  private textsToShow(
    menu: MenuWithTranslations,
    requestedLanguage: Language | undefined,
    restaurantLanguage: Language,
  ): MenuTranslation {
    const texts =
      menu.translations.find(
        (translation) => translation.language === requestedLanguage,
      ) ??
      menu.translations.find(
        (translation) => translation.language === restaurantLanguage,
      );
    if (!texts) {
      // The restaurant's language cannot be removed (FR8); a menu without it is a bug.
      throw new Error(`Menu ${menu.id} has no texts in ${restaurantLanguage}`);
    }
    return texts;
  }

  /** The menus not deleted, in order, as rows — only `menuIds` when given. */
  private async listMenuRows(menuIds?: string[]): Promise<Menu[]> {
    const menus = (await this.menus.listMenus({ onlyPublished: false })).map(
      menuRow,
    );
    return menuIds ? menus.filter((menu) => menuIds.includes(menu.id)) : menus;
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
