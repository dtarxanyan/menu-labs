---
story: ML-0009
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0009 Sign-up and sign-in pages on the partner's domain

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
| Document | ⏳ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | `APP_ENV` and cross-origin calls in the API | ✅ | ✅ |
| 2 | `@menu-labs/shared/ui` | ✅ | ✅ |
| 3 | `partners` groundwork: styles, settings, tests | ✅ | ✅ |
| 4 | Translations and the language switcher | ✅ | ✅ |
| 5 | The API client | ✅ | ✅ |
| 6 | The sign-up page | ✅ | ✅ |
| 7 | The sign-in page | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — `APP_ENV` and cross-origin calls in the API
Notes:
- `APP_ENV` is a required setting checked in `configuration.ts` (`appEnvironments`,
  `localAppEnvironment`); `code/backend/.env` got `APP_ENV=local` with a one-line
  comment, appended without reading the file.
- `allowCrossOriginWhenLocal(app)` in `src/app/cross-origin.ts`, called by `main.ts` and
  `startTestApp`: with `local`, `enableCors({ origin: true, credentials: true })`.
- Tests: `tests/unit/config/configuration.spec.ts` — each of the four values accepted,
  others refused, missing stops the API (the existing per-setting test).
  `tests/integration/app/cross-origin.spec.ts` — the app is loaded afresh per case
  (`jest.isolateModulesAsync`) because settings are validated once per module load; the
  preflight and a POST from `http://demo.menulabs.localhost:4400` are allowed with
  credentials under `local`, not under `dev`. Its POST carries no request-host header,
  so no database lookup happens: a second Prisma client in the isolated modules fails to
  decode database answers (`ERR_ENCODING_INVALID_ENCODED_DATA`).
- Unit, lint, typecheck green; integration 32 suites, 222 tests green.
- `.claude/local-development.md` — `APP_ENV` in the settings list.

### Step 2 — `@menu-labs/shared/ui`
Notes:
- `code/shared/components.json` (style `new-york`, Tailwind v4, CSS variables, lucide);
  aliases `@menu-labs/shared/ui/components`, `utils: cn`. `tsconfig.json` maps
  `@menu-labs/shared/ui/*` to `src/ui/*` for the CLI.
- `yarn dlx shadcn@4.23.0 add button input label form select` → `src/ui/components/`.
  The CLI installed `cn`, `radix-ui`, `react-hook-form`; `class-variance-authority` and
  `lucide-react` were added by hand (the components import them, the CLI did not add
  them).
- `src/ui/theme.css` — ours: Tailwind, `tw-animate-css` (the select's animations), Noto
  Sans and Noto Sans Armenian 400/500/600 from Fontsource, shadcn's neutral light
  colours and radius as `:root` variables, `--font-sans` in a non-inline `@theme` so it
  is a variable branding can set, `@source "./components"`.
- `package.json` — exports `./ui/components/*` (source for bundlers, `dist` for types,
  as `.`) and `./ui/theme.css`; peers `react`, `tailwindcss`. `tsconfig.lib.json` —
  `.tsx`, `jsx: react-jsx`, the DOM lib.
- Lint: `shared`'s dependency check ignores the four packages used only from
  `theme.css`; `@nx/enforce-module-boundaries` is off for `src/ui/components/**`
  (`form.tsx` imports `label` by package path). The backend's `no-restricted-imports`
  refuses `@menu-labs/shared/ui` and below — a temporary import of `Button` in the
  backend failed lint, then was removed.
- Lint and typecheck green on all 5 projects; `shared` builds. No tests of its own (plan).

### Step 3 — `partners` groundwork: styles, settings, tests
Notes:
- Tailwind through `@tailwindcss/postcss` (`postcss.config.mjs`); `src/app/global.css`
  imports the shared theme. `transpilePackages: ['@menu-labs/shared']`.
- `code/partners/.env` committed — `.gitignore` lets it back in beside the backend's.
- `src/settings/settings.ts` — `checkSettings`, `readBrowserSettings`;
  `src/settings/settings-context.tsx` — `SettingsProvider`, `useSettings`.
  `src/instrumentation.ts` loads `src/settings/stop-without-settings.ts` on Node only:
  it logs the message and calls `process.exit(1)` — Next only logs an error thrown in
  `register()` and keeps serving (seen in the image). The layout calls
  `connection()` so it is rendered per request, never with the build machine's values.
- The starter page and `specs/index.spec.tsx` removed; `/` answers Next's 404 inside our
  layout. `SharedTypeCheck` re-export moved to the layout.
- Vitest on `tests/unit/**/*.spec.{ts,tsx}`, setup `tests/support/vitest-setup.ts`
  (jest-dom); `@testing-library/user-event` and `jest-dom` added.
- Tests: `tests/unit/settings/settings.spec.ts` (missing, empty, no `{pageHost}`, only two
  settings reach the browser), `settings-context.spec.tsx`,
  `stop-without-settings.spec.ts`. 10 green; lint green; `nx build partners` green, no
  warnings.
- Image: `docker build -f code/partners/Dockerfile .` holds no `.env`; run with no
  settings it exits 1 with "Missing required settings". Run with them, `/` answers 500:
  Next's standalone trace misses the error page's chunk when the app has no page at all
  (with a temporary page: `/` 200, `/nope` 404). Gone once `/signup` exists (Step 6) —
  to recheck there.
- By hand: `nx dev partners` serves `/` (404, `lang="hy"`); with `.env` moved away it
  stops with "Missing required settings: API_ADDRESS_TEMPLATE, REQUEST_HOST_HEADER". An
  empty value in the shell does not test it: Next fills empty variables from `.env`.
- `.claude/local-development.md` — the `partners` settings.

### Step 4 — Translations and the language switcher
Notes:
- `next-intl` 4.14.9 — 4.14.10 came out today and Yarn's default age gate quarantines
  it. Plugin wired in `next.config.js` to `src/language/request-config.ts`.
- `src/language/languages.ts` — languages, Armenian default, cookie `language`, 400 days,
  `languageFromCookie`. `request-config.ts` — the language from the cookie, texts loaded
  from `intl/<folder>/<language>.json` for each folder in `messageFolders` (today
  `common`; Steps 6 and 7 add `signup`, `login`).
- `language-switcher.tsx` — shadcn `Select`, languages named in themselves, writes the
  cookie and calls `router.refresh()`. The layout sets `<html lang>`, wraps the page in
  `NextIntlClientProvider` (v4 passes the server's texts on) and puts the switcher top
  right. `src/app/error.tsx` — "Something went wrong" and "Try again" (moved from Step 3).
- `intl/common/{hy,en,ru}.json` — the switcher's label, language names, error page.
  Armenian and Russian written by Claude — to be checked by a native speaker.
- Tests: `languages.spec.ts`, `request-config.spec.ts` (`next/headers` and next-intl's
  wrapper mocked), `language-switcher.spec.tsx` (cookie written with its lifetime, page
  refreshed, three options), `app/error.spec.tsx`. Helper
  `tests/support/render-with-texts.tsx` renders with the real texts. `vitest-setup.ts`
  stubs three DOM methods jsdom lacks and Radix's Select calls. 25 green; lint and build
  green.
- By hand (curl): no cookie → `<html lang="hy">`, label «Լեզու»; `language=ru` →
  `lang="ru"`, «Язык».

### Step 5 — The API client
Notes:
- `src/api/api-client.ts` — `apiAddress(template, pageHost)`; `postToApi` posts JSON to
  the address from the setting with the request-host header set to
  `window.location.hostname` and `credentials: 'include'`. It answers `success` with
  `data`, `error` with the status and the API's `message`/`fields` (none when the body is
  not the API's — a proxy's page), or `networkFailure` when `fetch` throws.
- `src/api/auth-api.ts` — `signUp`, `signIn` and their request/response types.
- Tests: `api-client.spec.ts` (page at `menulabs.localhost` via
  `@vitest-environment-options`; the exact `fetch` call; success, API error, non-API
  error, network failure; both templates), `auth-api.spec.ts`. 34 green; lint and build
  green.

### Step 6 — The sign-up page
Notes:
- `react-hook-form`, `zod`, `@hookform/resolvers` added to `partners`.
- `src/forms/field-rules.ts` — the API's limits (120, 8, 128) and the field error codes,
  for both forms. `src/forms/form-errors.ts` — `applyApiError`: each `fields` code we
  have a text for goes under its field (`setError`); the API's `message` with a text is
  the common error; anything that could not be shown, a network failure, or a code with
  no text → "Something went wrong, try again". `src/forms/go-to-address.ts` —
  `window.location.assign`, its own function because jsdom's cannot be replaced.
- `src/sign-up/sign-up-form-schema.ts` — Zod schema built with the page's texts (shadcn's
  `FormMessage` shows the message as is). `sign-up-form.tsx` — shadcn form, `noValidate`,
  checked on submit then on change (React Hook Form's defaults); the button is disabled
  while sending and stays disabled once the browser is leaving. `src/app/signup/page.tsx`
  with a translated `<title>`.
- Texts: `intl/common` — `fieldErrors`, `formErrors`; `intl/signup`. Armenian and
  Russian written by Claude — to be checked by a native speaker. The text for
  `restaurantAddressTaken` is not in the spec: "Another restaurant with this name signed
  up at the same moment, try again".
- Tests: `forms/form-errors.spec.ts`, `sign-up/sign-up-form.spec.tsx` (Armenian; valid
  values trimmed and sent, then `goToAddress`; four empty fields; bad email, 7- and
  129-character password, different confirmation, 121-character name; message cleared
  once fixed; API field codes under fields; `emailAlreadyRegistered` above the button;
  disabled in flight; network failure keeps the values). `request-config.spec.ts` now
  expects every text folder. 51 green; lint and build green.
- Image rechecked: `/signup` 200, `/nope` 404, `/` 404 — the Step 3 500 is gone.
- By hand (developer): signing up "Asador" landed on
  `http://asador.menulabs.localhost:4400/admin?code=…` (nothing serves 4400 yet —
  ML-0010). `ssoToken` is set: DevTools lists it only under `/api`, its path (FR21), not
  on the page's own path.
- Flags in the language switcher, at the developer's request: `country-flag-icons` SVGs
  (Windows draws flag emoji as letters) — Armenia, Great Britain, Russia — left of each
  name, in the list and the switcher, `aria-hidden`. Two tests added; 53 green.

### Step 7 — The sign-in page
Notes:
- `src/sign-in/sign-in-form-schema.ts` — email required and valid; password required, at
  most 128, no lower limit (as the API, FR8). `sign-in-form.tsx` — takes
  `restaurantAddress` and sends it as `restaurant` only when given; always shown (FR7);
  same error handling and disabled button as sign-up. `src/app/login/page.tsx` reads
  `restaurant` from its search params (a string only) and has a translated `<title>`.
- `src/sign-in/restaurant-parameter.ts` — the parameter's name in its own file: a server
  page importing a value from a `'use client'` file gets a client reference, not the
  string.
- `intl/login/{hy,en,ru}.json`; `messageFolders` and the test helper know `login`.
  Armenian and Russian written by Claude — to be checked by a native speaker.
- Tests: `sign-in/sign-in-form.spec.tsx` — Armenian; email trimmed and sent with no
  restaurant; the restaurant sent when given; `wrongEmailOrPassword`, `tooManyAttempts`;
  a short password sent; browser checks; network failure keeps the email. 61 green in
  `partners`; lint, typecheck and unit tests green on all 5 projects; build green.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Planning: the story's scope widened** to set up `@menu-labs/shared/ui` (`code/shared/`)
  as Step 2 — the developer's decision, 2026-11-10; the story's scope line names only
  `code/partners/` and the backend.
- **Step 1: `tests/integration/auth/closed-by-default.spec.ts` changed**, not in the plan.
  Its unguarded test application had no settings, and `startTestApp` now reads
  `APP_ENV`; `UnguardedModule` imports `ConfigModule.forRoot({ ignoreEnvFile: true })`,
  taking the settings the global setup put in the environment. What the test proves is
  unchanged.
- **Step 1, fixed during Step 2: `cross-origin.spec.ts` failed typecheck** (dynamic
  `import()` of relative paths under `nodenext`); the typecheck run in Step 1 came before
  the file existed. It now loads the modules with `jest.requireActual` inside
  `jest.isolateModules`, typed by `import type`. Same tests, green.
- **Step 2: `cn` is a package and components are imported one by one** — the plan had
  `src/ui/class-names.ts` and `src/ui/index.ts`. Current shadcn imports `cn` from its own
  npm package `cn`, and its components import each other by package path. Developer's
  decision, 2026-11-10: no `cn` helper and no index file in `shared`; apps import
  `@menu-labs/shared/ui/components/<name>`. `CLAUDE.md` and `react-dev.md` (Styling)
  updated.
- **Step 2: `@source` over the shared components sits in `theme.css`**, not in each
  app's CSS as the plan said — every app importing the theme gets it.
- **Step 2: no `shadcn/tailwind.css`.** shadcn's base style imports it from the
  `shadcn` package (the whole CLI); none of the five components uses what it adds.
  Imported when a component first needs it.
- **Step 2: two lint exceptions in `shared`**, agreed with the developer: the dependency
  check ignores the CSS-only packages; the module-boundaries rule is off for
  `src/ui/components/**`.
- **Step 3: `error.tsx` moves to Step 4.** Its texts must be translation keys, and
  translations arrive in Step 4.
- **Step 3: `checkSettings` also refuses a template without `{pageHost}`** ("Invalid
  settings"), as the API checks its templates — not named in the plan.
- **Step 3: `instrumentation.ts` is `src/instrumentation.ts`** — where Next looks when
  the app uses `src/`.
- **Step 3: `.dockerignore` changed**, agreed with the developer: `next build` copies
  `code/partners/.env` into `.next/standalone/`, which the image copies whole, against
  `devops.md`'s "no `.env` in the image". `code/*/.next/standalone/**/.env` keeps it out.
  To be added to `devops.md` (Container Images) in the document phase.
- **Step 7: `restaurantParameter` lives in `src/sign-in/restaurant-parameter.ts`**, not in
  the form as the plan said — a value exported from a client file reaches a server page
  as a client reference.
- **Step 6: flags in the language switcher** — not in the plan or the story; asked for
  by the developer while verifying. `country-flag-icons` added to `partners`; English
  shows the British flag (Claude's pick, the developer did not choose — one line to
  change).
- **Step 6: two files in `src/forms/` beyond the plan** — `field-rules.ts` (limits and
  codes both forms share) and `go-to-address.ts` (jsdom cannot replace
  `window.location.assign`). The plan's `form-errors.ts` is there too.
- **Step 3: the server stops by `process.exit(1)`** in
  `src/settings/stop-without-settings.ts`, not by throwing from `register()`, which Next
  only logs.
- **Review (2026-11-10): 8 findings, all fixed** at the developer's word — 0 critical,
  0 high, 4 medium, 4 low. Code changed after verification:
  - Steps 6, 7: the submit flow both forms repeated — common error, the "leaving" state,
    the error-text lookup — moved to `src/forms/use-api-form-submit.ts`
    (`useApiFormSubmit`). Both forms' tests unchanged and green.
  - Steps 3, 4: comments made accurate — `checkSettings` (also run per request by
    `readBrowserSettings`), `languageCookieLifetimeSeconds` (why 400 days); Step 2: why
    `code/shared/tsconfig.json` has `paths` (the shadcn CLI only).
  - All steps: Prettier run over the story's files. `.prettierignore` now skips the
    shadcn-generated `code/shared/src/ui/components`, and its last line — two entries
    run together (`.nx/self-healingcode/backend/src/generated`) — is split, so Prisma's
    generated client is ignored again.
  - Docs: `devops.md` — the backend needs every local setting, `APP_ENV` never `local` on
    AWS; Next copies `.env` into standalone and `.dockerignore` takes it out; the
    `partners` container's two settings. `infrastructure.md` (Runtime) — the same for
    AWS. `react-dev.md` — `forms/` in Component Structure, no value a server component
    needs in a `'use client'` file, `goToAddress`; Forms "in the code"; `tests/support/`
    for the frontends.
  - After the fixes: lint, typecheck, unit tests green on all 5 projects (61 in
    `partners`); integration 222 green; `partners` builds; Prettier clean.
- **The Armenian and Russian texts** in `code/partners/intl/` were approved by the
  developer during review (2026-11-10).
- **Test (2026-11-10): no code changed.** Every acceptance criterion maps to a test;
  AC8 is covered in parts, as the Testing pattern decides (no end-to-end yet) — the
  request's `credentials`, CORS with credentials, the API's `Set-Cookie` — and whole by
  hand. Suite: backend unit 181, integration 222, `partners` 61, `customers` 2, `admin`
  1; lint, typecheck, `partners` build green. Manual pass by the developer, all clean:
  the SSO endpoint with no session → `/login?restaurant=…` → sign-in → Demo
  Restaurant's admin; the SSO endpoint again → straight to the admin; sign-in on
  `demo.menulabs.localhost:4200/login` → "Something went wrong", no redirect.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
