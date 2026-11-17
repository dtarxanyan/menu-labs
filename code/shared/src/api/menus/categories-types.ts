// The categories' endpoints (SPEC-0002). The API's DTOs implement these and its answers
// carry them, so a field that drifts fails a build on either side (ADR-0021).
import type {
  LocalizedTexts,
  MenuTextsRequestBody,
} from '@menu-labs/shared/api/menus/menus-types';

/**
 * One window a day in the restaurant's time zone, `"HH:MM"`, 24-hour. The end may come
 * before the start: 22:00 to 02:00 runs across midnight (SPEC-0002, FR11).
 */
export type TimeWindow = {
  startsAt: string;
  endsAt: string;
};

/** A menu named in another record's row — enough to show it as a link to its page. */
export type MenuLink = {
  id: string;
  slug: string;
  name: string;
};

/**
 * `POST /api/staff/categories` — a new category, its texts in the restaurant's language;
 * with `menuId`, put last in that menu in the same edit.
 */
export type CreateCategoryRequestBody = MenuTextsRequestBody & {
  menuId?: string;
};

/** `POST /api/staff/categories`, `POST /api/staff/dishes` — the new record. */
export type CreatedRecordData = {
  id: string;
};

/** `PUT /api/staff/categories/:id/texts/:language` — its texts in one language. */
export type CategoryTextsRequestBody = MenuTextsRequestBody;

/** `GET /api/staff/categories/:id/texts` — every language of one category, for its form. */
export type CategoryTextsData = {
  texts: LocalizedTexts;
};

/**
 * `PUT /api/staff/menus/:menuId/categories/:categoryId/sort-order` — a whole number, 1 for
 * the first; below 1 puts the category first in that menu, past the end last (FR23).
 */
export type MoveCategoryInMenuRequestBody = {
  sortOrder: number;
};

/** `PUT …/time-window` — both ends, never equal. */
export type TimeWindowRequestBody = TimeWindow;

/** One category as staff see it in the list: where it stands, and its own settings. */
export type StaffCategory = {
  id: string;
  name: string;
  shown: boolean;
  timeWindow: TimeWindow | null;
  menus: MenuLink[];
};

/**
 * `GET /api/staff/categories` — every category not deleted, the oldest first; with
 * `?inMenu=false` only those in no menu (SPEC-0002, FR25).
 */
export type StaffCategoriesData = {
  categories: StaffCategory[];
};

/** `GET /api/staff/categories/deleted` — the deleted categories, the last deleted first. */
export type DeletedCategoriesData = {
  categories: { id: string; name: string; deletedAt: string }[];
};
