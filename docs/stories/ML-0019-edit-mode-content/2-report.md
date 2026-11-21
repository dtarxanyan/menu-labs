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
| 3 | Edit mode on a published page | — | — |
| 4 | Show, hide and publish | — | — |
| 5 | The dish sheet | — | — |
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

### Step 4 — Show, hide and publish
Notes:

### Step 5 — The dish sheet
Notes:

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
<!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
