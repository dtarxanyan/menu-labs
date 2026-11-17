import type { DeletedCategoriesData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The deleted categories, to bring one back (SPEC-0002, FR24). */
export class DeletedCategoriesResponse extends SuccessResponse<DeletedCategoriesData> {}
