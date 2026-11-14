import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { SignedInStaff } from '../auth/signed-in-staff.decorator';
import { AllowedActionsResponse } from './dto/allowed-actions.response';
import { RbacService } from './rbac.service';

@Controller('rbac')
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  /** What the person may do here, so a page shows only the tools they can use (FR19). */
  @Get('allowed-actions')
  @HttpCode(HttpStatus.OK)
  async allowedActions(
    @SignedInStaff() signedInStaff: SignedInStaff,
  ): Promise<AllowedActionsResponse> {
    return new AllowedActionsResponse({
      actions: await this.rbacService.findAllowedActions(
        signedInStaff.identityId,
      ),
    });
  }
}
