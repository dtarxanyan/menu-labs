---
story: ML-0002
started: 2026-10-25
last_updated: 2026-10-25
---

# Report: ML-0002 Container images and local Docker Compose

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the decisions | ✅ | ✅ |
| 2 | Local Postgres in Compose | ✅ | ✅ |
| 3 | `.dockerignore` and the backend image | ✅ | ✅ |
| 4 | `partners` image | ✅ | ✅ |
| 5 | `customers` image | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the decisions
Notes: No acceptance criterion — docs only, so no tests.
- `devops.md`: new **Container Images** pattern section (before CI/CD Pipeline) with all
  the planning decisions; "Container images" added to the agent's Output list.
- `local-development.md`: new **Postgres** section (version, local-only binding,
  committed credentials, named volume, commands, connection string); the Postgres-version
  open question removed. The "how environment values are supplied locally" question stays
  open — only Postgres's own values are settled.

### Step 2 — Local Postgres in Compose
Notes: Covers AC5, AC6 — checked by the manual pass (see Deviations), no test code.
- New root `compose.yaml`: `postgres:18`, credentials `menulabs`, `127.0.0.1:5432`,
  named volume `postgres-data`, `restart: unless-stopped`.
- The volume is mounted at `/var/lib/postgresql`, not the older `/var/lib/postgresql/data`:
  from 18 the official image stores data in a version-named folder under it and refuses
  to start on the old path.
- Checked by Claude, 2026-10-25: `docker compose config` valid; Postgres **18.6** starts;
  a row written, `down` + `up -d` with nothing in between, row still there; volume
  `menu-labs_postgres-data`; port bound to `127.0.0.1:5432` only. Test table dropped after.
- Seen on the very first start only: for a second or two after `up` returned, `psql`
  failed — Postgres was still creating the database. Later starts were ready at once.
  Raised with the developer; nothing changed.

### Step 3 — `.dockerignore` and the backend image
Notes: Covers AC1, AC4, AC7 — checked by the manual pass, no test code.
- The first clean build failed at the install: `Internal Error: Invalid descriptor ()`.
  The `yarn.lock` that Nx 23.2.1's `prune-lockfile` writes for Yarn 4 is broken — it holds
  an entry with an empty name (the root dev tool `jsonc-eslint-parser`), and still lists
  `@menu-labs/shared` as `workspace:*` while the trimmed `package.json` says `file:`.
- Nx's `copy-workspace-modules` also copies all of `code/shared/` into `dist/` — its
  `src/`, ESLint and tsconfig files included — which would put source in the image (AC4).
- The plan's design relies on both, so it cannot be built as written. Options put to the
  developer; they chose Yarn's own way (see Deviations). `devops.md` Container Images
  updated first, then `.dockerignore` and the Dockerfile rewritten to match.
- Checked by Claude, 2026-10-25, Node 24.21.0:
  - `docker build --no-cache` succeeds; container answers `GET /api` with 200
    `{"message":"Hello API"}`; runs as `node`; image 360 MB.
  - `/app` holds only `main.js` and `node_modules`. No `typescript`, `nx`, `jest`,
    `@nestjs/testing`, `webpack`, `eslint`, `@swc/core`, `ts-node`, `prettier` or `vite` in
    `node_modules`. The only `.ts` files are inside `rxjs`, which publishes its source.
  - A temporary file in `code/admin/src/`, rebuild: the install step and every other
    layer `CACHED`.
  - `node_modules/@menu-labs/shared` is a dangling link to `code/shared`, which is not in
    the image. Harmless — `shared` is types only and nothing loads it at runtime.
- The base image `node:24-trixie-slim` itself carries `npm`, `npx`, `corepack` and
  Yarn 1.22. The developer chose to remove them in the final stage (see Deviations);
  rule added to `devops.md`. Rebuilt with `--no-cache`: still answers 200 as `node`, none
  of the five commands on the PATH, `/opt` and `/usr/local/lib/node_modules` empty.

### Step 4 — `partners` image
Notes: Covers AC2, AC4, AC7 — checked by the manual pass, no test code.
- `code/partners/next.config.js`: `output: 'standalone'` and an
  `outputFileTracingExcludes` for `typescript`; new `code/partners/Dockerfile`; three
  allow-list lines in `.dockerignore`.
- The Dockerfile also makes `code/partners/.next/cache` owned by `node` — the rest of
  the app stays root-owned and read-only, and Next writes its page and image cache there
  (as in Next's own Docker example).
- Checked by Claude, 2026-10-25: `docker build --no-cache` succeeds; the container serves
  the default page (200, "Welcome to partners"), its JS chunk and `favicon.ico`; runs as
  `node`; no package managers; no `.ts`/`.tsx` source; image 411 MB.
- **Found 1 — the image carries macOS binaries.** Next's standalone output copies the
  libraries as installed on the build machine. Built on this Mac, it holds
  `@img/sharp-darwin-x64`, and in the container `require('sharp')` fails: "Could not load
  the sharp module using the linux-x64 runtime". `sharp` is what Next uses to resize
  images (`next/image`); the default page does not use it, so the page still works.
  The developer chose (2026-10-25): images for AWS are built only by CI, on Linux, on
  Fargate's CPU architecture; a laptop-built Next image is for checking pages only.
  Recorded in `devops.md`; the Dockerfile is unchanged.
- **Found 2 — `typescript` (20 MB) is in the image**, traced into
  `.next/standalone/node_modules` by Next. A build tool, against the "no build tooling"
  criterion. It comes from Next's own server trace (`next-server.js.nft.json`). The
  developer chose to exclude it (see Deviations). The exclude path has to be relative to
  the app folder — `../../node_modules/typescript/**`; a `**/node_modules/...` glob did
  not match. Standalone went from 60 MB to 40 MB.
- Re-checked after the exclude: `nx build` and `nx lint partners` pass; `nx dev partners`
  still serves the page on 4200; image rebuilt with `--no-cache` serves the page (200) as
  `node`, no `typescript`, no package managers, no source; image 387 MB. A temporary file
  in `code/backend/src/`, rebuild: every layer `CACHED`.

### Step 5 — `customers` image
Notes: Covers AC3, AC4, AC7 — checked by the manual pass, no test code.
- Same as `partners`, including the `typescript` exclude: `code/customers/next.config.js`,
  `code/customers/Dockerfile` (the partners one with the app name swapped), three
  allow-list lines in `.dockerignore`.
- Checked by Claude, 2026-10-25: `nx build` and `nx lint customers` pass; `nx dev
  customers` still serves on 4300; `docker build --no-cache` succeeds; container serves
  the page (200, "Welcome to customers") and `favicon.ico` as `node`; no `typescript`, no
  package managers, no source; image 387 MB. A temporary file in `code/backend/src/`,
  rebuild: all 7 steps `CACHED`.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **No test code for this story's acceptance criteria.** CLAUDE.md requires every
  criterion to be covered by a test. The developer approved a manual pass during the test
  phase instead (planning, 2026-10-25), because the infrastructure testing pattern in
  `devops.md` is still TBD. The checks are the commands under each step's "Verify" in
  `1-plan.md`. Steps 2–5 write no tests.
- **Step 3 — the backend's dependencies come from the workspace `yarn.lock`, not Nx's
  `prune` output** (developer's decision, 2026-10-25). The plan's design used
  `nx run backend:prune`; on Nx 23.2.1 with Yarn 4 its trimmed `yarn.lock` is rejected by
  Yarn, and it copies `shared`'s source into `dist/`. Instead the install stage copies the
  root `package.json`, `yarn.lock`, `.yarnrc.yml` and every package's `package.json`, and
  runs `yarn workspaces focus backend --production`; the host build is
  `yarn nx build backend`. Consequence for the story's cache criterion: a code change in
  another package reuses the install layer, but a change to another package's
  `package.json` (or to `yarn.lock`) re-runs it. The developer chose to reword the
  criterion; done through `/story` on 2026-10-25 (see Open issues).
- **Step 3 — the final stage deletes the base image's package managers** (developer's
  decision, 2026-10-25). Not in the plan. `node:24-trixie-slim` ships `npm`, `npx`,
  `corepack` and Yarn 1; the "no build tooling" criterion read strictly excludes them.
  One `RUN rm -rf` in the runtime stage; the image size is unchanged.
- **Step 4 — `typescript` excluded from the Next standalone output** (developer's
  decision, 2026-10-25). Not in the plan. Next traces it into `.next/standalone`, against
  the "no build tooling" criterion; `outputFileTracingExcludes` in `next.config.js`
  drops it. Rule added to `devops.md`.
- **Step 4 — images for AWS are built by CI only, on Linux, on Fargate's CPU
  architecture** (developer's decision, 2026-10-25). Standalone copies native binaries
  from the build machine, so a Mac-built image carries the macOS `sharp` and cannot
  resize images. Rule added to `devops.md`; no code change.
- **Review — backend stops cleanly on `SIGTERM`** (developer's decision, 2026-10-25;
  touches Step 3's image, after it was verified). `docker stop` on the backend image took
  11 s and ended with exit code 137: Node as the container's first process ignored the
  signal and was killed. New **Application Shutdown** pattern in `nest-dev.md`;
  `app.enableShutdownHooks()` added to `code/backend/src/main.ts` — application code,
  outside the story's stated scope. After: `nx build`, `lint`, `test backend` pass; image
  rebuilt, still answers `/api`; `docker stop` takes 1 s, exit code 0.
- **Review — the lockfile check belongs to CI, not the image** (developer's decision,
  2026-10-25). A dependency added to `code/backend/package.json` but not to `yarn.lock`
  built into the image silently. Neither `YARN_ENABLE_IMMUTABLE_INSTALLS` (ignored by
  `workspaces focus`) nor `yarn install --immutable --mode=update-lockfile` (a usage
  error) closes it inside the Dockerfile. Rule added to `devops.md`: CI runs
  `yarn install --immutable` before building any image. No code change.
- **Review — comment on the backend Dockerfile's hand-listed manifests** (developer's
  decision, 2026-10-25; touches Step 3). Each package's `package.json` is copied by name,
  because a wildcard `COPY` flattens folders; the comment now says a new package under
  `code/` must be added there. Comment only; image rebuilt.
- **Review — Nx's `prune` targets removed from `code/backend/package.json`**
  (developer's decision, 2026-10-25). `prune-lockfile`, `copy-workspace-modules` and
  `prune`, added by the Nx generator in ML-0001, produce the broken output found in
  Step 3; left in place they invite someone to use them. `devops.md` says so. After:
  `nx build`, `lint`, `test backend` pass with no cache; image rebuilt.

## Open issues
- ~~**The cache criterion (AC7) needs rewording in `0-story.md`**~~ — **resolved
  2026-10-25.** Reworded through `/story` at the developer's request: AC7 now covers a
  changed code file, not a `package.json` or `yarn.lock`. Updated in `0-story.md` (with a
  note) and in the plan's verbatim copy.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
