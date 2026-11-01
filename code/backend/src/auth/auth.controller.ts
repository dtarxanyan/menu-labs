import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { RequestHost } from '../common/request-host.decorator';
import { AuthService } from './auth.service';
import { SignUpRequest } from './dto/sign-up.request';
import { SignUpResponse } from './dto/sign-up.response';

/** One controller for all of sign-in, by the developer's choice (nest-dev.md, Controllers). */
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('sign-up')
  @HttpCode(HttpStatus.CREATED)
  async signUp(
    @Body() signUpRequest: SignUpRequest,
    @RequestHost() partnerHost: string,
  ): Promise<SignUpResponse> {
    return new SignUpResponse(
      await this.authService.signUp(signUpRequest, partnerHost),
    );
  }
}
