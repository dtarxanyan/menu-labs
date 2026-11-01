import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { PasswordFields } from './password.fields';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** `POST /api/auth/sign-up` (SPEC-0001, FR1, FR2). */
export class SignUpRequest extends PasswordFields {
  @Transform(trimmed)
  @IsNotEmpty()
  @IsString()
  @MaxLength(120)
  restaurantName!: string;

  // Emails are compared in lower case (SPEC-0001, FR3).
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
