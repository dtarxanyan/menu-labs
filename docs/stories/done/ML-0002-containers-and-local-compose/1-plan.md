# Plan: ML-0002 Container images and local Docker Compose

## Acceptance criteria

- [x] AC1 — GIVEN the workspace builds, WHEN the `backend` image is built from a clean cache, THEN the build succeeds and the container starts and answers on its port
- [x] AC2 — GIVEN the workspace builds, WHEN the `partners` image is built, THEN the build succeeds and the container serves its default page
- [x] AC3 — GIVEN the workspace builds, WHEN the `customers` image is built, THEN the build succeeds and the container serves its default page
- [x] AC4 — GIVEN a built image, WHEN its contents are inspected, THEN no build tooling, no source tree and no development-only dependencies are present in the final layer
- [x] AC5 — GIVEN the repository, WHEN Compose is brought up, THEN Postgres starts, accepts a connection, and its data survives a restart of the stack
- [x] AC6 — GIVEN Compose is up, WHEN it is brought down and up again, THEN it needs no manual step in between
- [x] AC7 — GIVEN a code file (not a `package.json` or `yarn.lock`) is changed in a package that is not part of an image's own dependencies, WHEN that image is rebuilt, THEN the dependency-install layer is reused from cache rather than rebuilt

## Decisions made in planning

Answered by the developer on 2026-10-25. Step 1 writes them into the project before any
Dockerfile is written.

| # | Question (from the story) | Decision |
|---|---|---|
| 1 | Build inside the image or outside it | **Outside.** Nx builds on the host or CI runner; the Dockerfile only copies the build output. Images for AWS will only ever be built by CI, so "depends on the machine that built it" is not a concern |
| 2 | Base image | **Debian slim** — `node:24-trixie-slim` (Node major pinned, matching `.nvmrc`). Chosen over Alpine because of Prisma's engines, over distroless to keep a shell for debugging |
| 3 | Non-root user, exposed port | Run as the base image's built-in **`node`** user. Every container listens on **3000**, set through `PORT`. Each service is its own Fargate service, so the ports do not need to differ; the local dev ports (3000/4200/4300) are unchanged |
| 3 | Health checks | **None in the image.** ECS ignores a Dockerfile `HEALTHCHECK`; ECS and ALB health checks are set up with the deploy work. A backend health route is application code for a later story |
| 4 | Postgres version | **Postgres 18** — latest stable, supported by RDS. Major pinned only (`postgres:18`); minor updates arrive as they do on RDS |
| 5 | Yarn 4 inside a Docker build | Yarn through **Corepack**, version read from the root `package.json` `packageManager` field (one place, per ADR-0015). Production dependencies installed in their **own layer**, keyed only on the pruned dependency list, with a **BuildKit cache mount** for the Yarn cache. Yarn is not in the final stage |
| — | How Next.js is packaged | **`output: 'standalone'`** in `partners` and `customers`. Next traces and copies only the libraries it uses; these two images need no install stage |
| — | Where the files live | `code/<app>/Dockerfile` per image; `compose.yaml` and `.dockerignore` at the repository root; images are always built from the repository root |
| — | Local Postgres credentials | Written in `compose.yaml` and committed: user, password and database `menulabs`. Not a secret — the port is bound to `127.0.0.1` only and the data is throwaway. Data lives in a named volume |

## Needs your approval with this plan

These came up while planning. They are proposals, not decisions — approve or change them.

1. **Where the decisions are recorded: no new ADR.** The image rules go into a new
   **Container Images** section in [`devops.md`](../../../../.claude/agents/devops.md); the
   Postgres and Compose rules into
   [`local-development.md`](../../../../.claude/local-development.md). Reason: a Dockerfile is
   cheap to change, and none of these choices is hard to reverse. Say if you want an ADR
   anyway.
2. **How the criteria are checked: a manual pass, no test code** — the same as the
   workspace story. The project rule is that every criterion is covered by a test, but
   the infrastructure testing pattern in `devops.md` is still TBD. The checks are
   commands (build, run, `curl`, list files in the image, `psql`), listed under each step
   and run with you during the test phase. Recorded as a deviation in the report.
3. **No Nx target for building images.** An image is built with two plain commands — the
   Nx build, then `docker build`. Wrapping that in an Nx target (or adding the `@nx/docker`
   plugin) is a new choice; it belongs with the CI/CD work, if at all.
4. **`.dockerignore` as an allow-list.** It ignores everything (`*`) and lets back in only
   the build outputs and the two root files the images need. That is what keeps source
   code out of the images (AC4), and it means a new file never reaches an image by
   accident.

## Found while planning

- **The backend's trimmed `package.json` from Nx is not enough on its own.** Running
  `nx run backend:prune` showed that it keeps `devDependencies` (`@nestjs/testing`), drops
  the `packageManager` field, and there is no `.yarnrc.yml` next to it — so Yarn 4 would
  not know its version and would fall back to Plug'n'Play. The design below handles all
  three: production-only install, Yarn version read from the root `package.json`, root
  `.yarnrc.yml` copied in.
- **This machine's shell runs Node 20, not 24.** `node --version` printed `v20.14.0`, and
  `yarn` resolved to the global Yarn 1 (Corepack not enabled). With the build happening
  on the host, Step 3 onward needs Node 24 active (`nvm use`) and Corepack enabled. Not
  something this story changes — flagged so it is not a surprise.
- **Docker is installed but the daemon is not running.** Docker Desktop has to be
  started before Step 2.

## Design (LLD)

- **Components / classes** (no application code changes except the two Next configs):
  - `.dockerignore` (new, root) — allow-list: `package.json`, `.yarnrc.yml`,
    `code/backend/dist`, and for each Next app `.next/standalone`, `.next/static`, `public`
  - `compose.yaml` (new, root) — one service, `postgres` (`postgres:18`), port
    `127.0.0.1:5432:5432`, credentials `menulabs`, named volume `postgres-data` mounted at
    the Postgres data directory, `restart: unless-stopped`
  - `code/backend/Dockerfile` (new) — two stages:
    - `dependencies`: `node:24-trixie-slim`; enable Corepack with the Yarn version taken
      from the root `package.json`; copy root `.yarnrc.yml`, and from `code/backend/dist`
      the pruned `package.json`, `yarn.lock` and `workspace_modules/`; install production
      dependencies only (`yarn workspaces focus --production`) with a cache mount on the
      Yarn cache
    - `runtime`: `node:24-trixie-slim`; `NODE_ENV=production`, `PORT=3000`; copy
      `node_modules` from `dependencies` and `main.js` from `dist`; `USER node`;
      `EXPOSE 3000`; `CMD ["node", "main.js"]`
  - `code/partners/Dockerfile`, `code/customers/Dockerfile` (new) — one stage:
    `node:24-trixie-slim`; `NODE_ENV=production`, `PORT=3000`, `HOSTNAME=0.0.0.0` (Next's
    standalone server otherwise listens on the container's own name only); copy
    `.next/standalone`, then `.next/static` and `public` to where the standalone server
    expects them; `USER node`; `EXPOSE 3000`; `CMD ["node", "code/<app>/server.js"]`
  - `code/partners/next.config.js`, `code/customers/next.config.js` (changed) — add
    `output: 'standalone'`
- **Key signatures:** none — no endpoints change. Images answer on port 3000: the backend
  under `/api`, the Next apps at `/`.
- **Flow — building an image:**
  1. `yarn nx run backend:prune` (or `yarn nx build partners` / `customers`) builds the app
     on the host
  2. `docker build -f code/<app>/Dockerfile -t menu-labs/<app> .` from the repository root
  3. Docker sees only the allow-listed files; the backend's install layer depends only on
     the pruned `package.json`, `yarn.lock` and `workspace_modules`, so a change anywhere
     else reuses it (AC7). The Next images have no install layer; their copied
     `node_modules` layer is reused whenever its content is unchanged
- **Flow — local Postgres:** `docker compose up -d` → Postgres 18 on `127.0.0.1:5432` →
  `docker compose down` / `up -d` keeps the data in the named volume (AC5, AC6);
  `docker compose down -v` is the only thing that deletes it.
- **Data:** none — no schema, no migrations (out of scope).

## Steps

### Step 1 — Record the decisions
- Scope: docs
- What:
  - [`devops.md`](../../../../.claude/agents/devops.md): new **Container Images** pattern
    section — build outside the image, base image, `node` user, port 3000, no
    `HEALTHCHECK`, Yarn via Corepack with a separate install layer and cache mount, Next
    standalone, file locations, `.dockerignore` allow-list, how to build an image
  - [`local-development.md`](../../../../.claude/local-development.md): Postgres 18 pinned to
    the major, `compose.yaml` at the root, committed local credentials, named volume, how
    to wipe it; close the Postgres-version open question
- Verify: developer reads the changes
- AC: none directly — unblocks every later step

### Step 2 — Local Postgres in Compose
- Scope: infra
- What: root `compose.yaml` as designed
- Verify: `docker compose up -d`; `docker compose exec postgres psql -U menulabs -c 'select version()'`
  shows 18.x; create a table with one row; `docker compose down` then `up -d` with nothing
  in between; the row is still there
- AC: AC5, AC6

### Step 3 — `.dockerignore` and the backend image
- Scope: infra
- What: root `.dockerignore`; `code/backend/Dockerfile`
- Verify:
  - `yarn nx run backend:prune`, then `docker build --no-cache -f code/backend/Dockerfile -t menu-labs/backend .` succeeds
  - `docker run --rm -p 3000:3000 menu-labs/backend`; `curl localhost:3000/api` answers
  - In the image: no `src/`, no TypeScript files, no `yarn`, and `node_modules` has no
    `@nestjs/testing`, `typescript`, `nx` or `jest`; `whoami` is `node`
  - Change a file in `code/admin/`, rebuild: the install step shows `CACHED`
- AC: AC1, AC4, AC7

### Step 4 — `partners` image
- Scope: infra (plus one line of frontend config)
- What: `output: 'standalone'` in `code/partners/next.config.js`;
  `code/partners/Dockerfile`
- Verify:
  - `yarn nx build partners`, `yarn nx dev partners` still works, `yarn nx lint partners` passes
  - `docker build -f code/partners/Dockerfile -t menu-labs/partners .` succeeds
  - `docker run --rm -p 4200:3000 menu-labs/partners`; `localhost:4200` serves the default page
  - In the image: no `src/`, no `yarn`, no `typescript` or `nx` in `node_modules`; `whoami` is `node`
  - Change a file in `code/backend/`, rebuild: every layer shows `CACHED`
- AC: AC2, AC4, AC7

### Step 5 — `customers` image
- Scope: infra (plus one line of frontend config)
- What: same as Step 4, in `code/customers/`
- Verify: same checks as Step 4, with `menu-labs/customers` on `localhost:4300`
- AC: AC3, AC4, AC7
