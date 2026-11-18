# ADR-0027: Two kinds of backend module — plain modules that know their own tables, and management modules that put an area together

- **Status:** accepted
- **Date:** 2026-11-15
- **Deciders:** <owner>

> **Amended by [ADR-0029](ADR-0029-storage-disks.md)** (proposed). The foundation every
> module may import is `database` and `storage`; "imports only `database`" below reads
> "imports only the foundation".

## Context

Planning ML-0016 — categories and dishes — showed the menu's parts constantly reaching
into each other: deleting a category removes its places in menus, deleting a dish its
places in categories, bringing a menu back brings its categories' places back, and one
menu page reads all of them at once. Split into `menu`, `category` and `dish` modules,
each would import the others; Nest refuses such a circle at start-up unless every link is
wrapped in `forwardRef()`. One large `menu` module would avoid the circle now, but the
roadmap brings ingredients (whose attributes become a dish's labels), cost, stock and
accounting, all pointing at dishes — the circle would come back between larger modules,
and one module would grow without bounds.

The backend already has modules that import their neighbours (`domain` → `restaurant`,
`pages` → `domain`, `rbac` → `restaurant`, `menu` → `restaurant` and `menu-history`,
`restaurant` → `menu-history`), and `auth` already puts sign-up together from five of
them. The developer chose to make the direction of every dependency a rule, before the
menu grows (developer's decisions, `/architecture` 2026-11-15).

## Decision

**Two kinds of module.**

- A **plain module** owns its tables and the rules of its one thing — `menu`, `category`,
  `dish`, `restaurant`, `company`, `rbac`, `pages`, `menu-history`,
  `component-variant`, later `ingredient`, `stock`. It imports **only `database`**.
- A **management module** puts an area together from plain modules — **`auth`** (sign-up,
  sign-in, the SSO session, the guard) and **`menu-management`** (menus, categories,
  dishes, the links between them, deleting and bringing back with their cascades, the
  menu pages, the history of every edit), later `stock-management` and the like. It
  imports plain modules, **never another management module**, and is imported by nobody
  but the application itself (`src/app/`).
- When one area must react to something another does, it is an **event**. The events
  pattern is decided when the first case comes (`nest-dev.md`, Events — still TBD); until
  then no management module needs another.
- A test reads every module's imports and fails on any that breaks these rules.

**Routes.** An area's routes live in its management module. Controllers keep their
resource's name (`MenuController`, `DishController`), so action names
([ADR-0022](ADR-0022-permissions-gates-and-policies.md)) do not change with the move. A
plain module keeps an endpoint only when that endpoint needs nothing but its own tables:
`GET /api/pages/links` stays in `pages`.

**What changes in what is built**, in its own story before ML-0016:

- **`domain` is merged into `pages`**, which then owns the `domains` table as well as
  building every address (amends [ADR-0026](ADR-0026-pages-module.md)). `pages` imports
  nothing but `database`; `resolveAddress(requestHost)` answers the partner and the
  restaurant's slug, if the address names one.
- **`auth`'s `AddressScopeService.resolveScope(requestHost)`** turns that into the scope:
  it asks `restaurant` for the restaurant with that slug under that partner. The
  request-context middleware and sign-in both call it.
- **`rbac` is given the company** of the restaurant in scope instead of asking
  `restaurant` for it: the guard, in `auth`, asks `restaurant` first. The controller of
  `GET /api/rbac/allowed-actions` moves to `auth`; its path stays.
- **The two registries that name controllers of every area** — the public endpoints
  (`auth`) and the route policies (`rbac`, ADR-0022) — move to `src/app/`, the
  application level, and reach the guard and the gate through their tokens as now.
- **`MenuController`** and publishing the restaurant (`RestaurantController`) move to
  `menu-management`; `menu` and `restaurant` lose their imports of `restaurant` and
  `menu-history`.

Every table keeps its one owner and its one repository (`nest-dev.md`, Data Access): a
module never reads another module's table to avoid an import.

## Consequences

**Positive**

- Every dependency points one way, and a test says so: no circle between the menu's
  parts now, nor between menu, ingredients, cost and stock later.
- A plain module is small and tested alone: `rbac` answers "this person, this company —
  what may they do", whatever a restaurant is.
- An area's routes, cascades and history are in one place.
- The two registries that describe the whole application sit side by side at its top.

**Negative**

- A story of moves before ML-0016, touching code built in ML-0004 to ML-0015.
- More, smaller pieces: a cascade or a lookup across two things is written in a
  management module, not where the table is.
- The middleware now reaches `auth` for the scope, where it reached `domain`.

**Neutral**

- No behaviour, path, action name or table changes; the existing tests prove the moves.
- Images (`images`, [ADR-0024](ADR-0024-image-service.md)) is a plain module when built.

## Alternatives considered

- **One `menu` module for menus, categories and dishes.** No circle today; but
  ingredients, cost and stock would all import it, and a dish's labels from ingredients
  would bring the circle back between large modules. Rejected.
- **Separate modules joined by `forwardRef()`.** Nest's own tool for circles: it must be
  placed on both sides of every link, and a misplaced one gives `undefined` at start-up.
  Rejected.
- **Plain modules may import each other when there is no circle.** Flexible, but the
  direction is decided case by case and a circle is easy to make by accident. Rejected by
  the developer.
- **Letting a module read another module's table instead of importing it.** The import
  disappears but the dependency stays, hidden from `imports` and from Nest, and the
  owner's rules — scoping, soft delete — are bypassed. Rejected.
- **Loose services in one module instead of modules.** No enforced exports, no visible
  graph, no tests per part. Rejected.
