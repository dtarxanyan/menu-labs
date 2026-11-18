import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SignedInStaff } from '../../auth/signed-in-staff.decorator';
import { IdParams } from '../../common/dto/id.params';
import { RequestLanguage } from '../../common/request-language.decorator';
import type { Language } from '../../generated/prisma/client';
import { CurrentAction } from '../../rbac/current-action.decorator';
import { DishManagementService } from '../dish-management.service';
import { CreateDishRequest } from './dto/create-dish.request';
import { AttachImageRequest } from './dto/attach-image.request';
import { CreatedRecordResponse } from './dto/created-record.response';
import { DeletedDishesResponse } from './dto/deleted-dishes.response';
import { DishPriceRequest } from './dto/dish-price.request';
import { DishTextsParams } from './dto/dish-texts.params';
import { DishTextsResponse } from './dto/dish-texts.response';
import { SaveDishTextsRequest } from './dto/save-dish-texts.request';
import { StaffDishesQuery } from './dto/staff-dishes.query';
import { StaffDishesResponse } from './dto/staff-dishes.response';

/** A restaurant's dishes, for its signed-in staff (ADR-0028). */
@Controller('staff/dishes')
export class StaffDishController {
  constructor(private readonly dishManagementService: DishManagementService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @Query() query: StaffDishesQuery,
    @RequestLanguage() language: Language | undefined,
  ): Promise<StaffDishesResponse> {
    return new StaffDishesResponse(
      await this.dishManagementService.list(language, {
        inCategory: query.inCategory,
      }),
    );
  }

  @Get('deleted')
  @HttpCode(HttpStatus.OK)
  async listDeleted(
    @RequestLanguage() language: Language | undefined,
  ): Promise<DeletedDishesResponse> {
    return new DeletedDishesResponse(
      await this.dishManagementService.listDeleted(language),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: CreateDishRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<CreatedRecordResponse> {
    return new CreatedRecordResponse(
      await this.dishManagementService.create(
        { identityId: signedInStaff.identityId, actionName },
        body,
      ),
    );
  }

  @Get(':id/texts')
  @HttpCode(HttpStatus.OK)
  async findTexts(@Param() params: IdParams): Promise<DishTextsResponse> {
    return new DishTextsResponse({
      texts: await this.dishManagementService.findTexts(params.id),
    });
  }

  @Put(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async saveTexts(
    @Param() params: DishTextsParams,
    @Body() body: SaveDishTextsRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.saveTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
      body,
    );
  }

  @Delete(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTexts(
    @Param() params: DishTextsParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.removeTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
    );
  }

  @Put(':id/price')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setPrice(
    @Param() params: IdParams,
    @Body() body: DishPriceRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.setPrice(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      body.price,
    );
  }

  @Post(':id/show')
  @HttpCode(HttpStatus.NO_CONTENT)
  async show(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.setShown(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      true,
    );
  }

  @Post(':id/hide')
  @HttpCode(HttpStatus.NO_CONTENT)
  async hide(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.setShown(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      false,
    );
  }

  @Put(':id/image')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setImage(
    @Param() params: IdParams,
    @Body() body: AttachImageRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.setImage(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      body.imageId,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.delete(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
    );
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.NO_CONTENT)
  async restore(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.dishManagementService.restore(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
    );
  }
}
