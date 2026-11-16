import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { RequestLanguage } from '../../common/request-language.decorator';
import type { Language } from '../../generated/prisma/client';
import { MenuManagementService } from '../menu-management.service';
import { GuestMenusResponse } from './dto/guest-menus.response';

/** A restaurant's menus, for a guest with no sign-in (ADR-0028). */
@Controller('public/menus')
export class PublicMenuController {
  constructor(private readonly menuManagementService: MenuManagementService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @RequestLanguage() language: Language | undefined,
  ): Promise<GuestMenusResponse> {
    return new GuestMenusResponse(
      await this.menuManagementService.listForGuests(language),
    );
  }
}
