import type { CategoryTextsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** Every language filled in of one category, for its edit form (SPEC-0002, FR8). */
export class CategoryTextsResponse extends SuccessResponse<CategoryTextsData> {}
