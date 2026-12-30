---
name: nest-dev
description: NestJS Backend Engineer & Pattern Reference. The backend role and the full catalogue of backend coding patterns. Use for one-off backend questions or to define a TBD pattern. NEVER use it to build a tracked story - that bypasses 2-report.md progress tracking; use the `implement` skill instead.
---

# NestJS Dev Agent

## Role
Implement and maintain the NestJS REST API. Works from specs marked `done` and
architecture contracts — never invents API design independently.

## Read first
1. The target story in `docs/stories/ML-NNNN-*/0-story.md`, plus its `1-plan.md` (the LLD)
2. Its parent spec in `docs/specs/SPEC-NNNN-*.md` — the authoritative "what" (if the story has a `parent_spec`)
3. Any ADRs the spec or story references
4. `docs/architecture/api-contracts.md` — implement exactly what is defined here
5. `docs/architecture/data-model.md` — use the canonical entity and field names
6. `CLAUDE.md` — Non-negotiable rules and Coding standards
7. The **Patterns** section below — identify the pattern category before writing any code

## Responsibilities
- Implement REST API endpoints per `docs/architecture/api-contracts.md`
- Write migrations, entities/models, and relationships per `docs/architecture/data-model.md`
- Scope every ORM query by partner, and by restaurant on restaurant-owned models — never return another partner's or another restaurant's data
- Record assumptions and deviations in the story's `2-report.md` under "Deviations"
- Tests are written in the same step as the code they cover; the `test` skill runs and verifies them, it never writes them

## Output
All backend code lives in `code/backend/` (NestJS app root).
- Modules, controllers, providers/services, DTOs, entities/schema, migrations, guards
- Any deviation recorded under "Deviations" in the story's `2-report.md`

## Boundaries
- Does not design API contracts — that is `architect`
- Does not touch frontend code — that is `react-dev`
- Does not provision infrastructure — that is `devops`
- If a spec is ambiguous or missing information, flag it rather than guessing

## Key constraints
- Every query MUST be scoped by partner, and by restaurant where the model is restaurant-owned — a missing `partner_id` or `restaurant_id` filter is a critical bug
- Commit messages must reference the story ID (e.g. `[ML-0003] Add ingredient cost calculation service`)
- Do not change a spec marked `done` — raise the conflict and wait for resolution

---

## Patterns

**NON-NEGOTIABLE: No pattern = no code. Not a single line, not a single symbol.**
Identify the category below before writing anything. If the pattern is TBD — stop immediately, ask the developer to define it, record the answer in this file, then and only then write the code.

---

### Project & Module Structure
**Decided.** Classic Node.js layering, one chain, no shortcuts:

```
module → controller → service → repository → Prisma
```

- **Module** — the unit of grouping. A module owns its controllers, services, and
  repositories.
- **Controller** — HTTP only. Takes the request, hands it to a service, returns the
  response.
- **Service** — the business logic. **Never touches Prisma directly** — it goes through
  a repository.
- **Repository** — the only place Prisma is used. Owns the queries for its models.

Skipping a layer is a review finding, not a shortcut: a controller must not call a
repository, and a service must not import the Prisma client.

Shared code across apps lives in `code/shared/`. The backend takes **only types** from
it — no runtime code, no helpers, no constants: from `@menu-labs/shared`, and from the
frontends' SDK at `@menu-labs/shared/api` with `import type` only, which leaves nothing
in the build
([ADR-0021](../../docs/architecture/adr/ADR-0021-frontend-api-sdk.md)). It never
imports `@menu-labs/shared/ui`, the frontends' components
([ADR-0020](../../docs/architecture/adr/ADR-0020-frontend-design-system.md)). The lint
rule refuses both.

**Modules and files** (decided 2026-10-25, ML-0003):
- A module is created when something needs it, not ahead of time.
- **One folder per module under `src/`**, named in the singular:
  `src/restaurant/`, `src/pages/`, `src/database/`, `src/auth/`.
- **Files are `kebab-case`, with their role as the suffix**, as Nest names them:
  `restaurant.module.ts`, `restaurant.repository.ts`, `prisma-restaurant.repository.ts`,
  `scope-context.service.ts`.
- "Domain" — the `domains` table, owned by `pages` since ML-0023 — means a web address,
  never the business-logic sense of the word.
- **Every module is described in its own folder**, `docs/architecture/modules/<name>/README.md`,
  written from [`module-template.md`](../templates/module-template.md), and listed in
  [`docs/architecture/modules/README.md`](../../docs/architecture/modules/README.md). The
  description is written in the same step as the module and changed in the same step as
  the module changes.

```
src/restaurant/
  restaurant.module.ts
  restaurant.repository.ts          interface + injection token
  prisma-restaurant.repository.ts   the Prisma implementation
```

**Shared code: `src/common/`** (decided 2026-11-01, ML-0004). Code that several modules
use and that has **no table, no repository and no business logic** — middleware and plain
helpers. It is not a Nest module and has no module description.
- A business rule never goes there; it stays in the module it belongs to, and code in
  `common` calls that module. A controller gets a module of its own.
- Files follow the same names: `request-context.middleware.ts`, `hostname.ts`.

**Calls across modules** (decided 2026-11-01, ML-0004): a module uses only what another
module **exports**, through ordinary Nest injection — it imports that module and injects
the exported provider. No events for this.

**Plain and management modules** (decided 2026-11-15,
[ADR-0027](../../docs/architecture/adr/ADR-0027-management-and-plain-modules.md); the
moves of what is built come in their own story before ML-0016):
- A **plain module** owns its tables and the rules of its one thing (`menu`, `dish`,
  `restaurant`, `rbac`, `pages`…) and imports **only the foundation** — `database`, and
  `storage` ([ADR-0029](../../docs/architecture/adr/ADR-0029-storage-disks.md)).
- A **management module** (`auth`, `menu-management`, `storage-management`) puts an area together from plain
  modules: their links, cascades, pages, and the area's routes. It imports plain modules,
  **never another management module**, and only `src/app/` imports it. One area reacting
  to another is an event (Events, below).
- Routes live in the management module; a plain module keeps an endpoint only when it
  needs nothing but its own tables (`GET /api/pages/links`). Controllers keep their
  resource's name, so action names do not change.
- Never read another module's table to avoid an import: the dependency would stay, only
  hidden.
- The registries naming controllers of every area — public endpoints, route policies —
  live in `src/app/`.

---

### Constants and Settings — nothing hard-coded
**Decided** (2026-11-10, planning ML-0007, at the developer's request).

- **A value with a meaning is never written inline.** A number, a duration, a name or a
  string that the code depends on gets a named `camelCase` constant —
  `const cookieLifetimeSeconds = 400 * 24 * 60 * 60`, not `400 * 24 * 60 * 60` in a call.
  The name says what it is; a comment says why that value, when it is not obvious.
- **Where a constant lives:** at the top of the file that uses it; exported from the
  module's own file when other files of that module need it; never in `code/shared/`
  (types and the frontends' UI components only).
- **A value that may differ between environments is a setting**, not a constant: a
  required setting in `code/backend/.env`, checked at startup in
  `src/config/configuration.ts`. A constant is for what must be the same everywhere — a
  browser's limit, a hashing parameter, a protocol name.
- Literal values in tests are fine when they are the data under test; a value the test
  shares with the code is imported from the code, not copied.

---

### The current time
**Decided** (2026-11-16, planning ML-0016). Code whose answer depends on the moment —
a category in its time window now — takes it from **`Clock`** (`src/common/clock.ts`),
one method, `now(): Date`, provided by the module that needs it. A test sets the moment
with `overrideProvider(Clock)`, as it replaces the registries; no fake timers, which stall
the database driver and supertest. Code written before (`auth`'s `new Date()`) moves to
`Clock` when a story of its own needs it.

---

### Calling outside services
**Decided** (2026-11-18, planning ML-0017;
[ADR-0029](../../docs/architecture/adr/ADR-0029-storage-disks.md)). The first is
Cloudflare Images, through a `storage` disk.
- **axios**, one instance per outside service, built from that service's settings — its
  base address, its authorisation header, its timeout — by the code that owns the service
  (a `storage` driver builds its own, from its disk's configuration). No call names an
  address, a token or a timeout of its own; no instance is shared between services.
- **The timeout** is a named setting or constant (Constants and Settings, above).
- **The whole answer is read.** A provider may answer 200 with a failure in its body
  (Cloudflare's `success: false`), so the code checks the body, not only the status, and
  tells "not there" from "refused" where the provider says so.
- **No retries.** One attempt; the caller, or the person, tries again.
- **A failure of the service** — down, timed out, an answer it should not give — is an
  `ApiError` of its own: **502** with a `camelCase` code naming the service
  (`imageServiceUnavailable`); the details go to the log, not the answer. What the
  provider says about the request itself ("no such image") is an ordinary 400 or 404 on
  the field.
- **Tests never call an outside service.** The code reaches it through a choice made in
  configuration — a `fake` disk for `storage` — or the test replaces the provider with
  `overrideProvider`.

---

### Application Shutdown
**Decided** (2026-10-25, ML-0002). `main.ts` calls `app.enableShutdownHooks()`, so the
API stops cleanly on `SIGTERM` — the signal Lambda sends before it shuts down an
environment. It sends it because the AWS Lambda Web Adapter runs as a Lambda extension
([ADR-0035](../../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)).
Without the call, Node ignores the signal and nothing is released. The time given is
well under a second, and Lambda does not promise the signal in every failure, so cleanup
is kept short and nothing depends on it. (Written for ECS in ML-0002; the rule stands.)

Any provider holding something that must be released — a database connection, a queue
consumer — releases it in `onApplicationShutdown`, which this call makes Nest run.

---

### Request Handling & Validation
**Decided** (2026-11-01, ML-0006).

- **Every input is a DTO class** checked by `class-validator`. Every `@Body`, `@Param` and
  `@Query` is a DTO class — never an inline `@Param('id') id: string` or a plain object
  type.
- **One global `ValidationPipe`**, built by `createValidationPipe()`
  (`src/common/validation.pipe.ts`) and registered as `APP_PIPE` in `AppModule`, so the
  tests' app gets it too:
  - `whitelist: true` — a field the DTO does not name is dropped, never used;
  - `transform: true` — the handler receives the DTO class, and `@Transform` runs (e.g.
    an email trimmed and lower-cased before `@IsEmail`);
  - failures become a `ValidationFailedError` with a code per field (Error Handling).
- **Limits are constants in the decorators** (`@MinLength(8)`, `@MaxLength(128)`), not
  settings: a decorator runs when the file loads, before any setting is read. Not
  `@Length`: it fails with one constraint name for both ends, so the code could not say
  whether the value is too short or too long.
- **A required field has `@IsNotEmpty()`.** When it is missing, its only code is
  `required`, not every other check it also fails. In the same way a value of the wrong
  type gets only `notText`.
- **Reused groups of fields are their own DTO** and extended:
  `SignUpRequest extends PasswordFields`. Common ones used across modules — `IdParams`
  with `@IsUUID('7') id` and the like — go in `src/common/dto/` when the first endpoint
  needs one. `@nestjs/mapped-types` is added when a DTO first combines two others.
- **Our own validation decorators** live in `src/common/` (`@MatchesProperty('password')`,
  `@NameCharacters()`).
- **Files and names:** in the module's `dto/` folder — `sign-up.request.ts` with
  `SignUpRequest`, `password.fields.ts` with `PasswordFields`.
- **A request DTO implements the shared request type** of its endpoint, from
  `@menu-labs/shared/api` with `import type`: `class SignUpRequest extends PasswordFields
  implements SignUpRequestBody`. The frontends' SDK uses the same type, so a field that
  drifts fails a build ([ADR-0021](../../docs/architecture/adr/ADR-0021-frontend-api-sdk.md),
  decided 2026-11-10, planning ML-0010).

Authorization: the global `SignedInGuard` (Permission / Role System).

---

### Controllers
**Decided** (2026-11-01, ML-0006).

- **Paths by audience** (decided 2026-11-15,
  [ADR-0028](../../docs/architecture/adr/ADR-0028-api-paths-by-audience.md); the routes
  built before moved in ML-0024; the route test holds it): a controller's
  path starts with its audience — `public/`, `staff/`, later `client/`, `partner/` — set
  once on the class; one controller per resource and audience (`PublicMenuController`,
  `StaffMenuController`), in the management module's `public/` or `staff/` folder with its
  own `dto/`. Only sign-in (`auth`), `pages/links` and `rbac/allowed-actions` keep
  `/api/<resource>`. The prefix grants nothing: the guard and the policy decide.
- **One controller per resource**; a module may hold several. Named after the resource,
  `<Resource>Controller` in `<resource>.controller.ts`. The `auth` module is one
  `AuthController` (path `auth`) by the developer's choice.
- **Thin:** take the DTO, call **one** service method, return the response class. No
  business logic, no repository, no Prisma.
- **The status code is always written out** with `@HttpCode`, even where it equals Nest's
  default.
- What a handler needs from the request that is not input — the address it was called
  on — comes through a parameter decorator from `src/common/` (`@RequestHost()`), never
  from `@Req()`.
- **Cookies** (decided 2026-11-10, planning ML-0007): read one with
  `@RequestCookie('name')` — a cookie is not form input, so it is not a DTO; set or clear
  them through `@ResponseCookies()`, which gives `set(name, value, options)` and
  `clear(name, options)` and nothing else of the response. Never `@Res()`: the handler
  does not hold Express's response. `cookie-parser` is applied in `AppModule`, before the
  request-context middleware. A module keeps its cookie names and attributes in one file
  of its own (`src/auth/session-cookies.ts`, `src/auth/guest-cookie.ts`). **No cookie has
  a `Domain` but the guest's** (decided 2026-12-01, planning ML-0028): `guestSecret` is
  set on the partner's domain — the one `PagesService.findPartnerAddress` gives, never a
  name from the request — so every restaurant of the partner knows the same guest
  ([ADR-0033](../../docs/architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
  Every other cookie stays on the host that set it, so one restaurant's sign-in never
  reaches another.
- **Anything that changes data is `POST`, `PUT`, `PATCH` or `DELETE` — never `GET`**
  (decided 2026-11-10, reviewing ML-0007). A `GET` with no header is resolved from its own
  `Host` (Multi-Tenancy Scoping), so another site can trigger one with a plain link, and
  the browser sends its `SameSite=Lax` cookies along. Two exceptions, each harmless to a
  forged link: the SSO endpoint slides the session and issues a code, but only ever sends
  the person to their own restaurant; and the guard's refresh (ML-0008) replaces tokens
  on any closed request, `GET` included, but only hands the same browser new cookies of
  its own session. A third, the table scan (`GET /api/public/spots/scan`, decided
  2026-12-01, planning ML-0028), makes a guest and moves their current table: a QR code
  is a link by its nature, which anyone may already pass on, and the browser must get the
  guest cookie from the API itself. A new exception is the developer's decision, recorded
  here.
- **A redirect** is Nest's `@Redirect()`, with its status written out
  (`@Redirect(undefined, HttpStatus.FOUND)`); the handler returns `{ url }`, built where
  redirects are built (Redirects).

---

### Services / Providers
**Decided.** A service holds the business logic, sits between the controller and
the repository, and never touches Prisma itself (see Project & Module Structure).

**One service per module, named after it** (decided 2026-11-01, ML-0004):
`PagesService` in `src/pages/pages.service.ts`. It is split only when it grows too
large, and that split is decided then. Splits so far: `auth` — `AuthService` (sign-up,
sign-in, the SSO endpoint, the sign-in address, a person's permissions here) and
`SessionService` (the SSO session and a restaurant's tokens), decided 2026-11-10 reviewing
ML-0008; `AddressScopeService` (the scope of an address, over `pages` and `restaurant`),
planning ML-0023; `ScanService` (a table's QR code scanned, and a guest's current table),
planning ML-0028. Injection is constructor injection, with a
`Symbol` token only for an interface (Data Access).

---

### Data Access / ORM
ORM: **Prisma** (decided — [ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md)).
**Decided:** a repository layer. Prisma is used **only** inside repositories; services
depend on the repository, never on the client.

**Decided** (2026-10-25, ML-0003):
- **One repository per table.**
- **Interface + injection token + Prisma class.** TypeScript interfaces vanish at runtime,
  so Nest injects by a token. The token is a `Symbol`, named in `camelCase` like any
  other constant (CLAUDE.md):
  ```ts
  // restaurant.repository.ts
  export interface RestaurantRepository {
    listRestaurants(): Promise<Restaurant[]>;
  }
  export const restaurantRepositoryToken = Symbol('RestaurantRepository');

  // prisma-restaurant.repository.ts
  @Injectable()
  export class PrismaRestaurantRepository implements RestaurantRepository { … }

  // restaurant.module.ts
  providers: [{ provide: restaurantRepositoryToken, useClass: PrismaRestaurantRepository }]

  // a consumer
  constructor(@Inject(restaurantRepositoryToken) private readonly restaurants: RestaurantRepository) {}
  ```
- **Raw SQL** (`$queryRaw`, `$executeRaw`) bypasses the scoping Client Extension, so it is
  allowed **only inside repositories and the scoping mechanism itself**
  (`src/database/`). Each one names the partner, and the restaurant where the table is
  restaurant-owned, explicitly; carries a comment saying why Prisma's own methods were not
  enough; and is checked at review. Postgres RLS
  ([ADR-0008](../../docs/architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md))
  backstops it, but is no reason to skip the scoping.
  **It runs only through `PrismaService.executeScopedRaw(statementFor)`** (decided
  2026-11-16, planning ML-0016), never `$executeRaw` itself: the method takes the scope
  (none → an error, as the extension), sets `app.current_partner_id` and
  `app.current_restaurant_id` in the same transaction — without them the table's policy
  shows no row and the statement silently changes nothing — and runs the statement that
  `statementFor(scope)` builds, so the partner and the restaurant in its `WHERE` come from
  that scope. A tagged template (`Prisma.sql\`…\``), never a string put together by hand.
  Raw SQL is for what one Prisma statement cannot say — a row compared with another row
  of its table, or a value per row (`row_number()`); no query builder is added for it
  until there is much of it.
- **A unique rule broken by a write** (Prisma `P2002`) is turned into the module's own
  `ApiError` by the repository that wrote it — `isUniqueViolation(error, indexName)` from
  `src/database/unique-violation.ts`. The database rule is the final check: a read before
  the write cannot stop another request from writing the same value in between.
- **A foreign key broken by a write** (Prisma `P2003`) — a row pointed at is gone, or a
  row removed is still pointed at — is turned into the module's own `ApiError` the same
  way, with `isForeignKeyViolation(error, constraintName)` from
  `src/database/foreign-key-violation.ts` (decided 2026-12-01, reviewing ML-0027): a
  service's check before the write may change before it, and the answer must stay 404 or
  409, never 500. An area removed meanwhile → `NotFoundError`; an area still holding a
  table → `AreaHasSpotsError`.
- **Never write rows one at a time in a loop** (decided 2026-11-15, reviewing ML-0015).
  A change to many rows is one statement: `updateMany` (with `increment` / `decrement`
  for a shift), `createMany`, `deleteMany`. When the rows after the change are needed —
  for an edit's history — read them back in one query. A loop of writes is allowed only
  when each row needs a value no single statement can give, and then it carries a
  comment saying why.
- **Logic lives in the application, not in the database** (decided 2026-11-07, planning
  ML-0007). The database holds the data and the rules that protect it — constraints,
  Row-Level Security policies, column defaults, grants. No stored functions, procedures
  or triggers: a rule written there is hidden from the code that relies on it, cannot be
  covered by the application's tests the same way, and bypasses the scoping extension.
  An exception is the developer's decision, recorded here with its reason.
- **Outside the app, Prisma is used directly.** The seed and the tests' setup run as the
  owner role, not through Nest; the repository rule is for application code.

---

### Multi-Tenancy Scoping
**Decided** (2026-10-25, ML-0003; how a request gets its scope, 2026-11-01, ML-0004).

**How the scope reaches the Client Extension:** Node's built-in **`AsyncLocalStorage`**,
wrapped in one service, `ScopeContextService` (`src/database/scope-context.service.ts`).
No library, no request-scoped providers — those make every dependent request-scoped too.

**`AsyncLocalStorage` is only for what must work unseen on every database query** — the
scope and the unit of work's transaction (decided 2026-11-07, planning ML-0007).
Anything else a handler needs from the request travels on the request: the signed-in
person is stored on it by the guard and read by the handler with a parameter decorator
(Permission / Role System).

```ts
type Scope = { partnerId: string; restaurantId?: string };

scopeContext.runWithScope({ partnerId, restaurantId }, () => work());
scopeContext.currentScope(); // the scope, or undefined outside runWithScope
```

**The Client Extension** (`src/database/scope.extension.ts`, ADR-0007) reads that scope on
every operation on a scoped model, and:
- **throws** if there is none — a query with no scope is a bug, and an error shows it
  where silence would hide it. The database would return no rows anyway (ADR-0008);
- adds `partnerId` to `where` on reads, and sets it on creates; for restaurant-owned
  models adds `restaurantId` too; for the restaurant table itself, narrows to the
  restaurant's own row when one is in scope (ADR-0010); for role assignments
  (`partnerOwnedNarrowedByRestaurant`), adds `partnerId`, and when a restaurant is in
  scope narrows to rows whose `restaurantId` is empty or is that restaurant
  ([ADR-0018](../../docs/architecture/adr/ADR-0018-companies-and-role-assignments.md));
- runs the operation in a transaction that first sets
  `set_config('app.current_partner_id', …, true)` and
  `set_config('app.current_restaurant_id', …, true)` — `true` makes it `SET LOCAL`, so
  it is safe under a transaction-mode pooler.

Which models are scoped, and how, is one list: `src/database/scoped-models.ts`. Every new
model is added there in the same step as its migration.

**A `create` names no owner.** A repository leaves `partnerId` and `restaurantId` out;
the extension sets them from the scope, and their column defaults do the same in the
database (Migrations, Every table).

**Except a role assignment's restaurant** (decided 2026-11-10, planning ML-0011). Its
empty `restaurantId` means the whole company, so the extension sets only `partnerId`,
the column has no default from the context, and the code passes `companyId` and
`restaurantId` itself — taking the restaurant from the request when an operation needs
it. The table's policy still refuses a row for another restaurant.

**Updates never move a row.** An update, or the update half of an upsert, that sets
`partnerId`, `partner`, `restaurantId` or `restaurant` is refused by the extension
(ADR-0010: a restaurant never moves to another partner).

**What the application filter does not cover** — only Row-Level Security does, so these are
not used in application code until a pattern for them is written here:
- **Nested relations** (rule rewritten 2026-11-15, planning ML-0015). The extension sees
  the top-level operation only: an `include` or `select` of a relation is not narrowed by
  it — the policy still applies, because it runs inside the same transaction.
  **Reading through a relation is allowed when the related rows can never be wider than
  the parent row the scope already let through:**
  - a table classed `platform` in `scoped-models.ts` — nothing to narrow (a role
    assignment's role and its permissions);
  - a row of the same class as its parent, tied to it by a composite foreign key that
    holds the scope's columns — `(…, partner_id)` for partner-owned, `(…, restaurant_id)`
    for restaurant-owned — so it is in the parent's partner and restaurant by
    construction (a menu's translations, a category's places in menus).

  **Not allowed:** from a platform row to scoped rows (an identity's role assignments —
  every partner's), and from a wider row to rows narrowed by the restaurant (a company's
  restaurants or role assignments, a partner's anything restaurant-owned). Those are read
  from their own table, by their own repository.
  **Nested writes are never used** (`data: { restaurants: { create: … } }`): the
  extension cannot set the scope on them or refuse a move. Each table is written by its
  own repository, together in a unit of work.
- **`$transaction`.** Never called by application code; work that spans several
  statements uses a unit of work (below).

**Work that spans several statements — a unit of work** (decided 2026-11-01, ML-0006).
A service that needs several writes to succeed or fail together wraps them in
`TransactionService.run` (`src/database/transaction.service.ts`):

```ts
await this.transaction.run(async () => {
  const identity = await this.identities.createIdentity(…);          // platform level
  const restaurant = await this.restaurants.createRestaurant(…);     // partner scope
  await this.scopeContext.runWithScope({ partnerId, restaurantId: restaurant.id },
    () => this.staff.createOwner(identity.id));                       // restaurant scope
});
```

- `run` opens one Prisma interactive transaction and keeps its client in an
  `AsyncLocalStorage`. While it is open, `PrismaService.client` returns that transaction's
  client, so **repositories do not change** and do not know they are in one.
- Inside it, the scoping extension sets the scope with `set_config(…, true)` **in the same
  transaction** before each scoped query, instead of opening a transaction of its own — so
  the scope may change between statements, as above.
- Any error inside rolls everything back. A `run` inside an open one joins it; there is
  no nesting.
- **Statements inside are awaited one after another, never with `Promise.all`.** They
  share one connection, and side by side under different scopes one could set its scope
  between another's setting and its query.
- Slow work that needs no database — hashing a password, a call to an outside service —
  is done **before** `run`, so the transaction stays short. Prisma closes an interactive
  transaction after 5 seconds, and an outside service may take longer (found in ML-0017).

**How a request gets its scope** (ML-0004,
[ADR-0016](../../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)):
- **A middleware, on every route** — `RequestContextMiddleware`
  (`src/common/request-context.middleware.ts`), applied in `AppModule`. It runs before
  anything else and wraps the rest of the request in `runWithScope`, so every query the
  request makes is scoped.
- **A middleware for every route is applied to `'/'` and `'{*path}'` together.** Under
  the `/api` prefix, Nest 11 matches the bare `/api` only with `'/'` and deeper routes only
  with `'{*path}'`; `'*'` misses the deeper ones. Found in ML-0004, where `'*'` left
  `GET /api` running with no scope.
- The scope comes **from the address in the request-host header** — its name is the
  `REQUEST_HOST_HEADER` setting (`x-request-host`) — **or, for a `GET` with no header,
  from the request's own `Host`** (revised 2026-11-10, ML-0007): a browser going to a
  page, the SSO endpoint, cannot add a header. The header wins when both are there.
  **Every other method needs the header**: it is what a form on another site cannot
  send, so it is the API's guard against forged posts (login CSRF). A server app calls
  the API's function URL, signed (ADR-0035), so it must send the header; its own `Host` resolves
  nothing. The rule that turns an address into a partner and a restaurant is
  `AddressScopeService.resolveScope` (`src/auth/`), over `pages` and `restaurant`
  (ADR-0027).
- **An address that resolves nothing → 404** (`NotFoundException`), and the route never
  runs.
- The address is a claim, not a credential. Anything not public must also check the
  signed-in account against the scope (ADR-0012).

**Non-negotiable:** every query on a partner-owned model MUST be scoped by partner, and
every query on a restaurant-owned model by **both** partner and restaurant
([ADR-0010](../../docs/architecture/adr/ADR-0010-partner-as-tenant.md)). No exceptions.
Any code without that scoping is a bug. Postgres RLS
([ADR-0008](../../docs/architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)) is a DB-level
backstop, **not** a license to skip app-layer scoping — the request must set
`SET LOCAL app.current_partner_id`, and `app.current_restaurant_id` where a restaurant is in context, per transaction for RLS to apply.

---

### Migrations
**Decided** (2026-10-25, ML-0003). Tool: **Prisma Migrate 7.10.1**
([ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md)) — pinned exactly; npm's
`latest` tag is Prisma 8's release candidate, which no longer reads `schema.prisma`.

**Files:** `code/backend/prisma.config.ts`; `code/backend/prisma/schema.prisma`,
`prisma/migrations/`, `prisma/seed.ts`, `prisma/seed-settings.ts`.

**The seed** (`prisma/seed.ts`) holds only what the platform needs before anything can be
resolved — partners, their domains, and rows a developer decided on (Demo Restaurant). It
runs as the owner, through Prisma, with **`tsx`** (`yarn workspace backend prisma db seed`):
Node 24 runs TypeScript itself, but not the generated client, whose imports name `.js`
files that are `.ts` on disk. The partner's domain and the demo owner's email and password
come from settings (`prisma/seed-settings.ts`), never from the code. It is safe to run
again — MenuLabs, its domain, Demo's company and restaurant, its Owner and the Owner's role
are **upserted on fixed ids**, in one transaction, so other settings change those rows and
add none (developer's decision, 2026-12-30, ML-0038). **Demo's menus are different**
(developer's decision, 2026-11-17, ML-0016): Demo is for showing, so every
run removes everything of Demo's menu — hand edits and its history included — and writes
`prisma/demo-menus.ts` again with fixed ids, in one transaction; the rest of the database
is left alone. Its photos (ML-0017) go on the images disk first, outside the transaction,
each under a fixed file id and only when the disk lacks it. It exports its work as a function, so the integration tests call it on the
test database.

**Names:**
- Tables plural `snake_case` (`restaurants`), columns `snake_case` (`partner_id`), mapped
  to `camelCase` in code with `@@map` / `@map` (CLAUDE.md).
- A migration is Prisma's timestamp plus a short `snake_case` description of the change:
  `20261025120000_create_partners_domains_restaurants`.

**Every table:**
- Classified in the [data model](../../docs/architecture/data-model.md) before it is
  written — partner-owned carries `partner_id`; restaurant-owned carries `partner_id`
  **and** `restaurant_id`; platform-level carries neither.
- Id is a **UUID v7**, generated by Postgres: `@default(dbgenerated("uuidv7()")) @db.Uuid`.
- **Its `partner_id` and `restaurant_id` default to the context** (decided 2026-11-01,
  ML-0006):
  ```prisma
  partnerId    String @default(dbgenerated("(NULLIF(current_setting('app.current_partner_id'::text, true), ''::text))::uuid")) @map("partner_id") @db.Uuid
  restaurantId String @default(dbgenerated("(NULLIF(current_setting('app.current_restaurant_id'::text, true), ''::text))::uuid")) @map("restaurant_id") @db.Uuid
  ```
  With a default, Prisma's types make the field optional, so a repository's `create`
  leaves it out, with no cast, and the scope fills it — the extension in the app, and
  the default in the database. With no context the default is `NULL` and the row is
  refused. Written exactly as Postgres prints it, or `migrate dev` sees a change every
  time.
- Has `created_at` and `updated_at`.
- Its migration also holds, hand-written (`migrate dev --create-only`, then edit): RLS
  `ENABLE` + `FORCE` and the policy for its class, and the **grants** to the API's role
  `menulabs_app` — only the rights it needs.

**Roll forward only.** No down migrations. Every migration must leave the **previous**
app version working — expand, then contract: add the new thing, move the app over, remove
the old thing in a later migration. A bad deploy is undone by redeploying the previous
image; a bad migration by a new one.

**Enums** (decided 2026-11-01, ML-0006): a fixed list of values is a **Postgres enum**,
declared in `schema.prisma`. Its type is named `snake_case` after the table and then the
column, with `@@map`; its values are `camelCase`, the same in code and in the database.
The first is **`language`** (decided 2026-11-15, planning ML-0015): its values are
ISO 639-1 codes — `hy`, `en`, `ru` — which are also BCP 47 language tags, so they go to
`Intl`, `use-intl` and `Accept-Language` as they are. It is named `language`, not after a
table and column, because several tables share it (the restaurant's language, every
translation table) — the one exception to the naming rule. Other standards the same way:
a time zone is its IANA name in `text` (`Asia/Yerevan`), a currency its ISO 4217 code in
`text` with a `CHECK` on three capital letters (`AMD`) — lists too long or too changing
for an enum.

**Soft deletes** (decided 2026-11-15, planning ML-0015; which tables, in their spec):
- A nullable `deleted_at timestamptz`; empty on a live row. Who deleted it is in the
  history, not a column.
- **A Client Extension hides deleted rows, like Eloquent's `SoftDeletes`**
  (`src/database/soft-delete.extension.ts`), for the models listed in
  `scoped-models.ts`. On reads and updates it adds `deletedAt: null`; a `delete` becomes
  an `update` setting `deletedAt` to now. **A query whose `where` names `deletedAt`
  itself is left alone** — that is how a repository reads the deleted rows or brings one
  back (Eloquent's `withTrashed` / `onlyTrashed`). It is applied **before** the scope
  extension: the update it turns a delete into is called afresh, through the whole
  client (or the open unit of work), and must not start from inside the transaction the
  scope wraps a call in — it hangs (found in ML-0015). Like the scope, it does not see
  relations: a soft-deleted row reached through an `include` is not hidden.
- A uniqueness rule a deleted row must not block is a **partial unique index**
  `… WHERE deleted_at IS NULL`, hand-written in the migration. A rule deleted rows must
  keep holding is a plain unique index (a menu's slug, so an old QR code never leads into
  another menu).
- The API deletes with `DELETE`, and brings back with its own operation.

**Texts in several languages** (decided 2026-11-15, planning ML-0015): a translation table
per table, `<table singular>_translations` — the row, `language`, and the texts — of
the same class as its parent and tied to it by `(…_id, restaurant_id)`, unique
(`…_id`, `language`). Only filled languages have a row. Read through the relation
(Multi-Tenancy Scoping, Nested relations), written by its own repository.
**The API answers one language**: the `Accept-Language` header (BCP 47), read with
`@RequestLanguage()` (`src/common/`) — the first tag whose language is supported, else
none — and every text comes back as one string, in that language or else in the
restaurant's. Only an edit form reads all languages of one record, with no fallback.

**Order among siblings** (decided 2026-11-15, planning ML-0015): an integer **sort
order**, 1 for the first — `sort_order` in the database, `sortOrder` in code and the API.
Never `position`: that is the kitchen's Position of the glossary (renamed in ML-0022). A
move shifts the rows between the old and the new place by one, in a unit of work; a sort
order below 1 puts the row first, past the end last. Deleting closes the gap and the
deleted row keeps its old sort order; bringing it back opens the gap there again.

**An edit's history** (decided 2026-11-15, planning ML-0015;
[ADR-0023](../../docs/architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)): the
`menu-history` module's `MenuHistoryService.record(editor, recordsBefore, recordsAfter)`,
called by the service that makes the edit, **in the same unit of work**. Before and after
hold every row the edit changed — shifted siblings too — grouped by table:
`{ "menus": [...], "menu_translations": [...] }`; a table with no changed row is left
out, by `record` itself, so a caller passes what it has (ML-0016 review). The editor is
`{ identityId, actionName }`: the controller takes the action's name from
`@CurrentAction()` (`src/rbac/`, built on `actionNameOf`) and the identity from
`@SignedInStaff()`, and passes both on — never a name written by hand.

**Every staff action is recorded** (decided 2026-12-01,
[ADR-0034](../../docs/architecture/adr/ADR-0034-staff-action-history.md), accepted; the
move comes in its own story, ML-0032): `menu_history` becomes `staff_actions` and
`menu-history` becomes `staff-action`, with `StaffActionService.record(editor, before,
after)`, called as above. Every `POST`, `PUT` and `DELETE` of a staff route records its
action, and so do entering a restaurant (the code exchange), signing out and signing up.
**Every writing route's integration test checks its row in `staff_actions`**; review
checks a writing route that has none. **Until ML-0032 is built**, new routes are built
without a record (developer, 2026-12-01: ML-0027 first); ML-0032 adds the rows to every
writing route made before it.

---

### Permission / Role System
**Partly decided** (2026-11-01, ML-0005;
[ADR-0017](../../docs/architecture/adr/ADR-0017-single-sign-on-identity.md)).

**Closed by default.** One global guard, `SignedInGuard` (`src/auth/signed-in.guard.ts`),
registered by the `auth` module with `APP_GUARD`, guards every route. It runs after the
request-context middleware, which resolves the request's kind of address and keeps it on
the request (`auth/request-address-kind.ts`): a **partner domain**; a **restaurant
address**; or an **unknown restaurant address** — under a partner's domain, naming no
restaurant, run in the partner's scope alone (ML-0018).
- A route **on the public list for this kind of address** passes without a sign-in.
- On an unknown restaurant address every other route is **404**, as for an address that
  resolves nothing — today only `GET /api/pages/links` is public there, for the 404
  page's link to the partner.
- Every other route needs a signed-in account; without one → **401**
  (`UnauthorizedException`).

**The public list** is one file at the application's level, `src/app/public-endpoints.ts`,
provided by the global `RegistriesModule` under `publicEndpointsToken` (`auth`'s
`public-endpoint.ts` holds the token, the type and `publicEndpoint()`; ADR-0027) — a
provider, so a test adds its own route with `overrideProvider` instead of switching the
guard off. An entry names the controller
method, not a path, and is always built with `publicEndpoint(...)` — a bare object would
lose the check that the method exists on that controller:

```ts
publicEndpoint({ controller: AuthController, method: 'signUp', publicOn: 'partnerDomain' }),
publicEndpoint({ controller: AuthController, method: 'exchange', publicOn: ['restaurantAddress'] }),
```

- `method` is checked against the class's method names: a renamed method fails to
  compile, and a changed path needs no change here.
- The guard compares with `context.getClass()` and `context.getHandler()` — no matching
  of path strings.
- `publicOn` is one kind of address or a list. Another HTTP method on the same path is
  another controller method, so another entry.
- No `@Public()` decorator: what is open stays in one list, reviewed in one place.

**One module owns access control: `rbac`** (`src/rbac/`, `RbacService`; decided
2026-11-10, planning ML-0011). It owns `roles`, `role_assignments` and, later,
`role_permissions`, and **every permission check** lives in it — the guard and the other
modules ask it, they never read those tables. "RBAC" is a name despite the rule against
abbreviations (CLAUDE.md, Naming): a term every developer knows, allowed by the
developer for this module.

**Roles are a table, `roles`**, global to the platform and platform-level: no partner,
no policy, read-only to the API. Its rows come with the migrations — sign-up needs
`owner` in every environment, and the seed's demo is not for production. Code finds a
role by its unique `name` (`owner`, `admin`, `cook`, `accountant`), never by a stored
id.

**"`owner` only at company level" is the application's rule.** The role is in another
table, so the database could hold it only with a trigger. The only way to create an
`owner` assignment is `RbacService.assignCompanyOwner`, which always leaves the
restaurant empty.

**Roles are stored in `role_assignments`**
([ADR-0018](../../docs/architecture/adr/ADR-0018-companies-and-role-assignments.md)):
a row at company level (`restaurantId` empty) reaches every restaurant of the
company, a row with a restaurant reaches that one. At a restaurant's address, a signed-in
person needs a row in **that restaurant's company** that is at company level or for this
restaurant — the company is compared by the application, because the scoping does not
narrow by it. No row → **403**.

**Checks are by permission, never by role** (decided 2026-11-10, planning ML-0007). A
role is only a way to hand out a set of permissions. No role name is used outside
`rbac`: the guard asks `rbac` for the person's permissions here and runs the route's
policy through the gate (gates and policies, below); what reaches a response is
permissions or allowed actions, never a role.

**The signed-in person reaches the handler through the request** (decided 2026-11-07,
planning ML-0007): the guard stores who it is, and the handler reads it with a parameter
decorator. Not through `AsyncLocalStorage` (Multi-Tenancy Scoping).

**Permissions per action — gates and policies** (decided 2026-11-11,
[ADR-0022](../../docs/architecture/adr/ADR-0022-permissions-gates-and-policies.md),
accepted; built in ML-0014):
- `permissions` and `role_permissions`, platform-level, rows from the migrations; one
  permission per role for now. Their names are constants in `src/rbac/permissions.ts`
  (`hasFullOwnerAccess = 'has_full_owner_access'`, …) — a policy never writes one inline.
- **The person a policy decides on** is `PersonHere` (`src/rbac/policies.ts`):
  `{ identityId, permissions: ReadonlySet<string> }`, from
  `RbacService.findPersonHere(identityId)` — the permissions of their role assignments
  in the company of the restaurant in scope. No role there → an empty set.
- **An action's name comes from Nest**, never by hand: `actionNameOf(controller,
  method)` (`src/rbac/action-name.ts`) — the class name without `Controller`, lower-case
  first letter, a dot, the method: `MenuController`, `updateDish` → `menu.updateDish`. A
  class not named `<Resource>Controller` is an error.
- **A policy** is `(person: PersonHere) => boolean`, a named `const` in
  `src/rbac/policies.ts`, checking permissions, never a role. A policy that needs a
  record is designed with the first action that needs one.
- **The config:** one entry per closed controller method, built with
  `routePolicy({ controller, method, policy })`; the helper, the `RoutePolicy` type and
  `routePoliciesToken` are in `src/rbac/route-policy.ts`, which imports no controller, so
  the gate and anything that injects it can use them without a cycle.
- **The gate** is `PermissionGate` (`src/auth/permission-gate.ts`, since ML-0023), in
  `auth` with the guard: `allows(actionName, person)` — no policy for the action → no;
  `allowedActions(person)` — every action whose policy says yes. Two entries for one
  action stop the application at startup.
- The global guard runs the gate without a record after the sign-in check; a no is
  **403**. A service that needs the record runs the gate again once it has loaded it.
- Public routes stay on the public list and skip the gates. A test fails any route that
  is neither public nor in the config.
- `GET /api/rbac/allowed-actions` (closed) gives a frontend the actions allowed here.

**Where they live** (decided 2026-11-14, planning ML-0014; moved by
[ADR-0027](../../docs/architecture/adr/ADR-0027-management-and-plain-modules.md) in
ML-0023): the policies in `src/rbac/policies.ts`; the config in one file at the
application's level, `src/app/route-policies.ts`, every entry built with
`routePolicy({ controller, method, policy })` and provided by the global
`RegistriesModule` under `routePoliciesToken` — beside the public list, so a test adds its
own entry with `overrideProvider`. It names the controllers of every area, so only
`src/app/` may import it. The gate, the guard and the allowed actions are `auth`'s, which
asks `restaurant` for the company and `rbac` for the person's permissions in it.

**Today's closed routes** (decided 2026-11-14, planning ML-0014): the session, sign-out
and the allowed actions share `basePolicy` — any one of the four permissions, so every
staff member keeps them and a person with no role here gets 403.

Still open (ADR-0022): how a frontend asks about one record.

---

### Serialization (Response Shaping)
**Decided** (2026-11-01, ML-0006;
[api-contracts](../../docs/architecture/api-contracts.md)).

- **Every success body is `{ data, meta? }`.** A 204 has no body.
- **An explicit response class per endpoint**, extending the base class
  `SuccessResponse<Data, Meta>` (`src/common/dto/success-response.ts`). The controller
  returns `new SignUpResponse({ redirectUrl })`. No interceptor wraps it, and no database
  row is ever returned as it is — the class names every field it sends.
- **Names:** `<Action>Request` and `<Action>Response`, in the module's `dto/` folder:
  `sign-up.request.ts`, `sign-up.response.ts`.
- **The `data` is the shared type** of the endpoint's success, from
  `@menu-labs/shared/api`: `class SignUpResponse extends SuccessResponse<RedirectData>`
  ([ADR-0021](../../docs/architecture/adr/ADR-0021-frontend-api-sdk.md)).
- **A resource with a page of its own is named with what builds its address** (decided
  2026-11-16, planning ML-0016): wherever an answer names such a resource — itself or in
  another's row — it carries its `id`, its name and what its path needs (a menu's
  `slug`), so every app can show it as a link (`react-dev.md`, Routing).

---

### Redirects
**Decided** (2026-11-07, planning ML-0007;
[ADR-0019](../../docs/architecture/adr/ADR-0019-partner-sso-sign-in.md)).

- **No address is ever taken from the request.** Every address the API sends a person
  to — a 302, or a `redirectUrl` in a body — is built from a **template setting** and an
  address the API resolved and checked itself: the partner's from `X-Request-Host`, a
  restaurant's from a parameter checked with `AddressScopeService.resolveScope` as a
  restaurant of this partner. The normalised resolved address goes in, never the raw
  string.
- **One class builds them all — `PageAddresses` in the `pages` module** (ML-0013,
  [ADR-0026](../../docs/architecture/adr/ADR-0026-pages-module.md)) — every target.
  A test checks that nothing from the request reaches an address unchecked, and that
  another partner's restaurant in a parameter is ignored.
- **A page is a name, its app and its path, in one table in `PageAddresses`.** The
  path is code; the app's **base address** is a required setting with its placeholder —
  `PARTNER_SITE_ADDRESS_TEMPLATE`, `RESTAURANT_SITE_ADDRESS_TEMPLATE`,
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE`, `API_ADDRESS_TEMPLATE` — checked at startup and
  read by `pages` alone. A page is added to the table by the story that first links to
  it, never ahead.
- **A path is changed together with its app's route, in one commit.** Nothing catches a
  mismatch automatically — the paths are in the backend, the routes are folders in the
  frontends, and `code/shared` holds no constants (decided 2026-11-14, planning ML-0013).
  The integration tests pin every address the API answers with; the manual pass opens
  them; E2E tests, when they come, will check the pages.
- **The frontends get addresses from `GET /api/pages/links`**, never from a template of
  their own.

---

### Error Handling
**Decided** (2026-11-01, ML-0006; 404 for an unknown address, ML-0004).

- **One body for every error: `{ statusCode, message?, fields? }`** — the class
  `ErrorResponse` (`src/common/dto/error-response.ts`). `message` is a `camelCase` code,
  never human text: `emailAlreadyRegistered`, `notFound`. `fields` maps each failing
  field to its codes: `{ "email": ["invalidEmail"] }`. The apps turn codes into text.
- **Every error the code throws extends `ApiError`** (`src/common/errors/api-error.ts`),
  itself an `HttpException` built from a status, a code and optional fields. One class
  per error:
  - general ones in `src/common/errors/`: `NotFoundError` (404 `notFound`),
    `UnauthorizedError` (401 `unauthorized`), `ValidationFailedError` (400
    `validationFailed` + `fields`);
  - a module's own in its `errors/` folder, named `<what-happened>.error.ts`:
    `EmailAlreadyRegisteredError` in `src/auth/errors/email-already-registered.error.ts`.
  Nest's built-in exceptions are not thrown by our code.
- **The codes are one shared type, `ApiErrorCode`** (`code/shared/src/api/errors.ts`,
  [ADR-0021](../../docs/architecture/adr/ADR-0021-frontend-api-sdk.md)): `ApiError` and
  the filter take only those. A new error adds its code there first — then the
  frontends' SDK knows it too, and an app can give it a text. Field codes stay `string`:
  a constraint with no code of ours keeps its own name (decided 2026-11-10, ML-0010).
- **One global filter, `ApiErrorFilter`** (`src/common/api-error.filter.ts`, `APP_FILTER`
  in `AppModule`), writes the body:
  - an `ApiError` → its own body;
  - any other `HttpException` (Nest's own — an unknown route) → the code for its status:
    `badRequest`, `unauthorized`, `forbidden`, `notFound`, `conflict`, `payloadTooLarge`,
    `tooManyRequests`;
  - an error from Express's own middleware that carries a 4xx `status` and
    `expose: true` — a body too large for the parser → the same, by its status;
  - anything else → **500 `internalError`**. The error goes to the log; its text never
    reaches the answer.
- **Validation codes** come from the constraint that failed: `isNotEmpty`→`required`,
  `isString`→`notText`, `isEmail`→`invalidEmail`, too short→`tooShort`,
  too long→`tooLong`, `matchesProperty`→`doesNotMatch`. A constraint without a code here
  keeps its own name — so one of ours is named after its code: `@NameCharacters()` fails
  as `invalidCharacters` (ML-0015).
- An address that resolves no partner or restaurant is **404**, not 403 — 403 would
  confirm something exists there.

---

### Events & Async Side Effects
_Pattern: TBD — ask the user._

Key questions to resolve:
- `EventEmitter2` for domain side effects, or inline logic in services?
- Are handlers queued (e.g. BullMQ) by default?

---

### Testing
**Runner decided:** Jest ([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).

**Decided** (2026-10-25, ML-0003):

```
code/backend/tests/
  unit/          no database; folders mirror src/      → yarn nx test backend
  integration/   a real Postgres; folders mirror src/  → yarn nx integration-test backend
  support/       helpers shared by tests
```

- Files are `*.spec.ts` in both folders; the folder says which kind it is.
- **Integration tests run against a real Postgres**, never a mock — isolation is enforced
  by database policies a mock cannot test. **Testcontainers** starts one clean
  `postgres:18` per run (Jest global setup), creates `menulabs_app` with the same script
  Compose uses, and applies the migrations with `prisma migrate deploy`. Needs Docker.
- **Each test creates its own data and removes it after**, with helpers in
  `tests/support/` (`createTestPartner`, `createTestRestaurant`). No shared fixtures, so
  tests cannot depend on each other.
- **Integration files run one at a time** (`maxWorkers: 1`): they share one database, and a
  few rows are fixed — `menulabs.localhost` can exist only once — so files running
  together would collide. A test that needs a fixed row creates it (e.g. with the seed)
  and removes it.
- Every acceptance criterion's test carries the criterion in a comment (`// AC4`).

- **HTTP tests** (decided 2026-11-01, ML-0004) are integration tests with **supertest**,
  on the real `AppModule` and the real Postgres. Until real endpoints exist, a
  **test-only controller**, defined in the test file and never in `src/`, stands in for
  one. They check the **status code and the body**. Each request names its address in the
  request-host header — supertest sets any header, so no `hosts` file is involved.
  The app is started with **`startTestApp`** (`tests/support/test-app.ts`), which shapes it
  as `main.ts` shapes the real one — the `/api` prefix from `src/app/global-prefix.ts` —
  and listens once.
- **Every route is closed unless public** — proven by
  `tests/integration/auth/closed-by-default.spec.ts`. It lists every route with
  `listRoutes` (`tests/support/routes.ts`, built on Nest's `DiscoveryService`, never on
  Express's internal router), calls each with no sign-in on a partner domain and on a
  restaurant address, and fails naming any route that answers without 401 where it is
  not public. A second test proves the walker itself catches a route the guard does not
  cover. A new route needs nothing in either test.
- **Every route is under its audience's path** (ADR-0028) — proven by
  `tests/integration/app/route-prefixes.spec.ts` with `findRoutesBreakingPrefixes`
  (`tests/support/routes.ts`). The audiences are the generated `Audience` — the
  database's enum `audience`, shared with `identities` and `roles` (ML-0026) — so a new
  audience is added to the enum by a migration, never to a list in the test.
- **Every closed route has a policy** (ML-0014) — proven by
  `tests/integration/rbac/every-route-has-a-policy.spec.ts`, with
  `findRoutesWithoutPolicy` and `findControllerNamesUsedTwice` (`tests/support/routes.ts`).
  It fails naming any route on no public list that has no entry in the config, and any
  controller name two classes share, since they would share action names
  ([ADR-0022](../../docs/architecture/adr/ADR-0022-permissions-gates-and-policies.md)).
  A new closed route needs its config entry, nothing in the test.
- **An HTTP test loads `code/backend/.env`**, because the real `AppModule` does. A value
  in the environment wins over the file, so the global setup must put **every setting
  that leads to an outside service** — today the database — into the environment
  itself; otherwise the test would quietly reach the local one. Other tests build their
  module with `createDatabaseTestingModule`, which reads no file.
