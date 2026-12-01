import type {
  DeletedDishesData,
  LocalizedTexts,
  StaffDishesData,
} from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import {
  categoryRepositoryToken,
  type CategoryRepository,
} from '../category/category.repository';
import { NotFoundError } from '../common/errors/not-found.error';
import { ValidationFailedError } from '../common/errors/validation-failed.error';
import { ScopeContextService } from '../database/scope-context.service';
import { ImageService } from '../images/image.service';
import { TransactionService } from '../database/transaction.service';
import {
  dishRepositoryToken,
  type DishRepository,
  type DishWithTranslations,
} from '../dish/dish.repository';
import {
  dishTranslationRepositoryToken,
  type DishTranslationRepository,
} from '../dish/dish-translation.repository';
import type { Dish, DishCategory, Language } from '../generated/prisma/client';
import {
  MenuHistoryService,
  type Editor,
} from '../menu-history/menu-history.service';
import type { RestaurantSettings } from '../restaurant/restaurant.repository';
import { RestaurantService } from '../restaurant/restaurant.service';
import { changedSortOrders } from './changed-sort-orders';
import {
  dishCategoryRepositoryToken,
  type DishCategoryRepository,
} from './dish-category.repository';
import { findRestaurantInScope } from '../common/restaurant-in-scope';
import { allTexts, textsToShow, translationsIn } from '../common/texts-to-show';

/** A dish's name and description in one language, as an edit gives them. */
export type DishTextsInput = { name: string; description?: string };

/** A dish's own row, without its texts — what the history keeps of `dishes`. */
function dishRow(dish: DishWithTranslations): Dish {
  const row: Partial<DishWithTranslations> = { ...dish };
  delete row.translations;
  return row as Dish;
}

/**
 * The restaurant's dishes and their places in categories, put together from `dish`, `category`, `restaurant` and
 * `menu-history` (SPEC-0002; ADR-0027). Every edit is one unit of work with its history
 * (nest-dev.md, An edit's history).
 */
@Injectable()
export class DishManagementService {
  constructor(
    @Inject(dishRepositoryToken)
    private readonly dishes: DishRepository,
    @Inject(dishTranslationRepositoryToken)
    private readonly translations: DishTranslationRepository,
    @Inject(dishCategoryRepositoryToken)
    private readonly places: DishCategoryRepository,
    @Inject(categoryRepositoryToken)
    private readonly categories: CategoryRepository,
    private readonly restaurantService: RestaurantService,
    private readonly imageService: ImageService,
    private readonly menuHistory: MenuHistoryService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
  ) {}

  /**
   * A new dish, shown, its texts in the restaurant's language (SPEC-0002, FR6, FR8). With
   * `categoryId` it is put last in that category in the same edit, so the page makes one
   * call and a failed second one cannot leave it in no category.
   */
  create(
    editor: Editor,
    input: DishTextsInput & { price: number; categoryId?: string },
  ): Promise<{ id: string }> {
    return this.transaction.run(async () => {
      const { language } = await this.restaurantInScope();
      if (input.categoryId) {
        await this.findCategoryOrThrow(input.categoryId);
      }
      const dish = await this.dishes.createDish({
        price: input.price,
        shown: true,
      });
      const translation = await this.translations.saveTranslation({
        dishId: dish.id,
        language,
        name: input.name,
        description: input.description || null,
      });
      const place = input.categoryId
        ? await this.places.createPlace({
            categoryId: input.categoryId,
            dishId: dish.id,
            sortOrder:
              (await this.places.countPlacesInCategory(input.categoryId)) + 1,
          })
        : null;
      await this.menuHistory.record(
        editor,
        {},
        {
          dishes: [dish],
          dish_translations: [translation],
          dish_categories: place ? [place] : [],
        },
      );
      return { id: dish.id };
    });
  }

  /**
   * Every dish not deleted, the oldest first, each with the categories it stands in
   * (SPEC-0002, FR25). `inCategory: false` keeps only those in no category, `true` those
   * in one.
   */
  async list(
    language: Language | undefined,
    filter: { inCategory?: boolean },
  ): Promise<StaffDishesData> {
    const restaurant = await this.restaurantInScope();
    const dishes = await this.dishes.listDishes();
    const places = await this.places.listPlacesOfDishes(
      dishes.map((dish) => dish.id),
    );
    return {
      dishes: dishes
        .map((dish) => ({
          id: dish.id,
          name: textsToShow(dish, language, restaurant.language).name,
          price: dish.price,
          shown: dish.shown,
          categories: places
            .filter((place) => place.dishId === dish.id)
            .map((place) => ({
              id: place.category.id,
              name: textsToShow(place.category, language, restaurant.language)
                .name,
            })),
        }))
        .filter(
          (dish) =>
            filter.inCategory === undefined ||
            dish.categories.length > 0 === filter.inCategory,
        ),
    };
  }

  /** The deleted dishes, the last deleted first, for staff to bring one back (FR24). */
  async listDeleted(
    language: Language | undefined,
  ): Promise<DeletedDishesData> {
    const restaurant = await this.restaurantInScope();
    const dishes = await this.dishes.listDeletedDishes();
    return {
      dishes: dishes.map((dish) => ({
        id: dish.id,
        name: textsToShow(dish, language, restaurant.language).name,
        // Listed only when deleted, so the mark is there.
        deletedAt: (dish.deletedAt as Date).toISOString(),
      })),
    };
  }

  /** Every language filled in of one dish, with no fallback (SPEC-0002, FR8). */
  async findTexts(dishId: string): Promise<LocalizedTexts> {
    return allTexts(await this.findDishOrThrow(dishId));
  }

  /** The dish's texts in `language`, written over if it had some. */
  saveTexts(
    editor: Editor,
    dishId: string,
    language: Language,
    texts: DishTextsInput,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const dish = await this.findDishOrThrow(dishId);
      const saved = await this.translations.saveTranslation({
        dishId,
        language,
        name: texts.name,
        description: texts.description || null,
      });
      await this.menuHistory.record(
        editor,
        { dish_translations: translationsIn(dish, language) },
        { dish_translations: [saved] },
      );
    });
  }

  /**
   * Removes the dish's texts in `language`. The restaurant's language is required, so its
   * texts stay (SPEC-0002, FR8). A language with no texts changes nothing.
   */
  removeTexts(
    editor: Editor,
    dishId: string,
    language: Language,
  ): Promise<void> {
    return this.transaction.run(async () => {
      // The dish first: one not here is 404, whatever the language.
      const dish = await this.findDishOrThrow(dishId);
      const restaurant = await this.restaurantInScope();
      if (language === restaurant.language) {
        throw new ValidationFailedError({ language: ['required'] });
      }
      const removed = translationsIn(dish, language);
      if (removed.length === 0) {
        return;
      }
      await this.translations.deleteTranslation(dishId, language);
      await this.menuHistory.record(editor, { dish_translations: removed }, {});
    });
  }

  /** Sets the price, in the restaurant's currency (SPEC-0002, FR7). */
  setPrice(editor: Editor, dishId: string, price: number): Promise<void> {
    return this.transaction.run(async () => {
      const dish = await this.findDishOrThrow(dishId);
      if (dish.price === price) {
        return;
      }
      const after = await this.dishes.setPrice(dishId, price);
      await this.menuHistory.record(
        editor,
        { dishes: [dishRow(dish)] },
        { dishes: [after] },
      );
    });
  }

  /**
   * Shows the dish to guests, or hides it in every category (SPEC-0002, FR10) — the one
   * edit a cook may make, when a dish runs out (FR28).
   */
  setShown(editor: Editor, dishId: string, shown: boolean): Promise<void> {
    return this.transaction.run(async () => {
      const dish = await this.findDishOrThrow(dishId);
      if (dish.shown === shown) {
        return;
      }
      const after = await this.dishes.setShown(dishId, shown);
      await this.menuHistory.record(
        editor,
        { dishes: [dishRow(dish)] },
        { dishes: [after] },
      );
    });
  }

  /**
   * Attaches a just uploaded image as the dish's photo, once its disk says the file is
   * there (SPEC-0002, FR6, FR12; ADR-0024, step 4). An image it had stays as it was —
   * nothing points at it any more, and nothing is deleted from the disk (ADR-0024, as
   * noted in ML-0017).
   */
  async setImage(
    editor: Editor,
    dishId: string,
    imageId: string,
  ): Promise<void> {
    const uploaded = await this.imageService.findUploadedImage(imageId);
    return this.transaction.run(async () => {
      const dish = await this.findDishOrThrow(dishId);
      const image = await this.imageService.confirmUpload(uploaded);
      const after = await this.dishes.setImage(dishId, imageId);
      await this.menuHistory.record(
        editor,
        { dishes: [dishRow(dish)], images: [image.before] },
        { dishes: [after], images: [image.after] },
      );
    });
  }

  /**
   * Deletes the dish softly: out of every category, its places kept for bringing it back,
   * and the dishes after it in each category move up to close the gap (SPEC-0002, FR24).
   */
  delete(editor: Editor, dishId: string): Promise<void> {
    return this.transaction.run(async () => {
      const dish = await this.findDishOrThrow(dishId);
      const categoryIds = (await this.places.listPlacesOfDishes([dishId])).map(
        (place) => place.categoryId,
      );
      const placesBefore =
        await this.places.listPlacesInCategories(categoryIds);
      const deleted = await this.dishes.deleteDish(dishId);
      await this.places.closeGapsLeftByDish(dishId);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInCategories(categoryIds),
      );
      await this.menuHistory.record(
        editor,
        { dishes: [dishRow(dish)], dish_categories: shifted.before },
        { dishes: [deleted], dish_categories: shifted.after },
      );
    });
  }

  /**
   * Brings a deleted dish back into the categories it stood in that still exist, at its
   * old sort order there — or last, when fewer are left — and the dishes from there move
   * down by one (SPEC-0002, FR24).
   */
  restore(editor: Editor, dishId: string): Promise<void> {
    return this.transaction.run(async () => {
      const deleted = await this.dishes.findDeletedDish(dishId);
      if (!deleted) {
        throw new NotFoundError();
      }
      const ownPlaces =
        await this.places.listPlacesOfDishInLiveCategories(dishId);
      const categoryIds = ownPlaces.map((place) => place.categoryId);
      // While it is still deleted, so its own places are not among them.
      const placesBefore = [
        ...(await this.places.listPlacesInCategories(categoryIds)),
        ...ownPlaces,
      ];
      await this.places.openGapsForDish(dishId);
      const restored = await this.dishes.restoreDish(dishId);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInCategories(categoryIds),
      );
      await this.menuHistory.record(
        editor,
        { dishes: [deleted], dish_categories: shifted.before },
        { dishes: [restored], dish_categories: shifted.after },
      );
    });
  }

  /**
   * Puts the dish last in the category (SPEC-0002, FR9, FR22). Already there, nothing
   * changes.
   */
  placeInCategory(
    editor: Editor,
    categoryId: string,
    dishId: string,
  ): Promise<void> {
    return this.transaction.run(async () => {
      await this.findCategoryOrThrow(categoryId);
      await this.findDishOrThrow(dishId);
      if (await this.places.findPlace(categoryId, dishId)) {
        return;
      }
      const place = await this.places.createPlace({
        categoryId,
        dishId,
        sortOrder: (await this.places.countPlacesInCategory(categoryId)) + 1,
      });
      await this.menuHistory.record(editor, {}, { dish_categories: [place] });
    });
  }

  /**
   * Takes the dish out of the category; the dishes after it move up. The dish stays,
   * under "No category" when it is in no other (SPEC-0002, FR22, FR25).
   */
  takeOutOfCategory(
    editor: Editor,
    categoryId: string,
    dishId: string,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const place = await this.findPlaceOrThrow(categoryId, dishId);
      const placesBefore = await this.places.listPlacesInCategories([
        categoryId,
      ]);
      await this.places.deletePlace(categoryId, dishId);
      await this.places.shiftSortOrders(
        categoryId,
        { from: place.sortOrder + 1 },
        -1,
      );
      const shifted = changedSortOrders(
        placesBefore.filter((before) => before.id !== place.id),
        await this.places.listPlacesInCategories([categoryId]),
      );
      await this.menuHistory.record(
        editor,
        { dish_categories: [place, ...shifted.before] },
        { dish_categories: shifted.after },
      );
    });
  }

  /**
   * Puts the dish at `sortOrder` in the category: below 1 first, past the end last; the
   * dishes between move by one. Its places in other categories do not change (SPEC-0002,
   * FR9, FR23; nest-dev.md, Order among siblings).
   */
  moveInCategory(
    editor: Editor,
    categoryId: string,
    dishId: string,
    sortOrder: number,
  ): Promise<void> {
    return this.transaction.run(async () => {
      const moved = await this.findPlaceOrThrow(categoryId, dishId);
      const placesBefore = await this.places.listPlacesInCategories([
        categoryId,
      ]);
      const target = Math.min(Math.max(sortOrder, 1), placesBefore.length);
      if (target === moved.sortOrder) {
        return;
      }
      // Moving down, the ones it passes go up by one; moving up, down by one.
      const [range, step]: [{ from: number; to: number }, 1 | -1] =
        target > moved.sortOrder
          ? [{ from: moved.sortOrder + 1, to: target }, -1]
          : [{ from: target, to: moved.sortOrder - 1 }, 1];
      await this.places.shiftSortOrders(categoryId, range, step);
      await this.places.setSortOrder(categoryId, dishId, target);
      const shifted = changedSortOrders(
        placesBefore,
        await this.places.listPlacesInCategories([categoryId]),
      );
      await this.menuHistory.record(
        editor,
        { dish_categories: shifted.before },
        { dish_categories: shifted.after },
      );
    });
  }

  private async findPlaceOrThrow(
    categoryId: string,
    dishId: string,
  ): Promise<DishCategory> {
    // A deleted dish or category has no place a person may edit.
    const place = await this.places.findPlace(categoryId, dishId);
    if (!place) {
      throw new NotFoundError();
    }
    return place;
  }

  private async findDishOrThrow(dishId: string): Promise<DishWithTranslations> {
    // Another restaurant's, a deleted one and an unknown one are all simply not here.
    const dish = await this.dishes.findDish(dishId);
    if (!dish) {
      throw new NotFoundError();
    }
    return dish;
  }

  private async findCategoryOrThrow(categoryId: string): Promise<void> {
    if (!(await this.categories.findCategory(categoryId))) {
      throw new NotFoundError();
    }
  }

  private restaurantInScope(): Promise<RestaurantSettings> {
    return findRestaurantInScope(this.scopeContext, this.restaurantService);
  }
}
