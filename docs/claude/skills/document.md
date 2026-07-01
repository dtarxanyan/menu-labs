---
name: document
invoke: "[document] <'all' | SPEC-NNNN | ML-NNNN | file/folder>"
---

# Document Skill

## Purpose
Find all documentation locations relevant to a scope and check whether they are
up to date with the current code and spec state. Report what is stale and what
is missing — do not silently update anything without user confirmation.

## Process

### Step 1 — Establish scope

| Input | What to check |
|-------|--------------|
| `all` | Everything below |
| `SPEC-NNNN` | That spec + its stories + their reports + architecture docs it touches |
| `ML-NNNN` | That story + parent spec + implementation report |
| file/folder | Find which spec/story the code belongs to; check those docs |

### Step 2 — Check each documentation layer

#### Product docs (`docs/product/`)
- `PRD.md` — does it still reflect the current product goals and user roles?
- `glossary.md` — are all domain terms used in recent specs/code defined here?
- `success-metrics.md` — still TBD or has content been agreed?

#### Specs (`docs/specs/`)
- Is the spec still `draft` even though stories have already been created from it? (it should have been marked `done` before story creation)
- Are open questions (Section 14) still open, or have they been resolved but not recorded?
- Do the API contracts in the spec match `docs/architecture/api-contracts.md`?
- Is the spec's `updated` date current?

#### Stories (`docs/stories/`)
- Are there completed stories (all `2-report.md` phases `✅`) not yet archived to `docs/stories/done/`?
- Are there stories with no corresponding implementation?
- Are there story folders missing `1-plan.md` or `2-report.md`?
- Are there open issues in `2-report.md` that have since been resolved?
- Are there ACs in `1-plan.md` that are unchecked but actually passing?

#### Architecture (`docs/architecture/`)
- `data-model.md` — do the entities and fields match the actual migrations?
- `api-contracts.md` — do the endpoint contracts match the actual controllers?
- `ai-architecture.md` — does it reflect the current AI pipeline design?
- `overview.md` — does the component map reflect the current system?
- ADRs — are there decisions that were made but never recorded as ADRs?

#### Claude docs (`docs/claude/`)
- `conventions.md` — are there TBD sections where patterns have since been established?
- `nest-dev.md` / `react-dev.md` — are there TBD patterns that have been decided in code?

### Step 3 — Report findings

Format:
```
[STALE] docs/architecture/data-model.md
  Missing: `ingredients` table (added in migration 2026_07_01_add_ingredients)
  Action: add entity definition

[MISSING] 2-report.md for ML-0004
  Story folder exists but no report file found
  Action: run [plan] ML-0004 to create it

[OUTDATED] SPEC-0003 has stories but is still marked 'draft'
  Action: confirm with developer, then set spec status to 'done'
```

### Step 4 — Ask before updating
Present all findings. Then ask:
> "Found N documentation gaps. Should I fix all of them, or go through them one by one?"

Do not update any file until the user confirms.

### Step 5 — Close and archive the story
Read the **Workflow phase** table in `2-report.md`:
- If `Test → ✅` and `Document → ⏳` → this is the final workflow step; proceed to archive.
- If `Document → —` → this is a standalone audit; skip archiving entirely.

To archive:
1. Mark `Document → ✅` in the **Workflow phase** table in `2-report.md`
2. Update `last_updated` in `2-report.md`
3. Move the entire story folder from `docs/stories/ML-NNNN-kebab-title/` to `docs/stories/done/ML-NNNN-kebab-title/`
4. Confirm to user:
   > "Story ML-NNNN is complete. All steps verified, all ACs passing, docs up to date. Story archived to `docs/stories/done/`."

Do **not** change the parent spec's `status` — `done` on a spec means "ready for
development," not "development complete," and is only ever set by the developer.

## Rules
- **NON-NEGOTIABLE: No pattern = documentation gap.** If a pattern exists in code but is not recorded in `nest-dev.md`, `react-dev.md`, or an ADR, flag it and ask the developer to record it before the story can be closed. The pattern file is the source of truth, not the code.
- Never change spec content (requirements, ACs) — only metadata like `status` and `updated`
- Never delete a story or report — only flag it as potentially stale
- Only close a story in Step 5 if all ACs are confirmed passing by `[test]`
