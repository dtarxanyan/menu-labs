# Local Development

_How a developer runs this project on their own machine. Not infrastructure — nothing
here is deployed. Deployment and container images for AWS live with the
[devops agent](agents/devops.md) and
[infrastructure.md](../docs/architecture/infrastructure.md)._

---

## What runs where

**Docker Compose runs Postgres, and nothing else.** Every application runs on the host
through Nx.

| Piece | Where it runs |
|---|---|
| Postgres | Docker Compose |
| `backend`, `partners`, `customers`, `admin` | On the host, through Nx |

Why: the development loop stays fast and ordinary — the framework's own dev server,
its own reload, its own debugger — and the production images stay single-purpose,
with no development stage bolted on to make Compose work.

The cost, accepted: what runs locally is not shaped like production. The apps are dev
servers on the host, not containers behind an ALB. Anything that depends on that shape
is not proven until it runs on AWS.

## Addressing

Partner and restaurant are resolved from the request address
([ADR-0012](../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md)), and
`localhost` carries no partner. So local work uses **real hostnames under `.localhost`**
— for example `menulabs.localhost` — added to the machine's `hosts` file where the
operating system does not resolve them on its own.

This is deliberate: it exercises host-based resolution instead of bypassing it. A
partner resolved from an environment variable locally would mean the resolution path is
never run until production.

### Apps are told apart by port locally, by path in production

In production one partner domain is split across three services by path
([ADR-0014](../docs/architecture/adr/ADR-0014-partners-signup-app.md)):

```
menulabs.com/signup              → partners
menulabs.com/burger-house        → customers
menulabs.com/burger-house/admin  → admin
```

Locally each app is its own dev server, and two servers cannot share a port, so they are
told apart by port instead:

```
menulabs.localhost:PORT/signup         → partners
menulabs.localhost:PORT/burger-house   → customers
menulabs.localhost:PORT/.../admin      → admin
```

**This difference is accepted, not solved.** No reverse proxy is run locally. Each app
reads its neighbours' base addresses from configuration — ports locally, paths in
production — so any link crossing from one app to another goes through that
configuration and never through a hardcoded path.

What that costs, stated plainly:

- A cross-app link is one of the few things that genuinely cannot be proven locally.
  The obvious case: after sign-up, sending the new Owner to the restaurant's dashboard.
- The reserved-path rule from
  [ADR-0014](../docs/architecture/adr/ADR-0014-partners-signup-app.md) — a restaurant slug
  must not collide with the sign-up path — is enforced by ALB routing, which does not
  exist locally. A collision will not show up on a developer's machine.

If this starts biting, the fix is a reverse proxy run as another host process alongside
the apps, not a second container in Compose.

### Ports

| App | Local port | Start with |
|---|---|---|
| `backend` | 3000 | `yarn nx serve backend` — answers under `/api` |
| `partners` | 4200 | `yarn nx dev partners` |
| `customers` | 4300 | `yarn nx dev customers` |
| `admin` | 4400 | `yarn nx serve admin` |

---

## Open questions

- How each app is told its neighbours' base addresses (the ports are fixed above; the
  configuration mechanism is not).
- Postgres version, and whether it is pinned to whatever RDS will run.
- How environment values are supplied locally, and what is committed versus what is not.
- Seed data — the MenuLabs partner and its domain have to exist for anything to resolve.
  Needs Prisma, so it belongs to a later story.
