import type { StaffSpotCardsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The restaurant's name and language, and every live table with its link (SPEC-0003, §9). */
export class StaffSpotCardsResponse extends SuccessResponse<StaffSpotCardsData> {}
