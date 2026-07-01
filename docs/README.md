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
    success-metrics.md          # how success is measured
    glossary.md                 # shared vocabulary (tenant, position, cabinet...)

  /specs                        # THE WHAT — source of truth
    /_template
      spec-template.md          # the standard every spec follows
    /guest                      # SPEC-001..009
    /admin                      # SPEC-010..019
    /platform                   # SPEC-020..029

  /stories                      # user stories derived from specs
    /guest  /admin  /platform

  /architecture                 # THE HOW (system level)
    overview.md                 # component map + high-level diagram
    data-model.md               # entities, relationships
    api-contracts.md            # endpoint contracts
    ai-architecture.md          # speech → intent → API pipeline, branding gen
    /adr                        # Architecture Decision Records (dated, immutable)

  /implementation               # THE RECORD OF DOING
    /notes                      # working notes written DURING a build
    /reports                    # completion reports written AFTER a build

  /claude                       # AI tooling config
    context.md                  # entry point: what to read before coding
    conventions.md              # coding standards Claude must follow
    /agents                     # agent definitions
    /skills                     # reusable skills
```

---

## 2. The artifacts

### Product (`/product`)
The "why". The PRD defines the problem, goals, and users. Slow-changing.
Everything downstream should be justifiable by pointing here.

### Specs (`/specs`) — the heart of the method
Each spec is a self-contained contract for ONE feature: scope, requirements,
acceptance criteria, data, and API surface. Claude reads a spec and generates
code against it. Specs use `_template/spec-template.md` so every one is
consistent and machine-consumable.

### Stories (`/stories`)
User-facing increments of a spec ("As a guest, I can filter the menu by voice").
Each story links up to its parent spec and down to its implementation note.
Keep them small enough to build and verify in one pass.

### Architecture (`/architecture`)
System-wide concerns that span multiple specs. **ADRs** are the key artifact:
short, dated, immutable records of a decision and its rationale, so choices
aren't silently re-litigated and Claude has durable context.

### Implementation (`/implementation`)
- **notes/** — written *during* the build: assumptions made, deviations from the
  spec, gotchas discovered.
- **reports/** — written *after*: what was built, what passed, what was deferred,
  links to the spec and commits.

### Claude (`/claude`)
- **context.md** — the entry point that tells any AI agent what to read first
  (PRD → relevant spec → architecture → conventions).
- **conventions.md** — coding standards, naming, testing expectations.
- **agents/**, **skills/** — reusable AI agent and skill definitions.

---

## 3. Naming & ID conventions

| Artifact | ID format | Example | Location |
|----------|-----------|---------|----------|
| Spec | `SPEC-NNN` | `SPEC-002` | `/specs/<area>/SPEC-002-voice-menu-query.md` |
| Story | `STORY-NNN` | `STORY-014` | `/stories/<area>/STORY-014-*.md` |
| ADR | `ADR-NNNN` | `ADR-0003` | `/architecture/adr/ADR-0003-*.md` |
| Report | `RPT-NNN` | `RPT-002` | `/implementation/reports/RPT-002-*.md` |

**Spec ID ranges by area:** guest `001–009`, admin `010–019`, platform `020–029`.
IDs are stable and never reused — if a spec is dropped, retire the number.

**Filenames:** `<ID>-kebab-case-title.md`.

---

## 4. Status lifecycle

Every spec carries a `status` in its frontmatter:

```
draft → in-review → approved → in-progress → done → superseded
```

- **draft** — being written; open questions unresolved.
- **in-review** — complete enough to critique.
- **approved** — signed off; ready to build. No open blocking questions.
- **in-progress** — implementation underway (see implementation/notes).
- **done** — built, tested, report filed.
- **superseded** — replaced by a newer spec (link to it).

---

## 5. The workflow

```
PRD  →  SPEC  →  STORY  →  implement  →  REPORT
             ↘  ADR (when a system-level decision is needed)
```

1. **Capture the why** in the PRD.
2. **Write a spec** from the template for each feature. Resolve open questions
   until it can reach `approved`.
3. **Break the spec into stories** — small, verifiable increments.
4. **Record architectural decisions** as ADRs when a choice affects multiple
   specs or is expensive to reverse.
5. **Implement** against the spec's acceptance criteria. Keep working notes in
   `implementation/notes`.
6. **File a report** in `implementation/reports` when done: what shipped, what
   passed, what's deferred, links to spec + commits.
7. **Update status** on the spec.

**Golden rule:** if code and spec disagree, the spec is authoritative — fix the
code, or change the spec deliberately (and bump its version + changelog).

---

## 6. Reusing this structure on a new project

1. Copy the `/docs` tree (keep `_template/`, empty the content folders).
2. Replace `PRD.md` with the new product's PRD.
3. Reset ID counters; keep the same ID ranges/conventions.
4. Update `/claude/context.md` and `/claude/conventions.md` for the new stack.
5. Start writing specs from the template.

The method is stack-agnostic — only the PRD and conventions change per project.
