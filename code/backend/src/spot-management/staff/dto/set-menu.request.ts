import type { SetMenuRequestBody } from '@menu-labs/shared/api';
import { IsNotEmpty, IsUUID } from 'class-validator';

/** `PUT …/menu` of a table or an area — one of the restaurant's menus (SPEC-0003, FR2, FR7). */
export class SetMenuRequest implements SetMenuRequestBody {
  @IsNotEmpty()
  @IsUUID('7')
  menuId!: string;
}
