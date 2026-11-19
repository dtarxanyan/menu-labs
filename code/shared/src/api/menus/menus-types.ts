// The `menu` module's endpoints (SPEC-0002). The API's DTOs implement these and its
// answers carry them, so a field that drifts fails a build on either side (ADR-0021).
import type { LanguageCode } from '@menu-labs/shared/api/language';
import type { TimeWindow } from '@menu-labs/shared/api/menus/categories-types';
import type {
  ImageAddresses,
  ImageProportions,
} from '@menu-labs/shared/api/images/images-types';
import type { ComponentVariants } from '@menu-labs/shared/api/menus/component-variants-types';

/**
 * A menu's name and description in one language. A description of only spaces counts as
 * none.
 */
export type MenuTextsRequestBody = {
  name: string;
  description?: string;
};

/** `POST /api/staff/menus` — a new menu, its texts in the restaurant's language. */
export type CreateMenuRequestBody = MenuTextsRequestBody;

/** `POST /api/staff/menus` — the new menu, and the slug of its address `/menu/<slug>`. */
export type CreatedMenuData = {
  id: string;
  slug: string;
};

/** A record's texts in one language. */
export type MenuTexts = {
  name: string;
  description: string | null;
};

/** Texts by language: only the languages filled in have an entry. */
export type LocalizedTexts = Partial<Record<LanguageCode, MenuTexts>>;

/** `GET /api/staff/menus/:id/texts` — every language of one menu, for its edit form. */
export type MenuTextsData = {
  texts: LocalizedTexts;
};

/**
 * `GET /api/public/menus` — the guest's home page, open on a restaurant's address: the published
 * menus in order, each name in the request's language or else the restaurant's, and the
 * variant each component is drawn with.
 */
export type GuestMenusData = {
  restaurant: { name: string };
  menus: { slug: string; name: string }[];
  componentVariants: ComponentVariants;
};

/** One menu as staff see it on the home page — texts in one language, as for a guest. */
export type StaffMenu = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  published: boolean;
  sortOrder: number;
};

/**
 * `GET /api/staff/menus` — every menu not deleted, published or not, in order, the
 * restaurant's language, which an edit form opens in, and the variant each component is
 * drawn with.
 */
export type StaffMenusData = {
  restaurant: { name: string; language: LanguageCode; published: boolean };
  menus: StaffMenu[];
  componentVariants: ComponentVariants;
};

/** A dish on a guest's menu page. */
export type GuestMenuDish = {
  id: string;
  name: string;
  description: string | null;
  /** Its photo at each preset, or null when it has none. */
  image: ImageAddresses | null;
  /** A whole number in the restaurant's currency. */
  price: number;
};

/** A category on a guest's menu page, with the dishes a guest sees in it, in order. */
export type GuestMenuCategory = {
  id: string;
  name: string;
  description: string | null;
  /** Its photo at each preset, or null when it has none. */
  image: ImageAddresses | null;
  dishes: GuestMenuDish[];
};

/**
 * `GET /api/public/menus?slug=bar` — one published menu as a guest sees it now: the
 * categories shown, in their window and not empty, each with its shown dishes (SPEC-0002,
 * FR14, FR15). 404 when the restaurant or the menu is not published, deleted or unknown.
 */
export type GuestMenuData = {
  restaurant: { name: string; currency: string };
  menu: { slug: string; name: string; description: string | null };
  categories: GuestMenuCategory[];
  /** The frames' shape: `thumbnail` and `card` of each kind are cut to it. */
  imageProportions: ImageProportions;
  componentVariants: ComponentVariants;
};

/**
 * Why a guest does not see a category in this menu: hidden itself, hidden in this menu,
 * outside its window now — the place's, else its own — or holding no dish a guest sees.
 */
export type CategoryHiddenReason =
  'hidden' | 'hiddenInThisMenu' | 'outsideTimeWindow' | 'empty';

/** Why a guest does not see a dish: hidden. */
export type DishHiddenReason = 'hidden';

/** A dish on the staff's menu page: its own settings and its sort order in the category. */
export type StaffMenuDish = {
  id: string;
  name: string;
  description: string | null;
  /** Its photo at each preset, or null when it has none. */
  image: ImageAddresses | null;
  price: number;
  shown: boolean;
  sortOrder: number;
  /** Empty when a guest sees it. */
  hiddenFromGuestsBecause: DishHiddenReason[];
};

/** A category on the staff's menu page: its own settings and those of its place here. */
export type StaffMenuCategory = {
  id: string;
  name: string;
  description: string | null;
  /** Its photo at each preset, or null when it has none. */
  image: ImageAddresses | null;
  shown: boolean;
  timeWindow: TimeWindow | null;
  place: { sortOrder: number; shown: boolean; timeWindow: TimeWindow | null };
  /** Empty when a guest sees it. */
  hiddenFromGuestsBecause: CategoryHiddenReason[];
  dishes: StaffMenuDish[];
};

/**
 * `GET /api/staff/menus?slug=bar` — one menu not deleted, published or not, with every
 * category and dish not deleted, each marked with why a guest does not see it (SPEC-0002,
 * FR20). 404 when it is deleted or unknown.
 */
export type StaffMenuData = {
  restaurant: {
    name: string;
    language: LanguageCode;
    currency: string;
    published: boolean;
  };
  menu: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    published: boolean;
  };
  categories: StaffMenuCategory[];
  /** The frames' shape, as on the guest's menu. */
  imageProportions: ImageProportions;
  componentVariants: ComponentVariants;
};

/** `GET /api/staff/menus/deleted` — the deleted menus, the last deleted first. */
export type DeletedMenusData = {
  menus: { id: string; slug: string; name: string; deletedAt: string }[];
};

/**
 * `PUT /api/staff/menus/:id/sort-order` — a whole number, 1 for the first; below 1 puts the menu
 * first, past the end last (SPEC-0002, FR23).
 */
export type MoveMenuRequestBody = {
  sortOrder: number;
};
