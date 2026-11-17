import type { MoveCategoryInMenuRequestBody } from '@menu-labs/shared/api';
import { IsInt, IsNotEmpty } from 'class-validator';

/** `PUT …/menus/:menuId/categories/:categoryId/sort-order` — whole numbers only (FR23). */
export class MoveCategoryInMenuRequest implements MoveCategoryInMenuRequestBody {
  @IsNotEmpty()
  @IsInt()
  sortOrder!: number;
}
