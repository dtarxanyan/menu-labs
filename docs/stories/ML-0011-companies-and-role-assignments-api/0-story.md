---
id: ML-0011
title: Companies and role assignments in the API
parent_spec: SPEC-0001
depends_on: [ML-0006]
linked_stories: [ML-0007]
created: 2026-11-08
---

# ML-0011: Companies and role assignments in the API

**Scope:** backend + database

## What to build
Companies between the partner and its restaurants, and one table of role assignments in
place of restaurant staff, with sign-up moved onto them (FR5, FR11's data;
[ADR-0018](../../architecture/adr/ADR-0018-companies-and-role-assignments.md)).

- **`companies`**, partner-owned: `partner_id`, `name`. Every restaurant gets a required
  `company_id`. The migration creates a company for each existing restaurant, named after
  it.
- **`role_assignments`** replaces `restaurant_staff`: `partner_id`, `company_id`,
  `restaurant_id` (empty = company level), `identity_id`, `role` — one enum, `owner`,
  `admin`, `cook`, `accountant`; `owner` only at company level. The unique
  (`partner_id`, `identity_id`) is gone.
- **Its isolation class** — partner-owned, narrowed by the restaurant: on a partner domain
  every assignment of the partner; at a restaurant's address only those with no
  restaurant or this one. In the scoping extension and in the RLS policy.
- **Sign-up** creates the identity, a company named after the restaurant, the restaurant
  in that company, and one company-level `owner` assignment — no restaurant-level one —
  all or nothing (FR5).
- **The `staff` module becomes `role-assignment`** (`RoleAssignmentService`).

## Acceptance criteria
- [ ] AC1 — GIVEN the MenuLabs sign-up page, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN an identity, a company named after the restaurant under MenuLabs, the restaurant in that company and a company-level `owner` role assignment for that identity exist, with no restaurant-level assignment; AND the answer still carries the restaurant's admin address with a one-time code (spec AC1, without the SSO session — ML-0007)
- [ ] AC2 — GIVEN restaurants that existed before the migration, WHEN it has run, THEN each belongs to a company of its own, named after it, under its partner (spec FR5)
- [ ] AC3 — GIVEN a company-level assignment and assignments for two restaurants under one partner, and one under another partner, WHEN the API reads role assignments at the first restaurant's address, THEN it sees the company-level one and the first restaurant's only; AND on the partner's domain, all of that partner's; AND never the other partner's — through the application and through the database policy alone (spec §12)
- [ ] AC4 — GIVEN one identity, WHEN it is given two assignments under one partner, THEN both are stored — one staff account per partner is no longer a rule (spec FR5, ADR-0018)
- [ ] AC5 — GIVEN a sign-up that fails half-way, WHEN it is rolled back, THEN no identity, company, restaurant or assignment of it remains (spec §11)
- [ ] AC6 — GIVEN the existing sign-up tests from ML-0006 (validation, 409s, slugs), WHEN they run against the new tables, THEN they still pass (spec AC2–AC4)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR5, FR11; AC1–AC4; §8, §11, §12)
- Depends on: ML-0006 — Restaurant sign-up in the API
- Related: ML-0007 — signs in through these assignments
- Architecture: [ADR-0018](../../architecture/adr/ADR-0018-companies-and-role-assignments.md),
  [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0008](../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md),
  [data-model](../../architecture/data-model.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Multi-Tenancy Scoping,
  Migrations, Data Access / ORM, Permission / Role System

## Notes

### Open for planning
- **What happens to existing `restaurant_staff` rows** — owners from local sign-ups:
  turned into company-level `owner` assignments, or dropped with the table.
- **Migration order.** "Every migration leaves the previous app version working"
  (`nest-dev.md`, Migrations) — a required `company_id` and dropping `restaurant_staff`
  break the ML-0006 code. Nothing is deployed yet; whether to expand and contract anyway
  is the developer's call.
- **Which module owns `companies`** — its own module, or `restaurant`.
- **How a create of a role assignment sets `restaurant_id`** — the class is new; the
  scope's restaurant fills `restaurant_id` by default today (`nest-dev.md`, Multi-Tenancy
  Scoping).
- Whether "`owner` only at company level" is a database rule or the application's.

### Explicitly out of scope
- SSO sessions, sign-in and the guard's use of assignments — ML-0007.
- Inviting staff, `role_permissions`, renaming a company, a second restaurant in a
  company (SPEC-0001 non-goals).
