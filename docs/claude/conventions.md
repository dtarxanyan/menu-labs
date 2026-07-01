# Coding Conventions

_Standards Claude must follow when generating code._

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | NestJS (Node.js / TypeScript) — REST API |
| Frontend | React.js |
| Infrastructure | AWS |
| Deployment | Terraform — configs live in `/infra/` at project root |
| CI/CD | GitHub Actions → AWS |
| AI Agents | AWS Agents (architecture TBD; must be designed as replaceable — no hard coupling to AWS-specific agent APIs) |

---

## Coding Standards

- **Naming:** TBD (fill in per language — e.g. camelCase for TypeScript/NestJS and JS/React)
- **Testing:** every acceptance criterion must be covered by a test.
- **Commits:** `[<ID>] Human readable title` — e.g. `[ML-0002] Add voice filter integration` or `[SPEC-0003] Update ingredient cost contract`.
- **Error handling:** TBD
- **Multi-tenancy:** all data access scoped by tenant — no query or mutation may touch another tenant's data.
- **AI agent coupling:** agent integrations must be behind an abstraction layer so the underlying provider (AWS Agents or otherwise) can be swapped without touching business logic.
