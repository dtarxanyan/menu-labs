# Module: auth

**Code:** `code/backend/src/auth/` · **Since:** ML-0005

## Responsibility
Sign-in for every kind of account, and the rule that every endpoint is closed unless it
is public ([ADR-0017](../../adr/ADR-0017-single-sign-on-identity.md)). It decides *who is
calling*; what the caller may do comes from their account in the request's scope. Today
it only closes routes — identities, tokens and sign-in come with ML-0006 to ML-0008.

## Tables
None yet. It will own every sign-in table — identities, tokens, one-time codes, failed
sign-ins ([data model](../../data-model.md), Sign-in).

## What it provides
- `SignedInGuard` — registered for the whole application (`APP_GUARD`); not injected by
  other modules.
- The list of public endpoints (token `publicEndpointsToken`), each entry built with
  `publicEndpoint({ controller, method, publicOn })`.

## Depends on
- `database` — `ScopeContextService`, to tell a partner domain from a restaurant address.

## Rules
- A route not on the public list for the request's kind of address answers 401
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- An entry names the controller method, never a path.
- Every route is checked by the closed-by-default test; a new route needs no change to
  it ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Testing).
