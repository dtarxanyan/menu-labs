import type { IncomingMessage } from 'node:http';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/**
 * Who is signed in at the restaurant in scope, as the guard found them (ADR-0017). Only
 * the identity and its SSO session: what they may do comes as permissions, never role
 * names (nest-dev.md, Permission / Role System).
 */
export type SignedInStaff = { identityId: string; signInId: string };

const signedInStaffKey = Symbol('signedInStaff');

type RequestWithSignedInStaff = IncomingMessage & {
  [signedInStaffKey]?: SignedInStaff;
};

/** Kept on the request by `SignedInGuard`, for `@SignedInStaff()`. */
export function rememberSignedInStaff(
  request: IncomingMessage,
  signedInStaff: SignedInStaff,
): void {
  (request as RequestWithSignedInStaff)[signedInStaffKey] = signedInStaff;
}

/** The person signed in at this restaurant — on a closed endpoint only. */
export const SignedInStaff = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SignedInStaff => {
    const signedInStaff = context
      .switchToHttp()
      .getRequest<RequestWithSignedInStaff>()[signedInStaffKey];
    if (!signedInStaff) {
      // Only a public endpoint runs without the guard finding someone; it must not ask.
      throw new Error('Nobody is signed in: the endpoint is public');
    }
    return signedInStaff;
  },
);
