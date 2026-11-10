import type { ExchangeRequestBody } from '@menu-labs/shared/api';
import { IsNotEmpty, IsString } from 'class-validator';

/** `POST /api/auth/exchange` (SPEC-0001, FR10). */
export class ExchangeRequest implements ExchangeRequestBody {
  @IsNotEmpty()
  @IsString()
  code!: string;
}
