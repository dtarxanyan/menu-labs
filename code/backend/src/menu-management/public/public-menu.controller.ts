import { Controller, Get, HttpCode, HttpStatus, Query } from '@nestjs/common';
import { RequestLanguage } from '../../common/request-language.decorator';
import type { Language } from '../../generated/prisma/client';
import { MenuManagementService } from '../menu-management.service';
import { GuestMenuResponse } from './dto/guest-menu.response';
import { GuestMenusQuery } from './dto/guest-menus.query';
import { GuestMenusResponse } from './dto/guest-menus.response';

/** A restaurant's menus, for a guest with no sign-in (ADR-0028). */
@Controller('public/menus')
export class PublicMenuController {
  constructor(private readonly menuManagementService: MenuManagementService) {}

  // One menu is read on the list's path, by `?slug=`: no extra word in a path (ML-0016
  // planning).
  @Get()
  @HttpCode(HttpStatus.OK)
  async list(
    @Query() query: GuestMenusQuery,
    @RequestLanguage() language: Language | undefined,
  ): Promise<GuestMenusResponse | GuestMenuResponse> {
    if (query.slug !== undefined) {
      return new GuestMenuResponse(
        await this.menuManagementService.findForGuests(query.slug, language),
      );
    }
    return new GuestMenusResponse(
      await this.menuManagementService.listForGuests(language),
    );
  }
}
