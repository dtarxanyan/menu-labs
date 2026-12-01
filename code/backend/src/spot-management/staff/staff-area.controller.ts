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
import { IdParams } from '../../common/dto/id.params';
import { SpotManagementService } from '../spot-management.service';
import { CreateAreaRequest } from './dto/create-area.request';
import { CreatedAreaResponse } from './dto/created-area.response';
import { MoveAreaSpotsRequest } from './dto/move-area-spots.request';
import { RenameAreaRequest } from './dto/rename-area.request';
import { SetMenuRequest } from './dto/set-menu.request';

/**
 * A restaurant's areas, for its Owner and Admin (SPEC-0003; ADR-0028). They are read
 * with their tables, on `GET /api/staff/spots`.
 */
@Controller('staff/areas')
export class StaffAreaController {
  constructor(private readonly spotManagementService: SpotManagementService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: CreateAreaRequest): Promise<CreatedAreaResponse> {
    return new CreatedAreaResponse(
      await this.spotManagementService.createArea(body),
    );
  }

  @Put(':id/name')
  @HttpCode(HttpStatus.NO_CONTENT)
  async rename(
    @Param() params: IdParams,
    @Body() body: RenameAreaRequest,
  ): Promise<void> {
    await this.spotManagementService.renameArea(params.id, body.name);
  }

  @Put(':id/menu')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setMenu(
    @Param() params: IdParams,
    @Body() body: SetMenuRequest,
  ): Promise<void> {
    await this.spotManagementService.setAreaMenu(params.id, body.menuId);
  }

  @Delete(':id/menu')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMenu(@Param() params: IdParams): Promise<void> {
    await this.spotManagementService.setAreaMenu(params.id, null);
  }

  // Deleting an area with tables is two calls: this one, then `DELETE` (ML-0027 planning).
  @Post(':id/move-spots')
  @HttpCode(HttpStatus.NO_CONTENT)
  async moveSpots(
    @Param() params: IdParams,
    @Body() body: MoveAreaSpotsRequest,
  ): Promise<void> {
    await this.spotManagementService.moveAreaSpots(params.id, {
      areaId: body.areaId,
      keepOwnMenus: body.keepOwnMenus,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: IdParams): Promise<void> {
    await this.spotManagementService.deleteArea(params.id);
  }
}
