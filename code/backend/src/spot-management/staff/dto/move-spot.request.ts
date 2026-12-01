import type { MoveSpotRequestBody } from '@menu-labs/shared/api';
import { IsBoolean, IsNotEmpty, IsUUID, ValidateIf } from 'class-validator';

/**
 * `PUT /api/staff/spots/:id/area` — the area, or null for "No area", always named; and
 * whether the table keeps its own menu (SPEC-0003, FR8).
 */
export class MoveSpotRequest implements MoveSpotRequestBody {
  // Null is "No area"; only a missing field is refused.
  @ValidateIf((request: MoveSpotRequest) => request.areaId !== null)
  @IsNotEmpty()
  @IsUUID('7')
  areaId!: string | null;

  @IsNotEmpty()
  @IsBoolean()
  keepOwnMenu!: boolean;
}
