import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { RequestHost } from '../common/request-host.decorator';
import { PageLinksResponse } from './dto/page-links.response';
import { PagesService } from './pages.service';

@Controller('pages')
export class PagesController {
  constructor(private readonly pagesService: PagesService) {}

  @Get('links')
  @HttpCode(HttpStatus.OK)
  async links(@RequestHost() requestHost: string): Promise<PageLinksResponse> {
    return new PageLinksResponse(
      await this.pagesService.findLinks(requestHost),
    );
  }
}
