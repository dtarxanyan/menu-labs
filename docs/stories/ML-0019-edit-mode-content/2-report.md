---
story: ML-0019
spec: SPEC-0002
started: 2026-11-21
last_updated: 2026-11-21
---

# Report: ML-0019 Edit mode — the content

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The browser's API in `customers` | ✅ | ✅ |
| 2 | Editing components in `shared` | ✅ | ✅ |
| 3 | Edit mode on a published page | ✅ | ✅ |
| 4 | Show, hide and publish | ✅ | ✅ |
| 5 | The dish sheet | ✅ | ✅ |
| 6 | The category sheet | — | — |
| 7 | The menu sheet | — | — |
| 8 | Photos | — | — |
| 9 | Unpublished pages for staff | — | — |
| 10 | The admin's "Menu" | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The browser's API in `customers`
Notes:
- Settings: `API_ADDRESS_TEMPLATE` (must hold `{pageHost}`) joins `INTERNAL_API_ADDRESS`
  and `REQUEST_HOST_HEADER`; `readBrowserSettings` hands the browser its two through
  `SettingsProvider` in the root layout; `ApiClientProvider` makes the browser's client on
  first use, with cookies — both as in `partners`. `.env.example` (and the developer's
  `.env`) gained the setting.
- `editing/edit-access.tsx`: `useEditAccess()` asks `GET /api/rbac/allowed-actions` once —
  the actions of a person who may make at least one edit (a staff action that is not a
  read), else null for a 401, 403, no answer or reading only (AC1).
- `editing/call-or-sign-in.ts`: a 401 sends the person to `restaurant.signInUrl` from the
  page links (AC7); `editing/go-to-address.ts` as in `partners`.
- Tests (21 new, 86 in `customers`): settings (the template's placeholder, the browser's two), the settings
  context, the browser client (the page's host, cookies), the probe (an Owner's and a
  cook's actions; nobody for 401, 403, no answer, reading only, none; asked once),
  `canEditAnything`, `callOrSignIn` (401 → SSO; success, 403, 404 stay). `yarn nx build
  customers` passes.
- Docs: `react-dev.md` (Settings in the Next apps), `local-development.md`,
  `infrastructure.md`.

### Step 2 — Editing components in `shared`
Notes:
- `code/shared/src/ui/editing/`: `EditBar`, `ItemTools` (hide / show / edit, in the
  corner or inline in a list row), `HiddenVeil` (grey veil with `backdrop-grayscale`, a
  round drawing — eye crossed out, clock, basket — and the words; compact on a cover),
  `ReasonBadges`, `AddButton`, `PublishRow`, `EditSheet` (on shadcn's Sheet, a form with
  "Cancel" and "Save", "Save" disabled while saving), `LanguageTabsField` (tabs with a dot
  on each language that has text; the app gives the input), `TimeWindowField` (switch,
  two 24-hour inputs), `PhotoField` (current photo or none, choose/replace, progress).
- shadcn's `switch` and `textarea` added with the CLI (`yarn dlx shadcn@3.5.0 add switch
  textarea`).
- The sections gain slots, empty for a guest: `Dish` `tools`, `veil`, `badges`,
  `photoPlaceholder`; a category's `tools`, `veil`, `badges`, `after`; `DishList`'s and
  `MenuList`'s `after` (shown with an empty list too); a menu's `badges`; `Header`'s
  `actions`.
- Tests (33 new, 130 in `shared`): every component, and the slots in place — none drawn
  for a guest.
- Docs: `react-dev.md`, Styling — the `editing/` folder and the slots.

### Step 3 — Edit mode on a published page
Notes:
- `EditModeHost` wraps the home page and the menu page: `useEditAccess()` once; while
  editing it draws `EditModeLoader` — `next/dynamic(() => import('./edit-mode'), { ssr:
  false })` — in place of the guest's page; "Done" → `router.refresh()`. `EditButton` in the
  header's `actions` (its look `StartEditButton` in `shared`, which holds the icons).
- `EditMode` (the chunk): reads `api.staff.menus.list()` or `.find(slug)` through
  `callOrSignIn`; "Loading…", or "could not be opened" with "Try again"; the edit bar
  with "To admin" from `restaurant.adminUrl` and "Done"; `reload()` for the steps to come.
- `StaffMenuView` / `StaffHomeView`: the guest's sections in the photos view, every
  category and dish not deleted, `HiddenVeil` on the photo of what a guest does not see
  (the first reason; the rest as `ReasonBadges`; a category's place window over its own),
  "No photo" where a dish has none, "Not published" on an unpublished menu, restaurant and
  menus; the publishing rows, tools and "+" buttons drawn where their edit is built and
  allowed (`allowedEdits`, `actionOfEdit`). No edit is built yet: they come in steps 4–8.
- Built `customers`: the edit mode code sits in chunks that are not among the menu page's
  own scripts — fetched only when edit mode opens (AC1).
- Tests (19 new: 105 in `customers`, 131 in `shared`): `allowedEdits` (the Owner's every
  edit, a cook's show and hide only, an edit not built left out), the marks, the host (no
  "Edit" and no chunk for 401, 403 or no action; "Edit" opens the chunk with the actions;
  "Done" back and refreshed), `EditMode` (staff menu read, "To admin", "Done", veil and
  marks, hidden dish listed and readable, "No photo", "Try again", 401 → sign in),
  `StaffMenuView` (the Owner's tools, the cook's 👁 only, "Not published"), the button.
- Docs: `react-dev.md` (Next.js Server Rendering — edit mode as a chunk).

### Step 4 — Show, hide and publish
Notes:
- `EditMode.save(call)`: one edit sent at once through `callOrSignIn`; success → the page
  read again (decision 2) and "Saved"; any other failure but 401 → "Could not save. Try
  again."; a 401 has already sent the person to sign in.
- Built edits: `hideDish` / `showDish` (`api.staff.dishes.hide|show`), `hideCategory` /
  `showCategory` (`api.staff.categories.hide|show` — everywhere; "in this menu" is the
  category sheet's, step 6 of 10), `publishMenu` (`api.staff.menus.publish|unpublish`),
  `publishRestaurant` (`api.staff.restaurant.publish|unpublish`). Their tools and switches
  now show, by allowed action.
- `EditNotice` in `shared`: the short notice at the bottom, `role="status"`.
- Tests (9 new: 112 in `customers`, 133 in `shared`): hide a dish (sent, menu read again,
  "Saved"), show a hidden one, hide a category, unpublish the menu, a 500 → "Could not
  save", a 401 → sign in and no notice, publish the restaurant from the home page; the
  notice.

### Step 5 — The dish sheet
Notes:
- `DishSheet` in `customers/src/editing/`: "Edit" on a dish opens it with the dish's
  texts read first (`api.staff.dishes.getTexts`); "+ Dish" opens it empty for that
  category. React Hook Form + Zod; the rules built once per restaurant language and page
  language.
- Saving a change: the price (`setPrice`) only if it changed, then each language whose
  texts changed (`saveTexts`), and each language emptied (`removeTexts`) — never the
  restaurant's. Creating: `create` in the restaurant's language with `categoryId`, then
  the other languages filled. Then the menu is read again and "Saved" shown.
- `TextsFields`: the name and the description, each with its own language tabs, opening in
  the restaurant's language; the page's language never changes. A field whose error is in
  another language turns to it.
- `texts-schema.ts`: the texts' rules (a name up to 120, a description up to 500; a name
  needed in the restaurant's language and in any language with a description) and
  `textChanges` (what to save, what to remove).
- `forms/field-rules.ts`: the limits and the name's signs (`hasNameCharacters`) and the
  error codes, shared by the sheets to come (category, menu).
- The API's field errors are shown under the field, in the language sent; any other
  failure above the buttons (`EditSheet`'s new `error`, with `role="alert"`).
- Placeholders and hints in the page's language (en, hy, ru — `intl/editing`).
- Tests (24 new): `field-rules` (9), `texts-schema` and `textChanges` (6), `DishSheet` (8 —
  the English tab keeping the Armenian name and writing only English, the price alone,
  create in its category, checks in the browser sending nothing, the API's error under the
  field, examples in the page's language, the tab turning to the language with an error,
  a failure above the buttons), `EditSheet`'s error (1, `shared`). Text in the tests is
  pasted, not typed key by key — the same change to the form, far fewer events.
- All pass alone and together while the machine was idle; under a machine load of
  70–165 (outside the project) slow first tests in several files — old ones too — ran
  past Vitest's 5-second limit.

### Step 6 — The category sheet
Notes:

### Step 7 — The menu sheet
Notes:

### Step 8 — Photos
Notes:

### Step 9 — Unpublished pages for staff
Notes:

### Step 10 — The admin's "Menu"
Notes:

## Deviations
- **Step 2 of 10 — a few pieces beyond the plan's list:** `ReasonBadges` (the reasons
  beyond the one a veil draws), `ItemTools`' inline placement (a list row has no photo
  corner), and the dish's `badges` and `photoPlaceholder` slots (a hidden dish with no
  photo still carries its veil).
- **Step 3 of 10 — edit mode always draws the photos view,** whatever the guest's
  choice: the tools sit on the photos (the mock-up's way).
- **Step 4 of 10 — `EditNotice`,** not in the plan's list of components: the mock-up's
  "Saved" — and "Could not save" — after an edit.
<!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
