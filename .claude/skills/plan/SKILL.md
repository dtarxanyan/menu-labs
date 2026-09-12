---
name: plan
description: Produce the per-story low-level design and numbered implementation steps, written to 1-plan.md. Use after a story exists and before any code, or to re-plan when review or test kicks a story back.
---

# Plan Skill

**Invoke:** `/plan ML-NNNN`  
**Output:** docs/stories/ML-NNNN-kebab-title/1-plan.md

## Purpose
Read a story and its full context, produce the low-level design (LLD) and a
step-by-step implementation plan, and write it to `1-plan.md` inside the story folder.
HLD (system components, data model, API contracts) is owned by the `/architecture`
skill; `/plan` does the **per-story** LLD only.

`2-report.md` is **not** yours. The `flow` skill creates and maintains it. Read it if
it exists, never write to it.

## Process

### Step 0 — New plan or re-plan?
Check whether `2-report.md` already exists in the story folder.
- **No report → new story.** Write `1-plan.md` from scratch.
- **Report exists → re-plan** (review or test kicked back a plan or story defect).
  Read the report to see which steps are already finished, then revise `1-plan.md`
  around them. Keep the numbering of finished steps stable so the report still lines up.

Either way you only touch `1-plan.md`. `flow` updates the report after you finish.

### Step 1 — Read the story
Open `docs/stories/ML-NNNN-kebab-title/0-story.md`. Note:
- What needs to be built
- Acceptance criteria
- Dependencies (`depends_on`)
- `linked_stories` — read each one's `0-story.md`. They are not blockers, but they
  show what is being built next to this, so the two do not collide
- The **References** section — open whatever its `Architecture:` line points at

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
- `docs/architecture/infrastructure.md` — if the story touches `/infra/` or CI/CD
- `.claude/agents/nest-dev.md` and/or `react-dev.md` — for coding patterns
- `.claude/agents/devops.md` — if the story touches `/infra/` or `.github/workflows/`
- Any `depends_on` stories — confirm they are archived in `docs/stories/done/` before proceeding

### Step 4 — Design the solution (LLD), then break it into steps
For any non-trivial story, first work out the **low-level design**:
- Which components/classes are added or changed, and their responsibilities + file location
- Key method/function signatures and the endpoints touched
- How the pieces interact on the main path (a short numbered flow / sequence)
- The concrete data changes this story introduces (migrations, fields, model changes)

Depth is proportional to complexity — omit the LLD for trivial changes (typo, config,
copy). The LLD must conform to the patterns in `nest-dev.md`, `react-dev.md`, or
`devops.md` — whichever layer the step touches; if a
required pattern is TBD, stop and ask — do not invent one (see Rules).

Then break the work into numbered steps. Each step must be:
- Small enough to implement and verify in isolation
- Clearly scoped (backend / frontend / migration)
- Linked to the acceptance criterion it satisfies

Example step format:
```
Step 1 [backend] — Create migration for `ingredients` table
  - Fields: id, partner_id, name, unit, cost_per_unit, timestamps
  - Verify: migration runs without error; table exists in DB
  - AC: AC1
```

### Step 5 — Create `1-plan.md` inside the story folder
Copy `.claude/templates/plan-template.md` to `docs/stories/ML-NNNN-kebab-title/1-plan.md`
and fill it in.

- **Acceptance criteria** — copied verbatim from `0-story.md`, not rephrased or reordered
- **Design (LLD)** — omit the whole section for trivial changes (typo, config, copy)
- **Steps** — one block per step, as many as the work needs

### Step 6 — Present to user
Show the plan and ask for confirmation before implementation begins.
Flag any risks or blockers identified during planning.

## Rules
- **NON-NEGOTIABLE: No pattern = no plan step.** If a step requires a pattern (coding, infra, testing) that is not yet defined in the project, flag it in the plan as a blocker and tell the developer to define the pattern before implementation begins.
- Do not begin implementation — that is the `implement` skill
- If a `depends_on` story is not archived in `docs/stories/done/`, block and tell the user
- **Detect dependency cycles.** If following `depends_on` leads back to this story (directly or transitively), stop and report the cycle as a hard blocker — do not wait on it, or both stories deadlock
- If the spec has unresolved open questions relevant to this story, flag them
- If the required **HLD** is missing or insufficient (the architecture docs don't define the components/contracts this story needs), stop and recommend `/architecture` before planning further — do not invent the architecture in the plan
