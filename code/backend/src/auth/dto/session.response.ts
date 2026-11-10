import { SuccessResponse } from '../../common/dto/success-response';

/** Who is signed in, and at which restaurant (SPEC-0001, FR14). */
export class SessionResponse extends SuccessResponse<{
  email: string;
  restaurant: { name: string };
}> {}
