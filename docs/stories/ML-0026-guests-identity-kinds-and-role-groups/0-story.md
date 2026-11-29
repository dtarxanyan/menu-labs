---
id: ML-0026
title: Guests, identity kinds and role groups
parent_spec: SPEC-0003
depends_on: []
linked_stories: [ML-0028]
created: 2026-11-29
---

# ML-0026: Guests, identity kinds and role groups

**Scope:** backend — `code/backend/` (the `auth` and `rbac` modules, migrations)

## What to build
The ground for guests decided in ADR-0033, with no route of its own yet (SPEC-0003 §8,
§12):

- **`identities.kind`** — `staff` or `guest`, never changed; the database checks that a
  `staff` identity has an email and a password and a `guest` identity has neither. Every
  existing identity becomes `staff`.
- **`roles.group`** — `staff` for owner, admin, cook and accountant, `guest` for a new role
  `guest`; an identity holds roles of its own kind's group only, checked by the database,
  so `role_assignments` never holds a role for a `guest` identity.
- **`guests`** — partner-owned (`partner_id`, the global scope and Row-Level Security):
  its identity, the hash of the guest cookie's secret, and the current table. The table
  and its model only: the plain module `guest` that owns it comes with ML-0028, the first
  code to use it (planning, 2026-11-29). The current table's column waits for `spots` (ML-0027); how it is held
  is settled in the plan.
- Sign-in by email never finds a `guest` identity.

## Acceptance criteria
- [ ] AC1 — GIVEN a `staff` identity with no email or no password, or a `guest` identity with an email or a password, WHEN it is written THEN the database refuses it
- [ ] AC2 — GIVEN any identity WHEN its kind is changed THEN the database refuses it
- [ ] AC3 — GIVEN a `guest` identity WHEN a role assignment of any role is written for it THEN the database refuses it; AND GIVEN a `staff` identity WHEN the `guest` role is assigned to it THEN it is refused (spec §12)
- [ ] AC4 — GIVEN the migration has run WHEN the identities and roles are read THEN every existing identity is `staff`, the four staff roles are in the group `staff`, and `guest` is in the group `guest`
- [ ] AC5 — GIVEN a `guest` identity WHEN anyone signs in by email THEN it is never found, and staff sign-in works as before
- [ ] AC6 — GIVEN guests of two partners WHEN one partner's scope reads `guests` THEN only its own rows are seen, through the app and through the database's policies

## References
- Spec: SPEC-0003 — QR codes for tables (§8, §12)
- Related: ML-0028 — the scan, the first to make guests
- Architecture: [ADR-0033](../../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0018](../../architecture/adr/ADR-0018-companies-and-role-assignments.md),
  [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md)

## Notes

### Explicitly out of scope
- Making guests, the cookie, the scan — ML-0028.
- How the guard reads the guest cookie, and the `guest` role's permissions — ML-0028's
  plan (ADR-0033, open questions).
