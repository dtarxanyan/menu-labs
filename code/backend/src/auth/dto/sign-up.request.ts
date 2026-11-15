import type { SignUpRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NameCharacters } from '../../common/name-characters.decorator';
import { trimmed } from '../../common/trimmed';
import { normalizedEmail } from './email.field';
import { PasswordFields } from './password.fields';

/** `POST /api/auth/sign-up` (SPEC-0001, FR1, FR2). */
export class SignUpRequest extends PasswordFields implements SignUpRequestBody {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  @NameCharacters()
  restaurantName!: string;

  @Transform(normalizedEmail)
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
