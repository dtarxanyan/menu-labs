---
name: document
description: Audit documentation for staleness against current code and specs, and fix what the developer agrees to. Runs on any scope - the whole project, one spec, one story, or a path.
---

# Document Skill

**Invoke:** `/document <'all' | SPEC-NNNN | ML-NNNN | file/folder>`  
**Output:** stale docs reported, and updated once the developer agrees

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
- `roadmap.md` — does each item's status and links match the specs, stories and ADRs
  that exist? Is a story or spec in flight missing from its item's Links? Is a finished
  item still not marked Done?
- `success-metrics.md` — still TBD or has content been agreed?

#### Specs (`docs/specs/`)
- Is the spec still `draft` even though stories have already been created from it? (it should have been marked `done` before story creation)
- Are open questions (Section 14) still open, or have they been resolved but not recorded?
- Do the API contracts in the spec match `docs/architecture/api-contracts.md`?
- Is the spec's `updated` date current?

#### Stories (`docs/stories/`)
- Are there completed stories (all `2-report.md` phases `✅`) not yet archived to `docs/stories/done/`? This is not a documentation gap and not yours to fix — archiving belongs to `flow`. Report it as: "run `/flow ML-NNNN` to archive it".
- Are there stories with no corresponding implementation?
- Are there story folders missing `1-plan.md` or `2-report.md`?
- Are there open issues in `2-report.md` that have since been resolved?

#### Architecture (`docs/architecture/`)
- `data-model.md` — do the entities and fields match the actual migrations?
- `api-contracts.md` — do the endpoint contracts match the actual controllers?
- `ai-architecture.md` — does it reflect the current AI pipeline design?
- `infrastructure.md` — do the hosting and delivery notes match `/infra/` and the workflows? Have any of its open questions been settled without being recorded?
- `overview.md` — does the component map reflect the current system?
- `modules/` — does every module in `code/backend/src/` have a folder with a `README.md`,
  and a row in `modules/README.md`? Does each description still match its code —
  responsibility, tables, what it provides, what it depends on, its rules? Does each keep
  to the rules at the top of `.claude/templates/module-template.md`? Is there a folder for
  a module that no longer exists? A missing description is written from the template; a
  stale one is brought up to date with the code — both once the developer agrees, like
  any other fix here.
- ADRs — are there decisions that were made but never recorded as ADRs?

#### Comments in the code
A comment is documentation that lives in the code, so it is in scope — but it **is**
code, and this skill never edits code. Report, do not fix.

- Does any comment contradict the spec, an ADR, or an architecture doc? That is a
  mismatch like any other — present both sides and let the developer choose
- Does any comment describe behaviour the code no longer has?
- Has a decision been explained in a comment that belongs in an ADR or a pattern file?
  The comment is not the record; flag it so the real one gets written

Everything else about comments — style, whether one is needed, whether it says why
instead of what — belongs to `review`, which sees the code as it is written and can fix it.

#### Claude docs (`.claude/`)
- `CLAUDE.md` (Coding standards), `.claude/local-development.md` — are there TBD sections where patterns have since been established?
- `.claude/agents/nest-dev.md` / `react-dev.md` / `devops.md` — are there TBD patterns that have been decided in code?

### Step 3 — Report findings

Format:
```
[STALE] docs/architecture/data-model.md
  Missing: `ingredients` table (added in migration 2026_07_01_add_ingredients)
  Action: add entity definition

[MISSING] 2-report.md for ML-0004
  Story folder exists but no report file found
  Action: run /plan ML-0004 to create it

[OUTDATED] SPEC-0003 has stories but is still marked 'draft'
  Action: confirm with developer, then set spec status to 'done'
```

#### When a document and the code disagree

Do not decide which side is wrong. Say what each side claims, say which one the
project's rules treat as authoritative, and let the developer choose.

| Document | Who is authoritative | So a mismatch usually means |
|---|---|---|
| Spec, acceptance criteria, an accepted ADR | **The document.** It is a contract | The code is wrong |
| `data-model.md`, `api-contracts.md`, `infrastructure.md`, `overview.md`, `modules/` | **The code.** These describe what was built | The document is stale |
| `nest-dev.md`, `react-dev.md`, `devops.md` | **The document**, once a pattern is written down | Either: an unrecorded decision, or code that ignored the pattern |

"Usually" is not "always" — present it, do not act on it:

```
[MISMATCH] docs/architecture/api-contracts.md  vs  code/backend/src/menu/menu.controller.ts
  Document says: GET /menu/:id returns { id, name, price }
  Code does:     returns { id, name, price, currency }
  Authority:     the code — this document describes what was built
  Likely:        the document is stale, add `currency`
  Your call:     update the document · or the code is wrong and should be changed back
```

### Step 4 — Ask before updating
Present all findings. Then ask:
> "Found N gaps, M of them are document-vs-code mismatches. Should I fix all of them, or
> go through them one by one?"

Do not update any file until the developer confirms. For every mismatch, they say which
side changes.

**When they say the document is stale** → update it. That is this skill's job.

**When they say the code is wrong** → that is not yours to fix. Write it under
**Open issues** in `2-report.md`, exactly as they described it, and carry on with the
rest of the findings. Report it in Step 5 so `flow` sees the story is not finishable.

**When they want the spec itself changed** → still not yours. A spec changes
deliberately, with a version bump and a changelog entry, through `/spec`. Record what
they asked for under **Open issues** and say so.

### Step 5 — Report back
Say what you found, what you changed, and — this is the part that matters — what is
left open:

> "Docs audit done — <N> gaps, <N> fixed, <N> left for code or spec changes."

If anything is left open, name it plainly. A story with an unresolved mismatch is not
ready to be archived, and `flow` needs to hear that from you rather than work it out.

Do **not** touch the parent spec's `status`. On a spec, `done` means "ready to be
built", not "finished", and only the developer sets it.

Archiving a finished story is not your job — `flow` does that.

## Rules
- **NON-NEGOTIABLE: No pattern = documentation gap.** Look for categories still marked
  TBD in `nest-dev.md`, `react-dev.md`, or `devops.md` that the code has since answered —
  a decision that was made while building and never written down. Flag each one and ask
  the developer to record it. This is the retrospective check; catching an *unpatterned*
  piece of code as it is written belongs to `review`. The pattern file is the source of
  truth, not the code.
- **NON-NEGOTIABLE: never change code.** This skill audits and fixes documentation. If
  the code is the wrong side of a mismatch, report it — never edit it, and never quietly
  reword the document to match code the developer has not blessed
- Never change spec content (requirements, ACs) — only metadata like `status` and `updated`
- Never delete a story or report — only flag it as potentially stale
- Never touch the **Workflow phase** table and never archive a story — both belong
  to `flow`. Your part of `2-report.md` is **Open issues**
