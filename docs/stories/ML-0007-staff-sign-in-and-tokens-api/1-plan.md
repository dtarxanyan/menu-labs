# Plan: ML-0007 Staff sign-in and tokens in the API

> **Draft — planning paused on 2026-11-07.** The developer is changing sign-in to a
> partner-level SSO (`/architecture`, revising ADR-0017). Resume planning after the ADR
> and SPEC-0001 are updated and this story is synced. The answers below were given
> before the change; check each against the new design before reusing it.

## Decisions taken so far

1. **Finding the person's restaurant at sign-in.** `restaurant_staff` becomes visible to
   its whole partner when no restaurant is in scope, and narrows to one restaurant when one
   is — like `restaurants`. Partner isolation stays. No database function: logic lives in
   the application (recorded in `nest-dev.md`, Data Access, 2026-11-07).
2. **Tokens:** two tables.
   - `sign_ins`: `identity_id`, `revoked_at`.
   - `tokens`: `sign_in_id`, `kind` (enum `access` / `refresh`), `token_hash` (unique),
     `expires_at`, `replaced_at`.
   A token is 32 random bytes in base64url, stored as SHA-256. Both tables are
   platform-level and used by `auth` only.
3. **Cookies:**
   - names `accessToken` and `refreshToken`;
   - `HttpOnly`, `SameSite=Lax`, host-only, `Path=/api`, `Max-Age` equal to the token's
     lifetime;
   - `Secure` from a `SECURE_COOKIES` setting;
   - read with `cookie-parser`, applied in `AppModule`.
4. **Settings**, all required: `ACCESS_TOKEN_LIFETIME_SECONDS=900`,
   `REFRESH_TOKEN_LIFETIME_SECONDS=2592000`, `SIGN_IN_FAILURE_LIMIT=5`,
   `SIGN_IN_BLOCK_SECONDS=900`, `SECURE_COOKIES=false` (true on AWS).
5. **Failed sign-ins:** the table `failed_sign_ins` (`email` unique in lower case,
   `failure_count`, `blocked_until`).
   - The block is checked first and answers 429 without checking the password.
   - An unknown email, a wrong password and no restaurant at this partner all count.
     Form errors (400) do not.
   - The limit sets the block and resets the count. A success deletes the row.
   - There is no time window. The count goes up atomically.
6. **Exchange:**
   - `ExchangeRequest { code }`;
   - the code is consumed with one `updateManyAndReturn`, matching the hash, unused,
     unexpired and the restaurant in scope;
   - any failure → 401 `invalidCode`, and a code for another restaurant is not consumed;
   - on success, a `sign_ins` row and two tokens in one transaction, the cookies, and
     204;
   - the API gets `UPDATE` on `one_time_codes`;
   - every code is independent — a new one does not cancel earlier ones.
   Re-signing in leaves the old sign-in orphaned, which is accepted.
7. **The signed-in person reaches the handler** through the request: the guard stores
   `SignedInStaff { identityId, staffId, role }`, and the handler gets it with
   `@SignedInStaff()`. `AsyncLocalStorage` is only for what must work unseen on every
   database query — the scope and the transaction.
8. **The same response time:** an unknown email still runs scrypt against a fixed
   throwaway hash, with a comment saying why. Passwords are checked with the stored
   parameters and `timingSafeEqual`.
9. **Error codes:**

   | Error class | Status and code |
   |---|---|
   | `WrongEmailOrPasswordError` | 401 `wrongEmailOrPassword` |
   | `TooManyAttemptsError` | 429 `tooManyAttempts` |
   | `InvalidCodeError` | 401 `invalidCode` |
   | `UnauthorizedError` | 401 `unauthorized` |
   | `ForbiddenError` (new, in common) | 403 `forbidden` |

10. **The guard and the session endpoint:**
    - the guard answers: public → pass; no cookie, or an invalid or expired access
      token → 401; a partner domain → 403; no staff account at this restaurant → 403;
      otherwise it stores `SignedInStaff`;
    - `GET /api/auth/session` returns `{ data: { email, restaurant: { name } } }`.
