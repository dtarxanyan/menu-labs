import type { StaffMenusData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The staff's home page, everything not deleted (SPEC-0002, FR20). */
export class StaffMenusResponse extends SuccessResponse<StaffMenusData> {}
