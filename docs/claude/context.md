# Claude Context — read this first

Before generating or modifying code, read in this order:

1. `docs/product/PRD.md` — the product's why, goals, and users.
2. The relevant spec in `docs/specs/<area>/` — the authoritative "what".
3. Any ADRs the spec links to — durable decisions and rationale.
4. `docs/architecture/` — data model, API contracts, AI architecture.
5. `docs/claude/conventions.md` — coding standards to follow.

**Rules**
- The spec is the source of truth. If code and spec disagree, follow the spec.
- Implement against the spec's acceptance criteria; they define "done".
- Record assumptions/deviations in `docs/implementation/notes/`.
- File a completion report in `docs/implementation/reports/` when finished.
