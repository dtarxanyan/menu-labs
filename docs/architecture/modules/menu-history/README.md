# Module: menu-history

**Code:** `code/backend/src/menu-history/` · **Since:** ML-0015

## Responsibility

Keeps the history of every edit of a restaurant's menu: who made it, through which
action, and every row before and after
([ADR-0023](../../adr/ADR-0023-menu-editing-on-the-guest-page.md)). It does not make
edits — the module that edits calls it.

## Tables

| Table          | Class            | Notes                                                            |
| -------------- | ---------------- | ---------------------------------------------------------------- |
| `menu_history` | restaurant-owned | The API's role may read and insert, never change or delete a row |

## What it provides

- `MenuHistoryService` — `record(editor, recordsBefore, recordsAfter)`: one row in the
  restaurant in scope. `editor` is `{ identityId, actionName }`; before and after hold
  the changed rows grouped by table, `{ menus: [...], menu_translations: [...] }`; a
  table with no row on a side is left out of that side (ML-0016).
- The types `Editor` and `HistoryRecords`.

## Depends on

- `database` — `PrismaService`; the scope it reads.

## Rules

- Called **inside the editing service's unit of work**, so an edit and its history are
  kept together or not at all
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), An edit's history).
- The action's name comes from `@CurrentAction()` and the identity from
  `@SignedInStaff()` — never a name written by hand (nest-dev.md, An edit's history).
- The partner and the restaurant come from the scope, never from a parameter
  (nest-dev.md, Multi-Tenancy Scoping).
