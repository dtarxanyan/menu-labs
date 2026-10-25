<!-- Rules for this file — /review and /document hold every description to them:
     - These five sections, in this order, and nothing else. A section with nothing to say
       says "None".
     - It describes the module from outside: what it owns, offers and needs. It does not
       retell the code — no method bodies, no copied snippets, no file-by-file tour.
     - It does not decide anything. A rule here points at the ADR or pattern it comes
       from; a decision with no source goes to /architecture or the pattern file first.
     - The whole file fits on one screen. If it does not, the module is doing too much.
     - Changed in the same step as the module. A stale description is worse than none. -->

# Module: <name>

**Code:** `code/backend/src/<name>/` · **Since:** ML-NNNN

## Responsibility
What this module is for, in one or two sentences. What it is *not* for, when a neighbour
could be mistaken for it.

## Tables
| Table | Class | Notes |
|-------|-------|-------|
| `<table>` | partner-owned / restaurant-owned / the restaurant table / platform-level | <the rule that matters, e.g. "the API's role may only read"> |

<!-- "None" if the module owns no table. Classes are defined in docs/architecture/data-model.md. -->

## What it provides
What other modules may use: repositories (with their token), services, providers.
Anything not listed here is internal to the module.

## Depends on
Other modules it imports, and why.

## Rules
Anything a reader must know before changing this module — an isolation rule, an
invariant, a trap. Link the ADR or pattern it comes from.
