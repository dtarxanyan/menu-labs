import type { MoveAreaSpotsRequestBody } from '@menu-labs/shared/api';
import { IsBoolean, IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

/**
 * `POST /api/staff/areas/:id/move-spots` — where every table of the area goes, or null
 * for "No area"; whether they keep their own menus (SPEC-0003, FR3).
 */
export class MoveAreaSpotsRequest implements MoveAreaSpotsRequestBody {
  // Null is "No area"; only a missing field is refused.
  @ValidateIf((request: MoveAreaSpotsRequest) => request.areaId !== null)
  @IsNotEmpty()
  @IsUUID('7')
  areaId!: string | null;

  @IsNotEmpty()
  @IsBoolean()
  keepOwnMenus!: boolean;
}
