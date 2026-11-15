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
} from '@nestjs/common';
import { SignedInStaff } from '../auth/signed-in-staff.decorator';
import { IdParams } from '../common/dto/id.params';
import { CurrentAction } from '../rbac/current-action.decorator';
import { CreateMenuRequest } from './dto/create-menu.request';
import { CreatedMenuResponse } from './dto/created-menu.response';
import { MenuTextsParams } from './dto/menu-texts.params';
import { MenuTextsResponse } from './dto/menu-texts.response';
import { SaveMenuTextsRequest } from './dto/save-menu-texts.request';
import { MenuService } from './menu.service';

@Controller('menus')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: CreateMenuRequest,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<CreatedMenuResponse> {
    return new CreatedMenuResponse(
      await this.menuService.create(
        { identityId: signedInStaff.identityId, actionName },
        body,
      ),
    );
  }

  @Get(':id/texts')
  @HttpCode(HttpStatus.OK)
  async findTexts(@Param() params: IdParams): Promise<MenuTextsResponse> {
    return new MenuTextsResponse({
      texts: await this.menuService.findTexts(params.id),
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
    await this.menuService.saveTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
      body,
    );
  }

  @Delete(':id/texts/:language')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTexts(
    @Param() params: MenuTextsParams,
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuService.removeTexts(
      { identityId: signedInStaff.identityId, actionName },
      params.id,
      params.language,
    );
  }
}
