import { IsUUID } from 'class-validator';

/** `/api/staff/categories/:categoryId/dishes/:dishId` — a dish's place in a category. */
export class CategoryDishParams {
  @IsUUID('7')
  categoryId!: string;

  @IsUUID('7')
  dishId!: string;
}
