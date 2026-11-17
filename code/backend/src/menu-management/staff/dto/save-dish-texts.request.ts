import type { DishTextsRequestBody } from '@menu-labs/shared/api';
import { DishTextFields } from './dish-text.fields';

/** `PUT /api/staff/dishes/:id/texts/:language`. */
export class SaveDishTextsRequest
  extends DishTextFields
  implements DishTextsRequestBody {}
