# Plan: ML-0001 Nx workspace on Yarn 4 with the five packages

## Acceptance criteria

- [x] AC1 — GIVEN a clean checkout, WHEN `yarn install` is run, THEN it completes on Yarn 4 and produces a single `yarn.lock`, and no `package-lock.json` or `pnpm-lock.yaml` exists anywhere in the repo
- [x] AC2 — GIVEN the workspace, WHEN the Nx project graph is listed, THEN exactly five projects are present: `backend`, `partners`, `customers`, `admin`, `shared`
- [x] AC3 — GIVEN the workspace, WHEN the build target is run for every project, THEN all five build with no errors
- [x] AC4 — GIVEN a type exported from `shared`, WHEN it is imported by `backend`, `partners`, `customers` and `admin` through its workspace path, THEN every one of them type-checks, and no import uses a relative `../` path to reach it
- [x] AC5 — GIVEN `shared` is built, WHEN its output is inspected, THEN it contains type declarations only and no executable runtime module
- [x] AC6 — GIVEN the workspace, WHEN the lint target is run for every project, THEN all five pass
- [x] AC7 — GIVEN each app is started in development, WHEN it is opened, THEN `backend` answers on its port and `partners`, `customers` and `admin` each serve their default page

## Decisions made in planning

Answered by the developer on 2026-09-14. Step 1 writes them into the project before any
setup work starts.

| # | Question (from the story) | Decision |
|---|---|---|
| 1 | Where the workspace root sits | Repository root. `package.json`, `nx.json`, `yarn.lock` at the root; projects under `code/` |
| 2 | Node version and pinning | Node 24 LTS, pinned in `.nvmrc` and the `engines` field of the root `package.json` |
| 3 | Nx version, preset, Yarn pinning | Latest stable Nx at implement time, pinned to an exact version, no preset (plugins added one by one). Yarn 4 pinned by the `packageManager` field and enabled through Corepack. `.yarnrc.yml` sets `nodeLinker: node-modules` |
| 4 | Test runner | Jest for `backend`; Vitest for `partners`, `customers`, `admin` |
| 5 | Lint and formatting | ESLint flat config (`eslint.config.mjs` at the root, each project extends it) + Prettier for formatting |
| 6 | Next.js router | App Router, for `partners` and `customers` |
| 7 | Structure inside each package | Framework defaults only, as the story says — no pattern needed for this story |
| — | Admin SPA build tool | Vite |
| — | Local ports | `backend` 3000, `partners` 4200, `customers` 4300, `admin` 4400 |
| — | Import name for shared types | `@menu-labs/shared` |
| — | How this story's criteria are checked | Manual pass only, during the test phase. No test code |
| — | Where decisions are recorded | One new ADR for the why; conventions, local-development and the two agent files for the how |

## Needs your approval with this plan

These came up while planning. They are proposals, not decisions — approve or change them.

1. **How `shared` is linked** — approved 2026-09-14. ADR-0009 says `shared` is consumed "as a workspace library"
   with "no manual path mapping". So the plan links it as a Yarn workspace package
   (`"@menu-labs/shared": "workspace:*"` in each app), not a `paths` entry in
   `tsconfig.base.json`. The story's words "path alias" are read as "the import name".
2. **A placeholder type for AC4.** AC4 needs a real type in `shared` and a real import in
   each app. Proposed: `code/shared/src/index.ts` exports one type, `SharedTypeCheck`,
   imported with `import type` in each app's generated entry file. Name and location are
   yours to change.
3. **Generator options that would otherwise make choices nobody made:**
   - End-to-end test projects **off** (`--e2eTestRunner=none`) for all four apps. The Nx
     generators otherwise add `backend-e2e` and similar, which breaks the five-project
     count in AC2, and no e2e tool is decided.
   - No styling. Styling is decided later, in its own story. The generators are run with
     `--style=none`; if one does not accept `none`, the stylesheet it creates is deleted
     along with its import, so no styling choice ships in this story.
   - No router library in `admin` (`--routing=false`). The admin router is still TBD.
4. **Vitest in the Next apps.** If the Nx Next generator does not offer Vitest, it is added
   with `@nx/vite:vitest` instead. No criterion in this story runs a test target.
5. **Manual pass instead of tests.** The project rule is that every criterion is covered
   by a test. Choosing a manual pass waives that for this story; it is recorded as a
   deviation in the report.
6. **The new ADR starts as `proposed`.** Setup (Step 2 onward) does not start until you
   accept it.

## Design (LLD)

- **Components (all new):**
  - Root: `package.json` (private, `workspaces: ["code/*"]`, `packageManager`, `engines`),
    `.nvmrc`, `.yarnrc.yml`, `yarn.lock`, `nx.json`, `tsconfig.base.json`,
    `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `.gitignore`
  - `code/shared/` — `@nx/js` library, built with `tsc` emitting declarations only
  - `code/backend/` — `@nx/nest` application, Jest
  - `code/partners/`, `code/customers/` — `@nx/next` applications, App Router, Vitest
  - `code/admin/` — `@nx/react` application, Vite bundler, Vitest
  - The `.gitkeep` files in each `code/` folder are removed once the folder has content
- **Key signatures:** none — no application code. The only export is the placeholder type
  in `shared` (approval item 2).
- **Flow:** `yarn install` → Yarn links the five workspaces into `node_modules` → Nx reads
  each project's configuration → `build` of any app first builds `shared` (declared
  dependency) → the app resolves `@menu-labs/shared` to the linked package's declarations.
- **Data:** none.

## Steps

### Step 1 — Record the decisions
- Scope: docs
- What:
  - New `docs/architecture/adr/ADR-0015-workspace-tooling.md`, status `proposed`: workspace
    root, Node 24 + pinning, Yarn via Corepack, Nx pinning, Jest/Vitest split, ESLint +
    Prettier, App Router, Vite for admin — with the reasons discussed in planning
    (including the Corepack-after-Node-25 cost)
  - [`CLAUDE.md`](../../../../CLAUDE.md) Coding standards (was `conventions.md`, merged 2026-09-14): Node version, Yarn pinning, workspace
    root, lint and format tools, `@menu-labs/shared` import name — linking the ADR
  - [`local-development.md`](../../../../.claude/local-development.md): the four ports; close
    that open question
  - [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) Testing: runner is Jest (other
    testing questions stay TBD)
  - [`react-dev.md`](../../../../.claude/agents/react-dev.md): Testing runner is Vitest;
    App Router for both Next apps; Vite for admin (other questions stay TBD)
  - Both agent files: the line "Tests are written via the `test` skill — do not write
    tests inline during implementation" is changed to match CLAUDE.md (tests are written in
    the same step as the code they cover)
- Verify: developer reads the changes and accepts ADR-0015
- AC: none directly — unblocks every later step

### Step 2 — Root toolchain and Yarn 4
- Scope: infra
- What: `.nvmrc` (24), root `package.json` (private, `workspaces: ["code/*"]`,
  `packageManager: "yarn@4.x.x"` exact, `engines.node` for 24), `.yarnrc.yml`
  (`nodeLinker: node-modules`), `.gitignore` (`node_modules`, `dist`, `.nx`, Yarn cache
  files); run `yarn install`
- Verify: `yarn --version` prints 4.x; `yarn install` succeeds; `yarn.lock` exists at the
  root; no `package-lock.json` / `pnpm-lock.yaml` anywhere
- AC: AC1

### Step 3 — Nx, TypeScript base, ESLint and Prettier
- Scope: infra
- What: add `nx` and the plugins (`@nx/js`, `@nx/nest`, `@nx/next`, `@nx/react`,
  `@nx/vite`, `@nx/jest`, `@nx/eslint`) at one exact version; `nx.json`;
  `tsconfig.base.json`; root `eslint.config.mjs`; `.prettierrc` and `.prettierignore`
- Verify: `yarn nx --version` prints the pinned version; `yarn nx show projects` runs with
  no error (empty list)
- AC: AC2, AC6 (groundwork)

### Step 4 — `shared` types-only library
- Scope: infra
- What: `@nx/js` library in `code/shared/`, package name `@menu-labs/shared`, `tsc`
  build with declarations only, exporting the placeholder type; lint target
- Verify: `yarn nx build shared` succeeds and its output holds only `.d.ts` files;
  `yarn nx lint shared` passes
- AC: AC3, AC5, AC6

### Step 5 — `backend` NestJS app
- Scope: backend
- What: `@nx/nest` application in `code/backend/`, Jest, no e2e project, port 3000;
  `@menu-labs/shared` as a `workspace:*` dependency
- Verify: `yarn nx build backend` and `yarn nx lint backend` pass; `yarn nx serve backend`
  answers on port 3000
- AC: AC3, AC6, AC7

### Step 6 — `partners` Next.js app
- Scope: frontend
- What: `@nx/next` application in `code/partners/`, App Router, Vitest, no e2e project,
  dev port 4200; `@menu-labs/shared` as a `workspace:*` dependency
- Verify: `yarn nx build partners` and `yarn nx lint partners` pass; dev server serves the
  default page on 4200
- AC: AC3, AC6, AC7

### Step 7 — `customers` Next.js app
- Scope: frontend
- What: same as Step 6, in `code/customers/`, dev port 4300
- Verify: `yarn nx build customers` and `yarn nx lint customers` pass; dev server serves
  the default page on 4300
- AC: AC3, AC6, AC7

### Step 8 — `admin` React SPA
- Scope: frontend
- What: `@nx/react` application in `code/admin/`, Vite bundler, Vitest, no router, no e2e
  project, dev port 4400; `@menu-labs/shared` as a `workspace:*` dependency
- Verify: `yarn nx build admin` produces a static output folder; `yarn nx lint admin`
  passes; dev server serves the default page on 4400
- AC: AC3, AC6, AC7

### Step 9 — Import the shared type in every app
- Scope: infra
- What: `import type { SharedTypeCheck } from '@menu-labs/shared'` in each app's generated
  entry file; confirm the build of each app depends on `shared` in the Nx graph
- Verify: `yarn nx run-many -t build lint` passes for all five; `yarn nx show projects`
  lists exactly the five; a search finds no `../` import reaching `code/shared`
- AC: AC2, AC3, AC4, AC6
