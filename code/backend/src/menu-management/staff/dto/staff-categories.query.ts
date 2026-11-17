import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

// A query string is text: `true` and `false` become booleans, anything else stays as it is
// and fails `@IsBoolean()`.
const booleanWords: Record<string, boolean> = { true: true, false: false };

/** `GET /api/staff/categories?inMenu=false` — only the categories in no menu (FR25). */
export class StaffCategoriesQuery {
  @IsOptional()
  @Transform(({ value }) => booleanWords[value as string] ?? value)
  @IsBoolean()
  inMenu?: boolean;
}
