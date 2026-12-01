import type {
  DeletedCategoriesData,
  LocalizedTexts,
  StaffCategoriesData,
} from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import {
  categoryRepositoryToken,
  type CategoryRepository,
  type CategoryWithTranslations,
} from '../category/category.repository';
import {
  categoryTranslationRepositoryToken,
  type CategoryTranslationRepository,
} from '../category/category-translation.repository';
import { NotFoundError } from '../common/errors/not-found.error';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import { timeWindowFromColumns, type TimeWindow } from '../common/time-of-day';
import { ScopeContextService } from '../database/scope-context.service';
import { ImageService } from '../images/image.service';
import { TransactionService } from '../database/transaction.service';
import type {
  Category,
  Language,
  MenuCategory,
} from '../generated/prisma/client';
import {
  MenuHistoryService,
  type Editor,
} from '../menu-history/menu-history.service';
import {
  menuRepositoryToken,
  type MenuRepository,
} from '../menu/menu.repository';
import type { RestaurantSettings } from '../restaurant/restaurant.repository';
import { RestaurantService } from '../restaurant/restaurant.service';
import { changedSortOrders } from './changed-sort-orders';
import {
  dishCategoryRepositoryToken,
  type DishCategoryRepository,
} from './dish-category.repository';
import {
  menuCategoryRepositoryToken,
  type MenuCategoryRepository,
} from './menu-category.repository';
import { findRestaurantInScope } from '../common/restaurant-in-scope';
import { allTexts, textsToShow, translationsIn } from '../common/texts-to-show';

/** A category's name and description in one language, as an edit gives them. */
export type CategoryTextsInput = { name: string; description?: string };

/** A category's own row, without its texts — what the history keeps of `categories`. */
function categoryRow(category: CategoryWithTranslations): Category {
  const row: Partial<CategoryWithTranslations> = { ...category };
  delete row.translations;
  return row as Category;
}

function sameTimeWindow(
  first: TimeWindow | null,
  second: TimeWindow | null,
): boolean {
  return (
    first?.startsAt === second?.startsAt && first?.endsAt === second?.endsAt
  );
}

/**
 * The restaurant's categories and their places in menus, put together from `category`,
 * `menu`, `restaurant` and `menu-history` (SPEC-0002; ADR-0027). Every edit is one unit
 * of work with its history (nest-dev.md, An edit's history).
 */
@Injectable()
export class CategoryManagementService {
  constructor(
    @Inject(categoryRepositoryToken)
    private readonly categories: CategoryRepository,
    @Inject(categoryTranslationRepositoryToken)
    private readonly translations: CategoryTranslationRepository,
    @Inject(menuCategoryRepositoryToken)
    private readonly places: MenuCategoryRepository,
    @Inject(dishCategoryRepositoryToken)
    private readonly dishPlaces: DishCategoryRepository,
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    private readonly restaurantService: RestaurantService,
    private readonly imageService: ImageService,
    private readonly menuHistory: MenuHistoryService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * A new category, shown and with no window, its texts in the restaurant's language
   * (SPEC-0002, FR5, FR8). With `menuId` it is put last in that menu in the same edit,
   * so the page makes one call and a failed second one cannot leave it in no menu.
   */
  create(
    editor: Editor,
    input: CategoryTextsInput & { menuId?: string },
  ): Promise<{ id: string }> {
    return this.transaction.run(async () => {
      const { language } = await this.restaurantInScope();
      if (input.menuId) {
        await this.findMenuOrThrow(input.menuId);
      }
      const category = await this.categories.createCategory({ shown: true });
      const translation = await this.translations.saveTranslation({
        categoryId: category.id,
        language,
        name: input.name,
        description: input.description || null,
      });
      const place = input.menuId
        ? await this.places.createPlace({
            menuId: input.menuId,
            categoryId: category.id,
            sortOrder: (await this.places.countPlacesInMenu(input.menuId)) + 1,
          })
        : null;
      await this.menuHistory.record(
        editor,
        {},
        {
          categories: [category],
          category_translations: [translation],
          menu_categories: place ? [place] : [],
        },
      );
      return { id: category.id };
    });
  }

  /**
   * Every category not deleted, the oldest first, each with the menus it stands in —
   * named with their slugs, so a page can link them (SPEC-0002, FR25; `react-dev.md`,
   * Routing). `inMenu: false` keeps only those in no menu, `true` those in one.
   */
  async list(
    language: Language | undefined,
    filter: { inMenu?: boolean },
  ): Promise<StaffCategoriesData> {
    const restaurant = await this.restaurantInScope();
    const categories = await this.categories.listCategories();
    const places = await this.places.listPlacesOfCategories(
      categories.map((category) => category.id),
    );
    return {
      categories: categories
        .map((category) => ({
          id: category.id,
          name: textsToShow(category, language, restaurant.language).name,
          shown: category.shown,
          timeWindow: timeWindowFromColumns(category),
          menus: places
            .filter((place) => place.categoryId === category.id)
            .map((place) => ({
              id: place.menu.id,
              slug: place.menu.slug,
              name: textsToShow(place.menu, language, restaurant.language).name,
            })),
        }))
        .filter(
          (category) =>
            filter.inMenu === undefined ||
            category.menus.length > 0 === filter.inMenu,
        ),
    };
  }

  /** The deleted categories, the last deleted first, for staff to bring one back (FR24). */
  async listDeleted(
    language: Language | undefined,
  ): Promise<DeletedCategoriesData> {
    const restaurant = await this.restaurantInScope();
    const categories = await this.categories.listDeletedCategories();
    return {
      categories: categories.map((category) => ({
        id: category.id,
        name: textsToShow(category, language, restaurant.language).name,
        // Listed only when deleted, so the mark is there.
        deletedAt: (category.deletedAt as Date).toISOString(),
      })),
    };
  }

  /** Every language filled in of one category, with no fallback (SPEC-0002, FR8). */
  async findTexts(categoryId: string): Promise<LocalizedTexts> {
    return allTexts(await this.findCategoryOrThrow(categoryId));
  }

  /** The category's texts in `language`, written over if it had some. */
  saveTexts(
    editor: Editor,
    categoryId: string,
    language: Language,
    texts: CategoryTextsInput,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const category = await this.findCategoryOrThrow(categoryId);
      const saved = await this.translations.saveTranslation({
        categoryId,
        language,
        name: texts.name,
        description: texts.description || null,
      });
      await this.menuHistory.record(
        editor,
        { category_translations: translationsIn(category, language) },
        { category_translations: [saved] },
      );
    });
  }

  /**
   * Removes the category's texts in `language`. The restaurant's language is required,
   * so its texts stay (SPEC-0002, FR8). A language with no texts changes nothing.
   */
  removeTexts(
    editor: Editor,
    categoryId: string,
    language: Language,
  ): Promise<void> {
    return this.transaction.run(async () => {
      // The category first: one not here is 404, whatever the language.
      const category = await this.findCategoryOrThrow(categoryId);
      const restaurant = await this.restaurantInScope();
      if (language === restaurant.language) {
        throw new ValidationFailedError({ language: ['required'] });
      }
      const removed = translationsIn(category, language);
      if (removed.length === 0) {
        return;
      }
      await this.translations.deleteTranslation(categoryId, language);
      await this.menuHistory.record(
        editor,
        { category_translations: removed },
        {},
      );
    });
  }

  /** Shows the category to guests, or hides it in every menu (SPEC-0002, FR10). */
  setShown(editor: Editor, categoryId: string, shown: boolean): Promise<void> {
    return this.transaction.run(async () => {
      const category = await this.findCategoryOrThrow(categoryId);
      if (category.shown === shown) {
        return;
      }
      const after = await this.categories.setShown(categoryId, shown);
      await this.menuHistory.record(
        editor,
        { categories: [categoryRow(category)] },
        { categories: [after] },
      );
    });
  }

  /** Sets the category's own window, or clears it with null (SPEC-0002, FR11). */
  setTimeWindow(
    editor: Editor,
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const category = await this.findCategoryOrThrow(categoryId);
      if (sameTimeWindow(timeWindowFromColumns(category), window)) {
        return;
      }
      const after = await this.categories.setTimeWindow(categoryId, window);
      await this.menuHistory.record(
        editor,
        { categories: [categoryRow(category)] },
        { categories: [after] },
      );
    });
  }

  /**
   * Attaches a just uploaded image as the category's photo, once its disk says the file is
   * there (SPEC-0002, FR5, FR12; ADR-0024, step 4). An image it had stays as it was —
   * nothing points at it any more, and nothing is deleted from the disk (ADR-0024, as
   * noted in ML-0017).
   */
  async setImage(
    editor: Editor,
    categoryId: string,
    imageId: string,
  ): Promise<void> {
    const uploaded = await this.imageService.findUploadedImage(imageId);
    return this.transaction.run(async () => {
      const category = await this.findCategoryOrThrow(categoryId);
      const image = await this.imageService.confirmUpload(uploaded);
      const after = await this.categories.setImage(categoryId, imageId);
      await this.menuHistory.record(
        editor,
        { categories: [categoryRow(category)], images: [image.before] },
        { categories: [after], images: [image.after] },
      );
    });
  }

  /**
   * Deletes the category softly: out of every menu, its places kept for bringing it back,
   * and the categories after it in each menu move up to close the gap (SPEC-0002, FR24).
   * Its dishes' places stay too: a dish in no other category is under "No category"
   * until it comes back (FR25).
   */
  delete(editor: Editor, categoryId: string): Promise<void> {
    return this.transaction.run(async () => {
      const category = await this.findCategoryOrThrow(categoryId);
      const menuIds = (
        await this.places.listPlacesOfCategories([categoryId])
      ).map((place) => place.menuId);
      const placesBefore = await this.places.listPlacesInMenus(menuIds);
      const deleted = await this.categories.deleteCategory(categoryId);
      await this.places.closeGapsLeftByCategory(categoryId);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInMenus(menuIds),
      );
      await this.menuHistory.record(
        editor,
        {
          categories: [categoryRow(category)],
          menu_categories: shifted.before,
        },
        { categories: [deleted], menu_categories: shifted.after },
      );
    });
  }

  /**
   * Brings a deleted category back into the menus it stood in that still exist, at its
   * old sort order there — or last, when fewer are left — and the categories from there
   * move down by one; its dishes come back with it, numbered 1, 2, 3… again in their old
   * order (SPEC-0002, FR24). While it was deleted, a dish of it may have been deleted or
   * brought back, which no gap was closed or opened for.
   */
  restore(editor: Editor, categoryId: string): Promise<void> {
    return this.transaction.run(async () => {
      const deleted = await this.categories.findDeletedCategory(categoryId);
      if (!deleted) {
        throw new NotFoundError();
      }
      const ownPlaces =
        await this.places.listPlacesOfCategoryInLiveMenus(categoryId);
      const menuIds = ownPlaces.map((place) => place.menuId);
      // While it is still deleted, so its own places are not among them.
      const placesBefore = [
        ...(await this.places.listPlacesInMenus(menuIds)),
        ...ownPlaces,
      ];
      await this.places.openGapsForCategory(categoryId);
      const restored = await this.categories.restoreCategory(categoryId);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInMenus(menuIds),
      );
      // Once it is back: its dishes' places are skipped while it is deleted.
      const dishPlacesBefore = await this.dishPlaces.listPlacesInCategories([
        categoryId,
      ]);
      await this.dishPlaces.renumberPlacesInCategory(categoryId);
      const renumbered = changedSortOrders(
        dishPlacesBefore,
        await this.dishPlaces.listPlacesInCategories([categoryId]),
      );
      await this.menuHistory.record(
        editor,
        {
          categories: [deleted],
          menu_categories: shifted.before,
          dish_categories: renumbered.before,
        },
        {
          categories: [restored],
          menu_categories: shifted.after,
          dish_categories: renumbered.after,
        },
      );
    });
  }

  /**
   * Puts the category last in the menu, shown there and with no window of its own
   * (SPEC-0002, FR9, FR22). Already there, nothing changes.
   */
  placeInMenu(
    editor: Editor,
    menuId: string,
    categoryId: string,
  ): Promise<void> {
    return this.transaction.run(async () => {
      await this.findMenuOrThrow(menuId);
      await this.findCategoryOrThrow(categoryId);
      if (await this.places.findPlace(menuId, categoryId)) {
        return;
      }
      const place = await this.places.createPlace({
        menuId,
        categoryId,
        sortOrder: (await this.places.countPlacesInMenu(menuId)) + 1,
      });
      await this.menuHistory.record(editor, {}, { menu_categories: [place] });
    });
  }

  /**
   * Takes the category out of the menu; the categories after it move up. The category
   * stays, under "No menu" when it is in no other (SPEC-0002, FR22, FR25).
   */
  takeOutOfMenu(
    editor: Editor,
    menuId: string,
    categoryId: string,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const place = await this.findPlaceOrThrow(menuId, categoryId);
      const placesBefore = await this.places.listPlacesInMenus([menuId]);
      await this.places.deletePlace(menuId, categoryId);
      await this.places.shiftSortOrders(
        menuId,
        { from: place.sortOrder + 1 },
        -1,
      );
      const shifted = changedSortOrders(
        placesBefore.filter((before) => before.id !== place.id),
        await this.places.listPlacesInMenus([menuId]),
      );
      await this.menuHistory.record(
        editor,
        { menu_categories: [place, ...shifted.before] },
        { menu_categories: shifted.after },
      );
    });
  }

  /**
   * Puts the category at `sortOrder` in the menu: below 1 first, past the end last; the
   * categories between move by one. Its places in other menus do not change (SPEC-0002,
   * FR9, FR23; nest-dev.md, Order among siblings).
   */
  moveInMenu(
    editor: Editor,
    menuId: string,
    categoryId: string,
    sortOrder: number,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const moved = await this.findPlaceOrThrow(menuId, categoryId);
      const placesBefore = await this.places.listPlacesInMenus([menuId]);
      const target = Math.min(Math.max(sortOrder, 1), placesBefore.length);
      if (target === moved.sortOrder) {
        return;
      }
      // Moving down, the ones it passes go up by one; moving up, down by one.
      const [range, step]: [{ from: number; to: number }, 1 | -1] =
        target > moved.sortOrder
          ? [{ from: moved.sortOrder + 1, to: target }, -1]
          : [{ from: target, to: moved.sortOrder - 1 }, 1];
      await this.places.shiftSortOrders(menuId, range, step);
      await this.places.setSortOrder(menuId, categoryId, target);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInMenus([menuId]),
      );
      await this.menuHistory.record(
        editor,
        { menu_categories: shifted.before },
        { menu_categories: shifted.after },
      );
    });
  }

  /** Shows the category in this menu, or hides it here only (SPEC-0002, FR10). */
  setShownInMenu(
    editor: Editor,
    menuId: string,
    categoryId: string,
    shown: boolean,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const place = await this.findPlaceOrThrow(menuId, categoryId);
      if (place.shown === shown) {
        return;
      }
      const after = await this.places.setShown(menuId, categoryId, shown);
      await this.menuHistory.record(
        editor,
        { menu_categories: [place] },
        { menu_categories: [after] },
      );
    });
  }

  /**
   * Sets the category's own window in this menu, which replaces its window there, or
   * clears it with null (SPEC-0002, FR10, FR11).
   */
  setTimeWindowInMenu(
    editor: Editor,
    menuId: string,
    categoryId: string,
    window: TimeWindow | null,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const place = await this.findPlaceOrThrow(menuId, categoryId);
      if (sameTimeWindow(timeWindowFromColumns(place), window)) {
        return;
      }
      const after = await this.places.setTimeWindow(menuId, categoryId, window);
      await this.menuHistory.record(
        editor,
        { menu_categories: [place] },
        { menu_categories: [after] },
      );
    });
  }

  private async findPlaceOrThrow(
    menuId: string,
    categoryId: string,
  ): Promise<MenuCategory> {
    // A deleted menu or category has no place a person may edit.
    const place = await this.places.findPlace(menuId, categoryId);
    if (!place) {
      throw new NotFoundError();
    }
    return place;
  }

  private async findMenuOrThrow(menuId: string): Promise<void> {
    if (!(await this.menus.findMenu(menuId))) {
      throw new NotFoundError();
    }
  }

  private async findCategoryOrThrow(
    categoryId: string,
  ): Promise<CategoryWithTranslations> {
    // Another restaurant's, a deleted one and an unknown one are all simply not here.
    const category = await this.categories.findCategory(categoryId);
    if (!category) {
      throw new NotFoundError();
    }
    return category;
  }

  private restaurantInScope(): Promise<RestaurantSettings> {
    return findRestaurantInScope(this.scopeContext, this.restaurantService);
  }
}
