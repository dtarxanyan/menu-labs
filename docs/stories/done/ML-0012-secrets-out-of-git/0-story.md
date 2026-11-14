---
id: ML-0012
title: Secrets out of git
depends_on: []
linked_stories: [ML-0017]
created: 2026-11-14
---

# ML-0012: Secrets out of git

**Scope:** config and docs — `code/backend/`, `code/partners/`, `.gitignore`, `.claude/`

## What to build
`.env` files leave git, so a real key — the Cloudflare token first — can never be
committed ([ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md)).

- `code/backend/.env` and `code/partners/.env` are removed from git and ignored.
- Each gets a committed `.env.example` with today's local values and every setting's
  name; a secret value is left empty.
- A developer copies `.env.example` to `.env` once; the apps still stop at startup naming
  a missing setting.
- `.claude/local-development.md` says how a fresh clone is set up;
  `.claude/agents/devops.md` keeps the rule.

## Acceptance criteria
- [ ] AC1 — GIVEN the repository, WHEN `git ls-files` is run, THEN no `.env` file is tracked, and `code/backend/.env.example` and `code/partners/.env.example` are
- [ ] AC2 — GIVEN a fresh clone, WHEN each `.env.example` is copied to `.env` and the apps are started as `local-development.md` says, THEN they run as before
- [ ] AC3 — GIVEN a `.env` missing a required setting, WHEN the app starts, THEN it stops with "Missing required settings" naming it
- [ ] AC4 — GIVEN a new `.env` in any app folder, WHEN `git status` is run, THEN it is not offered for commit

## References
- Architecture: [ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md)
- Local setup: [local-development](../../../../.claude/local-development.md)
- Related: ML-0017 — images, the first secret

## Notes

### Explicitly out of scope
- Anything on AWS — Secrets Manager and the task definitions come with the deploy
  infrastructure.
- The admin's `public/config.json`: it is served to the browser and holds no secret.
