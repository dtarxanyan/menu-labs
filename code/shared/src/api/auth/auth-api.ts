import type { SendToApi } from '@menu-labs/shared/api/client';
import type {
  ExchangeRequestBody,
  RedirectData,
  SessionData,
  SignInAddressData,
  SignInRequestBody,
  SignUpRequestBody,
} from '@menu-labs/shared/api/auth/auth-types';

/** The `auth` module's endpoints (SPEC-0001 §9), one function each. */
export function authApi(send: SendToApi) {
  return {
    signUp: (requestBody: SignUpRequestBody) =>
      send<RedirectData>('POST', '/auth/sign-up', requestBody),
    signIn: (requestBody: SignInRequestBody) =>
      send<RedirectData>('POST', '/auth/sign-in', requestBody),
    exchange: (requestBody: ExchangeRequestBody) =>
      send<undefined>('POST', '/auth/exchange', requestBody),
    getSession: () => send<SessionData>('GET', '/auth/session'),
    signOut: () => send<undefined>('POST', '/auth/sign-out'),
    getSignInAddress: () =>
      send<SignInAddressData>('GET', '/auth/sign-in-address'),
  };
}
