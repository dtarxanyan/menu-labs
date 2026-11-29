---
story: ML-0026
spec: SPEC-0003
started: 2026-11-29
last_updated: 2026-11-29
---

# Report: ML-0026 Guests, identity kinds and role groups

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
| 1 | The `audience` enum, roles' and identities' audiences, the guests table | — | — |
| 2 | Sign-in among staff identities only | — | — |
| 3 | Route prefixes from the `audience` enum | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The `audience` enum, roles' and identities' audiences, the guests table
Notes:

### Step 2 — Sign-in among staff identities only
Notes:

### Step 3 — Route prefixes from the `audience` enum
Notes:

## Deviations
- **plan, 2026-11-29 — "kind" and "group" are `audience`** (developer): one enum
  `audience` (`public`, `staff`, `client`, `partner`), the API paths' audiences, on both
  `identities` and `roles`; a guest identity is `public`; a role's audience equals its
  identity's; one identity per audience. The story's ACs are read so (plan, Decisions);
  ADR-0033 gets a note in Step 1.
- **plan, 2026-11-29 — no module `guest` in this story** (developer): the table and its
  model only; the module, its repository and its description come with ML-0028.
  `0-story.md` changed to say so.
- **plan, 2026-11-29 — AC2 held for the API's role and for referenced identities only**
  (developer accepted): the owner can still change the audience of an identity nothing
  points at; closing it needs a trigger, which `nest-dev.md` bars.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
