import { IsUUID } from 'class-validator';

/** `/api/staff/menus/:menuId/categories/:categoryId` — a category's place in a menu. */
export class MenuCategoryParams {
  @IsUUID('7')
  menuId!: string;

  @IsUUID('7')
  categoryId!: string;
}
