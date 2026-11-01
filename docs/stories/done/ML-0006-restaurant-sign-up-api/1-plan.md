# Plan: ML-0006 Restaurant sign-up in the API

## Acceptance criteria

- [x] AC1 — GIVEN the MenuLabs domain, WHEN a restaurant name, a new email and a valid password twice are posted to sign-up, THEN an identity, a restaurant under MenuLabs and an Owner staff account linked to that identity exist, and the answer is 201 with the restaurant's admin address carrying a one-time code (spec AC1)
- [x] AC2 — GIVEN a sign-up with a missing field, an invalid email, a password shorter than 8 or longer than 128, or a confirmation that differs, WHEN it is posted, THEN it gets 400 naming each failing field, and nothing is created (spec AC2)
- [x] AC3 — GIVEN an email that already belongs to an identity, in any letter case, WHEN it is used to sign up, THEN it gets 409 and nothing is created (spec AC3)
- [x] AC4 — GIVEN restaurant names "Burger House", "Ресторан Арарат", "Արարատ", "🍔🍔", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `restaurant`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2` (spec AC4)
- [x] AC5 — GIVEN a sign-up that fails after the identity is written, WHEN it is retried, THEN nothing from the failed attempt remains — no identity without a restaurant, no restaurant without an Owner (spec §11)
- [x] AC6 — GIVEN a sign-up request that also carries an address of its own, WHEN the answer is built, THEN its address is the redirect template applied to the restaurant, and the address from the request is ignored (spec AC16)
- [x] AC7 — GIVEN a restaurant's address, WHEN sign-up is posted there, THEN it gets 401 — it is public only on a partner domain (spec §11)

## Decisions taken while planning

Settled with the developer on 2026-11-01. Step 1 records the patterns in `nest-dev.md`.

- **Validation:** DTO classes + `class-validator` + one global `ValidationPipe`. Every
  `@Body`, `@Param` and `@Query` is a DTO class, never an inline parameter. Common DTOs
  (e.g. `IdParams`) go in `src/common/dto/` when the first endpoint needs one. Lengths are
  constants in the decorators, not settings. The password and its confirmation are one
  reusable DTO.
- **Errors:** one body for all errors, `{ statusCode, message?, fields? }`, where
  `message` and the field entries are `camelCase` codes, never human text. Every error
  extends one base class, and one global filter writes the body.
- **Success:** every body is `{ data, meta? }`, written by a response class that extends
  one base class. There is no interceptor. A 204 has no body.
- **Controllers:** one per resource, and a module may hold several. This time it is one
  `AuthController`. Controllers are thin: DTO → one service method → response, with an
  explicit `@HttpCode`.
- **Transactions:** a unit of work through `AsyncLocalStorage`.
  `TransactionService.run(work)` opens one Prisma transaction, and repositories reach it
  without any change of their own. Inside the transaction the scope can change.
- **Slug:** our own transliteration tables — Russian by ICAO Doc 9303, Armenian by
  BGN/PCGN without apostrophes.
- **Restaurant name:** 1–120 characters after trimming.
- **Passwords:** scrypt with N = 2^15, r = 8, p = 3, a 16-byte salt and a 64-byte key.
  Stored as `scrypt$32768$8$3$<salt>$<hash>`; the parameters are constants in code.
- **One-time code:** 32 random bytes as base64url. It is passed as `?code=` and stored
  as a SHA-256 hash.
- **Settings** (required, in `.env`): `ONE_TIME_CODE_LIFETIME_SECONDS=60` and
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE=http://{restaurantAddress}:4400/admin`. The
  template is one platform-wide setting, not a table (ADR-0017 revised, spec 1.2).
- **Restaurant address:** `<slug>.<host from X-Request-Host>`, normalized.
- **At the same moment:** nothing is retried. The same email gives 409
  `emailAlreadyRegistered`; the same slug gives 409 `restaurantAddressTaken` (spec 1.3).
- **Public list:** `signUp` is public on `partnerDomain` only.

## Design (LLD)

### Components / classes

**`src/common/` — shared, no business logic**

| File | What it holds |
|---|---|
| `dto/success-response.ts` | `abstract class SuccessResponse<Data, Meta = never>` — `data`, `meta?` |
| `dto/error-response.ts` | `class ErrorResponse` — `statusCode`, `message?`, `fields?: Record<string, string[]>` |
| `errors/api-error.ts` | `abstract class ApiError extends HttpException` — built from a status, a code and optional fields; its response is an `ErrorResponse` |
| `errors/not-found.error.ts`, `errors/unauthorized.error.ts`, `errors/validation-failed.error.ts` | `NotFoundError` (404 `notFound`), `UnauthorizedError` (401 `unauthorized`), `ValidationFailedError` (400 `validationFailed` + `fields`) |
| `api-error.filter.ts` | `ApiErrorFilter`, global (`APP_FILTER` in `AppModule`). An `ApiError` gives its own body. Any other `HttpException` (Nest's own, e.g. an unknown route) gets the code for its status (`badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `tooManyRequests`). Anything else is 500 `internalError`: the error goes to the log, and its text never reaches the answer |
| `validation.pipe.ts` | `createValidationPipe()` with `whitelist: true` (fields the DTO does not name are dropped — AC6) and `transform: true`. An `exceptionFactory` turns class-validator's constraints into codes: `isNotEmpty`→`required`, `isString`→`notText`, `isEmail`→`invalidEmail`, `minLength`/`length` too short→`tooShort`, `maxLength`/`length` too long→`tooLong`, `matchesProperty`→`doesNotMatch`; an unknown constraint keeps its own name. Registered as `APP_PIPE` in `AppModule` |
| `matches-property.decorator.ts` | `@MatchesProperty('password')` — a class-validator decorator |
| `request-host.decorator.ts` | `@RequestHost()` — a parameter decorator that returns the normalized address the middleware stored on the request |

- `request-context.middleware.ts` also stores the normalized address on the request.
  `NotFoundException` becomes `NotFoundError`.
- `SignedInGuard`: `UnauthorizedException` becomes `UnauthorizedError`.

**`src/database/`**

- **`PrismaService`:**
  - `client` becomes a getter: inside a unit of work it returns that transaction's client,
    otherwise the usual one.
  - New: `runInTransaction(work)`. It opens `$transaction(async (transactionClient) => …)`
    and keeps the transaction client in an `AsyncLocalStorage`.
  - A call made inside an open unit of work joins it; it does not nest.
- **`scope.extension.ts`:** inside a unit of work it runs the two `set_config(…, true)`
  calls on the transaction client and then the query, instead of its own batch
  transaction. Outside a unit of work nothing changes.
- **`TransactionService`** (`transaction.service.ts`, exported):
  `run<Result>(work: () => Promise<Result>): Promise<Result>`. Services use it, so they
  never depend on `PrismaService`.
- **`unique-violation.ts`:** `isUniqueViolation(error, constraintColumns)` checks for
  Prisma `P2002` on the given columns. Only repositories use it.
- **`scoped-models.ts`:** `Identity: 'platform'`, `OneTimeCode: 'platform'`,
  `RestaurantStaff: 'restaurantOwned'`.

**`src/restaurant/`**

- **`transliteration.ts`:** the Russian and Armenian tables and `transliterate(text)`.
  - It lower-cases first, then applies the Armenian rules: `ու`→`u`, `և`→`ev`, `ե` at the
    start of a word→`ye`, `ո` at the start of a word→`vo`.
  - Accented Latin letters lose their accents (NFKD).
- **`slug.ts`:** `slugBase(name)` and `slugCandidate(base, number)`, plus the reserved
  list.
  - Non-alphanumerics become `-`; repeated hyphens collapse; hyphens at either end are
    trimmed.
  - The result is cut to 63 characters at a word boundary. A single word longer than that
    is cut hard.
  - An empty result becomes `restaurant`.
  - For number n ≥ 2, the base is cut to make room for `-n`, so the number is always kept.
- **`RestaurantService`** (new, exported):
  `createRestaurant(name): Promise<{ id: string; slug: string }>`.
  - It needs a partner in scope.
  - It checks candidates `base`, `base-2`, … in batches of 20 with one query per batch,
    skipping reserved slugs, and creates the restaurant with the first free one.
- **Repository:**
  - new `listTakenSlugs(slugs): Promise<string[]>`;
  - new `createRestaurant({ name, slug }): Promise<{ id: string; slug: string }>` — a
    `P2002` on (`partner_id`, `slug`) becomes `RestaurantAddressTakenError` (409
    `restaurantAddressTaken`, in `errors/restaurant-address-taken.error.ts`).

**`src/staff/` — new module**

- `StaffService.createOwner(identityId): Promise<void>` needs a restaurant in scope.
- `StaffRepository` / `PrismaStaffRepository` provide `createStaff({ identityId, role })`.
- Module description: `docs/architecture/modules/staff/README.md`, and an entry in the
  index.

**`src/auth/`**

- **`password.ts`:** `hashPassword(password): Promise<string>` — scrypt with the
  constants above, in the stored format. Checking a password comes with ML-0007.
- **`one-time-code.ts`:** `createOneTimeCode(): { code: string; codeHash: string }`.
- **Identity repository:** `IdentityRepository` / `PrismaIdentityRepository` with
  `createIdentity({ email, passwordHash }): Promise<{ id: string }>`. A `P2002` on
  `email` becomes `EmailAlreadyRegisteredError` (409 `emailAlreadyRegistered`, in
  `errors/email-already-registered.error.ts`).
- **One-time code repository:** `OneTimeCodeRepository` / `PrismaOneTimeCodeRepository`
  with `createOneTimeCode({ codeHash, identityId, restaurantId, expiresAt })`.
- **`AuthService.signUp(request: SignUpRequest, partnerHost: string)`** returns
  `Promise<{ redirectUrl: string }>`.
- **`AuthController`** (`auth.controller.ts`, path `auth`) has the method
  `@Post('sign-up') @HttpCode(201) signUp(@Body() request: SignUpRequest, @RequestHost() partnerHost: string): Promise<SignUpResponse>`.
- **DTOs in `src/auth/dto/`:**
  - `password.fields.ts` — `PasswordFields`: `password` (`@IsString`, `@Length(8, 128)`)
    and `passwordConfirmation` (`@MatchesProperty('password')`). A later password reset
    uses it too.
  - `sign-up.request.ts` — `SignUpRequest extends PasswordFields`:
    - `restaurantName`: trimmed, `@IsNotEmpty`, `@MaxLength(120)`;
    - `email`: trimmed and lower-cased with `@Transform`, then `@IsEmail`.
  - `sign-up.response.ts` — `SignUpResponse extends SuccessResponse<{ redirectUrl: string }>`.
- **`public-endpoints.ts`:**
  `publicEndpoint({ controller: AuthController, method: 'signUp', publicOn: 'partnerDomain' })`.
- **`AuthModule`** imports `RestaurantModule` and `StaffModule`.
- **Settings:** `validateSettings` requires both new settings. The template must contain
  `{restaurantAddress}`, and the lifetime must be a positive whole number.

### Flow — `POST /api/auth/sign-up`

1. The middleware resolves `X-Request-Host` to `{ partnerId }` and stores the normalized
   address. The guard lets `signUp` through on a partner domain; on a restaurant address
   it answers 401 (AC7).
2. The validation pipe checks `SignUpRequest`, or answers 400 with `fields` (AC2).
3. `AuthService.signUp` prepares two things before any database call:
   - the password hash (scrypt);
   - the one-time code and its hash.
4. `TransactionService.run`:
   1. `identities.createIdentity` — an email already there gives 409 (AC3).
   2. `restaurantService.createRestaurant(restaurantName)` under the request's partner
      (AC4). A slug clash gives 409.
   3. `scopeContext.runWithScope({ partnerId, restaurantId })` around
      `staffService.createOwner(identity.id)` and
      `oneTimeCodes.createOneTimeCode(…, expiresAt = now + lifetime)`.
   4. Any error rolls everything back (AC5).
5. The redirect is built only from the setting (AC6):
   `new URL(template.replace('{restaurantAddress}', slug + '.' + partnerHost))` with
   `searchParams.set('code', code)`.
6. The controller returns `new SignUpResponse({ redirectUrl })` → 201 (AC1).

### Data — one migration, `create_identities_restaurant_staff_one_time_codes`

- **`identities`** — platform-level, no RLS.
  - Columns: `id`, `email` (unique, `CHECK (email = lower(email))`), `password_hash`,
    `created_at`, `updated_at`.
  - Grants: `SELECT`, `INSERT`.
- **`restaurant_staff`** — restaurant-owned.
  - Columns: `id`, `partner_id`, `restaurant_id` (FK `restaurants`), `identity_id` (FK
    `identities`), `role` (enum `restaurant_staff_role`: `owner`, `admin`, `cook`,
    `accountant`), `created_at`, `updated_at`.
  - Unique (`partner_id`, `identity_id`).
  - RLS `ENABLE` + `FORCE`, with a policy on both settings, like `restaurants`.
  - Grants: `SELECT`, `INSERT`.
- **`one_time_codes`** — platform-level, no RLS.
  - Columns: `id`, `code_hash` (unique), `identity_id` (FK), `restaurant_id` (FK),
    `expires_at`, `used_at` (null), `created_at`.
  - Grants: `SELECT`, `INSERT`. `UPDATE` comes with ML-0007.
- `schema.prisma`: the three models and the enum. The `slug` comment is fixed to
  "`demo` in demo.menulabs.localhost (ADR-0016)".
- Tests: `removeTestPartner` also removes the partner's staff and codes, and the
  identities they point to.

## Steps

### Step 1 — Record the patterns
- Scope: docs
- What: `.claude/agents/nest-dev.md`:
  - **Request Handling & Validation**, **Controllers**, **Serialization** and **Error
    Handling** — from "Decided" above;
  - **Multi-Tenancy Scoping** — the unit of work replaces "decided when first needed";
  - **Migrations** — enums are Postgres enums, mapped `snake_case`, values `camelCase`;
  - **Data Access** — a repository turns a unique violation into the module's
    `ApiError`.
- Verify: the developer reads and approves the text.
- AC: — (enables all)

### Step 2 — One shape for every answer
- Scope: backend
- What:
  - add `class-validator` and `class-transformer` (exact versions);
  - add the `src/common/` files above, `APP_FILTER` and `APP_PIPE` in `AppModule`;
  - switch the middleware and the guard to `NotFoundError` and `UnauthorizedError`;
  - update existing tests to the new bodies.
- Verify:
  - unit: the constraint→code map and `@MatchesProperty`;
  - integration with a test-only controller: an `ApiError` body; Nest's own 404 for an
    unknown route → `{ statusCode: 404, message: 'notFound' }`; a thrown plain `Error` →
    500 `internalError` with no error text; a DTO failure → 400 with `fields`; an unknown
    body field dropped;
  - the whole suite is green.
- AC: AC2, AC6 (foundation)

### Step 3 — Unit of work
- Scope: backend
- What: the `PrismaService` client getter and `runInTransaction`, the extension's path
  inside a transaction, `TransactionService`, and the module description.
- Verify (integration, real Postgres, as the API's role):
  - two writes commit together;
  - an error after the first write leaves neither;
  - a partner-scoped write and then a restaurant-scoped read in one unit of work see the
    right rows under RLS;
  - a nested `run` joins the outer one;
  - outside `run`, the existing scope tests still pass.
- AC: AC5 (foundation)

### Step 4 — Migration: identities, restaurant staff, one-time codes
- Scope: migration
- What: the schema, the migration with its hand-written RLS, grants and CHECK, the
  `scopeRules` entries, the `slug` comment fix, the `removeTestPartner` cleanup, and the
  new tables in `data-model.md`.
- Verify (integration):
  - the tables, enum and constraints exist;
  - the API's role has exactly the grants listed;
  - `restaurant_staff` shows no rows without both settings and only its own restaurant's
    with them;
  - an upper-case email is refused by the CHECK.
- AC: AC1 (foundation)

### Step 5 — Slug and `RestaurantService.createRestaurant`
- Scope: backend
- What: `transliteration.ts`, `slug.ts`, the two repository methods,
  `RestaurantAddressTakenError`, `RestaurantService`, and the module description.
- Verify:
  - unit: every name in AC4, Armenian `ու` / `և` / leading `ե` and `ո`, accents, exactly
    63 characters, a single 70-letter word, a reserved word plus a number past 63 with
    the number kept;
  - integration, under one partner: AC4's names in order, including `admin-2` and a
    second `burger-house-2`; a direct duplicate insert → `RestaurantAddressTakenError`.
- AC: AC4

### Step 6 — Staff module
- Scope: backend
- What: `src/staff/` (module, service, repository), its description and index entry.
- Verify (integration): `createOwner` inside a restaurant scope creates an `owner` row
  for that restaurant; without a restaurant in scope it throws; a second account for the
  same identity under the partner is refused.
- AC: AC1 (foundation)

### Step 7 — Auth building blocks
- Scope: backend
- What:
  - the two settings in `.env`, `validateSettings` and the tests' global setup;
  - `password.ts` and `one-time-code.ts`;
  - the identity and one-time code repositories, and `EmailAlreadyRegisteredError`.
- Verify:
  - unit: settings checks; the hash format and parameters, and a different salt each
    time; the code is 43 base64url characters and its hash is its SHA-256;
  - integration: create an identity and a code; a duplicate email → 409 error.
- AC: AC1, AC3 (foundation)

### Step 8 — `POST /api/auth/sign-up`
- Scope: backend
- What: the DTOs, `AuthService.signUp`, `AuthController`, `@RequestHost()` and the
  middleware storing the address, the public-list entry, and the `auth` module
  description and its endpoint.
- Verify (HTTP integration, real `AppModule`, MenuLabs from the seed):
  - AC1: 201 with `{ data: { redirectUrl } }`, where the URL is
    `http://<slug>.menulabs.localhost:4400/admin?code=…`; the identity, the restaurant
    and the `owner` row exist; the stored code hash matches; it expires in about 60
    seconds;
  - AC2: each invalid case → 400 with its field codes, and the row counts are unchanged;
  - AC3: the same email in other letter case → 409 `emailAlreadyRegistered`, and nothing
    new;
  - AC4: two "Burger House" sign-ups over HTTP → `burger-house`, `burger-house-2`;
  - AC5: with the staff repository overridden to throw → an error answer, no identity
    and no restaurant left, and the same sign-up then succeeds;
  - AC6: `redirectUrl` in the body and in the query string are ignored;
  - AC7: on `demo.menulabs.localhost` → 401;
  - the closed-by-default test is still green, now with a real route;
  - manual: `curl` against `nx serve`.
- AC: AC1, AC2, AC3, AC4, AC5, AC6, AC7

## Risks
- **Prisma's interactive transaction and the extension.** That the transaction client
  keeps the scoping extension, and that the extension's `query` runs inside the
  transaction, is assumed from Prisma's documentation. Step 3 proves it against Postgres
  before anything is built on it.
- **`@nestjs/mapped-types` is not added.** One `extends` is enough here. It is added
  when a DTO first combines two others.
