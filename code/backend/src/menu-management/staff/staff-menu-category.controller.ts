import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { SignedInStaff } from '../../auth/signed-in-staff.decorator';
import { CurrentAction } from '../../rbac/current-action.decorator';
import { CategoryManagementService } from '../category-management.service';
import { MenuCategoryParams } from './dto/menu-category.params';
import { MoveCategoryInMenuRequest } from './dto/move-category-in-menu.request';
import { TimeWindowRequest } from './dto/time-window.request';

/**
 * A category's place in a menu — `menu_categories` — for the restaurant's signed-in staff
 * (SPEC-0002, FR9, FR10, FR22; ADR-0028).
 */
@Controller('staff/menus/:menuId/categories')
export class StaffMenuCategoryController {
  constructor(
    private readonly categoryManagementService: CategoryManagementService,
  ) {}

  @Put(':categoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(
    @Param() params: MenuCategoryParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.placeInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
    );
  }

  @Delete(':categoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param() params: MenuCategoryParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.takeOutOfMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
    );
  }

  @Put(':categoryId/sort-order')
  @HttpCode(HttpStatus.NO_CONTENT)
  async move(
    @Param() params: MenuCategoryParams,
    @Body() body: MoveCategoryInMenuRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.moveInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
      body.sortOrder,
    );
  }

  @Post(':categoryId/show')
  @HttpCode(HttpStatus.NO_CONTENT)
  async show(
    @Param() params: MenuCategoryParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setShownInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
      true,
    );
  }

  @Post(':categoryId/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  async hide(
    @Param() params: MenuCategoryParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setShownInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
      false,
    );
  }

  @Put(':categoryId/time-window')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setTimeWindow(
    @Param() params: MenuCategoryParams,
    @Body() body: TimeWindowRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setTimeWindowInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
      { startsAt: body.startsAt, endsAt: body.endsAt },
    );
  }

  @Delete(':categoryId/time-window')
  @HttpCode(HttpStatus.NO_CONTENT)
  async clearTimeWindow(
    @Param() params: MenuCategoryParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setTimeWindowInMenu(
      { identityId: signedInStaff.identityId, actionName },
      params.menuId,
      params.categoryId,
      null,
    );
  }
}
