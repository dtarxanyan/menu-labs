import type { CreatedRecordData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The new category's or dish's id. */
export class CreatedRecordResponse extends SuccessResponse<CreatedRecordData> {}
