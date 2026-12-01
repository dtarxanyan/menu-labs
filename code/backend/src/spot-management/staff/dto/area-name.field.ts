import type { RenameAreaRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NameCharacters } from '../../../common/name-characters.decorator';
import { trimmed } from '../../../common/trimmed';

/** An area's name: one language, as typed, the rules of a menu's name (ML-0027 planning). */
export class AreaNameField implements RenameAreaRequestBody {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  @NameCharacters()
  name!: string;
}
