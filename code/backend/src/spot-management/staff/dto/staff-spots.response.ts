import type { StaffSpotsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The areas with their tables, and the tables with no area (SPEC-0003, FR12). */
export class StaffSpotsResponse extends SuccessResponse<StaffSpotsData> {}
