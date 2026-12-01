# ADR-0023: The menu is edited on the guest's own page, every edit saved at once and kept in a history

- **Status:** accepted
- **Date:** 2026-11-11
- **Deciders:** <owner>

> **Amended by [ADR-0034](ADR-0034-staff-action-history.md)** (proposed). The menu's
> history becomes the restaurant's history of every staff action, `staff_actions`, of
> which the menu's edits are a part.

> **Note, 2026-11-15 (ML-0022).** An item's place in order is named its *sort order*, in
> the code and on the page; "position" is the kitchen station of the glossary. The
> decision stands.

## Context

Roadmap item 4 brings the menu: a guest opens it at the restaurant's address, and the
restaurant edits it. The developer wants the menu staff edit to be exactly the menu
guests see, with editing tools on top — comfortable tools such as drag and drop and
typing a position, and later voice.

Today the guest menu is `code/customers/`, a Next.js app rendered on the server at
`<restaurant address>/` ([ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)), and staff work
in `code/admin/`, a SPA at `<restaurant address>/admin`
([ADR-0016](ADR-0016-restaurant-subdomains.md)). Building the menu page twice, once in
each app, would let the two drift apart.

Who may edit is answered by permissions
([ADR-0022](ADR-0022-permissions-gates-and-policies.md)). Guests may sign in later too,
so a signed-in person is not necessarily staff.

## Decision

**The menu is edited on the guest page, in `customers`.** There is one menu page.

- **The server always renders the guest's page.** It does not know who is looking and
  holds nothing only staff may see: the Next server still asserts nobody's identity
  (ADR-0013).
- **In the browser, the page asks for the allowed actions**
  (`GET /api/rbac/allowed-actions`, ADR-0022). With an editing action among them it
  offers an edit mode; with none — a guest, nobody signed in, a 401 or a 403 — it stays
  the guest's page.
- **The editing tools are loaded only in edit mode.** A guest's browser never downloads
  them.
- **Every edit is checked by the API**, by the policy of its route. The edit mode only
  decides what is shown.
- The sign-in cookies of a restaurant are set on its host for `/api`
  ([`nest-dev.md`](../../../.claude/agents/nest-dev.md), Controllers), and the menu page
  is on the same host as the admin, so a person signed in to the admin is signed in on
  the menu page with no new sign-in.
- **When the session ends during editing**, the page sends the person to sign in, as the
  admin does: through the partner's SSO endpoint, carrying the restaurant's address
  ([ADR-0019](ADR-0019-partner-sso-sign-in.md)).
- **The admin keeps everything else** — orders, settings and what comes later. Its way to
  the menu is a link to the menu page.

**Every edit is one API operation, saved at once.** Rename a dish, move it, hide it —
each is its own call, with no draft and no "publish". Guests see the change on their
next load. The same operations are what the AI will call when editing by voice comes
(overview, §5).

**Two people editing at once: the last save wins.** No locks.

**Every edit is kept in a history.** One table for the menu's history, restaurant-owned
— `partner_id` and `restaurant_id` ([ADR-0010](ADR-0010-partner-as-tenant.md)). A row
holds the action's name (ADR-0022), who made it (their identity), when, and what the
changed records were before and after, as JSON. Both of two edits made at once are in it.
Undo and redo are not built: the history is what they will be built on, as is a page
showing it.

**Each kind of component has its variants, and the restaurant keeps its choice.** The
menu is made of components — the list of dishes, a header, a dish, an image, and so on.
For each kind a restaurant stores which variant it uses; for now each kind has one. The
kinds start large and are split when finer choice is needed. This is the
"chosen variant per section" of [ADR-0020](ADR-0020-frontend-design-system.md), and
choosing will be done on this same page.

## Consequences

**Positive**

- One menu page: what staff edit is what guests see, by construction.
- The server render stays the guest's, so caching a page later cannot leak staff data or
  tools.
- Voice editing later needs no new operations.
- The history answers "what happened, and who did it" from the first edit, and is ready
  for undo and redo.

**Negative**

- **Amends [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md):** `customers` is no longer for
  guests only. It carries an edit mode for staff, their texts, and the handling of a
  session that ends.
- Every visit to the menu page makes one more request, for the allowed actions — a 401
  for every guest who is not signed in.
- The edit mode is code in the browser only; the page gains a second, client-side way of
  working beside the server render.
- Every edit writes two rows — the change and its history — and the history grows
  without bound until a rule for keeping it is set.

**Neutral**

- The admin gains a link to another app. On AWS it is the same host; locally the menu
  page is on another port, so the admin needs the guest app's base address from its
  settings ([local-development](../../../.claude/local-development.md), open question).
- Restaurant branding stays as ADR-0020 has it: values for the theme's variables, and
  now a variant per kind of component.

## Open questions

- **How the admin learns the menu page's address** locally, where the port differs.
  Answered by [ADR-0026](ADR-0026-pages-module.md): from `GET /api/pages/links`.
- **How staff get what guests do not see**, such as hidden dishes — the guest's
  endpoint, or a closed one of its own. Decided in the spec.
- **How long the history is kept.** Not decided; nothing is deleted until it is.

## Alternatives considered

**The same menu components in both apps, editing in the admin.** The components in
`@menu-labs/shared/ui`, rendered by `customers` for guests and by the admin with editing
tools on top. Rejected: the page would still be put together twice, and the two would
drift — the thing the developer wants to avoid.

**The admin shows the guest page in a frame** and edits it through messages between the
windows. Rejected: complex and brittle for what it gives.

**A draft, published by hand.** Rejected: every edit is saved at once; the history keeps
earlier versions instead.

**A version table per menu table** (`dishes_versions` and so on). Rejected: one history
table is one place to show what happened, and a new menu table needs no new table for
its versions.
