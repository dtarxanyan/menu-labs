// The `spot-management` module's endpoints (SPEC-0003): a restaurant's areas and tables.
// The API's DTOs implement these and its answers carry them, so a field that drifts fails
// a build on either side (ADR-0021). A table is `spot` in code, "table" on screens
// (ADR-0032).
import type { LanguageCode } from '@menu-labs/shared/api/language';

/** A menu a table or an area opens — named with what builds its address `/menu/<slug>`. */
export type SpotMenu = {
  id: string;
  name: string;
  slug: string;
};

/** Where a table's menu comes from: its own, or its area's. */
export type SpotMenuSource = 'spot' | 'area';

/** One table on the staff's list; its number is its only name (SPEC-0003, FR4). */
export type StaffSpot = {
  id: string;
  number: number;
  menu: SpotMenu | null;
  menuFrom: SpotMenuSource | null;
};

/** One area with its tables by number. */
export type StaffArea = {
  id: string;
  name: string;
  menu: SpotMenu | null;
  spots: StaffSpot[];
};

/**
 * `GET /api/staff/spots` — the areas in the order they were made, each with its tables
 * by number, and the tables with no area (SPEC-0003, FR12).
 */
export type StaffSpotsData = {
  areas: StaffArea[];
  spotsWithoutArea: StaffSpot[];
};

/** One table's card: its number, its area, and the link its QR code holds. */
export type StaffSpotCard = {
  id: string;
  number: number;
  areaId: string | null;
  link: string;
};

/**
 * `GET /api/staff/spots/cards` — the restaurant's name and language, the card's own, and
 * every live table by number (SPEC-0003, FR13–FR16).
 */
export type StaffSpotCardsData = {
  restaurant: { name: string; language: LanguageCode };
  cards: StaffSpotCard[];
};

/** `POST /api/staff/spots` — how many tables, 1 to 100, and their area and menu. */
export type CreateSpotsRequestBody = {
  quantity: number;
  areaId?: string;
  menuId?: string;
};

/** `POST /api/staff/spots` — the new tables, by number. */
export type CreatedSpotsData = {
  spots: { id: string; number: number }[];
};

/** `PUT /api/staff/spots/:id/menu`, `PUT /api/staff/areas/:id/menu` — the menu to set. */
export type SetMenuRequestBody = {
  menuId: string;
};

/**
 * `PUT /api/staff/spots/:id/area` — the area, or null for "No area"; whether the table
 * keeps its own menu, or clears it to read the area's (SPEC-0003, FR8).
 */
export type MoveSpotRequestBody = {
  areaId: string | null;
  keepOwnMenu: boolean;
};

/** `POST /api/staff/areas` — a new area: its name, and the menu its tables open. */
export type CreateAreaRequestBody = {
  name: string;
  menuId?: string;
};

/** `PUT /api/staff/areas/:id/name` — the new name. */
export type RenameAreaRequestBody = {
  name: string;
};

/**
 * `POST /api/staff/areas/:id/move-spots` — every table of the area to another, or to
 * "No area"; whether they keep their own menus (SPEC-0003, FR3).
 */
export type MoveAreaSpotsRequestBody = {
  areaId: string | null;
  keepOwnMenus: boolean;
};

/**
 * `GET /api/public/spots/current` — the guest's current table, by its number alone, when
 * it is in this restaurant; none otherwise (SPEC-0003, FR20). Never its code or id.
 */
export type CurrentSpotData = {
  spot: { number: number } | null;
};
