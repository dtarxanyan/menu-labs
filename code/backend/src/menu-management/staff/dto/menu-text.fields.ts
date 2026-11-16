import type { MenuTextsRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { NameCharacters } from '../../../common/name-characters.decorator';
import { trimmed } from '../../../common/trimmed';

/** A menu's name and description in one language (SPEC-0002, FR7). */
export class MenuTextFields implements MenuTextsRequestBody {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  @NameCharacters()
  name!: string;

  // Trimmed, so a description of only spaces is stored as none.
  @Transform(trimmed)
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
