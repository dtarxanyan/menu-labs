import type { CreatedSpotsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The new tables, by number. */
export class CreatedSpotsResponse extends SuccessResponse<CreatedSpotsData> {}
