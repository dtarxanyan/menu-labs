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
import { CategoryManagementService } from '../category-management.service';
import { CategoryTextsParams } from './dto/category-texts.params';
import { CategoryTextsResponse } from './dto/category-texts.response';
import { CreateCategoryRequest } from './dto/create-category.request';
import { AttachImageRequest } from './dto/attach-image.request';
import { CreatedRecordResponse } from './dto/created-record.response';
import { DeletedCategoriesResponse } from './dto/deleted-categories.response';
import { SaveCategoryTextsRequest } from './dto/save-category-texts.request';
import { StaffCategoriesQuery } from './dto/staff-categories.query';
import { StaffCategoriesResponse } from './dto/staff-categories.response';
import { TimeWindowRequest } from './dto/time-window.request';

/** A restaurant's categories, for its signed-in staff (ADR-0028). */
@Controller('staff/categories')
export class StaffCategoryController {
  constructor(
    private readonly categoryManagementService: CategoryManagementService,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @Query() query: StaffCategoriesQuery,
    @RequestLanguage() language: Language | undefined,
  ): Promise<StaffCategoriesResponse> {
    return new StaffCategoriesResponse(
      await this.categoryManagementService.list(language, {
        inMenu: query.inMenu,
      }),
    );
  }

  @Get('deleted')
  @HttpCode(HttpStatus.OK)
  async listDeleted(
    @RequestLanguage() language: Language | undefined,
  ): Promise<DeletedCategoriesResponse> {
    return new DeletedCategoriesResponse(
      await this.categoryManagementService.listDeleted(language),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: CreateCategoryRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<CreatedRecordResponse> {
    return new CreatedRecordResponse(
      await this.categoryManagementService.create(
        { identityId: signedInStaff.identityId, actionName },
        body,
      ),
    );
  }

  @Get(':id/texts')
  @HttpCode(HttpStatus.OK)
  async findTexts(@Param() params: IdParams): Promise<CategoryTextsResponse> {
    return new CategoryTextsResponse({
      texts: await this.categoryManagementService.findTexts(params.id),
    });
  }

  @Put(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async saveTexts(
    @Param() params: CategoryTextsParams,
    @Body() body: SaveCategoryTextsRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.saveTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
      body,
    );
  }

  @Delete(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTexts(
    @Param() params: CategoryTextsParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.removeTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
    );
  }

  @Post(':id/show')
  @HttpCode(HttpStatus.NO_CONTENT)
  async show(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setShown(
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
    await this.categoryManagementService.setShown(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      false,
    );
  }

  @Put(':id/time-window')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setTimeWindow(
    @Param() params: IdParams,
    @Body() body: TimeWindowRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setTimeWindow(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      { startsAt: body.startsAt, endsAt: body.endsAt },
    );
  }

  @Delete(':id/time-window')
  @HttpCode(HttpStatus.NO_CONTENT)
  async clearTimeWindow(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.categoryManagementService.setTimeWindow(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      null,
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
    await this.categoryManagementService.setImage(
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
    await this.categoryManagementService.delete(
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
    await this.categoryManagementService.restore(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
    );
  }
}
