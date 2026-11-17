// The dishes' endpoints (SPEC-0002). The API's DTOs implement these and its answers carry
// them, so a field that drifts fails a build on either side (ADR-0021).
import type {
  LocalizedTexts,
  MenuTextsRequestBody,
} from '@menu-labs/shared/api/menus/menus-types';

/**
 * `POST /api/staff/dishes` — a new dish, its texts in the restaurant's language and its
 * price, a whole number from 0 to 10 000 000 in the restaurant's currency (FR7); with
 * `categoryId`, put last in that category in the same edit.
 */
export type CreateDishRequestBody = MenuTextsRequestBody & {
  price: number;
  categoryId?: string;
};

/** `PUT /api/staff/dishes/:id/texts/:language` — its texts in one language. */
export type DishTextsRequestBody = MenuTextsRequestBody;

/** `GET /api/staff/dishes/:id/texts` — every language of one dish, for its form. */
export type DishTextsData = {
  texts: LocalizedTexts;
};

/** `PUT /api/staff/dishes/:id/price` — a whole number from 0 to 10 000 000 (FR7). */
export type DishPriceRequestBody = {
  price: number;
};

/**
 * `PUT /api/staff/categories/:categoryId/dishes/:dishId/sort-order` — a whole number, 1
 * for the first; below 1 puts the dish first in that category, past the end last (FR23).
 */
export type MoveDishInCategoryRequestBody = {
  sortOrder: number;
};

/** One dish as staff see it in the list: where it stands, and its own settings. */
export type StaffDish = {
  id: string;
  name: string;
  price: number;
  shown: boolean;
  categories: { id: string; name: string }[];
};

/**
 * `GET /api/staff/dishes` — every dish not deleted, the oldest first; with
 * `?inCategory=false` only those in no category (SPEC-0002, FR25).
 */
export type StaffDishesData = {
  dishes: StaffDish[];
};

/** `GET /api/staff/dishes/deleted` — the deleted dishes, the last deleted first. */
export type DeletedDishesData = {
  dishes: { id: string; name: string; deletedAt: string }[];
};
