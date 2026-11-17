import type { GuestMenuData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** One menu as a guest sees it now (SPEC-0002, FR14, FR15). */
export class GuestMenuResponse extends SuccessResponse<GuestMenuData> {}
