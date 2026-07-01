# Data Model

_Entities, fields, and relationships. Referenced by specs._

Isolation model is fixed by the HLD ([overview.md](overview.md) §4) and
[ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md): a single shared database where
**every tenant-owned table carries `tenant_id`**, enforced by a global ORM scope.

Detailed entities, fields, and relationships — **TBD**, to be defined per feature via
`[spec]` and per story in `[plan]`.
