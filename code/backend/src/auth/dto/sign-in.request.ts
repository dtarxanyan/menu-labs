import type { SignInRequestBody } from '@menu-labs/shared/api';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { normalizedEmail } from './email.field';
import { maximumPasswordLength } from './password.fields';

/** `POST /api/auth/sign-in` (SPEC-0001, FR7). */
export class SignInRequest implements SignInRequestBody {
  @Transform(normalizedEmail)
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  // No lower limit: a short password is a wrong password, answered as one (FR8).
  @IsNotEmpty()
  @IsString()
  @MaxLength(maximumPasswordLength)
  password!: string;

  /** The address of the restaurant asking, as the SSO endpoint carried it (ADR-0019). */
  @IsOptional()
  @IsString()
  restaurant?: string;
}
