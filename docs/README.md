# Documentation Structure & Spec-Driven Workflow

This repository follows **spec-driven development**: specifications are the
source of truth. Code, tests, and reports all trace back to a spec, and a spec
traces back to the PRD. This document explains the folder layout, the artifacts,
the conventions, and the workflow — so the structure can be reused on any project.

---

## 1. Directory layout

```
/docs
  README.md                     # this file — how the docs work

  /product                      # THE WHY
    PRD.md                      # product requirements: problem, goals, users
    roadmap.md                  # the current goal and the order of work towards it
    success-metrics.md          # how success is measured
    glossary.md                 # shared vocabulary (partner, position, cabinet...)

  /specs                        # THE WHAT — source of truth
    SPEC-NNNN-kebab-title.md    # flat — no area subfolders

  /stories                      # user stories derived from specs
    ML-NNNN-kebab-title/        # each story is a folder
      0-story.md                # story definition
      1-plan.md                 # implementation plan
      2-report.md               # progress report (live, resumable)
    /done                       # archived completed stories
      ML-NNNN-kebab-title/

  /architecture                 # THE HOW (system level)
    overview.md                 # component map + high-level diagram
    data-model.md               # entities, relationships
    api-contracts.md            # endpoint contracts
    ai-architecture.md          # speech → intent → API pipeline, branding gen
    infrastructure.md           # hosting, provisioning, delivery; what is still open
    /modules                    # one folder per backend module, each with a README.md
    /adr                        # Architecture Decision Records (dated, immutable)
```

The **executable** definitions live outside `/docs`, where Claude Code loads them:

```
/.claude
  /skills/<name>/SKILL.md       # 9 workflow skills — invoked as /<name>
  /agents/<name>.md             # 4 role definitions — architect, nest-dev, react-dev, devops
  /templates/*.md               # the standard every spec, story, plan, report, ADR, module description follows
  local-development.md          # how a developer runs the project on their machine
  settings.local.json           # permissions
```

---

## 2. The artifacts

### Product (`/product`)
The "why". The PRD defines the problem, goals, and users. Slow-changing.
Everything downstream should be justifiable by pointing here.

The roadmap says what comes next: the current goal, its items in order, each item's
status, and links to the specs, stories and ADRs that carry it. It holds no requirements
of its own — those stay in the PRD and the specs.

### Specs (`/specs`) — the heart of the method
Each spec is a self-contained contract for ONE feature: scope, requirements,
acceptance criteria, data, and API surface. Claude reads a spec and generates
code against it. Specs use `.claude/templates/spec-template.md` so every one is
consistent and machine-consumable.

### Stories (`/stories`)
User-facing increments of a spec ("As a guest, I can filter the menu by voice").
Each story is a folder containing `0-story.md` (definition), `1-plan.md` (implementation plan), and `2-report.md` (live progress report updated throughout the workflow).
Keep them small enough to build and verify in one pass.

### Architecture (`/architecture`)
System-wide concerns that span multiple specs. **ADRs** are the key artifact:
short, dated, immutable records of a decision and its rationale, so choices
aren't silently re-litigated and Claude has durable context.

### Claude (`/.claude`)
- **`/CLAUDE.md`** — every project-wide rule: non-negotiables, coding standards, workflow.
  The reading order an agent follows before writing code (PRD → relevant spec →
  ADRs → architecture → coding standards → patterns) lives in `/CLAUDE.md` too, which
  Claude Code loads automatically every session — it is deliberately kept in one
  place so it cannot drift.
- **`/.claude/local-development.md`** — how the project runs on a developer's machine.
- **`/.claude/skills/`**, **`/.claude/agents/`** — the definitions Claude Code
  actually loads.
  Skills are invoked with a slash (`/plan ML-0001`); agents are roles the skills
  adopt, referenced by name.

---

## 3. Naming & ID conventions

| Artifact | ID format | Example | Location |
|----------|-----------|---------|----------|
| Spec | `SPEC-NNNN` | `SPEC-0002` | `/specs/SPEC-0002-voice-menu-query.md` |
| Story | `ML-NNNN` | `ML-0001` | `/stories/ML-0001-voice-menu-filter/` |
| ADR | `ADR-NNNN` | `ADR-0003` | `/architecture/adr/ADR-0003-*.md` |

**Spec IDs (`SPEC-NNNN`):** global counter, zero-padded to 4 digits. Start at `SPEC-0001`. Used in frontmatter, cross-references, and commit messages.
**Story IDs (`ML-NNNN`):** global counter, zero-padded to 4 digits. Start at `ML-0001`. Same rule.
IDs are stable and never reused — if a spec or story is dropped, retire the number.

**Filenames:** `<ID>-kebab-case-title.md` — the kebab title is for the filename only, not part of the ID.
**Commit messages:** `[<ID>] Human readable title` — works for both stories and specs:
- `[ML-0001] Implement high level architecture`
- `[SPEC-0003] Update ingredient cost API contract`

---

## 4. Status lifecycle

### Spec status

Every spec carries a `status` in its frontmatter:

```
draft → done
```

| Status | Meaning | Who sets it |
|--------|---------|-------------|
| **draft** | being written; not yet ready to build from | `/spec` skill on creation |
| **done** | finalized and ready to be taken for development (story creation) | **the developer**, manually, when they decide it is ready |

`done` is a **gate**: no stories may be created from a spec until the developer
marks it `done`. This protects against building from a raw, unfinished spec.
It means "ready for development" — **not** "development complete," and it does
**not** change once stories are built.

### Story progress

Stories do **not** carry a status field. A story's progress lives in its
`2-report.md` **Workflow phase** table (Implement → Review → Test → Document).
A story is complete when all phases are `✅`; the `flow` skill then archives the
folder to `docs/stories/done/`. So "done" means **archived**. `flow` is the only
writer of that phase table — the phase skills write their own notes into the report
but never set a phase.

---

## 5. The workflow

```
PRD → SPEC → STORY → plan → implement → review → test → document → ARCHIVED
                  ↘  ADR (when a system-level decision is needed)
```

1. **Capture the why** in the PRD.
2. **Write a spec** from the template for each feature (`/spec`). Resolve open
   questions; the developer marks it `done` when it is ready for development.
3. **Break the spec into stories** (`/story`) — small, verifiable increments.
4. **Design the architecture** with the `/architecture` skill when needed — it updates
   the architecture docs and records ADRs for choices that affect multiple specs or
   are expensive to reverse. (Per-story low-level design is done later, in `/plan`.)
Steps 5–9 below are driven by `/flow ML-NNNN`, which decides which one is next and
keeps `2-report.md` in step. Run them by hand only to redo a single phase.

5. **Plan** each story (`/plan`) — produces `1-plan.md` in the story folder; `/flow` creates `2-report.md` once the plan is approved.
6. **Implement** step by step (`/implement`) — each step brings its own tests. Track progress in `2-report.md`.
7. **Review** (`/review`) — code correctness and pattern compliance.
8. **Test** (`/test`) — run the suite, walk a manual pass, confirm every AC is really covered. All ACs must pass before the story can be archived.
9. **Document** (`/document`) — update stale docs. `/flow` then archives the story to `docs/stories/done/`.

**Golden rule:** if code and spec disagree, the spec is authoritative — fix the
code, or change the spec deliberately (and bump its version + changelog).

---

## 6. Reusing this structure on a new project

1. Copy the `/docs` tree, emptying the content folders, and copy `/.claude/templates/`.
2. Replace `PRD.md` with the new product's PRD.
3. Reset ID counters; keep the same ID ranges/conventions.
4. Copy `/.claude/skills/` and `/.claude/agents/` as-is (they are stack-agnostic
   except the two dev agents), then update `/CLAUDE.md`
   for the new stack.
5. Start writing specs from the template.

The method is stack-agnostic — only the PRD and conventions change per project.
