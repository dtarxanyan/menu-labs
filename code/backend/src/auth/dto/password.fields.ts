import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { MatchesProperty } from '../../common/matches-property.decorator';

/** The longest password accepted, signing up or in (SPEC-0001, FR2). */
export const maximumPasswordLength = 128;

/**
 * A new password and its confirmation, for every request that sets one (SPEC-0001, FR2):
 * 8 to 128 characters of any kind, no other rule.
 */
export class PasswordFields {
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  @MaxLength(maximumPasswordLength)
  password!: string;

  @IsNotEmpty()
  @IsString()
  @MatchesProperty('password')
  passwordConfirmation!: string;
}
