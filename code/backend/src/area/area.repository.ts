import type { Area } from '../generated/prisma/client';

export interface AreaRepository {
  /** The areas of the restaurant in scope, in the order they were made (SPEC-0003, FR12). */
  listAreas(): Promise<Area[]>;

  /** The area `areaId` of the restaurant in scope, or null. */
  findArea(areaId: string): Promise<Area | null>;

  /**
   * A new area in the restaurant in scope. Throws `AreaNameTakenError` when another has
   * the name, letter case aside.
   */
  createArea(area: { name: string; menuId: string | null }): Promise<Area>;

  /** Renames the area; throws `AreaNameTakenError` as `createArea`. */
  renameArea(areaId: string, name: string): Promise<Area>;

  /** Sets the area's menu, or clears it with null (SPEC-0003, FR2). */
  setMenu(areaId: string, menuId: string | null): Promise<Area>;

  /**
   * Removes the area; no table, deleted or not, may still be in it — one put there
   * meanwhile throws `AreaHasSpotsError`.
   */
  deleteArea(areaId: string): Promise<void>;
}

export const areaRepositoryToken = Symbol('AreaRepository');
