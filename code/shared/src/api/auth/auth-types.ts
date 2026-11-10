// The `auth` module's endpoints (SPEC-0001 §9). The API's DTOs implement these and its
// answers carry them, so a field that drifts fails a build on either side (ADR-0021).

/** `POST /api/auth/sign-up`. */
export type SignUpRequestBody = {
  restaurantName: string;
  email: string;
  password: string;
  passwordConfirmation: string;
};

/** `POST /api/auth/sign-in`; `restaurant` is the address of the restaurant asking. */
export type SignInRequestBody = {
  email: string;
  password: string;
  restaurant?: string;
};

/** `POST /api/auth/exchange`. */
export type ExchangeRequestBody = {
  code: string;
};

/** Where the person goes next — after sign-up and sign-in. */
export type RedirectData = {
  redirectUrl: string;
};

/** `GET /api/auth/session` — who is signed in, and at which restaurant. */
export type SessionData = {
  email: string;
  restaurant: { name: string };
};

/** `GET /api/auth/sign-in-address` — where a restaurant's admin sends a person to sign in. */
export type SignInAddressData = {
  signInUrl: string;
};
