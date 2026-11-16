import type { GuestMenusData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The guest's home page (SPEC-0002, FR13). */
export class GuestMenusResponse extends SuccessResponse<GuestMenusData> {}
