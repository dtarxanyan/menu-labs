import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { RequestHost } from '../common/request-host.decorator';
import { ResponseCookies } from '../common/response-cookies.decorator';
import { AuthService } from './auth.service';
import { SignInRequest } from './dto/sign-in.request';
import { SignInResponse } from './dto/sign-in.response';
import { SignUpRequest } from './dto/sign-up.request';
import { SignUpResponse } from './dto/sign-up.response';
import { SessionCookies } from './session-cookies';

/** One controller for all of sign-in, by the developer's choice (nest-dev.md, Controllers). */
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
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
}
