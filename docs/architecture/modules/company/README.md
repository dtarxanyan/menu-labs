# Module: company

**Code:** `code/backend/src/company/` · **Since:** ML-0011

## Responsibility

The companies inside a partner: the businesses that run its restaurants
([ADR-0018](../../adr/ADR-0018-companies-and-role-assignments.md)). A company groups
restaurants; it is not a level of isolation, and it does not decide who may do what —
that is the `rbac` module.

## Tables

| Table       | Class         | Notes                                                                                           |
| ----------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `companies` | partner-owned | A request sees only its own partner's. The API's role may read and insert, not update or delete |

## What it provides

- `CompanyService` — `createCompany(companyName)`: a new company under the partner in
  scope, returning `{ id }`. Sign-up names it after the restaurant
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), FR5).

## Depends on

- `database` — `PrismaService`; the scope it reads.

## Rules

- The partner of a new company comes from the scope, never from a parameter
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- A company never moves to another partner: the database refuses the change rather than
  carrying its restaurants along ([ADR-0010](../../adr/ADR-0010-partner-as-tenant.md)).
