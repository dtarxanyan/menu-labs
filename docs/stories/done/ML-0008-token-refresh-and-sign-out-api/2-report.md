---
story: ML-0008
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0008 Token refresh and sign-out in the API

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The grace setting | ✅ | ✅ |
| 2 | Repositories and the partner's address | ✅ | ✅ |
| 3 | Refresh in the guard | ✅ | ✅ |
| 4 | Sign-out and the sign-in address | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The grace setting
Notes:
- `REFRESH_REUSE_GRACE_SECONDS` required, a whole number above 0, in `configuration.ts`;
  `30` in `code/backend/.env` with why; described in `.claude/local-development.md`. The
  integration tests' environment takes it from the list in the code.
- `tests/unit/config/configuration.spec.ts`: missing or empty stops the API; not a whole
  number above 0 is refused.
- The rebuilt API starts with the local `.env`; with `REFRESH_REUSE_GRACE_SECONDS=0` it
  stops with "Invalid settings: … must be a whole number above 0".
- Unit 168, integration 198; lint and typecheck green.

### Step 2 — Repositories and the partner's address
Notes:
- `TokenRepository.findRefreshToken` (kind `refresh`, replaced or not) and
  `replaceToken` — one `updateMany` where not yet replaced, true only for the one that
  did it.
- `SignInRepository.revokeSignIn` and `revokeSignInsOfIdentity` — both leave an already
  revoked session as it is.
- `DomainRepository.listHostnamesOfPartner`; `DomainService.findPartnerAddress` — the
  one domain, or an error naming the count when there are none or several. ADR-0012,
  open questions: a partner's main domain, to decide before a second domain.
- Tests: `auth/auth-repositories.spec.ts` — a refresh token found, replaced or not, never
  an access token; replaced once only, also two at the same moment; one session revoked,
  the identity's other left; every session of an identity revoked, another person's
  left. `domain/partner-address.spec.ts` — one domain found; several or none refused.
  The unit test's domain repository stub has the new method.
- Unit 168, integration 205; lint and typecheck green.

### Step 3 — Refresh in the guard
Notes:
- `AuthService.refreshTokens(refreshToken)`: a refresh token of a live session; replaced
  longer than the window ago → the session revoked, null; otherwise, in one unit of work,
  `replaceToken` (only one racing request wins), a new access token, the session slid,
  and — for the winner only — a new refresh token. Returns `RefreshedSignIn`.
- `SignedInGuard`: no valid access token → `refresh()`: with a refresh cookie, either both
  cookies set (rotated) or the access cookie only (late), or both cleared and 401. Without
  a refresh cookie nothing is touched. Access is checked after, as before.
- `responseCookiesOf(response)` in `common`, used by `@ResponseCookies()` and the guard;
  `SessionCookies.setAccessToken`, `clearRestaurantTokens` — cleared with the same
  attributes they were set with.
- `nest-dev.md`, Controllers: the refresh as the second `GET` exception. ADR-0017: the
  guard refreshes; the 30-second window.
- Tests: `auth/refresh.spec.ts` — refresh on the same request, both cookies new, the old
  token replaced, the session slid, the new access token working (AC1); the refresh
  cookie alone; a late request — access cookie only, no new refresh row, session alive
  (AC7); three requests at once all 200, one rotation (AC7); a token replaced more than 30
  seconds ago → 401, both cookies cleared, the session revoked, the other restaurant's
  token and the `ssoToken` dead (AC2); an ended or revoked session → 401, cleared, no new
  tokens (AC3); no cookies → 401 and no `Set-Cookie`. `unit/auth/signed-in.guard.spec.ts`
  — every branch.
- Unit 172, integration 213 (30 files); lint and typecheck green.

### Step 4 — Sign-out and the sign-in address
Notes:
- `AuthService.signOut` — every live session of the identity revoked;
  `findSignInAddress(restaurantHost)` — `RedirectAddresses.partnerSso` with the partner's
  domain from `DomainService.findPartnerAddress` and the request's own address.
- `AuthController`: `POST sign-out` (204, closed; clears both restaurant cookies),
  `GET sign-in-address` (200, `SignInAddressResponse`, public on a restaurant's address).
- Tests: `auth/sign-out-and-sign-in-address.spec.ts` — signing out on one of two devices
  kills both devices' access and refresh tokens and their `ssoToken`, clears this one's
  cookies, and leaves another person signed in (AC4); signing out with an expired access
  token refreshes first; 401 with no sign-in and on a partner domain; `sign-in-address` at
  `demo.menulabs.localhost` answers MenuLabs' SSO endpoint carrying it (AC5), 401 on a
  partner domain (AC6). The route walk passes with both routes (AC6).
- Unit 172, integration 218 (31 files); lint and typecheck green.

## Deviations
- **Review (2026-11-10) — 5 findings, all fixed** (developer: "fix all"):
  - Steps 3–4 — `AuthService` (622 lines) split: `SessionService` takes the session and a
    restaurant's tokens — `startSession`, `findLiveSessionOfSsoToken`, `slideSession`,
    `exchange`, `findSignedInStaff`, `refreshTokens`, `signOut`, `findSession`;
    `AuthService` keeps sign-up, sign-in, the SSO endpoint and the sign-in address. The
    controller and the guard use `SessionService` for those. Behaviour unchanged: every
    test passes as it was. Recorded in `nest-dev.md`, Services.
  - Docs: the `auth` module description (both services, the two endpoints, the guard's
    refresh), the `domain` description (`findPartnerAddress`,
    `listHostnamesOfPartner`), `api-contracts.md` (sign-out, sign-in-address),
    `overview.md` §6 (the guard refreshes).
- **Test (2026-11-10)** — no code changed. Every acceptance criterion mapped to a test;
  unit 172, integration 218, lint and typecheck green. Manual pass on the local API with
  the seeded owner clean: the sign-in address for Demo; an expired access token refreshed
  on the same request with both cookies; the old refresh token at once — 200, access
  cookie only; the same as if 31 seconds later — 401, both cookies cleared, the session's
  new access token dead; signing out on one of two devices — 204, cookies cleared, the
  other device's tokens dead; sign-out on the partner domain 401.
- **Docs audit (2026-11-10)** — the data model's `tokens.replaced_at` now names the
  30-second window. Nothing else stale; nothing left open. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on:" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
