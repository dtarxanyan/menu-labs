import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Put,
} from '@nestjs/common';
import { SignedInStaff } from '../../auth/signed-in-staff.decorator';
import { CurrentAction } from '../../rbac/current-action.decorator';
import { DishManagementService } from '../dish-management.service';
import { CategoryDishParams } from './dto/category-dish.params';
import { MoveDishInCategoryRequest } from './dto/move-dish-in-category.request';

/**
 * A dish's place in a category — `dish_categories` — for the restaurant's signed-in staff
 * (SPEC-0002, FR9, FR22, FR23; ADR-0028).
 */
@Controller('staff/categories/:categoryId/dishes')
export class StaffCategoryDishController {
  constructor(private readonly dishManagementService: DishManagementService) {}

  @Put(':dishId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(
    @Param() params: CategoryDishParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.placeInCategory(
      { identityId: signedInStaff.identityId, actionName },
      params.categoryId,
      params.dishId,
    );
  }

  @Delete(':dishId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param() params: CategoryDishParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.takeOutOfCategory(
      { identityId: signedInStaff.identityId, actionName },
      params.categoryId,
      params.dishId,
    );
  }

  @Put(':dishId/sort-order')
  @HttpCode(HttpStatus.NO_CONTENT)
  async move(
    @Param() params: CategoryDishParams,
    @Body() body: MoveDishInCategoryRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.moveInCategory(
      { identityId: signedInStaff.identityId, actionName },
      params.categoryId,
      params.dishId,
      body.sortOrder,
    );
  }
}
