# Claude Context — read this first

Before generating or modifying code, read in this order:

1. `docs/product/PRD.md` — the product's why, goals, and users.
2. **If given a story:** read `docs/stories/ML-NNNN-*/0-story.md` first, then follow its `parent_spec` to the spec. **If starting fresh:** read the relevant spec in `docs/specs/` directly.
3. Any ADRs the spec links to — durable decisions and rationale.
4. `docs/architecture/` — data model, API contracts, AI architecture.
5. `docs/claude/conventions.md` — coding standards to follow.
6. `docs/claude/agents/nest-dev.md` (backend) or `docs/claude/agents/react-dev.md` (frontend) — coding patterns. If the relevant pattern is TBD, ask the user before writing code.

**Rules**
- The spec is the source of truth. If code and spec disagree, follow the spec.
- Implement against the story's acceptance criteria; they define "done" for that story.
- Record assumptions/deviations in `2-report.md` under "Deviations".
- Progress and completion are tracked in `2-report.md` inside the story folder.
