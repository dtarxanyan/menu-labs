import type { CurrentSpotData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The guest's current table here, by its number alone (SPEC-0003, FR20; §12). */
export class CurrentSpotResponse extends SuccessResponse<CurrentSpotData> {}
