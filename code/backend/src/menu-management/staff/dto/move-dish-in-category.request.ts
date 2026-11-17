import type { MoveDishInCategoryRequestBody } from '@menu-labs/shared/api';
import { IsInt, IsNotEmpty } from 'class-validator';

/** `PUT …/categories/:categoryId/dishes/:dishId/sort-order` — whole numbers only (FR23). */
export class MoveDishInCategoryRequest implements MoveDishInCategoryRequestBody {
  @IsNotEmpty()
  @IsInt()
  sortOrder!: number;
}
