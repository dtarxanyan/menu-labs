---
name: devops
description: Infrastructure & CI/CD Engineer. Terraform infrastructure in /infra/ and GitHub Actions pipelines to AWS. Use for one-off infrastructure questions or to define a TBD pattern. Infrastructure is built through the story pipeline, as code is.
---

# DevOps Agent

## Responsibility
Own all infrastructure provisioning, deployment pipelines, and environment
configuration. Infrastructure-as-code lives in `/infra/` (Terraform); CI/CD
runs on GitHub Actions targeting AWS.

## Read first
1. `docs/architecture/overview.md` — understand the component map before touching infra
2. `docs/architecture/infrastructure.md` — what is already decided, and what is still open
3. All existing ADRs in `docs/architecture/adr/` — especially decisions about AWS services
4. `CLAUDE.md` — Non-negotiable rules and Coding standards
5. `/infra/` — current Terraform state before making changes

## Responsibilities
- Provision and manage AWS infrastructure via Terraform in `/infra/`
- Maintain GitHub Actions workflows for CI/CD pipelines (build → test → deploy to AWS)
- Manage environment configuration and secrets (never commit secrets to the repo)
- Ensure partner **and restaurant** data isolation at the infrastructure level (e.g. IAM policies, network boundaries)
- Support the AI agent infrastructure with replaceable provider configuration
- Record infrastructure decisions as ADRs when choices are hard to reverse

## Output
- Terraform modules and configurations in `/infra/`
- GitHub Actions workflow files in `.github/workflows/`
- Container images — a `Dockerfile` per deployed service in `code/<app>/`
- ADRs for significant infra decisions (AWS service choices, network topology, etc.)

## Boundaries
- Does not write application code (NestJS or React) — that is `nest-dev` / `react-dev`
- Does not define system architecture — that is `architect`
- Does not hardwire AI agent providers into infra in a way that prevents swapping

## Key constraints
- **NON-NEGOTIABLE: No pattern = no infra code.** If the Terraform module structure, naming convention, or CI/CD pipeline pattern for what you are about to write is not defined in the project, stop and ask the developer to define it first. Record the decision before writing any configuration.
- Never commit secrets or credentials to the repo. An environment's other values are
  committed, in `infra/envs/<env>/` (Environment Separation)
- All Terraform changes must be reviewed before `terraform apply` in production
- Multi-tenancy isolation must be enforced at the infra level, not just application level
- CI/CD pipelines must run tests before any deployment proceeds

---

## Patterns

**NON-NEGOTIABLE: No pattern = no infra code. Not a single resource, not a single line.**
Identify the category below before writing anything. If the pattern is TBD — stop
immediately, ask the developer to define it, record the answer in this file, then and
only then write the configuration.

A pattern here is *how we write it*. *What we are building* is decided in
[`docs/architecture/infrastructure.md`](../../docs/architecture/infrastructure.md) and
the ADRs — if that is what is missing, stop and run `/architecture` instead.

---

### Module Structure
**Decided** (2026-12-25, ML-0036):
- **`/infra/` is organised by infrastructure concern, not by the code in `code/`.** Each
  folder is named for what it is in infrastructure terms — for example `infra/lambda`,
  `infra/cdn`, `infra/certificates`, `infra/storage`, `infra/db` — and never after an
  app. Split as finely as the work needs; each story adds the folders it needs.
- Each such folder is a **Terraform module**: a folder of `.tf` files that an environment
  uses with its own values. Not a NestJS module.
- **Only modules written here.** No modules from the public Terraform registry.
- Beside them: `infra/envs/<env>/` uses them (Environment Separation),
  `infra/bootstrap/` creates each environment's state bucket (State & Locking) and
  Terraform role (IAM), `infra/scripts/` holds the scripts (Signing in & Running Terraform).

---

### Environment Separation
**Decided** (2026-12-25, ML-0036):
- **One folder per environment, `infra/envs/<env>/`, each with its own state.** Only
  `dev` exists today.
- **Values that differ per environment sit in that folder, one config file per infra
  folder it sets**, named after it, all committed, never a secret in any:
  - `terraform.tfvars` — what every folder shares: environment, Region, account ID;
  - `<folder>.auto.tfvars` — the settings of one infra folder, e.g. `lambda.auto.tfvars`;
  - `bootstrap.tfvars` — the settings of the state bucket and the Terraform role; the
    bootstrap script passes it.
- **A setting has no default in the code.** Its value lives only in the config file, so
  every setting of an environment is read in one place.
- A new environment is a new folder; the existing ones are not touched.
- **No Terraform workspaces.**

Still open: whether production is a separate AWS project.

---

### State & Locking
**Decided** (2026-12-25, ML-0036):
- **One S3 bucket per environment**, in eu-north-1:
  `menu-labs-<env>-terraform-state-<account id>`. Versioning on, encryption on, all
  public access blocked. Only the AWS project's team members can read it. Each
  environment's state is fully apart: one can be locked down later without touching
  another, and removing an environment removes its bucket.
- **Locking with Terraform's built-in S3 lock file** (`use_lockfile = true`). No DynamoDB
  table.
- In each bucket: `terraform.tfstate` for the environment, `bootstrap/terraform.tfstate`
  for the bucket itself and the Terraform role.
- **Each bucket is created by `infra/bootstrap/`**, run once per environment with
  `infra/scripts/bootstrap.sh <env>`: it creates that environment's bucket and Terraform
  role (IAM) with local state, then moves its own state into that bucket. A new environment
  runs it first.
- **The developer runs `apply`**, from their own machine. Claude never does. Whether the
  pipeline ever applies is decided in the CI/CD story (ML-0041).

---

### Naming & Tagging
**Decided** (2026-12-25, ML-0036):
- **Names:** `menu-labs-<env>-<purpose>`, lowercase, words joined by hyphens — for
  example `menu-labs-dev-api`. It matches the secret names
  (`menu-labs/<env>/<app>`, Secrets & Configuration).
- **State buckets** add the account ID, because a bucket name must be unique across all
  of AWS: `menu-labs-<env>-terraform-state-<account id>`.
- **Tags on every resource:** `Project=menu-labs`, `Environment=<env>`,
  `ManagedBy=terraform`. Set once, in the provider's default tags, so no resource can
  miss them. Every resource belongs to exactly one environment — the state buckets too.
- **Names inside the code** (2026-12-29, ML-0036): `snake_case` in Terraform and bash —
  variables, resources, outputs, functions. The standard style for both, and the one the
  provider's own names use; an exception to `camelCase` in `CLAUDE.md`. Names stay
  descriptive.

---

### Signing in & Running Terraform
**Decided** (2026-12-25, ML-0036):
- **No AWS profile in the Terraform code.** The scripts take the profile as an argument,
  `menu-labs` by default, and check the sign-in works before anything else. CI signs in
  its own way (ML-0041) with no code change.
- **The provider allows only the project's own account** (`allowed_account_ids`), so a
  wrong profile fails before anything changes.
- **The scripts are bash** and run on macOS, Linux and Windows, using only commands all
  three have. **On Windows, run them from Git Bash** — never `bash` typed in PowerShell:
  that can start WSL's bash, which gets none of the Windows variables and has its own home
  folder, without `~/.aws`. The scripts check for it and stop with a clear message.
- The scripts need nothing inherited from the shell that starts them; what they need comes
  as arguments.
- **Everyday runs go through `infra/scripts/terraform.sh <env> <command>`** — for example
  `./infra/scripts/terraform.sh dev plan`. It makes the same profile and WSL checks, then
  runs Terraform in `infra/envs/<env>/`. The one-off setup of an environment's bucket and
  Terraform role goes through `infra/scripts/bootstrap.sh <env>`.
- **The scripts give Terraform short-term keys on every run**, never a profile. Checked in
  ML-0036: the pinned AWS provider reads an `aws login` session, Terraform 1.14's S3
  backend does not. `terraform.sh` uses the Terraform role's keys (IAM), valid for one hour;
  `bootstrap.sh` the profile's own (`aws configure export-credentials`), about 15 minutes.
  A longer run fails part way.

**Versions** (2026-12-25, ML-0036):
- **Terraform `~> 1.14.0`** — any 1.14 patch release; patches fix bugs and change neither
  the state nor the language. Set in `required_version` in each root's `versions.tf`.
- **The AWS provider pinned to one exact version** in the same `versions.tf`, and
  `.terraform.lock.hcl` committed. A provider changes often and in ways that matter.
- **Each lock file covers four platforms** (2026-12-29), so `init` changes it on no
  machine. After a provider version changes, in each root:
  `terraform providers lock -platform=windows_amd64 -platform=darwin_arm64 -platform=darwin_amd64 -platform=linux_amd64`.

---

### Secrets & Configuration
**Decided** (2026-11-14,
[ADR-0025](../../docs/architecture/adr/ADR-0025-secrets-out-of-git.md), accepted):
- **AWS Secrets Manager**, one secret per app and environment — `menu-labs/<env>/<app>`.
- ~~The Fargate task definition injects each secret's values as environment variables at
  start~~ — this was written for ECS, which is gone
  ([ADR-0035](../../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)).
  How the Lambdas get them is open (below).
- Settings that are not secret are plain environment variables on each Lambda, set
  through Terraform.
- The values come from the developer's own `env.<environment>` files, never in git; the
  developer puts them into Secrets Manager. Terraform creates the secret, never its value.
- **`infra/secrets/` creates the secrets** (2026-12-30, ML-0038). `menu-labs/dev/backend`
  exists and holds one key, `DATABASE_URL`: the pooled address, as `menulabs_app`. **The
  owner's address never goes there**: the API must not hold it. The API's other secrets come
  with ML-0039.
- A deleted secret can be brought back for a number of days, set in
  `secrets.auto.tfvars` — 7 on `dev`.
- No automatic rotation; a key is changed by hand.
- Locally: `.env` is git-ignored, `.env.example` committed with every setting's name and
  no secret value.

Still open: how the Lambdas read their secrets.

---

### IAM
**S3 buckets — decided** (2026-12-29, ML-0036): every bucket has a policy that refuses any
request without TLS, and blocks all public access. The state bucket in
`infra/bootstrap/main.tf` is the example.

**The Terraform role — decided** (2026-12-29, ML-0037):
- **One role per environment, `menu-labs-<env>-terraform`**, created by `infra/bootstrap/`.
  `terraform.sh` switches to it before every run; `bootstrap.sh`, which creates it, does not.
- **Why:** with `aws login` keys AWS refuses to create a certificate, or a CloudFront
  distribution that uses one. AWS does not document this; it was found in ML-0037.
- **Only the project's full-access team members can use it.** The one role it trusts is a
  setting in `bootstrap.tfvars`.
- **Full admin rights** (`AdministratorAccess`): Terraform creates every kind of resource,
  and the people it trusts already have the same rights.
- Its session carries the person's sign-in ID, not their name, so AWS's log can be traced
  to who ran Terraform. A session lasts one hour.

**Other roles and permissions** — _Pattern: TBD — ask the user._ Decided with the first
role of an app, in the API story (ML-0039).

Key questions to resolve:
- One role per component, or shared roles?
- How is least privilege actually checked before a policy is merged?
- Which policies enforce the partner and restaurant boundaries at the infrastructure layer?

---

### Networking
**Decided** (2026-12-22,
[ADR-0035](../../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md),
[ADR-0036](../../docs/architecture/adr/ADR-0036-database-on-neon-free-plan.md), accepted):
- **No network of our own:** no VPC, no subnets, no NAT gateway, no security groups. The
  Lambdas run outside any VPC and reach the database and outside services over the
  internet, with TLS.
- **The function URLs refuse every unsigned call** (IAM auth). CloudFront signs what it
  passes on (origin access control); the Next servers sign their own calls to the API.
- **The database is guarded by its credentials**, which only the API's Lambda holds.
  It is on Neon, outside AWS.

---

### Domains & Certificates
**Decided** (2026-12-29, ML-0037):
- **DNS records are added by hand**, by whoever owns the domain's DNS — never by
  Terraform. No DNS token is needed or kept. Terraform prints the exact records to add.
- **Records point at names, not IP addresses:** a `CNAME` to the CloudFront
  distribution's own address, for the partner domain and for `*.<partner-domain>`. On
  Cloudflare each record is "DNS only", never proxied.
- **One AWS certificate per partner domain**, covering it and `*.<partner-domain>`, proven
  by a DNS record that stays in place for good: AWS renews the certificate through it.
- **us-east-1 only where CloudFront requires it** — its certificate. The Region is a
  setting in the environment's config file, set on the resource itself with `region`; no
  second provider. Everything else is in the project's Region.

---

### Container Images
_Pattern: decided 2026-10-25 (ML-0002)._

**Which packages get an image:** `backend`, `partners`, `customers` — each its own Lambda
([ADR-0035](../../docs/architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)).
Whether a Lambda is shipped as an image or a zip package is still open; this section
holds if it is an image. `admin` is static files on S3 + CloudFront; `shared` is a library. Neither gets
one.

**Build outside the image.** Nx builds the app on the host or the CI runner; the
Dockerfile only copies the build output in. Images that reach AWS are built by CI only —
one built on a laptop is for checking and is never pushed — so the image depending on
the machine that built it is not a concern, and the Nx cache does the build work once.

**Base image:** `node:24-trixie-slim` (Debian slim), for every stage. The Node major
matches `.nvmrc`; change both together. Not Alpine — Prisma's engines and musl have a
history of trouble ([ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md)). Not
distroless — a shell is kept for debugging a running container.

**User and port:** every image runs as the base image's built-in `node` user, never root,
and listens on **3000** inside the container, set through `PORT`, with `EXPOSE 3000`.
Each service is its own container, so the ports need not differ; port 3000 needs no root,
and the AWS Lambda Web Adapter forwards requests to it. The local dev-server ports in
[`local-development.md`](../local-development.md) are a separate thing and unchanged.

**The final stage removes the base image's package managers** — `npm`, `npx`,
`corepack` and Yarn 1. The app never needs them; an attacker inside the container
cannot use them to fetch and install code, and image scanners stop flagging the
libraries bundled in `npm`. The files stay in the base layer, so the image is no
smaller — they are only gone from the running container.

**No `HEALTHCHECK` in a Dockerfile.** Lambda ignores it. The Lambda Web Adapter checks
the app is ready before it passes requests on; how that check is set is open
([infrastructure](../../docs/architecture/infrastructure.md) §3, Runtime).

**How the AWS Lambda Web Adapter goes into an image** — _Pattern: TBD — ask the user._
Decided with the first Terraform story, together with image or zip.

**`backend` (NestJS) — two stages:**
1. `yarn nx build backend` on the host produces `code/backend/dist/main.js`. The build
   runs `prisma generate` first, and the generated client is bundled into `main.js`.
2. Stage `dependencies` installs the backend's production dependencies from the
   workspace's own `yarn.lock`.
3. Stage `runtime` copies `node_modules` from `dependencies` and `main.js` from `dist`,
   and runs `node main.js`.

The backend container needs **every setting `.claude/local-development.md` lists** —
`DATABASE_URL` with the API's role, never the owner — and stops at startup with
"Missing required settings" without one. **`APP_ENV` is `dev`, `stage` or `prod` on AWS,
never `local`**: `local` lets any website call the API with the person's cookies
(SPEC-0001, FR20). There is no `.env` in the image; `.dockerignore` keeps it out.

Nx's `prune` targets (`prune-lockfile`, `copy-workspace-modules`) are **not used**, and
were removed from `code/backend/package.json` — do not add them back. On Nx 23.2.1 with
Yarn 4 the trimmed `yarn.lock` they write is broken — Yarn rejects it — and they copy the
whole `shared` package, source included, into `dist/` (ML-0002).

**Yarn inside a build** — only ever in an install stage, never in the final one:
- The install stage copies the root `package.json`, `yarn.lock` and `.yarnrc.yml`, and
  the `package.json` of **every** package under `code/` — manifests only, no source.
  Yarn needs the whole workspace to read the lockfile. Without `.yarnrc.yml`, Yarn 4
  falls back to Plug'n'Play.
- Enabled through **Corepack**, which reads the version from the root `packageManager`
  field — the one place it is pinned
  ([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).
- Production dependencies of the one app only: `yarn workspaces focus <app> --production`.
- Because only manifests are copied before the install, a code change anywhere reuses
  the install layer from cache. A change to **any** package's `package.json`, or to
  `yarn.lock`, re-runs it.
- The Yarn download cache sits on a BuildKit cache mount (`RUN --mount=type=cache`), so
  a re-run install does not re-download everything.
- **The image install does not check `yarn.lock` — CI does.** `workspaces focus` ignores
  immutable mode, so a `package.json` out of step with `yarn.lock` installs whatever
  versions resolve, silently; Yarn's other check (`--mode=update-lockfile`) refuses to run
  with `--immutable`. So CI runs `yarn install --immutable` before any image is built,
  and fails there (ML-0002).

**`partners`, `customers` (Next.js) — one stage:** the app's `next.config.js` sets
`output: 'standalone'`, and Next copies only the libraries it actually uses into
`.next/standalone/`. No install stage and no Yarn. Next also traces `typescript` (20 MB)
into it though the server never loads it, so the config excludes it with
`outputFileTracingExcludes`. The image copies `.next/standalone`,
then `.next/static` and `public` to where the standalone server expects them, sets
`HOSTNAME=0.0.0.0` (otherwise the server listens on the container's name only), and runs
the standalone `server.js`.

**`next build` copies the app's `.env` — the developer's local copy — into `.next/standalone/`.**
`.dockerignore` takes it back out (`code/*/.next/standalone/**/.env`): in the image,
local values would quietly stand in for a setting missing on AWS. The `partners`
and `customers` containers each need **`INTERNAL_API_ADDRESS`** (the API's function URL, called
signed — ADR-0035), **`API_ADDRESS_TEMPLATE`** (`https://{pageHost}/api` on AWS) and
**`REQUEST_HOST_HEADER`** (`x-request-host`), and exit with code 1 and "Missing required
settings" without one (ML-0009, ML-0018, ML-0021).

**Images for AWS are built on Linux, on the same CPU architecture as the Lambdas.** Standalone
copies libraries exactly as they are installed on the build machine, including ones
with native binaries — `sharp`, which Next uses to resize images, is one. Built on a
Mac, the image holds the macOS `sharp` and image resizing fails in the container. A
Next image built on a laptop is good for checking pages, not images (ML-0002).

**Files:** `code/<app>/Dockerfile` beside its app. One `.dockerignore` at the repository
root, written as an **allow-list** — it ignores everything (`*`) and lets back in only the
build outputs and root files the images need, so source code never reaches an image and
a new file is excluded until someone lets it in. Images are always built from the
repository root.

**Building an image** — two plain commands from the repository root, no Nx target:

```bash
yarn nx build backend                      # or: partners / customers
docker build -f code/backend/Dockerfile -t menu-labs/backend .
```

Not covered here, still open in
[infrastructure.md](../../docs/architecture/infrastructure.md): the registry, image
tags, and the pipeline that builds and pushes.

---

### CI/CD Pipeline
_Pattern: TBD — ask the user._

Key questions to resolve:
- Pipeline stages, and which branch deploys to which environment.
- What blocks a deploy — tests, `terraform plan` review, a manual approval?
- How the pipeline authenticates to AWS (OIDC or long-lived keys).
- Where `terraform plan` output is surfaced for a human to read before `apply`.

---

### Deployment & Rollback
_Pattern: TBD — ask the user._

Key questions to resolve:
- How a new version of each Lambda goes live, and what the rollout strategy is.
- How database migrations are ordered relative to the deploy.
- How a bad deploy is rolled back, and who decides.

---

### Observability
_Pattern: TBD — ask the user._

Key questions to resolve:
- Where logs, metrics, and traces go.
- What is alerted on, and to whom.
- How a request is followed across CloudFront, the API, the AI Lambda, and the realtime
  push service ([ADR-0037](../../docs/architecture/adr/ADR-0037-realtime-through-a-websocket-push-service.md)).

---

### Testing Infrastructure
**Decided** (2026-12-29, ML-0036). An infrastructure change passes when all four hold:
1. `terraform fmt -check -recursive infra` and `terraform validate` pass.
2. The developer has read the `plan` before the `apply`.
3. After the `apply`, a second `plan` says "No changes".
4. Claude has checked the real resources in AWS, read-only, against the story's acceptance
   criteria, and written the result in the story's report.

**No lint or policy-as-code tools** (tflint, checkov, conftest) for now.

Still open: which of these the pipeline runs by itself — decided in the CI/CD story
(ML-0041).
