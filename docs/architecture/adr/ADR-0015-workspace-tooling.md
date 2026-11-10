# ADR-0015: Workspace tooling — Node, Yarn pinning, test runners, lint, routers, build tools

- **Status:** accepted
- **Date:** 2026-09-14
- **Deciders:** <owner>

## Context

[ADR-0009](ADR-0009-monorepo-nx.md) chose Nx on Yarn 4 workspaces, but left the
surrounding tooling open. The first story to create the workspace
(ML-0001) cannot start without it: where the workspace root sits, which Node version
every machine and image runs, how Yarn 4 is pinned so nobody silently runs Yarn 1, which
test runner each side uses, how code is linted and formatted, which Next.js router the
two Next apps use, and what builds the admin SPA.

Every one of these is inherited by every later story in every package, and several —
the Node version, the router, the test runner — are expensive to change once code
exists.

## Decision

| Concern                | Decision                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Workspace root         | The **repository root**. `package.json`, `nx.json` and `yarn.lock` sit at the root; the projects live under `code/`                                                |
| Node                   | **Node 24 LTS**, pinned in `.nvmrc` and in `engines` in the root `package.json`                                                                                    |
| Yarn 4 pinning         | The **`packageManager` field** in the root `package.json`, enabled through **Corepack**. `.yarnrc.yml` sets `nodeLinker: node-modules`                             |
| Nx                     | One **exact** version for `nx` and every `@nx/*` plugin. No preset — plugins are added one by one                                                                  |
| Test runner — backend  | **Jest**                                                                                                                                                           |
| Test runner — frontend | **Vitest**, for `partners`, `customers` and `admin`                                                                                                                |
| Lint and format        | **ESLint flat config** (`eslint.config.mjs` at the root, each project extends it) and **Prettier** for formatting only                                             |
| Next.js router         | **App Router**, for `partners` and `customers`                                                                                                                     |
| Admin SPA build        | **Vite**                                                                                                                                                           |
| Shared types           | `code/shared/` is the package **`@menu-labs/shared`**, linked into each app as a Yarn workspace dependency (`workspace:*`), not through a `tsconfig` `paths` entry |

## Consequences

**Positive**

- Node 24 is in Active LTS and supported until April 2028. Node 22 was rejected because
  it is already in maintenance and reaches end of life in April 2027.
- `packageManager` + Corepack is Yarn's own recommended install path. The same field is
  read by Nx, CI setup actions and Docker builds, so the Yarn version lives in one place.
- The workspace root at the repository root is Nx's standard layout, and gives container
  builds a single root context.
- Linking `shared` as a workspace package means every tool — TypeScript, webpack, Next,
  Vite, Jest, Vitest, ESLint — resolves it from `node_modules` without its own copy of an
  alias, and each app's `package.json` shows it depends on `shared`.
- Jest is Nest's default; Vitest is native to Vite and fast on the frontend.
- App Router is Next's current default and where new features land.

**Negative**

- **Corepack is no longer bundled from Node 25 on.** When the project moves to Node 26,
  every machine and image needs a one-time `npm i -g corepack` before `yarn` works.
- **Two test runners.** Contributors working on both sides learn two sets of config and
  mocking APIs.
- A workspace-linked `shared` has to be built before an app reads its declarations. Nx
  orders this from the declared dependency; running an app's tool outside Nx can hit a
  missing build.
- Exact Nx pinning means upgrades are deliberate work (`nx migrate`), not free drift.

**Neutral**

- Styling, the admin router library, end-to-end testing and folder structure inside each
  package are **not** decided here. Each stays TBD in its agent file.

## Alternatives considered

**`code/` as the workspace root** — keeps the repository root clean, but every command,
CI job and Docker build has to run from a subfolder. Rejected.

**Node 22 LTS** — already in maintenance, end of life April 2027. Rejected.
**Node 26** — not LTS until October 2026; library support may lag. Rejected for now.

**Volta for Node pinning** — convenient, but every developer must install Volta.
`.nvmrc` is read by nvm, fnm, CI and Docker alike. Rejected.

**Committed Yarn release (`yarnPath`)** — needs no Corepack on any Node version, but puts a
~3 MB binary in git and a second place the version is pinned. Rejected.

**Jest everywhere / Vitest everywhere** — one runner is simpler. Vitest for Nest needs SWC
for decorators; Jest on Vite is the less natural fit. The split was chosen instead.

**Biome** — one tool for lint and format, but thinner plugin coverage for Nest and Next,
and weaker Nx support. Rejected.

**Pages Router** — older and still supported, but not where Next is heading. Rejected.

**Webpack / Rspack for admin** — both supported by Nx; Vite is the common default for a
React SPA today. Rejected.

**`tsconfig` `paths` for `shared`** — every tool needs its own copy of the alias, and a
missing one fails in only that tool. Contradicts ADR-0009's "no manual path mapping".
Rejected.
