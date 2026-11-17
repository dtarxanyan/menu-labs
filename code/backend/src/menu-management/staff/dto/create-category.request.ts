import type { CreateCategoryRequestBody } from '@menu-labs/shared/api';
import { IsOptional, IsUUID } from 'class-validator';
import { CategoryTextFields } from './category-text.fields';

/**
 * `POST /api/staff/categories` — its texts in the restaurant's language (SPEC-0002, FR8),
 * and the menu to put it in, if any.
 */
export class CreateCategoryRequest
  extends CategoryTextFields
  implements CreateCategoryRequestBody
{
  @IsOptional()
  @IsUUID('7')
  menuId?: string;
}
