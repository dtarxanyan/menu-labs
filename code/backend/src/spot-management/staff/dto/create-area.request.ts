import type { CreateAreaRequestBody } from '@menu-labs/shared/api';
import { IsOptional, IsUUID } from 'class-validator';
import { AreaNameField } from './area-name.field';

/** `POST /api/staff/areas` — its name, and the menu its tables open (SPEC-0003, FR2). */
export class CreateAreaRequest
  extends AreaNameField
  implements CreateAreaRequestBody
{
  @IsOptional()
  @IsUUID('7')
  menuId?: string;
}
