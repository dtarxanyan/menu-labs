import type {
  CategoryHiddenReason,
  DeletedMenusData,
  GuestMenuData,
  GuestMenusData,
  ImageProportions,
  LocalizedTexts,
  StaffMenuCategory,
  StaffMenuData,
  StaffMenuDish,
  StaffMenusData,
} from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import { Clock } from '../common/clock';
import { NotFoundError } from '../common/errors/not-found.error';
import { ComponentVariantService } from '../component-variant/component-variant.service';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import { slugBase, slugCandidate } from '../common/slug';
import { timeWindowFromColumns } from '../common/time-of-day';
import { ScopeContextService } from '../database/scope-context.service';
import { ImageService } from '../images/image.service';
import { TransactionService } from '../database/transaction.service';
import type { Language, Menu } from '../generated/prisma/client';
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
import { changedSortOrders } from './changed-sort-orders';
import {
  menuCategoryRepositoryToken,
  type MenuCategoryRepository,
} from './menu-category.repository';
import { findRestaurantInScope } from '../common/restaurant-in-scope';
import { allTexts, textsToShow, translationsIn } from '../common/texts-to-show';
import { isInTimeWindow, timeOfDayIn } from './time-window';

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
    @Inject(menuCategoryRepositoryToken)
    private readonly places: MenuCategoryRepository,
    private readonly restaurantService: RestaurantService,
    private readonly componentVariantService: ComponentVariantService,
    private readonly imageService: ImageService,
    private readonly clock: Clock,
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
   * The guest's home page: the restaurant's name, its published menus in order and the
   * components' variants (SPEC-0002, FR13, FR29). A restaurant not published answers as
   * an unknown address does (FR16).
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
        name: textsToShow(menu, language, restaurant.language).name,
      })),
      componentVariants:
        await this.componentVariantService.findChosenVariants(),
    };
  }

  /**
   * The staff's home page: every menu not deleted, published or not, the restaurant's
   * language and "published" flag, and the components' variants (SPEC-0002, FR20, FR29).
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
        const texts = textsToShow(menu, language, restaurant.language);
        return {
          id: menu.id,
          slug: menu.slug,
          name: texts.name,
          description: texts.description,
          published: menu.published,
          sortOrder: menu.sortOrder,
        };
      }),
      componentVariants:
        await this.componentVariantService.findChosenVariants(),
    };
  }

  /**
   * One published menu as a guest sees it now: the categories with no reason to be
   * hidden, each with its dishes with none (SPEC-0002, FR14, FR15). An unpublished
   * restaurant, an unpublished, deleted or unknown menu answer as an unknown address does
   * (FR16).
   */
  async findForGuests(
    slug: string,
    language?: Language,
  ): Promise<GuestMenuData> {
    const restaurant = await this.restaurantInScope();
    if (!restaurant.published) {
      throw new NotFoundError();
    }
    const menu = await this.menus.findMenuBySlug(slug);
    if (!menu?.published) {
      throw new NotFoundError();
    }
    // One reading for both, differing only in the filter (FR20).
    const { categories, imageProportions } = await this.readCategories(
      menu.id,
      language,
      restaurant,
    );
    return {
      restaurant: { name: restaurant.name, currency: restaurant.currency },
      menu: {
        slug: menu.slug,
        ...textsToShow(menu, language, restaurant.language),
      },
      categories: categories
        .filter((category) => category.hiddenFromGuestsBecause.length === 0)
        .map((category) => ({
          id: category.id,
          name: category.name,
          description: category.description,
          image: category.image,
          dishes: category.dishes
            .filter((dish) => dish.hiddenFromGuestsBecause.length === 0)
            .map((dish) => ({
              id: dish.id,
              name: dish.name,
              description: dish.description,
              image: dish.image,
              price: dish.price,
            })),
        })),
      imageProportions,
      componentVariants:
        await this.componentVariantService.findChosenVariants(),
    };
  }

  /**
   * One menu not deleted, published or not, as staff see it: every category and dish not
   * deleted, each marked with why a guest does not see it (SPEC-0002, FR20).
   */
  async findForStaff(
    slug: string,
    language?: Language,
  ): Promise<StaffMenuData> {
    const restaurant = await this.restaurantInScope();
    const menu = await this.menus.findMenuBySlug(slug);
    if (!menu) {
      throw new NotFoundError();
    }
    const { categories, imageProportions } = await this.readCategories(
      menu.id,
      language,
      restaurant,
    );
    return {
      restaurant: {
        name: restaurant.name,
        language: restaurant.language,
        currency: restaurant.currency,
        published: restaurant.published,
      },
      menu: {
        id: menu.id,
        slug: menu.slug,
        ...textsToShow(menu, language, restaurant.language),
        published: menu.published,
      },
      categories,
      imageProportions,
      componentVariants:
        await this.componentVariantService.findChosenVariants(),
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
        name: textsToShow(menu, language, restaurant.language).name,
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
   * — and moves the ones from there down by one. Its categories come back in their old
   * order, numbered 1, 2, 3… again: any deleted meanwhile leave no gap (SPEC-0002, FR24).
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
      const placesBefore = await this.places.listPlacesInMenus([menuId]);
      await this.places.renumberPlacesInMenu(menuId);
      const renumbered = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInMenus([menuId]),
      );
      await this.menuHistory.record(
        editor,
        { menus: [deleted, ...following], menu_categories: renumbered.before },
        {
          menus: await this.listMenuRows([menuId, ...following.map(idOf)]),
          menu_categories: renumbered.after,
        },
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
    return allTexts(await this.findMenuOrThrow(menuId));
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
        { menu_translations: translationsIn(menu, language) },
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
      const removed = translationsIn(menu, language);
      if (removed.length === 0) {
        return;
      }
      await this.translations.deleteTranslation(menuId, language);
      await this.menuHistory.record(editor, { menu_translations: removed }, {});
    });
  }

  /** The menus not deleted, in order, as rows — only `menuIds` when given. */
  private async listMenuRows(menuIds?: string[]): Promise<Menu[]> {
    const menus = (await this.menus.listMenus({ onlyPublished: false })).map(
      menuRow,
    );
    return menuIds ? menus.filter((menu) => menuIds.includes(menu.id)) : menus;
  }

  private async findMenuOrThrow(menuId: string): Promise<MenuWithTranslations> {
    // Another restaurant's, a deleted one and an unknown one are all simply not here.
    const menu = await this.menus.findMenu(menuId);
    if (!menu) {
      throw new NotFoundError();
    }
    return menu;
  }

  /**
   * The menu's categories in order with their dishes, each with the reasons a guest does
   * not see it now — an empty list when a guest does (SPEC-0002, FR15; ML-0016 planning).
   * "Now" is the time of day in the restaurant's own time zone (FR11). With them, the
   * proportion each kind's photos are cut to, for the page's frames (ML-0018 planning).
   */
  private async readCategories(
    menuId: string,
    language: Language | undefined,
    restaurant: RestaurantSettings,
  ): Promise<{
    categories: StaffMenuCategory[];
    imageProportions: ImageProportions;
  }> {
    const places = await this.places.listForMenu(menuId);
    const now = timeOfDayIn(restaurant.timeZone, this.clock.now());
    // Once for the whole menu: each kind's proportion, the restaurant's own or the default.
    const proportions = await this.imageService.findProportions();
    const imageOf = (
      image: { fileId: string } | null,
      kind: 'dish' | 'category',
    ) =>
      image
        ? this.imageService.addressesOf(image.fileId, proportions[kind])
        : null;
    const categories = places.map((place) => {
      const { category } = place;
      const dishes: StaffMenuDish[] = category.dishPlaces.map(
        ({ dish, sortOrder }) => ({
          id: dish.id,
          ...textsToShow(dish, language, restaurant.language),
          image: imageOf(dish.image, 'dish'),
          price: dish.price,
          shown: dish.shown,
          sortOrder,
          hiddenFromGuestsBecause: dish.shown ? [] : ['hidden'],
        }),
      );
      const ownWindow = timeWindowFromColumns(category);
      const placeWindow = timeWindowFromColumns(place);
      const reasons: CategoryHiddenReason[] = [];
      if (!category.shown) {
        reasons.push('hidden');
      }
      if (!place.shown) {
        reasons.push('hiddenInThisMenu');
      }
      // The place's window replaces the category's in this menu (FR10).
      if (!isInTimeWindow(placeWindow ?? ownWindow, now)) {
        reasons.push('outsideTimeWindow');
      }
      if (dishes.every((dish) => dish.hiddenFromGuestsBecause.length > 0)) {
        reasons.push('empty');
      }
      return {
        id: category.id,
        ...textsToShow(category, language, restaurant.language),
        image: imageOf(category.image, 'category'),
        shown: category.shown,
        timeWindow: ownWindow,
        place: {
          sortOrder: place.sortOrder,
          shown: place.shown,
          timeWindow: placeWindow,
        },
        hiddenFromGuestsBecause: reasons,
        dishes,
      };
    });
    return { categories, imageProportions: proportions };
  }

  private restaurantInScope(): Promise<RestaurantSettings> {
    return findRestaurantInScope(this.scopeContext, this.restaurantService);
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
