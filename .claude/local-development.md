# Local Development

_How a developer runs this project on their own machine, and how they run Terraform
from it ([Terraform](#terraform)). What the infrastructure is, and container images for
AWS, live with the [devops agent](agents/devops.md) and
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
servers on the host, not Lambdas behind CloudFront
([ADR-0035](../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)). Anything that depends on that shape
is not proven until it runs on AWS.

## Addressing

Partner and restaurant are resolved from the address every API call names in the
`X-Request-Host` header
([ADR-0012](../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md),
[ADR-0016](../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)), and `localhost`
carries no partner. So local work uses **real hostnames under `.localhost`**: the partner
is `menulabs.localhost`, and each restaurant is a subdomain of it —
`demo.menulabs.localhost`.

This is deliberate: it exercises address-based resolution instead of bypassing it. A
partner resolved from an environment variable locally would mean the resolution path is
never run until production.

**Browsers resolve any `*.localhost` name on their own**, and that is all the apps need:
a server app reaches the API at `localhost:3000` with the header, and a browser app calls
its own host at port 3000 — `demo.menulabs.localhost:3000/api`. **Node and curl on macOS do not resolve `*.localhost`**
(`ENOTFOUND`), and a `hosts` file has no wildcards, so a tool that opens such an address
itself needs a line in `/etc/hosts`:

```
127.0.0.1 menulabs.localhost
127.0.0.1 demo.menulabs.localhost
```

Calling the API by hand needs none — send the header:

```bash
curl -H 'X-Request-Host: demo.menulabs.localhost' http://localhost:3000/api/<path>
```

A `GET` with no header is resolved from its own `Host` instead, as when a browser goes to
the SSO endpoint as a page; any other method with no header gets 404
([ADR-0016](../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)):

```bash
curl -H 'Host: menulabs.localhost:3000' 'http://localhost:3000/api/auth/sso?restaurant=demo.menulabs.localhost'
```

### Apps are told apart by port locally, by host and path in production

In production the apps are split by host, and on a restaurant's host by path; `/api` on
any host goes through CloudFront to the API's Lambda
([ADR-0016](../docs/architecture/adr/ADR-0016-restaurant-subdomains.md),
[ADR-0035](../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)):

```
menulabs.com/                → partners (sign-up and sign-in: the dialog on #signup and #signin)
demo.menulabs.com/           → customers
demo.menulabs.com/admin      → admin
<any of these hosts>/api     → CloudFront → backend
```

Locally each app is its own dev server, and two servers cannot share a port, so they are
told apart by port instead. **There is no proxy for `/api` locally**: a browser app calls
the API on its own host at the API's port
([ADR-0016](../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)):

```
menulabs.localhost:4200/              → partners
demo.menulabs.localhost:4300/         → customers
demo.menulabs.localhost:4400/admin    → admin
<the page's own host>:3000/api        → backend
```

The host stays the page's own, so the sign-in cookies — set on the host, blind to ports —
work as on AWS. The guest cookie, `guestSecret`, is set on the partner's domain —
`Domain=menulabs.localhost` locally — so every `*.menulabs.localhost` restaurant sees the
same guest (ML-0028). A scan from a browser: open `demo.menulabs.localhost:4300/?table=demo08`,
as the QR code does; the guest app sends the browser on to the API's
`/api/public/spots/scan` (ML-0031). The different port makes the call cross-origin, so the API accepts
cross-origin calls from any origin when `APP_ENV=local` — the value in
`code/backend/.env` — and from none in any other environment.

**This difference is accepted, not solved.** No reverse proxy is run in front of the
apps locally. Each app reads its neighbours' base addresses, the API's address and the
header's name from configuration — ports locally, hosts and paths in production — so any
link crossing from one app to another goes through that configuration and never through
a hardcoded address.

What that costs, stated plainly:

- A cross-app link is one of the few things that genuinely cannot be proven locally.
  The obvious case: after sign-up, sending the new Owner to the restaurant's dashboard.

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

## Postgres

`compose.yaml` at the repository root runs one service, `postgres`.

- **Version: Postgres 18**, pinned to the major only (`postgres:18`). It matches what Neon
  runs ([ADR-0036](../docs/architecture/adr/ADR-0036-database-on-neon-free-plan.md));
  minor updates arrive the same way Neon applies them. When the platform moves to a new
  major, Compose and Neon move together.
- **Reachable from this machine only** — bound to `127.0.0.1:5432`, never to the network.
- **Data lives in the named volume `postgres-data`**, so it survives a restart of the
  stack.

**Two database roles** — the API must not connect as one that bypasses Row-Level Security
([ADR-0008](../docs/architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)):

| Role | Used by | Rights |
|---|---|---|
| `menulabs` | migrations and the seed | owner of the tables |
| `menulabs_app` | the API | only the grants its migrations give; not superuser, no `BYPASSRLS` |

`menulabs_app` is created by `compose/postgres/create-app-role.sh`, which Postgres runs on
its **first start only** — on an empty data folder. A database created before that script
existed needs one `docker compose down -v`. Integration tests create the role with the same
script.

```bash
docker compose up -d      # start
docker compose down       # stop — data is kept
docker compose down -v    # stop and delete the data
```

## Configuration — `.env` files

**No `.env` file is in git** ([ADR-0025](../docs/architecture/adr/ADR-0025-secrets-out-of-git.md)):
a developer's own may hold a secret. Each app that has one commits a `.env.example`
instead — every setting's name, today's local values, and no secret value. On a fresh
clone, copy them once:

```bash
cp code/backend/.env.example code/backend/.env
cp code/partners/.env.example code/partners/.env
cp code/customers/.env.example code/customers/.env
```

Then fill in your own secrets, when a setting needs one — never a production key. A
setting added to a `.env` is added to its `.env.example` in the same change. Without a
`.env` the apps stop naming what is missing, and `prisma generate` — run before the
backend's tests — fails: there is no fallback to the example (ML-0012).

## Configuration — `code/backend/.env`

**All database credentials live in `code/backend/.env`.** Compose reads it (`env_file`)
to set up Postgres; the API reads it through `@nestjs/config`; Prisma's migrations and
seed read it through `prisma.config.ts`. Its values are local only — the port is bound to
this machine and the data is throwaway. **The backend's tests read
`code/backend/.env.example`**, not a developer's own file, so they run the same on every
machine and never need a secret.

**The API's other settings live there too**, all required:
- `REQUEST_HOST_HEADER` (`x-request-host`) — the header every caller names its address
  in ([ADR-0016](../docs/architecture/adr/ADR-0016-restaurant-subdomains.md));
- the base address of each app, read only by the `pages` module, which adds each page's
  path ([ADR-0026](../docs/architecture/adr/ADR-0026-pages-module.md)) — the same for
  every partner: `PARTNER_SITE_ADDRESS_TEMPLATE` (`http://{partnerAddress}:4200`),
  `RESTAURANT_SITE_ADDRESS_TEMPLATE` (`http://{restaurantAddress}:4300`),
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` (`http://{restaurantAddress}:4400/admin`) and
  `API_ADDRESS_TEMPLATE` (`http://{address}:3000/api`, for the SSO endpoint). Not the
  frontends' `API_ADDRESS_TEMPLATE`, which has `{pageHost}`;
- `ONE_TIME_CODE_LIFETIME_SECONDS` (`60`) — how long the code that carries a person to
  their restaurant's address works;
- `ACCESS_TOKEN_LIFETIME_SECONDS` (`900`) and `SESSION_LIFETIME_SECONDS` (`2592000`, 30
  days from the last use) — a restaurant's access token, and the SSO session that its
  refresh token lives as long as;
- `REFRESH_REUSE_GRACE_SECONDS` (`30`) — how long a refresh token just replaced still lets
  a request through with a new access token, because several requests leave one page at
  once; later it counts as copied and ends the session;
- `SIGN_IN_FAILURE_LIMIT` (`5`) and `SIGN_IN_BLOCK_SECONDS` (`900`) — how many failed
  sign-ins for one email block it, and for how long;
- `SECURE_COOKIES` (`false`) — cookies only over HTTPS; `true` on AWS;
- `IMAGES_DISK` (`fake`) — the disk images are kept on
  ([ADR-0029](../docs/architecture/adr/ADR-0029-storage-disks.md)): `fake` keeps them in
  memory and needs no key — the tests run on it; `cloudflareImages` is Cloudflare Images
  and needs `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_IMAGES_API_TOKEN` and
  `CLOUDFLARE_IMAGES_DELIVERY_ADDRESS` (`https://imagedelivery.net/<account hash>`), your
  own key, never production's; flexible variants switched on for the account;
- `APP_ENV` (`local`) — the environment: `local`, `dev`, `stage` or `prod`. Only `local`
  allows cross-origin calls — from any origin, with cookies — because locally a page and
  the API differ by port. Not `NODE_ENV`, whose values change how libraries and Jest
  behave.

**The seed reads three settings of its own**, and stops by name before writing anything if
one is missing (ML-0038): `SEED_PARTNER_DOMAIN` (`menulabs.localhost`),
`SEED_DEMO_OWNER_EMAIL` (`owner@demo.localhost`) and `SEED_DEMO_OWNER_PASSWORD`
(`demo-owner-password`).

The API stops at startup with "Missing required settings" if one of them, or
`DATABASE_URL`, is missing, and with "Invalid settings" if an address template lacks its
placeholder, a lifetime, limit or block is not a whole number above 0,
`SECURE_COOKIES` is not `true` or `false`, or `APP_ENV` is not one of its four values.

**Every `.env` and `.env.*` file is git-ignored**, `.env.example` excepted, and so are
`env.dev`, `env.stage` and `env.prod`, in any folder. Real values for an AWS environment
never go into a committed file; on AWS the secret ones come from AWS Secrets Manager
(ADR-0025).

```bash
yarn workspace backend prisma migrate dev   # apply migrations to the local database
yarn workspace backend prisma db seed       # MenuLabs, menulabs.localhost, Demo Restaurant — published, with its three menus
```

Demo's menus — `main`, `bar`, `hotel`, every text in Armenian, English and Russian — are
in `code/backend/prisma/demo-menus.ts`. **Each run writes them anew:** whatever was
edited or added in Demo's menus by hand, and Demo's history of edits, is removed, so Demo
is always ready to show (ML-0016). The rest of the database is left alone; `prisma migrate
reset` is what clears everything.

With the menus, every run writes Demo's areas and tables anew
(`code/backend/prisma/demo-spots.ts`, ML-0027): "Hall" with tables 1–6, "Terrace" with 7–9,
and table 10 with no area and the menu `bar` of its own. Their codes are fixed, for local
checks of a scan:

| Table | Code | Area |
|---|---|---|
| 1–6 | `demo01` … `demo06` | Hall |
| 7–9 | `demo07` … `demo09` | Terrace |
| 10 | `demo10` | —, menu `bar` |

Demo's photos are in `code/backend/prisma/demo-photos/` (sources and licence in its
`SOURCES.md`). The seed puts them on the disk `IMAGES_DISK` names: with `fake` nothing leaves
your machine; with `cloudflareImages` and your key they go to your Cloudflare Images account,
each under a fixed id (`demo-omelette`), **uploaded only when the account lacks it** — a
second run uploads nothing (ML-0017).

The seed also makes someone to sign in as: **`owner@demo.localhost`**, password
**`demo-owner-password`**, the Owner of Demo Restaurant's company — at company level, as
sign-up makes one (ML-0011). These are the local values, known on purpose; `dev` has its
own, from `env.dev` (below).

MenuLabs, its domain, Demo Restaurant and its Owner have **fixed ids**, written in
`seed.ts`. Run with another domain, email or password, the seed changes those same rows; it
never adds a second MenuLabs or owner. The email must be in lower case, or the seed stops
with nothing written. **A local database seeded before 2026-12-30 has other ids**, and the
seed stops with "Unique constraint failed" on `domains_hostname_key`: run `yarn workspace
backend prisma migrate reset` once — it deletes everything in the local database — then the
seed (ML-0038).

## An AWS environment's database — `code/backend/env.<environment>`

`dev`'s database is on Neon, made by hand
([ADR-0036](../docs/architecture/adr/ADR-0036-database-on-neon-free-plan.md), ML-0038).
Migrations and the seed run from a developer's machine, with the settings in
`code/backend/env.dev` — that developer's own file, never in git.

**The file** — every value in single quotes, because an address contains `&`:

| Setting | Value |
|---|---|
| `PGHOST` | Neon's direct host, without `-pooler` |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | the owner Neon made, and the database: `neondb` on `dev` |
| `MIGRATION_DATABASE_URL` | the owner's address, direct |
| `APP_DATABASE_USER`, `APP_DATABASE_PASSWORD` | `menulabs_app`, and a random password: `openssl rand -hex 32` |
| `DATABASE_URL` | the address as `menulabs_app`, with the `-pooler` host |
| `SEED_PARTNER_DOMAIN`, `SEED_DEMO_OWNER_EMAIL`, `SEED_DEMO_OWNER_PASSWORD` | `menulabs.codart.am` on `dev`; a login of your choice |
| `IMAGES_DISK` and the three `CLOUDFLARE_…` | `cloudflareImages`, with a token made for this environment alone |

**A setting missing from the file silently takes its local value**: Prisma reads
`code/backend/.env` too.

**For a new environment**, once, in this order:

1. In Neon's console, create the project: Postgres 18, AWS Frankfurt. The region cannot be
   changed later. **Do not add a role there**: a role made in the console bypasses
   Row-Level Security.
2. Fill in the file.
3. Create `menulabs_app`, where Docker runs — on Windows that may be the WSL terminal. It
   prints `CREATE ROLE`. If it cannot find the host, the file has Windows line endings: save
   it with LF.

   ```bash
   ( set -a; . code/backend/env.dev; set +a
     export PGPASSWORD="$POSTGRES_PASSWORD" PGSSLMODE=require PGCHANNELBINDING=require
     docker run --rm -i -e PGHOST -e PGPASSWORD -e PGSSLMODE -e PGCHANNELBINDING \
       -e POSTGRES_USER -e POSTGRES_DB -e APP_DATABASE_USER -e APP_DATABASE_PASSWORD \
       postgres:18 sh < compose/postgres/create-app-role.sh )
   ```

4. Run the migrations and the seed. The seed uploads Demo's photos one at a time, so the
   first run takes a few minutes.

   ```bash
   ( set -a; . code/backend/env.dev; set +a
     yarn workspace backend prisma migrate deploy &&
     yarn workspace backend prisma db seed )
   ```

   In PowerShell. **Close the window afterwards**: the settings stay loaded in it, and the
   next command would work on that environment.

   ```powershell
   Get-Content code\backend\env.dev | ForEach-Object { if ($_ -match "^([A-Z_]+)='(.*)'\s*$") { Set-Item "env:$($Matches[1])" $Matches[2] } }
   yarn workspace backend prisma migrate deploy
   if ($LASTEXITCODE -eq 0) { yarn workspace backend prisma db seed }
   ```

5. `terraform.sh <env> apply` creates the empty secret `menu-labs/<env>/backend`
   ([Terraform](#terraform)). In the AWS console, give it the key `DATABASE_URL` with the
   value from the file — never the owner's address, which bypasses Row-Level Security.

Later migrations: step 4's first command alone. **Every run of the seed writes Demo's menus
and tables anew**, on `dev` too. Production will skip the demo (ML-0041).

## Configuration — `code/partners/.env`

Copied from `code/partners/.env.example`, local values only, no secrets
([react-dev.md](agents/react-dev.md), Settings in the Next apps). Next reads it on the
server at request time — never baked into the build — and all three are required:

- `INTERNAL_API_ADDRESS` (`http://localhost:3000/api`) — where the server calls the API
  while it builds the partner's page, for the partner's name (ML-0021). On AWS the API's
  internal address; never handed to the browser;
- `API_ADDRESS_TEMPLATE` (`http://{pageHost}:3000/api`) — where a page calls the API;
  `{pageHost}` is the host the page is open on. On AWS `https://{pageHost}/api`;
- `REQUEST_HOST_HEADER` (`x-request-host`) — the header every call names the page's
  address in, the same as the API's.

The server stops at startup with "Missing required settings" if one is missing, and with
"Invalid settings" if the template lacks `{pageHost}`.

## Configuration — `code/customers/.env`

Copied from `code/customers/.env.example`, local values only, no secrets
([react-dev.md](agents/react-dev.md), Settings in the Next apps). Read on the server at
request time, all three required:

- `INTERNAL_API_ADDRESS` (`http://localhost:3000/api`) — where the server calls the API
  while it builds a page (ML-0018). On AWS the API's internal address; never handed to
  the browser;
- `API_ADDRESS_TEMPLATE` (`http://{pageHost}:3000/api`) — where the browser reaches the
  API: a table's scan, "Table N" in the header (ML-0031) and edit mode (ML-0019);
  `{pageHost}` is the host the page is open on. On AWS `https://{pageHost}/api`;
- `REQUEST_HOST_HEADER` (`x-request-host`) — the header naming the address the page is
  open on, the same as the API's.

The server stops at startup with "Missing required settings" if one is missing, and with
"Invalid settings" if the template lacks `{pageHost}`.

## Configuration — `code/admin/public/config.json`

The admin is static files with no server, so its settings are a file it loads as it
starts, `/admin/config.json` ([react-dev.md](agents/react-dev.md), Settings in the
admin). Committed, local values only, no secrets — the same two as `partners`, under the
same names: `API_ADDRESS_TEMPLATE` (`http://{pageHost}:3000/api`) and
`REQUEST_HOST_HEADER` (`x-request-host`). A missing or unusable one shows the error page.

The admin opens at `http://demo.menulabs.localhost:4400/admin` — Vite serves it under
`/admin/`, redirects `/admin` there with its query (the address the API sends a person
to has no slash), listens on `127.0.0.1` and accepts any `*.localhost` host; any other
host gets 403.

---

## AWS tools for Claude

The AWS guidance in [`CLAUDE.md`](../CLAUDE.md) relies on the AWS MCP Server and the AWS
skills. Both come from AWS's `aws-core` plugin, which [`settings.json`](settings.json)
turns on for this project. Nothing here is needed to run the apps — only for Claude's AWS
work.

On each machine, once:

1. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) — the plugin
   starts the AWS MCP Server with `uvx`.
2. Install Python 3 — the plugin's hook that blocks reading secret values runs on it.
3. Install the AWS CLI v2 and sign in to the project's AWS account under the profile
   `menu-labs`:

   ```bash
   aws login --profile menu-labs
   ```

   Set the profile's region to the project's selected Region (AWS Settings > View all
   projects > Overview > Additional Info > Region). Sign in again when the session ends.
4. Open the project in Claude Code and accept the offer to install `aws-core`. Then
   `/mcp` should list the plugin's `aws-mcp` as connected.

`settings.json` also sets three things:

- `AWS_PROFILE=menu-labs` — every `aws` and Terraform command Claude runs uses this
  profile, so none reaches another account through a machine's `default` profile.
- `AWS_MCP_PROXY_PROFILES=menu-labs` — the profile the AWS MCP Server signs calls with.
  Without that profile, documentation search and skills still work; calls to the account
  do not.
- `MCP_TIMEOUT=120000` — `uvx` downloads and builds the server the first time it starts,
  which took about a minute on Windows; later starts take seconds. The default 30-second
  limit makes that first start fail.

---

## Terraform

The infrastructure in [`/infra/`](../infra/) is applied from a developer's own machine,
through two scripts. Claude writes the Terraform and may run `fmt`, `validate` and
`plan`; **`apply` is always the developer's**. How the code is laid out:
[devops agent](agents/devops.md), Patterns.

### Install, once per machine

- **Terraform 1.14** — any 1.14 patch release, not 1.15 or later: every root pins
  `~> 1.14.0` and refuses another minor version. Ignore Terraform's "out of date"
  notice.
- **AWS CLI v2**, 2.32 or later (for `aws login`), signed in as in
  [AWS tools for Claude](#aws-tools-for-claude): `aws login --profile menu-labs`.
- **On Windows: Git Bash** (comes with Git for Windows). The scripts are bash.

### Run the scripts from Git Bash — never from WSL

On Windows, open a Git Bash terminal (in VS Code: the `+` dropdown → Git Bash), or call
Git's own bash from PowerShell by its full path:

```powershell
& "C:\Program Files\Git\bin\bash.exe" ./infra/scripts/terraform.sh dev plan
```

Do not type plain `bash` in PowerShell: it can start WSL's bash, which has its own home
folder without `~/.aws`. The scripts notice and stop with "This is WSL's bash". Running a
`.sh` file straight from PowerShell or Explorer only opens it in an editor.

### The two scripts

From the repository root:

```bash
./infra/scripts/bootstrap.sh <env>                    # once per environment: state bucket, role
./infra/scripts/terraform.sh <env> <command> [args…]  # every other run
```

For example `./infra/scripts/terraform.sh dev init`, then `… dev plan`, `… dev apply`.
Both take `--profile <name>`; the default is `menu-labs`.

Before Terraform starts, the scripts stop with a clear message if: this is WSL's bash;
`terraform` or `aws` is missing; `infra/envs/<env>/` does not exist, or its
`terraform.tfvars` names another environment; or the profile cannot sign in, or signs in
to an account other than the one in that file.
They ignore any AWS profile or keys already set in the shell.

**`bootstrap.sh`** creates the environment's state bucket and Terraform role the first
time, then moves its own state into the bucket. Run it again only after `infra/bootstrap/` or the environment's
`bootstrap.tfvars` changes, to apply the change; otherwise it changes nothing. `dev`'s
bucket and role exist already, so a new developer skips it and starts with
`terraform.sh dev init`.

### Sign-in: Terraform works as its own role

You sign in with `aws login`; `terraform.sh` then switches to the environment's Terraform
role, `menu-labs-<env>-terraform`, and prints "Working as role …" and when its keys expire.
AWS refuses some work done with `aws login` keys directly, such as a certificate
([devops agent](agents/devops.md), IAM).

- **`terraform.sh`**: keys for **one hour**.
- **`bootstrap.sh`**, which creates the role, uses your sign-in's own keys: about **15
  minutes**.

A run longer than that fails part way. When `aws login`'s own session ends, the scripts say
the profile cannot sign in — run `aws login --profile menu-labs` again. On "Cannot switch to
the Terraform role", read AWS's message just above it. If the environment has no role yet,
run `bootstrap.sh <env>`.

### An environment's domain

The partner domain is `partner_domain` in `infra/envs/<env>/certificates.auto.tfvars`. DNS
records are added by hand. `dev`'s are in place; for a new environment:

1. `terraform.sh <env> apply` creates the certificate, then **stops with an error that names
   the DNS record to add**. This is expected.
2. Add that record at the domain's DNS. AWS issues the certificate, usually within minutes.
3. `terraform.sh <env> apply` again creates the CloudFront distribution and prints its
   address, `cdn_domain_name`.
4. Add two `CNAME` records to that address: the partner domain and `*.<partner-domain>`.

- **On Cloudflare every one of these records is "DNS only"** (grey cloud). Proxied,
  restaurant addresses fail to open.
- **Never delete the record from step 2.** AWS renews the certificate through it.
- **Terraform refuses to destroy or replace the distribution** (`prevent_destroy` in
  `infra/cdn/main.tf`). Its address would change, and the two records in step 4 would point
  at nothing.

---

## Open questions

- How the admin is told its neighbours' base addresses. Until now it needed none: every
  address it sends a person to comes from the API (ML-0010), as in `partners` (ML-0009).
  Menu editing adds a link from the admin to the menu page in `customers`, on another
  port locally ([ADR-0023](../docs/architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)).
  Answered by [ADR-0026](../docs/architecture/adr/ADR-0026-pages-module.md): every app gets
  the addresses from `GET /api/pages/links`; the settings change with the story that
  builds the `pages` module.
