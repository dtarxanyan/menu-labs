import type { CreatedRecordData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The new area's id. */
export class CreatedAreaResponse extends SuccessResponse<CreatedRecordData> {}
