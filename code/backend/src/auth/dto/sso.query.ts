import { IsOptional, IsString } from 'class-validator';

/** `GET /api/auth/sso` (SPEC-0001, FR22). */
export class SsoQuery {
  /** The address of the restaurant asking, as its admin carried it (ADR-0019). */
  @IsOptional()
  @IsString()
  restaurant?: string;
}
