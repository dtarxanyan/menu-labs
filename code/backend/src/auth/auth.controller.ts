import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Redirect,
} from '@nestjs/common';
import { RequestCookie } from '../common/request-cookie.decorator';
import { RequestHost } from '../common/request-host.decorator';
import { ResponseCookies } from '../common/response-cookies.decorator';
import { AuthService } from './auth.service';
import { ExchangeRequest } from './dto/exchange.request';
import { SessionResponse } from './dto/session.response';
import { SignInAddressResponse } from './dto/sign-in-address.response';
import { SignInRequest } from './dto/sign-in.request';
import { SignInResponse } from './dto/sign-in.response';
import { SignUpRequest } from './dto/sign-up.request';
import { SignUpResponse } from './dto/sign-up.response';
import { SsoQuery } from './dto/sso.query';
import { SessionCookies, ssoTokenCookieName } from './session-cookies';
import { SessionService } from './session.service';
import { SignedInStaff } from './signed-in-staff.decorator';

/** One controller for all of sign-in, by the developer's choice (nest-dev.md, Controllers). */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
    private readonly sessionCookies: SessionCookies,
  ) {}

  @Post('sign-up')
  @HttpCode(HttpStatus.CREATED)
  async signUp(
    @Body() signUpRequest: SignUpRequest,
    @RequestHost() partnerHost: string,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<SignUpResponse> {
    const { redirectUrl, ssoToken } = await this.authService.signUp(
      signUpRequest,
      partnerHost,
    );
    this.sessionCookies.setSsoToken(responseCookies, ssoToken);
    return new SignUpResponse({ redirectUrl });
  }

  @Post('sign-in')
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Body() signInRequest: SignInRequest,
    @RequestHost() partnerHost: string,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<SignInResponse> {
    const { redirectUrl, ssoToken } = await this.authService.signIn(
      signInRequest,
      partnerHost,
    );
    this.sessionCookies.setSsoToken(responseCookies, ssoToken);
    return new SignInResponse({ redirectUrl });
  }

  /** A whole-page jump, not a call from a page: it answers with where to go next. */
  @Get('sso')
  @Redirect(undefined, HttpStatus.FOUND)
  async sso(
    @Query() ssoQuery: SsoQuery,
    @RequestCookie(ssoTokenCookieName) ssoToken: string | undefined,
    @RequestHost() partnerHost: string,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<{ url: string }> {
    const answer = await this.authService.sso(
      ssoToken,
      ssoQuery.restaurant,
      partnerHost,
    );
    if (answer.ssoToken) {
      // Set again with a fresh lifetime, because the session slid (ADR-0019).
      this.sessionCookies.setSsoToken(responseCookies, answer.ssoToken);
    }
    return { url: answer.url };
  }

  @Post('exchange')
  @HttpCode(HttpStatus.NO_CONTENT)
  async exchange(
    @Body() exchangeRequest: ExchangeRequest,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<void> {
    const restaurantTokens = await this.sessionService.exchange(
      exchangeRequest.code,
    );
    this.sessionCookies.setRestaurantTokens(responseCookies, restaurantTokens);
  }

  @Post('sign-out')
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @SignedInStaff() signedInStaff: SignedInStaff,
    @ResponseCookies() responseCookies: ResponseCookies,
  ): Promise<void> {
    await this.sessionService.signOut(signedInStaff);
    this.sessionCookies.clearRestaurantTokens(responseCookies);
  }

  @Get('sign-in-address')
  @HttpCode(HttpStatus.OK)
  async signInAddress(
    @RequestHost() restaurantHost: string,
  ): Promise<SignInAddressResponse> {
    return new SignInAddressResponse(
      await this.authService.findSignInAddress(restaurantHost),
    );
  }

  @Get('session')
  @HttpCode(HttpStatus.OK)
  async session(
    @SignedInStaff() signedInStaff: SignedInStaff,
  ): Promise<SessionResponse> {
    return new SessionResponse(
      await this.sessionService.findSession(signedInStaff),
    );
  }
}
