import type { StaffMenuData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** One menu as staff see it, with why a guest does not see each part (SPEC-0002, FR20). */
export class StaffMenuResponse extends SuccessResponse<StaffMenuData> {}
