import type { BrowserSettings } from '@/settings/settings';
import { postToApi, type ApiResult } from './api-client';

const signUpPath = '/auth/sign-up';
const signInPath = '/auth/sign-in';

/** `POST /api/auth/sign-up` (SPEC-0001 §9). */
export type SignUpRequest = {
  restaurantName: string;
  email: string;
  password: string;
  passwordConfirmation: string;
};

/** `POST /api/auth/sign-in` (SPEC-0001 §9); `restaurant` is the address of the restaurant asking. */
export type SignInRequest = {
  email: string;
  password: string;
  restaurant?: string;
};

/** Where the person goes next: a restaurant's admin, carrying a one-time code. */
export type RedirectResponse = { redirectUrl: string };

export function signUp(
  settings: BrowserSettings,
  request: SignUpRequest,
): Promise<ApiResult<RedirectResponse>> {
  return postToApi<RedirectResponse>(settings, signUpPath, request);
}

export function signIn(
  settings: BrowserSettings,
  request: SignInRequest,
): Promise<ApiResult<RedirectResponse>> {
  return postToApi<RedirectResponse>(settings, signInPath, request);
}
