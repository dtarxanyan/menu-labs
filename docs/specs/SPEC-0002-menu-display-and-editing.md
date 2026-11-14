---
id: SPEC-0002
title: Menu display and editing
status: draft
version: 1.1
created: 2026-11-13
updated: 2026-11-14
---

# SPEC-0002: Menu display and editing

## 1. Overview
A restaurant's menu — categories and dishes — shown to guests at the restaurant's address,
and edited by its staff on that same page. There is one menu page, in `code/customers/`:
the server always renders the guest's page, and a person whose permissions allow it turns
on an edit mode in the browser and edits in place
([ADR-0023](../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)); what each
person may do comes from their permissions
([ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md)). It also
brings the 404 page of an unknown restaurant address, the partner's page at the root of
its domain, and Demo Restaurant's menu.

## 2. Problem statement
A restaurant can sign up and sign in ([SPEC-0001](SPEC-0001-restaurant-sign-up-and-staff-sign-in.md)),
but has nothing to show a guest: there is no menu. The PRD's guest goals — open the menu
instantly by NFC or QR, in their own language — and its admin goal of managing the menu
without learning several tools ([PRD](../product/PRD.md) §3.1, §4.1, §4.2) both start here.

## 3. Goals
- A guest opens the restaurant's address and sees its menu, in Armenian, English or
  Russian.
- Staff edit the menu where guests see it, so what they edit is exactly what guests get.
- Reordering is easy: drag and drop, or typing a position.
- Every edit is kept, with who made it, so it can be shown and undone later.
- The menu is built so branding, a choice of component variants, ingredients, labels,
  translation by AI and voice can come later without rebuilding it.

## 4. Non-goals
- Ingredients and labels such as "spicy" — the ingredients spec. This spec only leaves
  room for labels on a dish.
- Translating the menu by AI, and its "Translate using AI" tool — the translation spec.
- Prices in other currencies — the currencies spec.
- Orders, kitchen positions, displays, printing — their own specs.
- A screen showing the history, undo and redo.
- Choosing a component variant in the frontend, and branding.
- Editing by voice.
- Days of the week in a category's time window.
- Changing a restaurant's time zone, currency or language.
- Guest accounts and guest sign-in.
- Caching the menu page.
- A table number in the QR or NFC link.

## 5. User stories
- As a Guest, I open the restaurant's address from a QR code or an NFC tag and see its
  menu in my language, so that I can choose what to eat.
- As an Owner or Admin, I turn on edit mode on the menu page and change categories and
  dishes in place, so that what I edit is what guests see.
- As an Owner or Admin, I drag a dish or a category to its place, or type its position,
  so that the menu is in the order I want.
- As a Cook, I switch a dish off when it runs out, so that guests stop seeing it.
- As an Owner, I bring back a dish or a category deleted by mistake.
- As a visitor of the partner's domain, I see what the service is and how to register a
  restaurant or sign in.

## 6. Functional requirements

**The restaurant**
- FR1: A restaurant has a time zone, a currency and a language. Sign-up sets them to
  `Asia/Yerevan`, AMD and Armenian; restaurants that exist already get the same. Nobody
  can change them yet.

**Categories and dishes**
- FR2: A category has a name, an optional description, an optional image, a "shown to
  guests" flag, and an optional time window.
- FR3: A dish has a name, an optional description, a price, an optional image and a
  "shown to guests" flag.
- FR4: Names are 1 to 120 characters, spaces at either end removed; a description is at
  most 500 characters. The price is a whole number from 0 to 10 000 000, in the
  restaurant's currency. Each failing field is named in the answer.
- FR5: Names and descriptions are kept per language — Armenian, English, Russian. Only the
  restaurant's language is required. The input is one field with its own language picker,
  unrelated to the language of the page, and opens in the restaurant's language.
- FR6: A dish can be in several categories. Categories have an order; inside each
  category its dishes have an order, and a dish's place in one category does not depend
  on its place in another.
- FR7: A category's time window is one window a day — a start and an end time in the
  restaurant's time zone — and may cross midnight (22:00 to 02:00). A category with no
  window is always in its time.
- FR8: Images of categories and dishes go through the image service
  ([ADR-0024](../architecture/adr/ADR-0024-image-service.md)): uploaded straight from the
  browser — JPEG, PNG, WebP or HEIC, at most 10 MB — and shown at named sizes.

**What a guest sees** — at `<restaurant address>/`, rendered on the server by `customers`
with no cache.
- FR9: The page shows the restaurant's name, a language switcher, and its categories in
  their order, each with its dishes in their order. A dish in several categories shows in
  each.
- FR10: A guest sees only categories that are shown, not deleted, in their time
  window now, and that hold at least one dish a guest sees; and only dishes that are
  shown, not deleted, and in at least one such category.
- FR11: The page is in Armenian on a first visit; choosing English or Russian switches it
  and keeps it on the next visit, as on the sign-up and sign-in pages (SPEC-0001, FR17).
  Each text shows in the page's language, or in the restaurant's language when it has
  none in that one.
- FR12: The guest's menu is read through an endpoint open without a sign-in on a
  restaurant's address. It answers only what FR10 lets a guest see.

**Edit mode**
- FR13: In the browser, the page asks for the allowed actions
  (`GET /api/rbac/allowed-actions`, ADR-0022). When an editing action is among them it
  shows an "Edit mode" button and a "To admin" link; otherwise — a guest, nobody signed in,
  a 401 or a 403 — neither. The editing tools are loaded only when edit mode is on.
- FR14: In edit mode the menu is read through a closed endpoint of its own. It answers
  everything not deleted, marking what a guest does not see and why: hidden, in no
  category, outside its time window, or an empty category. Both endpoints share one
  reading of the menu, differing only in the filter.
- FR15: Each edit is its own API operation and is saved at once — no draft, no
  "publish". Guests see it on their next load. When two people edit at once, the last
  save wins.
- FR16: Staff can create, change and delete categories and dishes; put a dish into a
  category or take it out; and show or hide a category or a dish.
- FR17: Categories, and dishes within a category, are reordered by drag and drop on a
  computer or a tablet, and on every screen by typing a position or with "up" and "down".
- FR18: Deleting is soft: the category or dish stays stored, marked deleted, and staff can
  bring it back. A deleted row never blocks a uniqueness rule. Deleting a dish takes it
  out of every category; deleting a category leaves its dishes in their other categories.
  Bringing back a category brings back its links to dishes that still exist, in their old
  order.
- FR19: A dish in no category is kept, and is shown in edit mode under "No category",
  from where it can be put into a category.
- FR20: Every edit writes a row in the menu's history: the action's name, who made it,
  when, and the changed records before and after.
- FR21: When the sign-in ends during editing, the page sends the person to the partner's
  SSO endpoint carrying the restaurant's address, as the admin does (SPEC-0001, FR15).

**Who may do what** (ADR-0022)
- FR22: `has_full_owner_access` and `has_full_admin_access` allow every edit of FR16–FR19.
  `has_full_cook_access` allows only showing and hiding a dish. `has_full_accountant_access`
  allows no edit.

**Component variants** (ADR-0023)
- FR23: The menu is drawn from components of several kinds — such as the list of dishes,
  a header, a dish, an image. For each kind a restaurant has a chosen variant, stored by
  the API, and starts with the default one; for now each kind has one variant. Both menu
  endpoints carry the chosen variants, and the page draws each component by its variant.
  Nothing changes a variant yet.

**Around the menu**
- FR24: The admin gets a "Menu" item that leads to the restaurant's menu page.
- FR25: An address under a partner's domain that names no restaurant gets HTTP 404 and a
  plain "404" page — not "restaurant not found" — in the three languages, with a link to
  the partner's page.
- FR26: The root of a partner's domain shows the partner's page, in `code/partners/`: the
  partner's name, a few lines about the service, "Register a restaurant" and "Sign in", in
  the three languages. It is a marketing page and must be attractive; its design is
  settled in its story.
- FR27: Demo Restaurant gets a menu in the seed that shows everything this spec does. Its
  contents are settled in the story.

## 7. UX flow
Layout and the editing tools' look are settled in the stories.

**A guest**
1. The guest scans the QR code at the table and lands on `demo.menulabs.com/`, in
   Armenian.
2. They see the restaurant's name and the categories now in their time — "Breakfast"
   only before noon.
3. They switch to English; texts with no English show in Armenian.

**Editing**
1. The Owner, signed in to the admin, chooses "Menu" and lands on the menu page.
2. The page finds an editing action among their allowed actions and shows "Edit mode".
3. In edit mode they see hidden dishes and empty categories marked, and "No category".
4. They rename a dish in the field's English tab, drag "Desserts" above "Drinks", and hide
   a dish; each change is saved as it is made.
5. They choose "To admin" to go back.

**A cook**
1. A dish runs out; the cook opens the menu page, turns on edit mode and hides it.
2. Nothing else on the page can be edited by them.

## 8. Data
Classes per [data-model](../architecture/data-model.md); tables and columns are settled in
the plan.

| Table | Class | New / changed | Holds |
|---|---|---|---|
| `restaurants` | The restaurant table | Changed | Its time zone, currency and language (FR1) |
| Categories | Restaurant-owned | New | Name and description per language, image, shown flag, time window, order, deleted mark |
| Dishes | Restaurant-owned | New | Name and description per language, price, image, shown flag, deleted mark |
| Dishes in categories | Restaurant-owned | New | A dish, a category, and the dish's order in that category |
| Menu history | Restaurant-owned | New | Action name, the identity who made it, when, records before and after (ADR-0023) |
| Images | Restaurant-owned | New | One row per image, as ADR-0024 has it |
| Component variants | Restaurant-owned | New | The chosen variant for each kind of component (ADR-0023) |
| `permissions`, `role_permissions` | Platform-level, read-only to the API | New | The four permissions and which role holds which (ADR-0022) |

## 9. API surface
JSON in camelCase; bodies as in [api-contracts](../architecture/api-contracts.md). Paths,
request and answer shapes are settled in the plan.

| Endpoint | Public on | What it does |
|---|---|---|
| Guest menu | restaurant address | The menu as a guest sees it now (FR10, FR12), with the chosen variants |
| Staff menu | — (closed) | Everything not deleted, with what a guest does not see marked (FR14), with the chosen variants |
| `GET /api/rbac/allowed-actions` | — (closed) | The actions allowed to this person here (ADR-0022) |
| Category and dish operations | — (closed) | One per edit of FR16–FR19, each with its policy; errors 400 naming each failing field, 401, 403, 404 |

## 10. Acceptance criteria
- [ ] AC1 — GIVEN a restaurant signed up after this spec, WHEN it is stored, THEN its time zone is `Asia/Yerevan`, its currency AMD and its language Armenian (FR1)
- [ ] AC2 — GIVEN a dish or a category with an empty or 121-character name, a 501-character description, a price of -1, 10 000 001 or 1.5, or no text in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field, and nothing changes (FR4, FR5)
- [ ] AC3 — GIVEN a dish in "Mains" at position 1 and in "Popular" at position 3, WHEN it is moved to position 2 in "Mains", THEN its position in "Popular" is still 3 (FR6, FR17)
- [ ] AC4 — GIVEN "Breakfast" with the window 08:00–12:00 and "Bar" with 22:00–02:00, WHEN the guest menu is read at 07:59, 08:00, 11:59, 12:00, 23:00 and 01:00 restaurant time, THEN "Breakfast" is there only at 08:00 and 11:59, and "Bar" only at 23:00 and 01:00 (FR7, FR10)
- [ ] AC5 — GIVEN a hidden dish, a deleted dish, a dish in no category, a hidden category, a category with only hidden dishes and a category outside its window, WHEN the guest menu is read, THEN none of them is in the answer (FR10, FR12)
- [ ] AC6 — GIVEN the same menu, WHEN the staff menu is read with editing permission, THEN each is there except the deleted dish, marked with why a guest does not see it (FR14)
- [ ] AC7 — GIVEN a dish named only in Armenian and the page in English, WHEN a guest opens the menu, THEN the dish shows its Armenian name (FR11)
- [ ] AC8 — GIVEN a guest with no sign-in, a 403 or a 401 from the allowed actions, WHEN the menu page opens, THEN there is no "Edit mode" and no "To admin", and the editing tools are not downloaded (FR13)
- [ ] AC9 — GIVEN an Owner signed in at the restaurant, WHEN the menu page opens, THEN "Edit mode" and "To admin" are shown; AND in edit mode the Owner can create, change, reorder, hide and delete categories and dishes (FR13, FR16, FR17, FR22)
- [ ] AC10 — GIVEN a person with only `has_full_cook_access`, WHEN they hide or show a dish, THEN it succeeds; AND WHEN they try any other edit, THEN it is refused with 403 (FR22)
- [ ] AC11 — GIVEN a person with only `has_full_accountant_access`, WHEN they try any edit, THEN it is refused with 403 (FR22)
- [ ] AC12 — GIVEN two edits of one dish's name, saved one after the other, WHEN the dish is read, THEN it has the second name; AND the history holds both edits, each with who made it, when, and the dish before and after (FR15, FR20)
- [ ] AC13 — GIVEN a dish in two categories, WHEN it is deleted and then brought back, THEN while deleted it is in neither and stays stored; AND a new dish can take any value the deleted one held without breaking a uniqueness rule (FR18)
- [ ] AC14 — GIVEN a category holding two dishes, one of them also in another category, WHEN the category is deleted, THEN the second dish stays in its other category and the first is under "No category" in edit mode; AND WHEN the category is brought back, THEN both are in it again, in their old order (FR18, FR19)
- [ ] AC15 — GIVEN the menu page in edit mode, WHEN the sign-in ends and the next edit gets 401, THEN the person is sent to the partner's SSO endpoint carrying the restaurant's address (FR21)
- [ ] AC16 — GIVEN any restaurant, WHEN either menu endpoint is read, THEN the answer carries a chosen variant for every kind of component (FR23)
- [ ] AC17 — GIVEN the admin of a restaurant, WHEN "Menu" is chosen, THEN the restaurant's menu page opens (FR24)
- [ ] AC18 — GIVEN `nosuch.menulabs.com/`, WHEN it is opened, THEN the answer is HTTP 404 with the "404" page and a link to the partner's page (FR25)
- [ ] AC19 — GIVEN `menulabs.com/`, WHEN it is opened, THEN the partner's page shows, with "Register a restaurant" leading to `/signup` and "Sign in" to `/login` (FR26)
- [ ] AC20 — GIVEN a restaurant, WHEN a guest endpoint, a closed endpoint or an edit names a category or a dish of another restaurant, THEN it is not found (FR12, FR14, FR16)

## 11. Edge cases & error states
- An edit of a category or dish deleted meanwhile by someone else — 404.
- A dish whose every category is hidden or out of its window — not seen by guests, though
  itself shown.
- A guest's page opened just before a category's window closes keeps showing it until it
  is loaded again.
- A cook in edit mode sees the menu as staff do but can change only whether a dish is
  shown.

## 12. Security & permissions
- Role required: none for the guest menu; for the staff menu and every edit, a permission
  its policy accepts (FR22). Policies check permissions, never roles (ADR-0022).
- Partner scoping: every menu table is restaurant-owned and carries `partner_id` and
  `restaurant_id`, enforced in the app scope and the database policies
  ([ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md)); a category or dish of
  another restaurant is never found (AC20).
- The server render of `customers` holds nothing only staff may see, and asserts nobody's
  identity ([ADR-0013](../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md), ADR-0023).
  Hidden things leave the API only through the closed staff endpoint.
- The edit mode only decides what is shown; every edit is checked by the API.
- Every call that is not a `GET` carries `X-Request-Host`, as on every endpoint
  ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).

## 13. Dependencies
- Specs: [SPEC-0001](SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) — sign-in, the
  SSO endpoint, the admin.
- ADRs: [ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0013](../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md),
  [ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [ADR-0020](../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0021](../architecture/adr/ADR-0021-frontend-api-sdk.md),
  [ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0023](../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md),
  [ADR-0024](../architecture/adr/ADR-0024-image-service.md),
  [ADR-0025](../architecture/adr/ADR-0025-secrets-out-of-git.md).
- **Images** (FR8): [ADR-0024](../architecture/adr/ADR-0024-image-service.md) — the
  `images` module, Cloudflare Images behind a driver.
- **Secrets out of git:** [ADR-0025](../architecture/adr/ADR-0025-secrets-out-of-git.md) —
  `.env` files leave the repository for a committed `.env.example` before the Cloudflare
  key is used. Its own story.
- Patterns not yet decided: in `react-dev.md`, the `customers` patterns (Server and client
  components, data loading); in `nest-dev.md`, soft delete and the gates' open questions
  (ADR-0022). Decided while planning the first stories.

## 14. Open questions
- What a guest sees when the restaurant has nothing to show — no category a guest sees.
- Whether a person with `has_full_accountant_access` reads the staff menu, or only the
  guest's.
- Whether bringing back a dish puts it back into its categories, at its old positions.
- Whether a time window whose start equals its end is refused.
- What a typed position past the end, or below 1, does.
- How the admin learns the menu page's address locally, where the port differs (ADR-0023).

## 15. References

### Architecture
- Data model: Table classification, Menu, Permissions — [data-model](../architecture/data-model.md)
- API contracts: the constraints on every endpoint, `GET /api/rbac/allowed-actions` — [api-contracts](../architecture/api-contracts.md)
- ADRs: ADR-0010, ADR-0013, ADR-0016, ADR-0019, ADR-0020, ADR-0021, ADR-0022, ADR-0023, ADR-0024, ADR-0025

### Product
- PRD goals: guests open the menu by NFC or QR in their language; staff manage the menu
  in one place; branding by choosing predefined variants later ([PRD](../product/PRD.md)
  §3.1, §4.1, §4.2)
- Glossary terms: Partner, Restaurant, Domain, Guest, Role, Admin Interface

## Changelog
| Version | Date | Change |
|---------|------|--------|
| 1.0 | 2026-11-13 | Initial draft |
| 1.1 | 2026-11-14 | FR8, §8, §13: images through the image service of ADR-0024; secrets out of git, ADR-0025 (`/architecture` 2026-11-14) |
