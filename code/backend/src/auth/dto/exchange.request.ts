import { IsNotEmpty, IsString } from 'class-validator';

/** `POST /api/auth/exchange` (SPEC-0001, FR10). */
export class ExchangeRequest {
  @IsNotEmpty()
  @IsString()
  code!: string;
}
