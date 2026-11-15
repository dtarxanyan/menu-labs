import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { SignedInStaff } from '../auth/signed-in-staff.decorator';
import { CurrentAction } from '../rbac/current-action.decorator';
import { MenuManagementService } from './menu-management.service';

/** The restaurant of the address — the one in scope, so no id in the path. */
@Controller('restaurant')
export class RestaurantController {
  constructor(private readonly menuManagementService: MenuManagementService) {}

  @Post('publish')
  @HttpCode(HttpStatus.NO_CONTENT)
  async publish(
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.setRestaurantPublished(
      { identityId: signedInStaff.identityId, actionName },
      true,
    );
  }

  @Post('unpublish')
  @HttpCode(HttpStatus.NO_CONTENT)
  async unpublish(
    @SignedInStaff() signedInStaff: SignedInStaff,
    @CurrentAction() actionName: string,
  ): Promise<void> {
    await this.menuManagementService.setRestaurantPublished(
      { identityId: signedInStaff.identityId, actionName },
      false,
    );
  }
}
