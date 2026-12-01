import type { Spot } from '../generated/prisma/client';

/** A table about to be made: its number and code, its area and its own menu. */
export type NewSpot = {
  number: number;
  code: string;
  areaId: string | null;
  menuId: string | null;
};

/** Where a table goes, and whether its own menu goes with it (SPEC-0003, FR8). */
export type SpotMove = { areaId: string | null; keepOwnMenu: boolean };

export interface SpotRepository {
  /** The live tables of the restaurant in scope, by number. */
  listSpots(): Promise<Spot[]>;

  /** The live table `spotId` of the restaurant in scope, or null. */
  findSpot(spotId: string): Promise<Spot | null>;

  /**
   * The live table of the restaurant in scope with this code, or null — a deleted table's
   * code finds nothing (SPEC-0003, FR19).
   */
  findSpotByCode(code: string): Promise<Spot | null>;

  /**
   * The highest number a table of the restaurant in scope ever had, deleted ones
   * included, or 0 when it has had none (SPEC-0003, FR5).
   */
  findHighestNumber(): Promise<number>;

  /**
   * The tables, in the restaurant in scope, by number. Throws `SpotNumbersTakenError`
   * when a number or a code is taken meanwhile, `NotFoundError` when their area is
   * removed meanwhile; then none is made.
   */
  createSpots(spots: NewSpot[]): Promise<Spot[]>;

  /** Sets the table's own menu, or clears it with null (SPEC-0003, FR7). */
  setMenu(spotId: string, menuId: string | null): Promise<Spot>;

  /**
   * Moves the table, its own menu cleared unless kept (SPEC-0003, FR8); `NotFoundError`
   * when the area is removed meanwhile.
   */
  moveSpot(spotId: string, move: SpotMove): Promise<Spot>;

  /**
   * Moves every live table of the area `fromAreaId`, their own menus cleared unless kept
   * (SPEC-0003, FR3); `NotFoundError` when the target area is removed meanwhile.
   */
  moveAreaSpots(
    fromAreaId: string,
    move: { areaId: string | null; keepOwnMenus: boolean },
  ): Promise<void>;

  /** How many live tables the area has. */
  countAreaSpots(areaId: string): Promise<number>;

  /**
   * Takes the area off its deleted tables, so the area can be removed; a deleted table
   * is never shown, so where it stood does not matter.
   */
  releaseDeletedSpotsOfArea(areaId: string): Promise<void>;

  /** Marks the table deleted; its number and code stay taken (SPEC-0003, FR9). */
  deleteSpot(spotId: string): Promise<Spot>;
}

export const spotRepositoryToken = Symbol('SpotRepository');
