# Module: guest

**Code:** `code/backend/src/guest/` · **Since:** ML-0028

## Responsibility

The partner's guests — known by a cookie, never by the device — each with a `public`
identity and, after a scan, a current table
([ADR-0033](../../adr/ADR-0033-guests-identity-kinds-and-role-groups.md)): the table and
its repository. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): the scan that makes a
guest is `auth`'s.

## Tables

| Table    | Class         | Notes                                                                                                                                                    |
| -------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guests` | partner-owned | Its `public` identity; the hash of the cookie's secret; one current table, of the same partner. The API's role reads, inserts and updates, never deletes |

## What it provides

- `GuestRepository` (token `guestRepositoryToken`, exported) — a guest by the hash of its
  secret; make one with its first current table; move its current table; clear a table
  from every guest who has it.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- Only the secret's SHA-256 is stored, never the secret (ADR-0033).
- One current table per guest across the partner: a scan in another restaurant replaces
  it, and another restaurant's table is not seen in this one's scope (ML-0028 planning).
