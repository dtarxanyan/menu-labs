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
import { CreateMenuRequest } from './dto/create-menu.request';
import { CreatedMenuResponse } from './dto/created-menu.response';
import { DeletedMenusResponse } from './dto/deleted-menus.response';
import { MenuTextsParams } from './dto/menu-texts.params';
import { MoveMenuRequest } from './dto/move-menu.request';
import { MenuTextsResponse } from './dto/menu-texts.response';
import { SaveMenuTextsRequest } from './dto/save-menu-texts.request';
import { StaffMenuResponse } from './dto/staff-menu.response';
import { StaffMenusQuery } from './dto/staff-menus.query';
import { StaffMenusResponse } from './dto/staff-menus.response';
import { MenuManagementService } from '../menu-management.service';

/** A restaurant's menus, for its signed-in staff (ADR-0028). */
@Controller('staff/menus')
export class StaffMenuController {
  constructor(private readonly menuManagementService: MenuManagementService) {}

  // One menu is read on the list's path, by `?slug=`: no extra word in a path (ML-0016
  // planning).
  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @Query() query: StaffMenusQuery,
    @RequestLanguage() language: Language | undefined,
  ): Promise<StaffMenusResponse | StaffMenuResponse> {
    if (query.slug !== undefined) {
      return new StaffMenuResponse(
        await this.menuManagementService.findForStaff(query.slug, language),
      );
    }
    return new StaffMenusResponse(
      await this.menuManagementService.listForStaff(language),
    );
  }

  @Get('deleted')
  @HttpCode(HttpStatus.OK)
  async listDeleted(
    @RequestLanguage() language: Language | undefined,
  ): Promise<DeletedMenusResponse> {
    return new DeletedMenusResponse(
      await this.menuManagementService.listDeleted(language),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: CreateMenuRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<CreatedMenuResponse> {
    return new CreatedMenuResponse(
      await this.menuManagementService.create(
        { identityId: signedInStaff.identityId, actionName },
        body,
      ),
    );
  }

  @Get(':id/texts')
  @HttpCode(HttpStatus.OK)
  async findTexts(@Param() params: IdParams): Promise<MenuTextsResponse> {
    return new MenuTextsResponse({
      texts: await this.menuManagementService.findTexts(params.id),
    });
  }

  @Put(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async saveTexts(
    @Param() params: MenuTextsParams,
    @Body() body: SaveMenuTextsRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.saveTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
      body,
    );
  }

  @Put(':id/sort-order')
  @HttpCode(HttpStatus.NO_CONTENT)
  async move(
    @Param() params: IdParams,
    @Body() body: MoveMenuRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.move(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      body.sortOrder,
    );
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  async publish(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.setPublished(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      true,
    );
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unpublish(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.setPublished(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      false,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param() params: IdParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.delete(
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
    await this.menuManagementService.restore(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
    );
  }

  @Delete(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTexts(
    @Param() params: MenuTextsParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.removeTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
    );
  }
}
