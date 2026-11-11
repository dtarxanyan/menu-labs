# Plan: ML-0010 The admin, signed in

## Acceptance criteria
- [x] AC1 — GIVEN a signed-in Owner, WHEN the admin opens, THEN it shows the restaurant's name, the email, the language switcher and "Sign out" (spec AC12)
- [x] AC2 — GIVEN the admin opened with a valid code, WHEN it loads, THEN the Owner is signed in and the code is no longer in the address bar (spec AC8)
- [x] AC3 — GIVEN no valid sign-in at Demo Restaurant and no SSO session, WHEN `demo.menulabs.localhost:4400/admin` opens, THEN the browser goes through MenuLabs' SSO endpoint to its sign-in page, and after signing in there it is back in Demo Restaurant's admin; AND GIVEN a live SSO session of the Owner, THEN it is back in the admin without a password being asked (spec AC13)
- [x] AC4 — GIVEN an Owner signed in in two browsers, WHEN they press "Sign out" in one, THEN that one is on the partner's sign-in page, and the other is sent there on its next request (spec AC14)
- [x] AC5 — GIVEN the admin opened for the first time, WHEN it renders, THEN it is in Armenian; AND WHEN English or Russian is chosen, THEN it switches and stays so on the next visit (spec AC15)

## Decisions taken in planning (2026-11-10)

Every pattern the admin needed was decided with the developer and recorded — in
[`react-dev.md`](../../../../.claude/agents/react-dev.md) (Routing, Settings in the admin,
Translations, Component Structure, State Management, Error Handling, Styling, Testing,
API Integration) and [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — and in
[ADR-0021](../../../architecture/adr/ADR-0021-frontend-api-sdk.md) (accepted), the frontend
API SDK. What this story adds on top:

1. **The story's scope widens** (the developer's decisions): the SDK in `shared`, the
   backend's DTOs on its types, `partners` moved onto it, and the language picker moved
   to `shared` — before the admin itself. The story's scope line names only
   `code/admin/`.
2. **The SDK's entry is one index, `@menu-labs/shared/api`** (`src/api/index.ts`) —
   unlike the UI, whose files shadcn writes one by one, the SDK is ours and small.
3. **The API's error codes become one shared type**, `ApiErrorCode`, and the backend's
   `ApiError` takes it — so a code the frontends have a text for cannot be renamed on one
   side only. Field codes stay `string`: a constraint without a code of ours keeps its
   own name (`nest-dev.md`, Error Handling).
4. **A success with no body** (204: `exchange`, `signOut`) is a success with no `data`.
5. **The code is exchanged once.** React's StrictMode runs effects twice in development;
   a second exchange of the same code is refused (FR10) and would send the person to
   sign in. A ref guards the exchange.
6. **A 403 on `session`** (signed in, but no role at this restaurant — the Owner of
   another company) is treated as a 401: through the SSO endpoint, which sends a person
   of another company to their own company's restaurant (FR22). The spec says only what
   happens with no sign-in (FR15); confirmed by the developer, 2026-11-10.
7. **The language helpers are copied** into the admin (`language/languages.ts`): constants
   and a helper cannot live in `shared`.
8. **Texts:** English as the spec words them where it does ("Sign out"); the rest, and
   every Armenian and Russian text, written in implementation for the developer to check.

## Design (LLD)

- **Components / files** (new unless marked):
  - **`code/shared/` — the SDK** (Step 1)
    - `src/api/client.ts` — `createApiClient(options: ApiClientOptions)`;
      `ApiClientOptions = { apiAddress, requestHostHeader, requestHost, sendCookies }`;
      `ApiResult<Data>` = `{ outcome: 'success', data }` |
      `{ outcome: 'error', statusCode, message?, fields? }` |
      `{ outcome: 'networkFailure' }`; `apiAddressFromTemplate(template, pageHost)`;
      `pageHostPlaceholder`. Internally `send<Data>(method, path, body?)`.
    - `src/api/errors.ts` — `ApiErrorCode` (`emailAlreadyRegistered`,
      `restaurantAddressTaken`, `wrongEmailOrPassword`, `tooManyAttempts`, `invalidCode`,
      `validationFailed`, `badRequest`, `unauthorized`, `forbidden`, `notFound`,
      `conflict`, `payloadTooLarge`, `tooManyRequests`, `internalError`), `ApiErrorBody`.
    - `src/api/auth/auth-types.ts` — `SignUpRequestBody`, `SignInRequestBody`,
      `ExchangeRequestBody`, `RedirectData`, `SessionData`, `SignInAddressData`.
    - `src/api/auth/auth-api.ts` — `authApi(send)` → `{ signUp, signIn, exchange,
      getSession, signOut, getSignInAddress }`.
    - `src/api/index.ts` — the entry: `createApiClient`, `apiAddressFromTemplate` and every
      type. `package.json` — export `./api`; a `test` target (Vitest, `vitest.config.mts`,
      `tsconfig.spec.json`).
    - `code/backend/eslint.config.mjs` (changed) — `@typescript-eslint/no-restricted-imports`:
      `@menu-labs/shared/ui` and below refused; `@menu-labs/shared/api` refused except
      `import type` (`allowTypeImports`).
  - **Backend** (Step 2), all changed — `auth/dto/sign-up.request.ts`,
    `sign-in.request.ts`, `exchange.request.ts` `implements` their body type;
    `sign-up.response.ts`, `sign-in.response.ts` → `SuccessResponse<RedirectData>`,
    `session.response.ts` → `<SessionData>`, `sign-in-address.response.ts` →
    `<SignInAddressData>`; `common/errors/api-error.ts` and `common/api-error.filter.ts`
    take `ApiErrorCode`; `common/dto/error-response.ts` `implements ApiErrorBody`.
  - **`code/partners/`** (Step 3), changed — `src/api/api-client-context.tsx`:
    `ApiClientProvider` (creates the client from the settings and
    `window.location.hostname`), `useApiClient()`; `api-client.ts`, `auth-api.ts` and
    their tests removed; the forms call `useApiClient().auth.signUp` / `.signIn`;
    `forms/form-errors.ts`, `forms/use-api-form-submit.ts` take the SDK's types; the
    layout wraps the page in `ApiClientProvider`.
  - **Language picker** (Step 4) — `code/shared/src/ui/language-select.tsx`:
    `LanguageSelect({ value, onValueChange, label, options: { value, name, flag }[] })`,
    exported as `@menu-labs/shared/ui/language-select`; `country-flag-icons` moves to
    `shared`. `partners`' `language-switcher.tsx` builds the options and keeps writing
    the cookie and refreshing.
  - **`code/admin/`**
    - Step 5 — `vite.config.mts` (`base: '/admin/'`, `server.allowedHosts: ['.localhost']`,
      `@tailwindcss/vite`, tests from `tests/unit/`); `index.html`; `src/main.tsx`;
      `src/styles.css` (the shared theme); `public/config.json`;
      `src/settings/settings.ts` (`loadSettings()` fetches `config.json`,
      `checkSettings`), `settings-context.tsx`; `src/api/api-client-context.tsx`;
      `src/app/error-boundary.tsx`; `src/app/app.tsx` — loads the settings, then the
      providers, then the screen; the Nx starter (`nx-welcome.tsx`, `app.spec.tsx`)
      removed.
    - Step 6 — `use-intl`; `src/language/languages.ts` (copied rules),
      `language-switcher.tsx` (the shared `LanguageSelect`, writes the cookie, changes the
      language in place); `intl/common/{hy,en,ru}.json`.
    - Steps 7, 8 — `src/home/home-screen.tsx` and `use-admin-session.ts`;
      `src/home/go-to-address.ts`; `intl/home/{hy,en,ru}.json`.
- **Key signatures:** above. Endpoints used, unchanged: `POST /api/auth/exchange`,
  `GET /api/auth/session`, `GET /api/auth/sign-in-address`, `POST /api/auth/sign-out`.
- **Flow (the admin opens):**
  1. `app.tsx` fetches `/admin/config.json`; a missing or bad setting → the error page.
  2. With a `code` in the address — once only — `api.auth.exchange({ code })`; then the
     code leaves the address bar (`history.replaceState`, path kept). A refused code →
     step 4.
  3. `api.auth.getSession()`: 200 → the restaurant's name, the email, the switcher,
     "Sign out". 401 or 403 (decision 6) → step 4. No answer or 5xx →
     "Something went wrong, try again".
  4. `api.auth.getSignInAddress()` → `goToAddress(signInUrl)` — the partner's SSO
     endpoint, which brings the person back with a code, or to the sign-in page first.
- **Flow (Sign out):** `api.auth.signOut()` → on 204, or 401 (already signed out
  elsewhere), step 4 — the SSO endpoint, with no session now, shows the sign-in page.
- **Data:** none.

## Steps

### Step 1 — The API SDK in `shared`
- Scope: frontend (`code/shared/`), backend lint
- What: `src/api/` (client, errors, auth types and functions, index), the `./api` export,
  Vitest for `shared`; the backend's lint rule.
- Verify: `tests/unit/api/client.spec.ts` — `fetch` stubbed: the address, the header, JSON,
  `credentials: 'include'` only with `sendCookies`; success with `data`, a 204 with
  none, the API's error, a body that is not the API's, a network failure;
  `apiAddressFromTemplate` with both templates. `tests/unit/api/auth-api.spec.ts` — each
  function's method, path and body. In the backend a temporary `import type` from
  `@menu-labs/shared/api` passes lint, a value import fails. Lint, typecheck green.
- AC: — (groundwork for AC1–AC5)

### Step 2 — The API's DTOs on the shared types
- Scope: backend
- What: the request DTOs, response classes, `ApiError`, the filter and `ErrorResponse` on
  the SDK's types.
- Verify: typecheck, unit and integration suites green and unchanged; by hand, a field
  renamed in one DTO fails the backend's typecheck, then is put back.
- AC: — (contract)

### Step 3 — `partners` on the SDK
- Scope: frontend
- What: `ApiClientProvider`, `useApiClient`; the forms and form helpers on the SDK; its own
  client and tests removed.
- Verify: `partners`' tests green — the form tests give a client of `vi.fn()` through the
  provider; `tests/unit/api/api-client-context.spec.tsx` — the client is built from the
  settings and the page's host. By hand: sign-up and sign-in work as in ML-0009.
- AC: — (ML-0009's criteria still hold)

### Step 4 — The language picker in `shared`
- Scope: frontend (`code/shared/`, `code/partners/`)
- What: `LanguageSelect` in `shared/ui`; `partners`' switcher on it.
- Verify: `code/shared/tests/unit/ui/language-select.spec.tsx` — the options with their
  flags, the current one shown, a choice reported; `partners`' switcher tests green. By
  hand: the switcher looks and works as before.
- AC: AC5 (the switcher both apps use)

### Step 5 — Admin groundwork: Vite, styles, settings, client, errors
- Scope: frontend
- What: the Vite config, the theme, `config.json`, settings and SDK contexts, the error
  boundary, tests in `tests/unit/`; the starter removed; `.claude/local-development.md` —
  the admin's settings, the open question narrowed; `docs/architecture/infrastructure.md` —
  the deploy writes `config.json`.
- Verify: `tests/unit/settings/settings.spec.ts` (a missing or bad setting refused),
  `tests/unit/app/app.spec.tsx` (no screen before the settings; the error page when they
  are bad), `tests/unit/app/error-boundary.spec.tsx`. By hand:
  `demo.menulabs.localhost:4400/admin` opens, in Noto Sans.
- AC: —

### Step 6 — Admin translations and the language switcher
- Scope: frontend
- What: `use-intl`, the language cookie, the switcher, `intl/common`.
- Verify: `tests/unit/language/languages.spec.ts`, `language-switcher.spec.tsx` — no cookie
  → Armenian; choosing English writes the cookie and the texts change at once. By hand:
  English stays after a reload.
- AC: AC5

### Step 7 — The home screen: code, session, sending to sign in
- Scope: frontend
- What: `home-screen.tsx`, `use-admin-session.ts`, `go-to-address.ts`, `intl/home`.
- Verify: `tests/unit/home/home-screen.spec.tsx`, the client given through the provider —
  a valid code is exchanged once and leaves the address bar, then the name, the email,
  the switcher and "Sign out" show; a refused code, a 401 or 403 on the session → the sign-in
  address is asked and gone to; "Loading…" until the session answers; no answer →
  "Something went wrong". By hand: AC3 both ways, from a private window.
- AC: AC1, AC2, AC3

### Step 8 — Sign out
- Scope: frontend
- What: "Sign out" on the home screen.
- Verify: `home-screen.spec.tsx` — "Sign out" signs out and goes to the sign-in address;
  a 401 from sign-out goes there too; no answer → "Something went wrong". By hand: two
  browsers — sign out in one, it lands on the partner's sign-in page; the other, on
  reload, goes there too.
- AC: AC4

## Risks
- **shadcn's generated files and our lint** do not apply here — every new file is ours.
- **`exchange` and StrictMode** — decision 5; tested by rendering inside `StrictMode`.
- **Vite and `*.localhost`** — Vite refuses an unknown `Host` unless `allowedHosts` lets
  it in; checked first in Step 5.
