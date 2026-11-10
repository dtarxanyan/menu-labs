---
story: ML-0010
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0010 The admin, signed in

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
| 1 | The API SDK in `shared` | — | — |
| 2 | The API's DTOs on the shared types | — | — |
| 3 | `partners` on the SDK | — | — |
| 4 | The language picker in `shared` | — | — |
| 5 | Admin groundwork: Vite, styles, settings, client, errors | — | — |
| 6 | Admin translations and the language switcher | — | — |
| 7 | The home screen: code, session, sending to sign in | — | — |
| 8 | Sign out | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The API SDK in `shared`
Notes:

### Step 2 — The API's DTOs on the shared types
Notes:

### Step 3 — `partners` on the SDK
Notes:

### Step 4 — The language picker in `shared`
Notes:

### Step 5 — Admin groundwork: Vite, styles, settings, client, errors
Notes:

### Step 6 — Admin translations and the language switcher
Notes:

### Step 7 — The home screen: code, session, sending to sign in
Notes:

### Step 8 — Sign out
Notes:

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Planning: the story's scope widened** — the frontend API SDK in `shared`
  (ADR-0021), the backend's DTOs on its types, `partners` moved onto it, and the language
  picker moved to `shared` (Steps 1–4), before the admin. The developer's decisions,
  2026-11-10; the story's scope line names only `code/admin/`.
- **Planning: a 403 on the session is treated as a 401** — the spec covers only "not
  signed in" (FR15); confirmed by the developer, 2026-11-10.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
