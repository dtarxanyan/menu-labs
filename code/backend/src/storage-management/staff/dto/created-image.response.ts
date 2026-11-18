import type { CreatedImageData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The new image's id and the address its file is uploaded to (ADR-0024). */
export class CreatedImageResponse extends SuccessResponse<CreatedImageData> {}
