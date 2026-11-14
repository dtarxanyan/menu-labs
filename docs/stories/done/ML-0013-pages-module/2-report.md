---
story: ML-0013
spec: SPEC-0001
started: 2026-11-14
last_updated: 2026-11-14
---

# Report: ML-0013 The pages module and its links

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
| 1 | The `pages` module builds every address | ✅ | ✅ |
| 2 | `GET /api/pages/links`, and `sign-in-address` removed | ✅ | ✅ |
| 3 | The SDK and the admin use the links | ✅ | ✅ |
| 4 | Docs | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The `pages` module builds every address
Notes: `src/pages/` with `PageAddresses` (a table of pages: app and path; base address
from the four settings; a trailing slash on a base is dropped) and `PagesModule`;
`AuthService` uses it; `RedirectAddresses` and its test deleted; integration tests import
`codeParameter` and `restaurantParameter` from `src/pages/page-addresses`. Settings: the
four base addresses in `configuration.ts` (new placeholder `{address}` for the API) and
`.env.example`; the two old ones gone. Tests: `tests/unit/pages/page-addresses.spec.ts`
(every page, parameters, a hostile value, AWS-shaped bases), the settings tests for each
base's placeholder (AC6). The sign-up, sign-in and SSO integration tests pass unchanged —
the addresses are the same (AC4, AC5).

### Step 2 — `GET /api/pages/links`, and `sign-in-address` removed
Notes: `PagesService.findLinks` (partner address from `DomainService.findPartnerAddress`;
the restaurant's address is the request's own, already resolved), `PagesController`,
`PageLinksResponse`, `PageLinksData` and its two parts in `@menu-labs/shared/api`. The
links are on the public list for both kinds of address. `GET /api/auth/sign-in-address`,
`AuthService.findSignInAddress`, `SignInAddressResponse` and `SignInAddressData` removed.
Tests: `tests/integration/pages/links.spec.ts` (AC1, AC2, the header-less GET, an unknown
address → 404); `sign-out-and-sign-in-address.spec.ts` renamed `sign-out.spec.ts`, its
sign-in-address cases replaced by one asserting 404 (AC3). Integration: 33 suites, 225
tests.

### Step 3 — The SDK and the admin use the links
Notes: `api.pages.getLinks()` (`src/api/pages/pages-api.ts`), `getSignInAddress` removed;
both apps' fake clients get `pages.getLinks`. The admin's `useAdminSession` goes to
`restaurant.signInUrl`; links with no `restaurant` block, or no answer, show the error.
Tests: SDK `pages-api.spec.ts`, the client's success case on `getLinks`; the admin's
home-screen tests answer the links, plus a case with no restaurant block (AC3).

### Step 4 — Docs
Notes: `modules/pages/README.md` and its index row; the `auth` description (no
sign-in-address, depends on `pages`, `domain` only to check a restaurant);
`api-contracts.md`; `local-development.md` (the four settings, and that the backend's
`API_ADDRESS_TEMPLATE` is not the frontends'); `infrastructure.md` (AWS values);
`nest-dev.md` Redirects (built, the table of pages, the mismatch decision, links for the
frontends); a note in ADR-0021.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Steps 1–4 were built in one run, without a stop for verification after each**
  (2026-11-14). The developer asked to implement every step, review, fix, test and finish
  the story while away, and to check it at the end against one checklist. Each step's
  `Verified` waits for that check.
- **Review (2026-11-14) — two findings, fixed:** the `AuthService` class comment still
  named "the sign-in address" (fixed: the addresses are the `pages` module's), and the
  links' route reached the application only because `auth` imports `PagesModule` (fixed:
  `AppModule` imports it too). Touches steps 1 and 2. Suites green after: unit 186
  backend, 55 partners, 40 admin, 19 shared; integration 225.

## Open issues
- **Test (2026-11-14) — acceptance criteria and their tests:**
  AC1 — `tests/integration/pages/links.spec.ts`, the partner's links;
  AC2 — the same file, the restaurant's links and the header-less `GET`;
  AC3 — `tests/integration/auth/sign-out.spec.ts` (404), and the admin's
  `tests/unit/home/home-screen.spec.tsx` (goes to `restaurant.signInUrl`; links with no
  restaurant block → error);
  AC4 — the SPEC-0001 AC16 cases in `sign-in.spec.ts` and `sso.spec.ts`, and
  `tests/unit/pages/page-addresses.spec.ts` (a hostile value stays a parameter);
  AC5 — the sign-up, sign-in and SSO integration tests, unchanged, and
  `page-addresses.spec.ts`;
  AC6 — `tests/unit/config/configuration.spec.ts`, each base address's placeholder.
- **Checklist done (2026-11-14):** the developer ran the manual pass — admin sign-in
  through MenuLabs, return without a password, sign-up — and confirmed every step.
  Claude ran the suites and the live API checks (links for both addresses, unknown
  address → 404, `sign-in-address` → 404, SSO redirect).
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
