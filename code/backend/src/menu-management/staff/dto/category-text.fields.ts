import type { CategoryTextsRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { NameCharacters } from '../../../common/name-characters.decorator';
import { trimmed } from '../../../common/trimmed';

/**
 * A category's name and description in one language (SPEC-0002, FR7): the name may have
 * the signs a category or a dish needs, such as `%` in "Сок 100%".
 */
export class CategoryTextFields implements CategoryTextsRequestBody {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  @NameCharacters({ forCategoryOrDish: true })
  name!: string;

  // Trimmed, so a description of only spaces is stored as none.
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
