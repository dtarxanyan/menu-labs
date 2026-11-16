import type { MenuTextsData } from '@menu-labs/shared/api';
import { SuccessResponse } from '../../../common/dto/success-response';

/** Every language filled in of one menu, for its edit form (SPEC-0002, FR8). */
export class MenuTextsResponse extends SuccessResponse<MenuTextsData> {}
