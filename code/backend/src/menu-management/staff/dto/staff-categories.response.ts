import type { StaffCategoriesData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** Every category not deleted, with the menus it stands in (SPEC-0002, FR25). */
export class StaffCategoriesResponse extends SuccessResponse<StaffCategoriesData> {}
