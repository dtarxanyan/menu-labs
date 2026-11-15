import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AllowedActionsResponse } from './dto/allowed-actions.response';
import { SignedInStaff } from './signed-in-staff.decorator';

// Named `RbacController`, path `rbac`, in `auth` since ML-0023: it puts together the
// restaurant's company, the person's roles and the gate (ADR-0027); its path and its
// action name `rbac.allowedActions` stay as they were.
@Controller('rbac')
export class RbacController {
  constructor(private readonly authService: AuthService) {}

  /** What the person may do here, so a page shows only the tools they can use (FR19). */
  @Get('allowed-actions')
  @HttpCode(HttpStatus.OK)
  async allowedActions(
    @SignedInStaff() signedInStaff: SignedInStaff,
  ): Promise<AllowedActionsResponse> {
    return new AllowedActionsResponse({
      actions: await this.authService.findAllowedActions(
        signedInStaff.identityId,
      ),
    });
  }
}
