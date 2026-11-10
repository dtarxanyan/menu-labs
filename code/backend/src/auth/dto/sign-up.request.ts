import type { SignUpRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normalizedEmail } from './email.field';
import { PasswordFields } from './password.fields';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** `POST /api/auth/sign-up` (SPEC-0001, FR1, FR2). */
export class SignUpRequest extends PasswordFields implements SignUpRequestBody {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  restaurantName!: string;

  @Transform(normalizedEmail)
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
