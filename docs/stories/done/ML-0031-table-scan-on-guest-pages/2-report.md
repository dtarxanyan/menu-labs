---
story: ML-0031
spec: SPEC-0003
started: 2026-12-21
last_updated: 2026-12-22
---

# Report: ML-0031 The table scan on the guest pages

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
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | `?table=` goes to the scan | ✅ | ✅ |
| 2 | The table's place in the header | ✅ | ✅ |
| 3 | "Table N" on every page | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — `?table=` goes to the scan
Notes:
- `src/proxy.ts`, `src/spot/scan-address.ts`; tests `tests/unit/proxy.spec.ts`,
  `tests/unit/spot/scan-address.spec.ts`. The file runs on every page and not on Next's own
  files (`/_next/`); the query is read in the function, so an empty code is seen.
- `react-dev.md` (Next.js Server Rendering) and `local-development.md` updated.
- Customers: 239 tests, lint, `tsc` and the production build pass.
- Tried on the production build with the API and the local Demo: `/?table=demo01` ends on
  the home page; `/?table=demo10` and `/menu/main?table=demo10` on `/menu/bar`;
  `/no/such?table=demo08` on the home page — each with `guestSecret` on
  `Domain=menulabs.localhost`; `/?table=wrong` and `/?table=` on the home page with no
  cookie. Each scan without a cookie made a guest in the local database.

### Step 2 — The table's place in the header
Notes:
- `HeaderProps.currentTable`; `StandardHeader` draws it under the restaurant's name, out of
  the flow, in line with the name on a page with the back arrow. Tests in
  `shared/tests/unit/ui/sections/header.spec.tsx`.
- Shared: 179 tests, lint and typecheck pass; customers: 239 tests pass. Nothing fills the
  slot until step 3, so how it looks in a browser is checked there.

### Step 3 — "Table N" on every page
Notes:
- `src/spot/current-spot-context.tsx` (`CurrentSpotProvider`, in the root layout),
  `src/spot/current-table.tsx`; the header's slot filled in `home-view`, `menu-view`,
  `staff-home-view`, `staff-menu-view`; `tableName` in `intl/common`. Tests:
  `tests/unit/spot/current-table.spec.tsx`. `react-dev.md`: a guest's page's two calls
  from the browser.
- Customers: 250 tests, lint, `tsc` and the production build pass.
- Tried in Chrome on the production build with the API and the local Demo, with the
  answer to `spots/current` held back: at 360 and 1280 px the header, the name, the title
  and the page's height are the same before and after "Table N" arrives, layout shift 0.
  `/?table=demo01` → home, "Table 1"; `/?table=demo10` → `/menu/bar`, "Table 10", "Սեղան
  10", "Стол 10"; in edit mode on both pages too, asked once. A wrong code leaves the
  guest's earlier table as it was, as FR19 has it (no current table is set).
- Not tried in a browser: another restaurant of the partner. The API's answer for it (no
  table) is ML-0028's integration test; the page's part is a unit test.

### After implementation
- **Test (2026-12-22)** — every acceptance criterion has a test. Customers 250 tests, shared
  179, the API's integration tests for the scan, guests, tables, their management and the
  seed 109, all pass; lint and `tsc` too. In a first run beside other suites, one older test
  (a category's typed place) timed out at 5 s; it passed alone and in a full run by itself.
- **The manual pass by the developer (2026-12-22), clean:** tables 1 and 10, the three
  languages, another menu, a phone's width, a wrong code in a new private window. Another
  restaurant of the partner was not opened: only Demo is published locally; the tests
  cover it.
- **Document (2026-12-22)** — the spec, the API contracts, the architecture docs, the glossary
  and the pattern files match the code. Two older gaps fixed (agreed 2026-12-22): the ticks
  of the criteria in the plans of ML-0030 and ML-0013, verified in their reports; and four
  routing questions in `react-dev.md`, long answered, removed. The roadmap's item 15 stays
  in progress: ML-0032 and ML-0033 are not finished.

## Deviations
- **Review: outdated texts corrected** (agreed 2026-12-21). Six places said
  `API_ADDRESS_TEMPLATE` and the browser's client serve edit mode only; since this story a
  table's scan and "Table N" need them for every guest: `settings.ts`,
  `api-client-context.tsx`, `.env.example`, `local-development.md`, `infrastructure.md`,
  `react-dev.md`. Texts only, no behaviour changed.
- **Review: settings list in `devops.md` completed** (agreed 2026-12-21). It named two
  settings, for `partners` only; `partners` and `customers` each need three, with
  `INTERNAL_API_ADDRESS`. Older than this story.
<!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
