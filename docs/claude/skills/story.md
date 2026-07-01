---
name: story
invoke: "[story] SPEC-NNNN  OR  [story] <describe the task — bug, fix, refactor, etc.>"
output: "docs/stories/ML-NNNN-kebab-title/"
---

# Story Skill

## Purpose
Two modes:
- **Feature mode** (`[story] SPEC-NNNN`): derive stories from a spec, keep them in sync with it.
- **Direct mode** (`[story] <description>`): create a standalone story with no parent spec — use for bugs, hotfixes, refactors, config changes, or any task where a spec and architecture docs are not needed.

## Process

**Mode detection:**
- Invoked as `[story] SPEC-NNNN` → **Feature mode** — derive stories from a spec (Steps 1–2 then 3–4)
- Invoked as `[story] <description>` → **Direct mode** — skip to Step 3

### Step 1 — Read the spec _(Feature mode only)_
Open `docs/specs/SPEC-NNNN-*.md`. Read all sections, especially:
- Functional requirements (Section 6)
- User stories (Section 5)
- Acceptance criteria (Section 10)

### Step 2 — Sync existing stories _(Feature mode only)_
Find all story folders whose `0-story.md` references this spec (`parent_spec`).
Classify each by where it is and how far it has progressed:

| Story state | How to detect | Spec unchanged | Spec changed |
|---|---|---|---|
| Complete | folder is in `docs/stories/done/` | Keep — it is history | Keep — it is history |
| In flight | active folder, `2-report.md` shows any phase started | Keep | Flag conflict to user — do not auto-delete |
| Not started | active folder, no `2-report.md` or all phases `—` | Keep if still valid | Update or delete to match new spec |

**When spec changes:** create new stories for requirements not covered by existing
complete or in-flight stories. Delete or update not-started stories that are now
obsolete. Never silently delete an in-flight story — always ask the user first.

### Step 3 — Write stories _(both modes)_
Each story must be:
- Small enough to build and verify in one session
- Independently deployable (or clearly marked as dependent)
- Linked to its parent spec and any sibling stories it depends on

Each story is a **folder**: `docs/stories/ML-NNNN-kebab-title/`

Create `0-story.md` inside the folder:
```
---
id: ML-NNNN
title: <Human readable title>
parent_spec: SPEC-NNNN   # omit for bugs/fixes with no parent spec
depends_on: []           # other ML-NNNN ids that must be done first
linked_stories: []       # related stories (not strict dependencies)
created: YYYY-MM-DD
---

# ML-NNNN: <Human readable title>

## What to build
<Short description of what this story delivers>

## Acceptance criteria
- [ ] AC1 — GIVEN ... WHEN ... THEN ...
- [ ] AC2 — ...

## References
- Spec: SPEC-NNNN — <spec title>              <!-- omit if no parent spec -->
- Depends on: ML-NNNN — <story title>         <!-- omit if none -->
- Related: ML-NNNN — <story title>            <!-- omit if none -->
- Architecture: <!-- relevant ADRs or architecture docs -->

## Notes
```

Folder structure per story:
```
docs/stories/ML-NNNN-kebab-title/
  0-story.md    # story definition (this file)
  1-plan.md     # created by [plan] skill
  2-report.md   # created by [plan] skill, updated throughout workflow
```

Active stories: `docs/stories/ML-NNNN-kebab-title/`
Archived stories: `docs/stories/done/ML-NNNN-kebab-title/`

### Step 4 — Report _(both modes)_
After writing, list:
- Stories created (with IDs and titles)
- Stories updated (with what changed)
- Stories deleted (with reason)
- Stories flagged for user review (in-flight conflicts)

## Rules
- **NON-NEGOTIABLE: No pattern = no story structure decision.** If the story requires decisions about scope, architecture, or conventions that are not yet defined, flag them explicitly rather than assuming.
- One story = one independently verifiable increment of work
- Stories must never contradict their parent spec
- **No dependency cycles.** Before writing `depends_on`, walk the chain: if adding the dependency would make two stories (directly or transitively) depend on each other, reject it and tell the developer — a cycle would deadlock `[plan]` on both stories.
- **Feature mode gate:** if the parent spec is not `done`, stop and tell the developer the spec must be marked `done` before stories are created. Only proceed if the developer explicitly overrides. Never create stories from a `draft` spec silently.
- Story IDs are stable — never reuse a retired ID
