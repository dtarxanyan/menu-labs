---
id: ML-0014
title: Permissions through gates and policies
parent_spec: SPEC-0002
depends_on: []
linked_stories: [ML-0015, ML-0016, ML-0019]
created: 2026-11-14
---

# ML-0014: Permissions through gates and policies

**Scope:** backend — `code/backend/src/rbac/`, `src/auth/`

## What to build
The permission checks every menu edit relies on
([ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md); SPEC-0002
FR19, FR28).

- **Tables:** `permissions` and `role_permissions`, platform-level, rows from the
  migration — `has_full_owner_access`, `has_full_admin_access`, `has_full_cook_access`,
  `has_full_accountant_access`, one per role.
- **Action names** from Nest: `MenuController.updateDish` → `menu.updateDish`.
- **A config** mapping each closed controller method to its policy, built with a typed
  helper; **a gate** that finds and runs the policy; **the guard** running the gate
  without a record after the sign-in check — a no is 403.
- **The route test:** every route not on the public list has a policy, or it fails.
- **`GET /api/rbac/allowed-actions`** (closed): the actions allowed to this person here.
- Policies for the routes closed today: `GET /api/auth/session`, `POST /api/auth/sign-out`
  and the allowed actions themselves.

## Acceptance criteria
- [ ] AC1 — GIVEN the migrations, WHEN they run, THEN the four permissions exist and each role holds its one
- [ ] AC2 — GIVEN a closed route with no policy in the config, WHEN the test suite runs, THEN the route test fails naming it
- [ ] AC3 — GIVEN the Owner of Demo Restaurant signed in there, WHEN the allowed actions are read, THEN they list every action the Owner's policies allow, by Nest-derived name
- [ ] AC4 — GIVEN no sign-in, WHEN the allowed actions are read, THEN the answer is 401; AND GIVEN a person with no role in the restaurant's company, THEN 403 (spec AC15, API side)
- [ ] AC5 — GIVEN a closed route whose policy says no for this person, WHEN it is called, THEN it is refused with 403 and the handler does not run
- [ ] AC6 — GIVEN the session and sign-out routes, WHEN the Owner calls them, THEN they work as before this story (SPEC-0001 AC12, AC14)

## References
- Spec: SPEC-0002 — Menu display and editing (FR19, FR28; AC15)
- Architecture: [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0018](../../architecture/adr/ADR-0018-companies-and-role-assignments.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Permission / Role System
- Related: ML-0015, ML-0016 — the menu routes and their policies; ML-0019 — the edit mode
  reads the allowed actions

## Notes

### Open from ADR-0022, for the plan
- Where the config and the policies live — one file in `rbac`, or each module's own.
- The policies of today's closed routes.

### Explicitly out of scope
- The menu's policies — they come with the menu routes (ML-0015, ML-0016).
- Asking about one record in the allowed actions.
