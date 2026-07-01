---
name: plan
invoke: "[plan] ML-NNNN"
output: "docs/stories/ML-NNNN-kebab-title/1-plan.md + 2-report.md"
---

# Plan Skill

## Purpose
Read a story and its full context, produce the low-level design (LLD) and a
step-by-step implementation plan, and create both plan and report files inside the
story folder. HLD (system components, data model, API contracts) is owned by the
`[design]` skill; `[plan]` does the **per-story** LLD only.

## Process

### Step 0 — New plan or re-plan?
Check whether `2-report.md` already exists in the story folder.
- **No report → new story.** Follow Steps 1–7 as written.
- **Report exists → re-plan** (e.g. `[test]` or `[review]` kicked back a plan/story defect). Follow Steps 1–5 to revise `1-plan.md`, then do **Re-plan report update** (in Step 6) instead of recreating the report. Never recreate `2-report.md` — it holds the history.

### Step 1 — Read the story
Open `docs/stories/ML-NNNN-kebab-title/0-story.md`. Note:
- What needs to be built
- Acceptance criteria
- Dependencies (`depends_on`)

### Step 2 — Read parent spec (skip if no `parent_spec`)
If the story has a `parent_spec`, follow it to `docs/specs/SPEC-NNNN-*.md` and read:
- Functional requirements relevant to this story
- API surface (Section 9)
- Data (Section 8)
- Edge cases (Section 11)

If there is no `parent_spec` (bug/fix/refactor mode), skip this step and derive scope from the story description only.

### Step 3 — Read related context
- Any ADRs the spec references
- `docs/architecture/data-model.md` — for entity/field names
- `docs/architecture/api-contracts.md` — for endpoint contracts
- `docs/claude/agents/nest-dev.md` and/or `react-dev.md` — for coding patterns
- Any `depends_on` stories — confirm they are archived in `docs/stories/done/` before proceeding

### Step 4 — Design the solution (LLD), then break it into steps
For any non-trivial story, first work out the **low-level design**:
- Which components/classes are added or changed, and their responsibilities + file location
- Key method/function signatures and the endpoints touched
- How the pieces interact on the main path (a short numbered flow / sequence)
- The concrete data changes this story introduces (migrations, fields, model changes)

Depth is proportional to complexity — omit the LLD for trivial changes (typo, config,
copy). The LLD must conform to the patterns in `nest-dev.md` / `react-dev.md`; if a
required pattern is TBD, stop and ask — do not invent one (see Rules).

Then break the work into numbered steps. Each step must be:
- Small enough to implement and verify in isolation
- Clearly scoped (backend / frontend / migration)
- Linked to the acceptance criterion it satisfies

Example step format:
```
Step 1 [backend] — Create migration for `ingredients` table
  - Fields: id, tenant_id, name, unit, cost_per_unit, timestamps
  - Verify: migration runs without error; table exists in DB
  - AC: AC1
```

### Step 5 — Create `1-plan.md` inside the story folder
`docs/stories/ML-NNNN-kebab-title/1-plan.md`

```markdown
# Plan: ML-NNNN <title>

## Acceptance criteria

<!-- Copy verbatim from 0-story.md — do not rephrase or reorder -->
- [ ] AC1: <Given/When/Then>
- [ ] AC2: <Given/When/Then>

## Design (LLD)

<!-- Low-level design for this story. Omit for trivial changes (typo, config, copy).
     Everything here must conform to the patterns in nest-dev.md / react-dev.md —
     if a needed pattern is TBD, stop and ask (see Rules). -->

- **Components / classes:** <name — responsibility — file location (new or changed)>
- **Key signatures:** <important method/function signatures and endpoints touched>
- **Flow:** <how the pieces interact on the main path — numbered steps or sequence>
- **Data:** <concrete migrations / fields / model changes this story introduces>

## Steps

### Step 1 — <title>
- Scope: backend | frontend | migration
- What: <what to build>
- Verify: <how to verify it works>
- AC: <AC id>

### Step 2 — <title>
...
```

### Step 6 — Create or update `2-report.md` inside the story folder
`docs/stories/ML-NNNN-kebab-title/2-report.md`

This file is the single source of resumption. Claude reads it at the start of any session to know exactly where to continue.

**New story:** create it from the template below.

**Re-plan (report already exists):** do **not** recreate it — that would erase history. Instead:
- Update the **Plan steps** table for added/removed/changed steps (keep completed step notes as history)
- Reset the invalidated phases: set `Implement → ⏳` and clear `Review` / `Test` / `Document` back to `—`
- Clear any `🚫` block and add a line under **Deviations** describing what changed and why the re-plan happened
- Update `last_updated`

```markdown
---
story: ML-NNNN
spec: SPEC-NNNN  # omit if no parent spec
started: YYYY-MM-DD
last_updated: YYYY-MM-DD
---

# Report: ML-NNNN <title>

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
| 1 | <title> | — | — |
| 2 | <title> | — | — |
| 3 | <title> | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — <title>
Notes:

### Step 2 — <title>
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, mark it 🚫 above and add a "Blocked on: <what>" line here
     so a later session resumes waiting on the human instead of re-attempting the work. -->
```

### Step 7 — Present to user
Show the plan and ask for confirmation before implementation begins.
Flag any risks or blockers identified during planning.

## Rules
- **NON-NEGOTIABLE: No pattern = no plan step.** If a step requires a pattern (coding, infra, testing) that is not yet defined in the project, flag it in the plan as a blocker and tell the developer to define the pattern before implementation begins.
- Do not begin implementation — that is the `implement` skill
- If a `depends_on` story is not archived in `docs/stories/done/`, block and tell the user
- **Detect dependency cycles.** If following `depends_on` leads back to this story (directly or transitively), stop and report the cycle as a hard blocker — do not wait on it, or both stories deadlock
- If the spec has unresolved open questions relevant to this story, flag them
- If the required **HLD** is missing or insufficient (the architecture docs don't define the components/contracts this story needs), stop and recommend `[design]` before planning further — do not invent the architecture in the plan
