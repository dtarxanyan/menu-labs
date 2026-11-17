import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { queryBoolean } from '../../../common/query-boolean';

/** `GET /api/staff/dishes?inCategory=false` — only the dishes in no category (FR25). */
export class StaffDishesQuery {
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  inCategory?: boolean;
}
