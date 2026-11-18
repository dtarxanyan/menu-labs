---
name: implement
description: Execute a story's plan one step at a time - code and its tests together - stopping after each step for user verification and keeping 2-report.md resumable across sessions. Use to build a planned story.
---

# Implement Skill

**Invoke:** `/implement ML-NNNN`  
**Output:** code + updated 2-report.md (resumable)

## Purpose
Execute an implementation plan one step at a time. Stop after each step for user
verification. Keep `2-report.md` up to date so work can resume in any session.

**A step includes its tests.** Code and the tests that cover it are written together,
in the same step, against the Testing pattern in the agent file for that layer. A step
with no tests is not implemented — it is half implemented. The later `test` phase runs
and verifies them; it never writes them.

## How to resume
Open `docs/stories/ML-NNNN-*/2-report.md`. First check for blockers, then the steps table:
- If **any** phase is marked `🚫` (blocked), read "Blocked on:" in Open issues and ask the user to resolve it first — do **not** re-attempt work while blocked. A `🚫` on Review/Test means the story needs re-planning: tell the user to run `/plan ML-NNNN`.
- Find the first step where `Implemented = —` → that is where to start
- If a step has `Implemented = ✅` but `Verified = —` → the user hasn't confirmed it yet; ask for verification before continuing

## Process

### Step 0 — Read the context
Open the story folder `docs/stories/ML-NNNN-*/`.
- `2-report.md` — current state (workflow phase + step progress)
- `1-plan.md` — full step details, including the low-level design
- `0-story.md` — acceptance criteria, and its **References** section
- `.claude/agents/nest-dev.md` — if the step involves backend code
- `.claude/agents/react-dev.md` — if the step involves frontend code
- `.claude/agents/devops.md` — if the step involves Terraform or CI/CD
- `CLAUDE.md` — Coding standards and the commit rule

The plan is meant to be enough to build from. When it is not — a field name is
missing, an endpoint shape is unclear, an edge case is not covered — do not invent
the answer. Follow the story's references back to the source:

- `parent_spec` → `docs/specs/SPEC-NNNN-*.md` — requirements, API surface, data, edge cases
- whatever the story's `Architecture:` line points at, and any decision record it names
- `docs/architecture/data-model.md` — exact entity and field names
- `docs/architecture/api-contracts.md` — exact endpoint contracts

If the answer is in none of them, stop and ask the developer. Never guess, and never
widen the step beyond what the plan says.

### Step N — Execute one step
1. State clearly, always with the total from the **Plan steps** table:
   **"Implementing Step N of M: <title>"**
2. Write the code or make the change
3. Write the tests for it, in the same step:
   - Follow the Testing pattern in `nest-dev.md`, `react-dev.md`, or `devops.md` —
     whichever layer the step touches. If that pattern is TBD, stop and ask, exactly as
     for any other pattern
   - Cover the acceptance criterion the plan assigned to this step (the `AC:` line), and
     tag each test with it in a comment: `// AC1`
   - Cover the happy path and at least one failure or edge case
   - If the step's `AC:` line is empty — scaffolding, config, a migration with no
     behaviour of its own — say so and move on. Do not invent a criterion to test against
4. Show a summary of what was changed and why, including what the new tests assert
5. In `2-report.md`: mark step N `Implemented = ✅`, update `last_updated`, add notes if needed
6. **Stop. Ask the user:**
   > "Step N of M implemented. Please verify: <specific thing to check>. Confirm when done."

### On user verification
- Mark step N `Verified = ✅` in `2-report.md`
- Proceed to Step N+1 — and say so with the total: "Step N+1 of M is next"

### On user-reported issue
- Fix the issue, do not mark `Verified = ✅` until the user confirms
- Note the deviation in `2-report.md` under "Deviations"

### On completion
When all steps have `Implemented = ✅` and `Verified = ✅`, make sure every step note
and every deviation is written down, then report back:

> "All steps implemented and verified."

Stop there. Do not mark the phase and do not say what runs next — `flow` decides that.

## Rules
- **NON-NEGOTIABLE: No pattern = no code.** Before writing anything, identify the pattern category in `nest-dev.md`, `react-dev.md`, or `devops.md` — whichever layer the step touches. If it is TBD, stop and ask the developer to define it. Record the answer before writing a single line.
- **NON-NEGOTIABLE: never apply infrastructure.** You may write Terraform and run
  read-only commands — `validate`, `fmt`, `plan`. `apply` and `destroy` are the
  developer's, always, on every environment. Show them the plan output and let them
  run it. The same goes for anything that deploys, or that costs money to create.
- Never implement more than one step at a time
- **NON-NEGOTIABLE: no step is done without its tests.** Never mark a step
  `Implemented = ✅` when the code is written but the tests are not. Never leave tests
  "for the test phase" — that phase runs them, it does not write them
- Never mark `Verified = ✅` yourself — only the user can confirm verification
- If the spec and plan conflict, flag it — do not silently pick one
- Never touch the **Workflow phase** table — it belongs to `flow`. Your part of
  `2-report.md` is the **Plan steps** ticks, **Step notes**, and **Deviations**
- After a step is verified, propose a commit (do not commit unless the user asks): `[ML-NNNN] Description of what this step does`
