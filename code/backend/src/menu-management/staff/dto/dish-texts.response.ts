import type { DishTextsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** Every language filled in of one dish, for its edit form (SPEC-0002, FR8). */
export class DishTextsResponse extends SuccessResponse<DishTextsData> {}
