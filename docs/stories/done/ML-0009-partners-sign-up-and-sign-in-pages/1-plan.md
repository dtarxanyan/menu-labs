# Plan: ML-0009 Sign-up and sign-in pages on the partner's domain

## Acceptance criteria
- [x] AC1 — GIVEN `menulabs.localhost:4200/signup`, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN the browser ends up on the new restaurant's admin address with a code (spec AC1)
- [x] AC2 — GIVEN the sign-up page, WHEN a field fails the API's checks, or the email is already registered, THEN the page shows the message for that field, or "This email is already registered", and stays (spec AC2, AC3)
- [x] AC3 — GIVEN `menulabs.localhost:4200/login`, WHEN the right email and password are submitted, THEN the browser ends up on the restaurant's admin address with a code; AND WHEN they are wrong, THEN "Wrong email or password" is shown; AND after 5 failures, "Too many attempts" (spec AC5, AC6, AC7)
- [x] AC7 — GIVEN `menulabs.localhost:4200/login` opened carrying the address of a restaurant of the Owner's company, WHEN the right email and password are submitted, THEN the browser ends up on that restaurant's admin with a code (spec AC5, AC13)
- [x] AC8 — GIVEN a sign-up or a sign-in from these pages, WHEN it succeeds, THEN the browser holds the `ssoToken` cookie for `menulabs.localhost` (spec AC1, AC5)
- [x] AC4 — GIVEN either page opened for the first time, WHEN it renders, THEN it is in Armenian; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (spec AC15)
- [x] AC5 — GIVEN any call these pages make to the API, WHEN it is sent, THEN it carries `X-Request-Host` with the page's domain, and goes to the address built from the setting (spec FR20)
- [x] AC6 — GIVEN `APP_ENV=local`, WHEN a browser call comes from `http://demo.menulabs.localhost:4400`, THEN it is allowed with credentials; AND GIVEN any other `APP_ENV`, WHEN the same call comes, THEN it is not allowed; AND GIVEN no `APP_ENV`, THEN the API does not start (spec FR20)

## Decisions taken in planning (2026-11-10)

The first frontend story: every pattern it needed was TBD and was decided with the
developer, recorded in [`react-dev.md`](../../../../.claude/agents/react-dev.md) — Settings
in the Next apps, API Integration, Translations, Component Structure, Forms, Error
Handling, Styling, Testing — and in
[ADR-0020](../../../architecture/adr/ADR-0020-frontend-design-system.md) (accepted), the
design system for every frontend. What this story adds on top:

1. **This story sets up `@menu-labs/shared/ui`** — Tailwind, the shadcn components it
   needs, the theme and the font — as its first frontend step (the developer's
   decision). The story's scope line names only `code/partners/` and the backend.
2. **How the apps consume `shared/ui`: as source.** `shared` emits declarations only and
   has no build of its own, so each app compiles the components: Next through
   `transpilePackages: ['@menu-labs/shared']`, Vite natively. The `./ui` export points
   at `src/ui/index.ts` for bundlers and at `dist/ui/index.d.ts` for types, as `.` does.
3. **Field errors under their fields, a common error above the button** (Forms).
   `emailAlreadyRegistered` comes in the API's `message` with no `fields`, so "This
   email is already registered" is the common error — the API is not changed.
4. **No links between the two pages** — not in the spec; added when needed (developer,
   2026-11-10).
5. **The language switcher** is a shadcn `Select` at the top right of every page, each
   language named in itself: «Հայերեն», «English», «Русский».
6. **The language cookie** — `language`, a constant: `hy`, `en` or `ru`; anything else
   is read as Armenian. `Path=/`, `SameSite=Lax`, kept 400 days — the longest browsers
   allow, as with the sign-in cookies. Written by the browser, so not HttpOnly; it
   holds nothing secret.
7. **Two places not named in Component Structure**, for the developer to confirm with
   this plan: `src/forms/` in `partners`, for `applyApiError`, which both forms use; and
   `tests/support/` in `partners`, for the Vitest setup file — as the backend has.
8. **Texts:** English as written in the spec where it gives them ("This email is already
   registered", "Wrong email or password", "Too many attempts, try again later");
   the rest, and every Armenian and Russian text, written in implementation —
   **to be checked by a native speaker** before the story closes.

## Design (LLD)

- **Components / files** (new unless marked):
  - **Backend**
    - `src/config/configuration.ts` (changed) — `APP_ENV`, required, one of
      `local`, `dev`, `stage`, `prod`; `code/backend/.env` gets `APP_ENV=local`.
    - `src/app/cross-origin.ts` — `allowCrossOriginWhenLocal(app)`: reads `APP_ENV`
      from `ConfigService`; with `local`, `app.enableCors({ origin: true,
      credentials: true })` — the calling origin reflected, since `*` is not allowed
      with cookies; otherwise nothing. Called by `main.ts` (changed) and
      `tests/support/test-app.ts` (changed), as `globalPrefix` is.
    - `eslint.config.mjs` (changed) — `no-restricted-imports` on
      `@menu-labs/shared/ui` (ADR-0020).
  - **`code/shared/`**
    - `components.json` — shadcn CLI config: components into `src/ui/components/`,
      `cn` from `src/ui/class-names.ts`.
    - `src/ui/index.ts` — the entry; `src/ui/class-names.ts` — shadcn's `cn`;
      `src/ui/theme.css` — `@import "tailwindcss"`, the default theme's variables,
      `@theme`, the Fontsource imports, `--font-sans: "Noto Sans", "Noto Sans Armenian",
      sans-serif`.
    - `src/ui/components/` — from `shadcn add`: `button`, `input`, `label`, `form`,
      `select`.
    - `package.json` (changed) — export `./ui` and `./ui/theme.css`; `peerDependencies`
      `react`, `react-dom`, `tailwindcss`; dependencies the components need (Radix,
      `clsx`, `tailwind-merge`, `lucide-react`, `react-hook-form`, `@hookform/resolvers`,
      `zod`, `@fontsource/noto-sans`, `@fontsource/noto-sans-armenian`).
    - `tsconfig.lib.json` (changed) — `.tsx` included, `jsx: react-jsx`, the DOM lib.
  - **`code/partners/`**
    - `next.config.js` (changed) — `transpilePackages`, the next-intl plugin pointed at
      `src/language/request-config.ts`.
    - `postcss.config.mjs`; `src/app/global.css` — `@import` of the shared theme,
      `@source` over `code/shared/src/ui`.
    - `.env` — `API_ADDRESS_TEMPLATE=http://{pageHost}:3000/api`,
      `REQUEST_HOST_HEADER=x-request-host`.
    - `instrumentation.ts` — `register()` calls `checkSettings(process.env)`.
    - `src/settings/settings.ts` — `requiredSettings`, `checkSettings(environment)`
      ("Missing required settings: …"), `readBrowserSettings()` →
      `{ apiAddressTemplate, requestHostHeader }`, read at request time.
    - `src/settings/settings-context.tsx` — `SettingsProvider`, `useSettings()`.
    - `src/language/languages.ts` — `languages` (`hy`, `en`, `ru`), `defaultLanguage`,
      `languageCookieName`, `languageCookieLifetimeSeconds`,
      `languageFromCookie(value)`.
    - `src/language/request-config.ts` — next-intl's request config: the language from
      the cookie; the messages of every `intl/<folder>/<lang>.json`, each folder a
      namespace (`common`, `signup`, `login`).
    - `src/language/language-switcher.tsx` — client; writes the cookie, then
      `router.refresh()`.
    - `src/app/layout.tsx` (changed) — `<html lang>`, `NextIntlClientProvider`,
      `SettingsProvider`, the switcher, `global.css`; keeps the `SharedTypeCheck`
      re-export (ML-0001). `src/app/page.tsx` — the Nx starter, removed.
    - `src/app/error.tsx` — "Something went wrong" and "Try again" (Error Handling).
    - `src/api/api-client.ts` — `apiAddress(template, pageHost)`;
      `postToApi<ResponseData>(settings, path, body)` →
      `{ outcome: 'success', data } | { outcome: 'error', statusCode, message?, fields? }
      | { outcome: 'networkFailure' }`.
    - `src/api/auth-api.ts` — `signUp(settings, request)`, `signIn(settings, request)`,
      with `SignUpRequest`, `SignInRequest`, `RedirectResponse`.
    - `src/sign-up/sign-up-form-schema.ts`, `src/sign-up/sign-up-form.tsx` (client);
      `src/app/signup/page.tsx`.
    - `src/sign-in/sign-in-form-schema.ts`, `src/sign-in/sign-in-form.tsx` (client),
      `restaurantParameter = 'restaurant'`; `src/app/login/page.tsx`.
    - `src/forms/form-errors.ts` — `applyApiError(form, error)`: each code in `fields`
      set on its field, the rest the common error; a code without a text →
      "Something went wrong". Shared by both forms.
    - `intl/common/{hy,en,ru}.json`, `intl/signup/…`, `intl/login/…`.
    - `vitest.config.mts` (changed) — tests from `tests/unit/`, setup
      `tests/support/vitest-setup.ts` (jest-dom). `specs/index.spec.tsx` — removed with
      the starter page it tested.
- **Key signatures:** above. Endpoints used, unchanged: `POST /api/auth/sign-up`,
  `POST /api/auth/sign-in`.
- **Flow (sign-up):**
  1. The browser opens `menulabs.localhost:4200/signup`. The layout reads the
     `language` cookie (none → `hy`) and the browser settings, and renders the page.
  2. On submit, Zod checks the fields; failures show under them, nothing is sent.
  3. `signUp` posts to `http://menulabs.localhost:3000/api/auth/sign-up` with
     `x-request-host: menulabs.localhost` and `credentials: 'include'`. The API answers
     201 with `redirectUrl` and `Set-Cookie: ssoToken`; CORS lets the browser keep it.
  4. The form calls `window.location.assign(redirectUrl)`.
  5. On an error answer, `applyApiError` puts codes under fields and the rest above the
     button; the button is enabled again.
- **Flow (sign-in):** the same, with `/login?restaurant=<address>` — the page reads
  `restaurant` from its search params and the form sends it with email and password.
- **Data:** none.

## Steps

### Step 1 — `APP_ENV` and cross-origin calls in the API
- Scope: backend
- What: `APP_ENV` in `configuration.ts` and `code/backend/.env`;
  `allowCrossOriginWhenLocal` in `src/app/cross-origin.ts`, called by `main.ts` and
  `startTestApp`; `.claude/local-development.md` — the new setting.
- Verify: `tests/unit/config/configuration.spec.ts` — missing `APP_ENV` stops the API,
  a value outside the four is invalid. New
  `tests/integration/app/cross-origin.spec.ts` — a preflight and a `POST` from
  `http://demo.menulabs.localhost:4400` with `APP_ENV=local` get that origin back and
  `Access-Control-Allow-Credentials: true`; with `APP_ENV=dev`, no
  `Access-Control-Allow-Origin`. Suite green.
- AC: AC6

### Step 2 — `@menu-labs/shared/ui`
- Scope: frontend (`code/shared/`, backend lint)
- What: Tailwind v4, `components.json`, `class-names.ts`, `theme.css` with the Noto fonts,
  `shadcn add button input label form select`, the `./ui` exports, peer and runtime
  dependencies, `tsconfig.lib.json` for `.tsx`; the backend's lint rule against
  `@menu-labs/shared/ui`.
- Verify: `yarn nx typecheck shared`, `yarn nx lint shared`, `yarn nx lint backend`
  green; a temporary import of `@menu-labs/shared/ui` in the backend fails lint, then is
  removed. No tests of its own — the components are shadcn's, proven through the forms.
- AC: — (groundwork for AC1–AC4)

### Step 3 — `partners` groundwork: styles, settings, tests
- Scope: frontend
- What: Tailwind and the shared theme in `partners`; `transpilePackages`; `.env`,
  `instrumentation.ts`, `src/settings/`; the starter page and its spec removed;
  Vitest on `tests/unit/` with jest-dom; `src/app/error.tsx`;
  `.claude/local-development.md` — the `partners` settings.
- Verify: `tests/unit/settings/settings.spec.ts` — `checkSettings` names every missing
  setting; `readBrowserSettings` returns only the two browser settings.
  `yarn nx dev partners` starts; without `API_ADDRESS_TEMPLATE` it stops with "Missing
  required settings". `yarn nx build partners` green.
- AC: AC5 (the address comes from a setting)

### Step 4 — Translations and the language switcher
- Scope: frontend
- What: next-intl, `src/language/`, `intl/common/{hy,en,ru}.json`, the layout with the
  switcher.
- Verify: `tests/unit/language/languages.spec.ts` — no cookie or an unknown value →
  `hy`; `en`, `ru` kept. `tests/unit/language/language-switcher.spec.tsx` — choosing
  English writes `language=en` with the 400-day lifetime and refreshes the page.
  By hand: a first visit is in Armenian; English chosen, it stays English after a
  reload.
- AC: AC4

### Step 5 — The API client
- Scope: frontend
- What: `src/api/api-client.ts`, `src/api/auth-api.ts`.
- Verify: `tests/unit/api/api-client.spec.ts`, `fetch` stubbed — on a page at
  `menulabs.localhost`, a call goes to `http://menulabs.localhost:3000/api/auth/sign-up`
  with `x-request-host: menulabs.localhost`, `credentials: 'include'`, a JSON body; a
  `{ data }` answer → success, an error body → error with its `message` and `fields`, a
  thrown `fetch` → network failure. `apiAddress` with `https://{pageHost}/api`.
- AC: AC5, AC8 (the call sends and accepts cookies)

### Step 6 — The sign-up page
- Scope: frontend
- What: `/signup`, `SignUpForm`, its schema, `src/forms/form-errors.ts`,
  `intl/signup/{hy,en,ru}.json`, the error texts in `intl/common`.
- Verify: `tests/unit/sign-up/sign-up-form.spec.tsx`, `signUp` mocked — valid values
  call `signUp` with them and `window.location.assign` with the `redirectUrl`; empty
  fields, a bad email, a 7- and a 129-character password, a different confirmation each
  show their message under the field and call nothing; an API answer with `fields`
  shows each under its field; `emailAlreadyRegistered` shows "This email is already
  registered" above the button and stays; the button is disabled while the request is
  in flight; a network failure shows "Something went wrong, try again".
  `tests/unit/forms/form-errors.spec.ts`. By hand, with the API running: signing up "Burger House" ends
  on `burger-house.menulabs.localhost:4400/admin?code=…`, and the browser holds `ssoToken` for
  `menulabs.localhost`.
- AC: AC1, AC2, AC8

### Step 7 — The sign-in page
- Scope: frontend
- What: `/login`, `SignInForm`, its schema, `intl/login/{hy,en,ru}.json`.
- Verify: `tests/unit/sign-in/sign-in-form.spec.tsx`, `signIn` mocked — valid values
  call `signIn` and go to the `redirectUrl`; opened with
  `restaurant=demo.menulabs.localhost`, that address is sent with them; with none, no
  `restaurant` is sent; `wrongEmailOrPassword` shows "Wrong email or password";
  `tooManyAttempts` shows "Too many attempts, try again later"; a short password is
  sent, not refused in the browser. By hand: `owner@demo.localhost` signs in and lands
  on Demo Restaurant's admin with a code; five wrong passwords, then "Too many
  attempts"; `/login?restaurant=demo.menulabs.localhost` lands there too; the browser
  holds `ssoToken`.
- AC: AC3, AC7, AC8

## Risks
- **shadcn's generated files and our lint.** If they fail the root rules, the step
  records it under Deviations and asks before any lint exception is added.
- **next-intl and Next 16.1** — the plugin and request config must work with the App
  Router version in the workspace; checked first in Step 4.
- **The admin it lands on does not exist yet** (ML-0010): by hand, the redirect is
  checked by the address in the bar, not by a working admin.
