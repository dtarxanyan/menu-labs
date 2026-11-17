import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { queryBoolean } from '../../../common/query-boolean';

/** `GET /api/staff/categories?inMenu=false` — only the categories in no menu (FR25). */
export class StaffCategoriesQuery {
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  inMenu?: boolean;
}
