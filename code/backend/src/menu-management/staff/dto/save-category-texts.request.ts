import type { CategoryTextsRequestBody } from '@menu-labs/shared/api';
import { CategoryTextFields } from './category-text.fields';

/** `PUT /api/staff/categories/:id/texts/:language`. */
export class SaveCategoryTextsRequest
  extends CategoryTextFields
  implements CategoryTextsRequestBody {}
