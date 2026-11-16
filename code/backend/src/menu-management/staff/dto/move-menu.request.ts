import type { MoveMenuRequestBody } from '@menu-labs/shared/api';
import { IsInt, IsNotEmpty } from 'class-validator';

/** `PUT /api/staff/menus/:id/sort-order` — whole numbers only (SPEC-0002, FR23). */
export class MoveMenuRequest implements MoveMenuRequestBody {
  @IsNotEmpty()
  @IsInt()
  sortOrder!: number;
}
