import type { CreateMenuRequestBody } from '@menu-labs/shared/api';
import { MenuTextFields } from './menu-text.fields';

/** `POST /api/staff/menus` — its texts in the restaurant's language (SPEC-0002, FR8). */
export class CreateMenuRequest
  extends MenuTextFields
  implements CreateMenuRequestBody {}
