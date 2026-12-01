import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Query,
  Redirect,
} from '@nestjs/common';
import { RequestCookie } from '../../common/request-cookie.decorator';
import { RequestHost } from '../../common/request-host.decorator';
import { ResponseCookies } from '../../common/response-cookies.decorator';
import { GuestCookie, guestSecretCookieName } from '../guest-cookie';
import { ScanService } from '../scan.service';
import { CurrentSpotResponse } from './dto/current-spot.response';
import { ScanQuery } from './dto/scan.query';

/** A table's QR code, and the guest's current table — for guests, with no sign-in. */
@Controller('public/spots')
export class PublicSpotController {
  constructor(
    private readonly scanService: ScanService,
    private readonly guestCookie: GuestCookie,
  ) {}

  /**
   * A whole-page jump from the guest page's `?table=`: it changes data on a `GET`, as a
   * QR code is a link (nest-dev.md, Controllers), and answers with where to go next.
   */
  @Get('scan')
  @Redirect(undefined, HttpStatus.FOUND)
  async scan(
    @Query() scanQuery: ScanQuery,
    @RequestCookie(guestSecretCookieName) guestSecret: string | undefined,
    @RequestHost() requestHost: string,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<{ url: string }> {
    const scanned = await this.scanService.scan({
      code: scanQuery.table,
      guestSecret,
      requestHost,
    });
    if (scanned.newGuest) {
      this.guestCookie.setGuestSecret(
        responseCookies,
        scanned.newGuest.secret,
        scanned.newGuest.partnerDomain,
      );
    }
    return { url: scanned.redirectUrl };
  }

  @Get('current')
  @HttpCode(HttpStatus.OK)
  async current(
    @RequestCookie(guestSecretCookieName) guestSecret: string | undefined,
  ): Promise<CurrentSpotResponse> {
    return new CurrentSpotResponse({
      spot: await this.scanService.currentSpot(guestSecret),
    });
  }
}
