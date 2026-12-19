import type {
  CreatedSpotsData,
  SpotMenu,
  StaffSpot,
  StaffSpotCardsData,
  StaffSpotsData,
} from '@menu-labs/shared/api';
import { Inject, Injectable } from '@nestjs/common';
import {
  areaRepositoryToken,
  type AreaRepository,
} from '../area/area.repository';
import { AreaHasSpotsError } from '../area/errors/area-has-spots.error';
import { NotFoundError } from '../common/errors/not-found.error';
import { findRestaurantInScope } from '../common/restaurant-in-scope';
import { textsToShow } from '../common/texts-to-show';
import { ScopeContextService } from '../database/scope-context.service';
import { TransactionService } from '../database/transaction.service';
import type { Area, Language, Spot } from '../generated/prisma/client';
import {
  guestRepositoryToken,
  type GuestRepository,
} from '../guest/guest.repository';
import {
  menuRepositoryToken,
  type MenuRepository,
} from '../menu/menu.repository';
import { PageAddresses } from '../pages/page-addresses';
import { RestaurantService } from '../restaurant/restaurant.service';
import { newSpotCode } from '../spot/spot-code';
import {
  spotRepositoryToken,
  type SpotMove,
  type SpotRepository,
} from '../spot/spot.repository';

/**
 * A restaurant's areas and tables, put together from `area`, `spot`, `menu` and `guest`
 * (SPEC-0003, FR1–FR12; ADR-0027). No edit is recorded yet: the staff action history comes
 * with ML-0032 (developer, 2026-12-01).
 */
@Injectable()
export class SpotManagementService {
  constructor(
    @Inject(spotRepositoryToken)
    private readonly spots: SpotRepository,
    @Inject(areaRepositoryToken)
    private readonly areas: AreaRepository,
    @Inject(menuRepositoryToken)
    private readonly menus: MenuRepository,
    @Inject(guestRepositoryToken)
    private readonly guests: GuestRepository,
    private readonly restaurantService: RestaurantService,
    private readonly transaction: TransactionService,
    private readonly scopeContext: ScopeContextService,
    private readonly pageAddresses: PageAddresses,
  ) {}

  /**
   * What the table cards need: the restaurant's name and language, and every live table
   * by number with its area and the link its QR code holds; the admin picks one table, an
   * area or all (SPEC-0003, FR13–FR16; planning ML-0030).
   */
  async listCards(restaurantAddress: string): Promise<StaffSpotCardsData> {
    const { name, language } = await findRestaurantInScope(
      this.scopeContext,
      this.restaurantService,
    );
    const spots = await this.spots.listSpots();
    return {
      restaurant: { name, language },
      cards: spots.map((spot) => ({
        id: spot.id,
        number: spot.number,
        areaId: spot.areaId,
        link: this.pageAddresses.restaurantTable(restaurantAddress, spot.code),
      })),
    };
  }

  /**
   * The areas in the order they were made, each with its tables by number, and the
   * tables with no area; each table with its own menu or else its area's, marked which
   * (SPEC-0003, FR12). A menu deleted after it was chosen is still named (§11).
   */
  async list(language?: Language): Promise<StaffSpotsData> {
    const { language: restaurantLanguage } = await findRestaurantInScope(
      this.scopeContext,
      this.restaurantService,
    );
    const areas = await this.areas.listAreas();
    const spots = await this.spots.listSpots();
    const menuIds = [
      ...new Set(
        [...areas, ...spots]
          .map((record) => record.menuId)
          .filter((menuId): menuId is string => menuId !== null),
      ),
    ];
    const menus =
      menuIds.length > 0 ? await this.menus.listMenusByIds(menuIds) : [];
    const menuById = new Map<string, SpotMenu>(
      menus.map((menu) => [
        menu.id,
        {
          id: menu.id,
          name: textsToShow(menu, language, restaurantLanguage).name,
          slug: menu.slug,
        },
      ]),
    );
    const menuOf = (menuId: string | null) =>
      menuId === null ? null : (menuById.get(menuId) ?? null);
    const areaMenuIds = new Map(areas.map((area) => [area.id, area.menuId]));
    const staffSpot = (spot: Spot): StaffSpot => {
      const ownMenu = menuOf(spot.menuId);
      if (ownMenu) {
        return {
          id: spot.id,
          number: spot.number,
          menu: ownMenu,
          menuFrom: 'spot',
        };
      }
      const areaMenu = menuOf(
        spot.areaId === null ? null : (areaMenuIds.get(spot.areaId) ?? null),
      );
      return {
        id: spot.id,
        number: spot.number,
        menu: areaMenu,
        menuFrom: areaMenu ? 'area' : null,
      };
    };

    return {
      areas: areas.map((area) => ({
        id: area.id,
        name: area.name,
        menu: menuOf(area.menuId),
        spots: spots.filter((spot) => spot.areaId === area.id).map(staffSpot),
      })),
      spotsWithoutArea: spots
        .filter((spot) => spot.areaId === null)
        .map(staffSpot),
    };
  }

  /**
   * `quantity` new tables, numbered on from the highest the restaurant ever had, each
   * with a code of its own; the area's menu is not copied into them (SPEC-0003, FR5, FR6,
   * FR10). Two requests at once: the second throws `SpotNumbersTakenError` (ML-0027
   * planning).
   */
  createSpots(request: {
    quantity: number;
    areaId?: string;
    menuId?: string;
  }): Promise<CreatedSpotsData> {
    return this.transaction.run(async () => {
      if (request.areaId !== undefined) {
        await this.findAreaOrThrow(request.areaId);
      }
      if (request.menuId !== undefined) {
        await this.checkMenuExists(request.menuId);
      }
      const highestNumber = await this.spots.findHighestNumber();
      const created = await this.spots.createSpots(
        Array.from({ length: request.quantity }, (_, index) => ({
          number: highestNumber + index + 1,
          code: newSpotCode(),
          areaId: request.areaId ?? null,
          menuId: request.menuId ?? null,
        })),
      );
      return {
        spots: created.map((spot) => ({ id: spot.id, number: spot.number })),
      };
    });
  }

  /** Sets the table's own menu, or removes it with null (SPEC-0003, FR7). */
  setSpotMenu(spotId: string, menuId: string | null): Promise<void> {
    return this.transaction.run(async () => {
      await this.findSpotOrThrow(spotId);
      if (menuId !== null) {
        await this.checkMenuExists(menuId);
      }
      await this.spots.setMenu(spotId, menuId);
    });
  }

  /**
   * Moves the table to an area or to "No area"; its own menu is kept, or cleared so it
   * reads the new area's (SPEC-0003, FR8). Its number and code stay.
   */
  moveSpot(spotId: string, move: SpotMove): Promise<void> {
    return this.transaction.run(async () => {
      await this.findSpotOrThrow(spotId);
      if (move.areaId !== null) {
        await this.findAreaOrThrow(move.areaId);
      }
      await this.spots.moveSpot(spotId, move);
    });
  }

  /**
   * Deletes the table softly; its number and code are never given again, and every guest
   * whose current table it was loses it (SPEC-0003, FR9).
   */
  deleteSpot(spotId: string): Promise<void> {
    return this.transaction.run(async () => {
      await this.findSpotOrThrow(spotId);
      await this.spots.deleteSpot(spotId);
      await this.guests.clearCurrentSpot(spotId);
    });
  }

  /** A new area, with the menu its tables open (SPEC-0003, FR2). */
  createArea(request: {
    name: string;
    menuId?: string;
  }): Promise<{ id: string }> {
    return this.transaction.run(async () => {
      if (request.menuId !== undefined) {
        await this.checkMenuExists(request.menuId);
      }
      const area = await this.areas.createArea({
        name: request.name,
        menuId: request.menuId ?? null,
      });
      return { id: area.id };
    });
  }

  /** Renames the area (SPEC-0003, FR2). */
  renameArea(areaId: string, name: string): Promise<void> {
    return this.transaction.run(async () => {
      await this.findAreaOrThrow(areaId);
      await this.areas.renameArea(areaId, name);
    });
  }

  /** Sets the area's menu, or removes it with null (SPEC-0003, FR2). */
  setAreaMenu(areaId: string, menuId: string | null): Promise<void> {
    return this.transaction.run(async () => {
      await this.findAreaOrThrow(areaId);
      if (menuId !== null) {
        await this.checkMenuExists(menuId);
      }
      await this.areas.setMenu(areaId, menuId);
    });
  }

  /**
   * Moves every table of the area to another or to "No area", their own menus kept or
   * cleared — the first step of deleting an area that has tables (SPEC-0003, FR3).
   */
  moveAreaSpots(
    areaId: string,
    move: { areaId: string | null; keepOwnMenus: boolean },
  ): Promise<void> {
    return this.transaction.run(async () => {
      await this.findAreaOrThrow(areaId);
      // Into itself: nothing moves, so no own menu is cleared either.
      if (move.areaId === areaId) {
        return;
      }
      if (move.areaId !== null) {
        await this.findAreaOrThrow(move.areaId);
      }
      await this.spots.moveAreaSpots(areaId, move);
    });
  }

  /**
   * Deletes an area with no live table; its deleted tables lose it. One with live tables
   * throws `AreaHasSpotsError` — they are moved first (SPEC-0003, FR3).
   */
  deleteArea(areaId: string): Promise<void> {
    return this.transaction.run(async () => {
      await this.findAreaOrThrow(areaId);
      if ((await this.spots.countAreaSpots(areaId)) > 0) {
        throw new AreaHasSpotsError();
      }
      await this.spots.releaseDeletedSpotsOfArea(areaId);
      await this.areas.deleteArea(areaId);
    });
  }

  private async findSpotOrThrow(spotId: string): Promise<Spot> {
    const spot = await this.spots.findSpot(spotId);
    if (!spot) {
      throw new NotFoundError();
    }
    return spot;
  }

  private async findAreaOrThrow(areaId: string): Promise<Area> {
    const area = await this.areas.findArea(areaId);
    if (!area) {
      throw new NotFoundError();
    }
    return area;
  }

  /** A deleted menu, or another restaurant's, is not there: 404 (api-contracts.md). */
  private async checkMenuExists(menuId: string): Promise<void> {
    if (!(await this.menus.findMenu(menuId))) {
      throw new NotFoundError();
    }
  }
}
