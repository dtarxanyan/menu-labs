import type { DeletedDishesData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The deleted dishes, to bring one back (SPEC-0002, FR24). */
export class DeletedDishesResponse extends SuccessResponse<DeletedDishesData> {}
