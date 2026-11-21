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
| 2 | Editing components in `shared` | — | — |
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
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
