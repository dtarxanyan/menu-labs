import type { StaffDishesData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** Every dish not deleted, with the categories it stands in (SPEC-0002, FR25). */
export class StaffDishesResponse extends SuccessResponse<StaffDishesData> {}
