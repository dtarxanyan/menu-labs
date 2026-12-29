---
id: ML-0036
title: Terraform foundation — state, structure and the dev environment
depends_on: []
linked_stories: [ML-0037, ML-0038, ML-0039, ML-0040, ML-0041]
created: 2026-12-25
---

# ML-0036: Terraform foundation — state, structure and the dev environment

**Scope:** infra

## What to build
The ground every later infrastructure story stands on: `/infra/` with its folder and
module structure, remote state with locking, the **`dev`** environment, naming and
tagging, and how Terraform signs in to AWS. No application is deployed yet.

First of six stories that deploy what is already built at the lowest cost
([ADR-0035](../../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)):
ML-0036 foundation → ML-0037 domain → ML-0038 database → ML-0039 API → ML-0040
frontends → ML-0041 CI/CD.

**Only `dev` for now** — confirmed by the developer (2026-12-25). Other environments
come later; the structure must allow adding one without reworking `dev`.

## Acceptance criteria
- [ ] AC1 — GIVEN `/infra/` and the `dev` environment, WHEN `terraform init` runs, THEN the state is stored remotely in the AWS project, not on the developer's machine
- [ ] AC2 — GIVEN one run holds the state, WHEN a second run starts on the same environment, THEN the second is refused until the first ends (locking)
- [ ] AC3 — GIVEN the `dev` environment is applied, WHEN `terraform plan` runs again with no change, THEN it reports no changes
- [ ] AC4 — GIVEN `/infra/`, WHEN `terraform fmt -check` and `terraform validate` run, THEN both pass
- [ ] AC5 — GIVEN every resource this story creates, WHEN its name and tags are read, THEN they follow the Naming & Tagging pattern recorded in `devops.md`
- [ ] AC6 — GIVEN every Regional resource this story creates, WHEN its Region is read, THEN it is eu-north-1
- [ ] AC7 — GIVEN the repository and the Terraform state, WHEN they are searched, THEN no secret value is in either

## References
- Related: ML-0037, ML-0038, ML-0039, ML-0040, ML-0041 — the rest of the deploy
- Architecture: [ADR-0035](../../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md) — hosting at the lowest cost
- Architecture: [ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md) — secrets out of git
- Architecture: [infrastructure.md](../../../architecture/infrastructure.md) §3 — open questions, Terraform mechanics
- Patterns: [`devops.md`](../../../../.claude/agents/devops.md) — Module Structure, Environment Separation, State & Locking, Naming & Tagging (all TBD)

## Notes

### Decisions this story needs, and that nobody has made yet
`devops.md` says: no pattern, no infra code. These are settled in planning, recorded in
`devops.md`, and only then built.

1. **Module structure** — how `/infra/` is laid out; reusable modules or flat files.
2. **Environment separation** — directories, workspaces, or something else; with `dev`
   the only one now.
3. **State & locking** — where the remote state lives and how it is locked; who may read
   it (it can hold sensitive values even when secrets are kept out).
4. **Naming & tagging** — the naming scheme and the tags every resource carries.
5. **How Terraform signs in to AWS** on the developer's machine (the `menu-labs` profile
   in `~/.aws/config` exists) — CI comes in ML-0041.
6. **Terraform and provider versions**, and where they are pinned.

### Rules that already apply
- Claude writes the Terraform; **the developer runs `apply`**.
- Every Regional resource in eu-north-1; us-east-1 only where a global service requires
  it (CloudFront's certificate, ML-0037) — the AWS project's own rules.
- Cost: whatever this story creates must cost near $0 a month at rest
  ([ADR-0035](../../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)).
