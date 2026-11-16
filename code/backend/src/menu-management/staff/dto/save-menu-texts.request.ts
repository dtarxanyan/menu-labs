import type { MenuTextsRequestBody } from '@menu-labs/shared/api';
import { MenuTextFields } from './menu-text.fields';

/** `PUT /api/staff/menus/:id/texts/:language`. */
export class SaveMenuTextsRequest
  extends MenuTextFields
  implements MenuTextsRequestBody {}
