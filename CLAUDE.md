# CLAUDE.md

## Read this before writing any code

Follow the reading order in [`docs/claude/context.md`](docs/claude/context.md):

1. [`docs/product/PRD.md`](docs/product/PRD.md) — the product's why, goals, and users
2. If given a story: `docs/stories/ML-NNNN-*/0-story.md` then its `parent_spec`. If starting fresh: the relevant `docs/specs/SPEC-NNNN-*.md`
3. Any ADRs the spec links to — durable decisions that must not be re-litigated
4. [`docs/architecture/`](docs/architecture/) — data model, API contracts, AI architecture
5. [`docs/claude/conventions.md`](docs/claude/conventions.md) — coding standards to follow
6. [`docs/claude/agents/nest-dev.md`](docs/claude/agents/nest-dev.md) and/or [`react-dev.md`](docs/claude/agents/react-dev.md) — coding patterns for the layer(s) you are touching

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Backend | NestJS (Node.js / TypeScript) — REST API |
| Frontend | React.js |
| Infrastructure | AWS |
| Deployment | Terraform — `/infra/` at project root |
| CI/CD | GitHub Actions → AWS |
| AI Agents | AWS Agents (TBD; must be replaceable — keep behind an abstraction layer) |

---

## Project at a glance

**Product:** AI-native restaurant management & menu SaaS  
**Model:** Multi-tenant — every restaurant is an isolated tenant  
**Interface:** Voice and text on both guest and admin sides; web app only (no native mobile)  
**Access:** Guests enter via NFC tap or QR code; staff use a web dashboard

**User roles:** Guest · Owner · Admin · Cook · Accountant  
**Key concepts:** see [`docs/product/glossary.md`](docs/product/glossary.md)  
- *Tenant* — an independent restaurant account  
- *Position* — a kitchen station that receives its slice of an order  
- *Cabinet* — a registered guest's personal account area

---

## Non-negotiable rules

- **No pattern = no code.** If the pattern for what you are about to produce is not defined in the project (in `nest-dev.md`, `react-dev.md`, architecture docs, or an ADR), do not write a single line. Stop, ask the developer to define the pattern, record it in the appropriate file, then proceed. This applies to every skill and agent without exception.
- **The spec is the source of truth.** If code and spec disagree, fix the code — or change the spec deliberately (bump version + update changelog).
- **All data access must be scoped by tenant.** No query or mutation may touch another tenant's data.
- **Implement against acceptance criteria.** They define "done"; every AC must be covered by a test. AC authority flows one way: spec §10 (feature-level) → `0-story.md` (the testable slice for this story) → `1-plan.md` (copied verbatim from the story for tracking). The **story's** ACs are authoritative for what that story must satisfy; if they can't be met, fix the story or the spec — never silently weaken the plan's copy.
- **Commit messages must reference the story or spec ID** in brackets (e.g. `[ML-0002] Add STT voice filter integration` or `[SPEC-0003] Update ingredient cost contract`).

---

## Workflow

The entry point depends on the task. Detect it from context — do not force the full pipeline when it isn't needed.

| Task type | Start here | Notes |
|-----------|-----------|-------|
| New feature | `[spec]` | Formal contract via `[spec]`. If the architecture it needs isn't defined yet, run `[design]` first |
| Bug / hotfix | `[story]` | No spec needed |
| Refactor | `[story]` | No spec needed; describe what to change and why |
| Architecture change | `[design]` | Guided design skill (uses the `architect` agent); may produce an ADR and spawn stories |
| Docs update | `[document]` | Audit and fix stale docs |

All paths converge after story creation:
```
STORY → plan → implement → review → test → document → ARCHIVED
```

ADRs are created whenever a decision is hard to reverse or spans multiple stories — regardless of task type.

---

## Project structure

Monorepo. All deployable applications live under `code/`:

```
code/
  backend/     NestJS REST API
  customers/   React app — guest-facing menu (NFC/QR access)
  admin/       React app — restaurant management dashboard
infra/         Terraform infrastructure
docs/          All documentation (specs, stories, architecture, claude)
```

Each folder in `code/` is an independently deployable application.

## Docs structure

```
docs/
  product/        PRD, success metrics, glossary
  specs/          feature specs — flat, SPEC-NNNN-kebab-title.md (spec-template.md at root)
  stories/        story folders — ML-NNNN-kebab-title/ (each has 0-story.md, 1-plan.md, 2-report.md)
  stories/done/   archived completed story folders
  architecture/   data model, API contracts, AI pipeline, ADRs
  claude/         context.md, conventions.md, agents/, skills/
```

Full docs layout, ID naming rules, and status lifecycle: [`docs/README.md`](docs/README.md)
