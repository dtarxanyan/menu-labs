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
import { IdParams } from '../../common/dto/id.params';
import { RequestLanguage } from '../../common/request-language.decorator';
import type { Language } from '../../generated/prisma/client';
import { SpotManagementService } from '../spot-management.service';
import { CreateSpotsRequest } from './dto/create-spots.request';
import { CreatedSpotsResponse } from './dto/created-spots.response';
import { MoveSpotRequest } from './dto/move-spot.request';
import { SetMenuRequest } from './dto/set-menu.request';
import { StaffSpotsResponse } from './dto/staff-spots.response';

/** A restaurant's tables, for its Owner and Admin (SPEC-0003; ADR-0028). */
@Controller('staff/spots')
export class StaffSpotController {
  constructor(private readonly spotManagementService: SpotManagementService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @RequestLanguage() language: Language | undefined,
  ): Promise<StaffSpotsResponse> {
    return new StaffSpotsResponse(
      await this.spotManagementService.list(language),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() body: CreateSpotsRequest,
  ): Promise<CreatedSpotsResponse> {
    return new CreatedSpotsResponse(
      await this.spotManagementService.createSpots(body),
    );
  }

  @Put(':id/menu')
  @HttpCode(HttpStatus.NO_CONTENT)
  async setMenu(
    @Param() params: IdParams,
    @Body() body: SetMenuRequest,
  ): Promise<void> {
    await this.spotManagementService.setSpotMenu(params.id, body.menuId);
  }

  @Delete(':id/menu')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMenu(@Param() params: IdParams): Promise<void> {
    await this.spotManagementService.setSpotMenu(params.id, null);
  }

  @Put(':id/area')
  @HttpCode(HttpStatus.NO_CONTENT)
  async move(
    @Param() params: IdParams,
    @Body() body: MoveSpotRequest,
  ): Promise<void> {
    await this.spotManagementService.moveSpot(params.id, {
      areaId: body.areaId,
      keepOwnMenu: body.keepOwnMenu,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param() params: IdParams): Promise<void> {
    await this.spotManagementService.deleteSpot(params.id);
  }
}
