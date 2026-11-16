import type { CreatedMenuData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** The new menu and its slug (SPEC-0002, FR4). */
export class CreatedMenuResponse extends SuccessResponse<CreatedMenuData> {}
