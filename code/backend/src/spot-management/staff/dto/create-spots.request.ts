import type { CreateSpotsRequestBody } from '@menu-labs/shared/api';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

// One to a hundred tables at a time (SPEC-0003, FR6).
const fewestSpots = 1;
const mostSpots = 100;

/** `POST /api/staff/spots` — how many, and their area and menu (SPEC-0003, FR6). */
export class CreateSpotsRequest implements CreateSpotsRequestBody {
  @IsNotEmpty()
  @IsInt()
  @Min(fewestSpots)
  @Max(mostSpots)
  quantity!: number;

  @IsOptional()
  @IsUUID('7')
  areaId?: string;

  @IsOptional()
  @IsUUID('7')
  menuId?: string;
}
