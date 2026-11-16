import type { DeletedMenusData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The deleted menus, to bring one back (SPEC-0002, FR24). */
export class DeletedMenusResponse extends SuccessResponse<DeletedMenusData> {}
