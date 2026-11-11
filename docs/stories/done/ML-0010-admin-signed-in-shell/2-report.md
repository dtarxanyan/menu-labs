---
story: ML-0010
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-11
---

# Report: ML-0010 The admin, signed in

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
| 1 | The API SDK in `shared` | ✅ | ✅ |
| 2 | The API's DTOs on the shared types | ✅ | ✅ |
| 3 | `partners` on the SDK | ✅ | ✅ |
| 4 | The language picker in `shared` | ✅ | ✅ |
| 5 | Admin groundwork: Vite, styles, settings, client, errors | ✅ | ✅ |
| 6 | Admin translations and the language switcher | ✅ | ✅ |
| 7 | The home screen: code, session, sending to sign in | ✅ | ✅ |
| 8 | Sign out | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The API SDK in `shared`
Notes:
- `code/shared/src/api/`: `client.ts` (`createApiClient`, `ApiResult`,
  `apiAddressFromTemplate`, `pageHostPlaceholder`; a GET carries no body or content
  type; `credentials` is `include` with `sendCookies`, else `omit`; a 204 is a success
  with no data), `errors.ts` (`ApiErrorCode`, `FieldErrors`, `ApiErrorBody`),
  `auth/auth-types.ts`, `auth/auth-api.ts`, `index.ts`. Relative imports carry `.js`:
  `shared` is ESM under `nodenext`.
- `package.json` exports `./api` (source for bundlers, `dist` for types, as `.`).
  Vitest for `shared`: `vitest.config.mts` (jsdom, `tests/unit/`), `tsconfig.spec.json`,
  referenced from `tsconfig.json`; Nx infers `test`.
- Backend lint: `@typescript-eslint/no-restricted-imports` — `@menu-labs/shared/ui…`
  refused; `@menu-labs/shared/api…` refused except `import type`. Proved with a temporary
  file: a type import passed, a value import and a UI import failed; removed.
- Tests: `tests/unit/api/client.spec.ts` (10), `tests/unit/api/auth/auth-api.spec.ts` (6).
  Lint, typecheck and tests green on all 5 projects; `shared` builds.

### Step 2 — The API's DTOs on the shared types
Notes:
- `SignUpRequest`, `SignInRequest`, `ExchangeRequest` `implements` their body type; the
  four response classes are `SuccessResponse<RedirectData | SessionData |
  SignInAddressData>`; `ErrorResponse implements ApiErrorBody`; `ApiError` and the
  filter's codes take `ApiErrorCode`. Every import from the SDK is `import type`.
- Unit 181, integration 222 green; lint and typecheck green; `nx build backend` green and
  `main.js` holds no SDK code (`createApiClient` not in it).
- By hand: `SignInRequest.email` renamed → `TS2420 … incorrectly implements interface
  'SignInRequestBody'`; put back.

### Step 3 — `partners` on the SDK
Notes:
- `src/api/api-client-context.tsx` — `ApiClientProvider` gives `GetApiClient`, a function
  that makes the client on first use: the client needs `window.location.hostname`, and
  a client component is rendered on the server too; first use is always in the browser
  (a form being sent). `useApiClient()`. The layout wraps the page in it.
- The forms call `getApiClient().auth.signUp` / `.signIn`; `form-errors.ts` and
  `use-api-form-submit.ts` take `ApiResult` and `RedirectData` from the SDK.
  `src/api/api-client.ts`, `auth-api.ts` and their two tests removed — the SDK's tests
  cover them now.
- Tests: `tests/support/fake-api-client.tsx` (`createFakeApiClient`,
  `FakeApiClientProvider` through the app's own context); the form tests use it, with no
  other change; `tests/unit/api/api-client-context.spec.tsx` — the client built from the
  settings and the page's host, made once, refused outside the provider. 55 green.
- **The SDK's files now reach each other by package path** (developer's choice):
  `next build` failed with `Can't resolve './client.js'` — Turbopack does not map `.js`
  to `.ts` inside a package. `@menu-labs/shared/api/*` exported; Nx's module-boundaries
  rule off for `src/api/**` too.
- Lint, typecheck, tests, build green for `shared`, `backend`, `partners`; `main.js` holds
  no SDK code; `nx dev partners` serves `/signup` and `/login` (200).

### Step 4 — The language picker in `shared`
Notes:
- `code/shared/src/ui/language-select.tsx` — `LanguageSelect({ value, onValueChange,
  label, options })`, `LanguageOption = { value, name, flag }`; exported through a new
  `./ui/*` path (`@menu-labs/shared/ui/language-select`).
- `partners`' `language-switcher.tsx` builds the options (its languages, their names from
  its texts, its flags) and keeps writing the cookie and refreshing.
- `shared` tests got React: `@vitejs/plugin-react`, React Testing Library, user-event,
  jest-dom and `tests/support/vitest-setup.ts` (the same jsdom stubs as `partners`).
- Tests: `code/shared/tests/unit/ui/language-select.spec.tsx` (3). The flag is found as
  the `svg` without lucide's `lucide` class — a plain `svg` query also matches the
  chevron and check-mark icons, which are `aria-hidden` too. Proved: with the flag
  removed, 2 tests fail in `shared` and 2 in `partners`; put back, 19 and 55 green.
  Lint, typecheck, build green for both.

### Step 5 — Admin groundwork: Vite, styles, settings, client, errors
Notes:
- `vite.config.mts`: `base: '/admin/'`, `allowedHosts: ['.localhost']` (dev and preview),
  `@tailwindcss/vite`, the `@` alias, tests from `tests/unit/` with
  `tests/support/vitest-setup.ts`. `index.html`: `lang="hy"`, an empty title (set from
  the texts later), no `<base>`. `src/styles.css` imports the shared theme.
- `public/config.json` (committed); `src/settings/settings.ts` — `checkSettings`,
  `loadSettings` (`${BASE_URL}config.json`); `settings-context.tsx`;
  `src/api/api-client-context.tsx` — the client made at once (no server render here).
- `src/app/app.tsx` — `App` loads the settings, renders nothing before them, throws bad
  ones while rendering (for the error boundary, Step 6), then the providers and
  `<main>`. `main.tsx` renders it in `StrictMode`. The Nx starter and its test removed;
  `tsconfig.app.json` / `tsconfig.spec.json` get the `@` alias, the DOM lib and `tests/`.
- Tests: `settings/settings.spec.ts` (8), `api/api-client-context.spec.tsx` (2),
  `app/app.spec.tsx` (2). 12 green; lint, typecheck, build green — the build serves from
  `/admin/assets/…` with `config.json` beside `index.html`.
- By hand (curl, `nx serve admin`): `/admin/` with `Host: demo.menulabs.localhost:4400`
  → 200, `/admin/config.json` → the settings, another host → 403.
- `.claude/local-development.md` — the admin's settings and address, the open question
  narrowed; `docs/architecture/infrastructure.md` — the deploy writes `config.json`.

### Step 6 — Admin translations and the language switcher
Notes:
- `use-intl` 4.14.9 (the same as `partners`' next-intl) and `country-flag-icons` added.
- `src/language/languages.ts` — `partners`' rules copied, plus `languageFromCookies`
  (reads `document.cookie`) and `rememberLanguage`. `texts.ts` — every text by language,
  all in the bundle. `language-provider.tsx` — the language from the cookie on start,
  `IntlProvider`, `<html lang>` kept in step, and `chooseLanguage`, which remembers the
  choice and switches the texts at once (no server to render again).
  `language-switcher.tsx` — the shared `LanguageSelect` with the admin's flags.
- `src/app/error-boundary.tsx` (moved here from Step 5) — the root boundary, a class, with
  the translated error page; "Try again" mounts the app afresh, so it loads its settings
  again. `main.tsx`: `LanguageProvider` › `ErrorBoundary` › `App`; `App` shows the
  switcher top right once the settings are in.
- `intl/common/{hy,en,ru}.json` — copied from `partners`' approved texts: the switcher,
  the language names, the error page, "Something went wrong, try again".
- Tests: `language/languages.spec.ts`, `language/language-switcher.spec.tsx` (Armenian
  with no cookie; English chosen → switched at once, `lang="en"`, cookie written;
  Russian remembered; flags), `app/error-boundary.spec.tsx`; `app/app.spec.tsx` now uses
  the real boundary through `tests/support/render-in-admin.tsx`. 26 green; lint,
  typecheck, build green.

### Step 7 — The home screen: code, session, sending to sign in
Notes:
- `src/home/use-admin-session.ts` — `useAdminSession()`: with a `code` in the address,
  `exchange` once (a ref guards against StrictMode's second effect), then the code taken
  out with `history.replaceState` (other query kept); then `getSession`. A refused code,
  or a session answering 401 or 403 → `getSignInAddress` → `goToAddress`. No answer, a
  5xx, or no sign-in address → `failed`, with `tryAgain`.
- `src/home/home-screen.tsx` — "Loading…" while loading or leaving; signed in: the
  restaurant's name, "Signed in as {email}", "Sign out" (wired in Step 8); failed: the
  common error and "Try again". Sets `document.title`. `src/home/go-to-address.ts`.
  `main.tsx` renders `HomeScreen` inside `App`.
- `intl/home/{hy,en,ru}.json` — the title, "Loading…", "Signed in as {email}", "Sign
  out"; Armenian and Russian written by Claude, for the developer to check.
- Tests: `home/home-screen.spec.tsx` (9) in `StrictMode`, the client given through
  `tests/support/fake-api-client.tsx` — the code exchanged once and dropped (other query
  kept), the session shown, the title; 401 and 403 → SSO; a refused code → SSO, no
  session asked; "Loading…"; no answer → error, then "Try again" recovers; no sign-in
  address → error; an exchange with no answer → error, not SSO; Armenian. 35 green;
  lint, typecheck, build green.
- **Found by the developer by hand:** after sign-in the API sends the browser to
  `…:4400/admin?code=…`, with no slash, and Vite served only `/admin/` ("did you mean
  /admin/admin?"). My tests opened `/admin/?code=…`. Fixed in `vite.config.mts`: the
  `admin-without-slash` plugin redirects `/admin` and `/admin?…` to `/admin/`, query kept
  (dev and preview) — checked with curl: 301 to `/admin/?code=abc`; `/administrator`
  still 404. `infrastructure.md` — CloudFront must do the same.

### Step 8 — Sign out
Notes:
- `useAdminSession().signOut` — "Loading…" while it runs; `signOut` → on 204, or 401 (the
  sign-in had already ended, signed out on another device), `goToSignIn` — the SSO
  endpoint, with no session left, shows the partner's sign-in page; no answer or another
  error → the common error and "Try again". `goToSignIn` is no longer returned by the
  hook. "Sign out" on the home screen calls it.
- Tests: three more in `home/home-screen.spec.tsx` — signs out then to SSO; a 401 → SSO;
  no answer → error, stays. Workspace: lint, typecheck, unit tests green on all 5
  projects (`shared` 19, backend 181, `partners` 55, `admin` 38, `customers` 1); `admin`,
  `partners`, `shared` build.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Planning: the story's scope widened** — the frontend API SDK in `shared`
  (ADR-0021), the backend's DTOs on its types, `partners` moved onto it, and the language
  picker moved to `shared` (Steps 1–4), before the admin. The developer's decisions,
  2026-11-10; the story's scope line names only `code/admin/`.
- **Step 2: `tests/integration/common/api-error.filter.spec.ts` changed** — its
  stand-in error used a made-up code, `sampleTaken`, which `ApiErrorCode` now refuses; it
  uses `restaurantAddressTaken` (also a 409). The test still proves the filter sends an
  `ApiError`'s own status, code and fields.
- **Step 3: the SDK's files import each other by package path**
  (`@menu-labs/shared/api/client`…), not `./client.js` as Step 1 wrote — Turbopack cannot
  resolve the `.js` form inside a package. `package.json` exports `./api/*`; the
  module-boundaries lint exception covers `src/api/**`. Developer's choice, 2026-11-10.
  Apps still import only `@menu-labs/shared/api` — held at review.
- **Step 3: `partners`' context gives a function, `GetApiClient`, not the client** — the
  plan's `useApiClient()` returning the client would touch `window` while the server
  renders.
- **Step 4: `country-flag-icons` stays in the apps**, not moved to `shared` as the plan
  said: which flag a language shows is a constant, and `shared` holds none — each app
  passes its flags in the options. (`shared` has it as a dev dependency, for its test.)
- **Step 4: the module-boundaries lint exception covers all of `src/ui/**`** — our
  `language-select.tsx` imports the shadcn select by package path, for the same
  Turbopack reason as the SDK.
- **Step 4: `partners`' two flag tests rewritten** — they found the flag by a
  `data-testid` the switcher no longer sets; they now find it the same way the shared
  test does. What they prove is unchanged.
- **Step 5: the error boundary moves to Step 6** — its texts must be translation keys,
  and translations arrive there. Until then bad settings are thrown and nothing catches
  them.
- **Step 5, changed during Step 6: the admin's dev server listens on `127.0.0.1`**, not
  `localhost`. Looking into an ERR_CONNECTION_REFUSED the developer saw — which turned
  out to be the dev server not running — showed that Node opened `localhost` on `[::1]`
  only: `127.0.0.1:4400` did not answer, and browsers may send `*.localhost` there. My
  Step 5 check used curl on `localhost`, which went to `[::1]`. Now `127.0.0.1:4400`
  (dev and preview), answering on `localhost` and `*.localhost` alike — still this
  machine only.
- **Step 7: a Vite plugin redirects `/admin` to `/admin/`** — not in the plan; the address
  the API sends a person to has no trailing slash (FR19) and Vite served only below
  `/admin/`. Found by the developer while verifying.
- **Step 5: the settings test sets `BASE_URL` to `/admin/`** (`vi.stubEnv`) — Vitest runs
  with `/` whatever Vite's `base` says; the test checks the built admin's address.
- **The admin's Armenian and Russian texts** (`code/admin/intl/home/`) were approved by
  the developer with Step 8 (2026-11-10); `intl/common/` is `partners`' approved texts.
- **Review (2026-11-10): 6 findings, all fixed** at the developer's word — 0 critical,
  0 high, 2 medium, 4 low. Code changed after verification:
  - Step 7: `use-admin-session.ts` — a 401 or 403 on the session right after a code was
    exchanged now shows the error instead of going through SSO again: if the browser
    did not keep the exchange's cookies, SSO → code → exchange → 401 went round for ever.
    New test in `home-screen.spec.tsx`.
  - Step 1: `client.ts` — `isObject` narrows to `Record<string, unknown>`, not
    `Record<string, never>`; a comment says an unlisted code passes through typed as one.
  - Steps 5, 7: `vite.config.mts` — the URL-parsing base is a named constant.
  - Docs: `nest-dev.md` (Error Handling) — `ApiError` takes `ApiErrorCode`, a new code is
    added in `code/shared/src/api/errors.ts` first; `.claude/local-development.md` — the
    `/admin` redirect and `127.0.0.1`; `react-dev.md` — `app/` among the admin's folders.
  - After the fixes: lint, typecheck, unit tests green on all 5 projects (`admin` 39);
    integration 222; `admin`, `partners`, `shared`, `backend` build; Prettier clean.
- **Test (2026-11-11): no code changed.** Every acceptance criterion maps to a test —
  AC1 across `home-screen.spec.tsx` (name, email, "Sign out") and `app.spec.tsx` (the
  switcher); AC3 and AC4 on the admin's side, the API's side in the earlier stories'
  SSO and sign-out tests. Suite: `shared` 19, `admin` 39, `partners` 55, `customers` 1,
  backend unit 181 and integration 222; lint, typecheck, builds green. Manual pass by
  the developer, clean: a new restaurant's sign-up lands in its working admin; its Owner
  opening Demo Restaurant's admin (403) goes through SSO to their own restaurant; "Back"
  after signing in offers no used code.
- **Planning: a 403 on the session is treated as a 401** — the spec covers only "not
  signed in" (FR15); confirmed by the developer, 2026-11-10.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
