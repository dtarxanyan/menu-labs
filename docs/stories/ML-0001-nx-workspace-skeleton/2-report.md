---
story: ML-0001
started: 2026-09-14
last_updated: 2026-09-15
---

# Report: ML-0001 Nx workspace on Yarn 4 with the five packages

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
| Document | ⏳ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the decisions | ✅ | ✅ |
| 2 | Root toolchain and Yarn 4 | ✅ | ✅ |
| 3 | Nx, TypeScript base, ESLint and Prettier | ✅ | ✅ |
| 4 | `shared` types-only library | ✅ | ✅ |
| 5 | `backend` NestJS app | ✅ | ✅ |
| 6 | `partners` Next.js app | ✅ | ✅ |
| 7 | `customers` Next.js app | ✅ | ✅ |
| 8 | `admin` React SPA | ✅ | ✅ |
| 9 | Import the shared type in every app | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the decisions
Notes: No acceptance criterion — docs only, so no tests.
- New `docs/architecture/adr/ADR-0015-workspace-tooling.md`, status `proposed`.
- `conventions.md`: workspace toolchain (root, Node 24, Yarn via Corepack, Nx pinning,
  ESLint + Prettier) and the `@menu-labs/shared` import rule.
- `local-development.md`: ports table; the "which port" open question narrowed to how
  apps learn their neighbours' addresses.
- `nest-dev.md`: Testing runner = Jest. `react-dev.md`: new Build Tooling section (Vite for
  admin), App Router decided under Routing (removed from the Server Rendering questions),
  Testing runner = Vitest.
- ADR-0015 accepted by the developer, 2026-09-14.
- Both agent files: "tests are written via the `test` skill" changed to "written in the
  same step as the code", matching CLAUDE.md.

### Step 2 — Root toolchain and Yarn 4
Notes: No tests — manual pass only (see Deviations).
- Machine setup, with the developer's go-ahead: `nvm install 24` (v24.21.0), `corepack enable`
  on it. nvm default left at v20.14.0, so a new terminal needs `nvm use` in the repo.
- `.nvmrc` = `24`; root `package.json` (`private`, `engines.node: ^24.0.0`,
  `workspaces: ["code/*"]`); `.yarnrc.yml` (`nodeLinker: node-modules`).
- Yarn pinned with `corepack use yarn@stable` → `packageManager: yarn@4.18.0+sha512…`.
- `.gitignore`: `node_modules/`, Yarn's documented `.yarn/*` exclusions, `.pnp.*`, `dist/`,
  `.nx/cache`, `.nx/workspace-data`.
- Checked: `yarn --version` → 4.18.0; `yarn install` succeeds and writes `yarn.lock`;
  no `package-lock.json` / `pnpm-lock.yaml` in the repo. Empty `code/*` folders (only
  `.gitkeep`) are skipped by Yarn without error.

### Step 3 — Nx, TypeScript base, ESLint and Prettier
Notes: No tests — manual pass only (see Deviations).
- Nx **23.2.1** (latest stable), exact, for `nx` and `@nx/js`, `@nx/nest`, `@nx/next`,
  `@nx/react`, `@nx/vite`, `@nx/vitest`, `@nx/jest`, `@nx/eslint`, `@nx/eslint-plugin`.
- `typescript ~6.0.3`, `eslint ^10.10.0`, `typescript-eslint ^8.70.0`, `prettier ^3.9.6`.
- Nx's workspace dev dependencies, as `create-nx-workspace@23.2.1` adds them:
  `@swc-node/register`, `@swc/core`, `@swc/helpers`, `@types/node ^24`, `tslib`.
- Root config copied from a throwaway `create-nx-workspace@23.2.1 --preset=apps` workspace
  generated in the scratchpad (not in the repo): `nx.json` (`@nx/js/typescript` plugin),
  `tsconfig.base.json` (Nx's TypeScript project-references setup, `customConditions`
  set to our root package name `menu-labs`), `tsconfig.json`, `.prettierrc`,
  `.prettierignore`. Nx's AI-agent and editor files from that workspace were not copied.
- `.gitignore`: added Nx's `.nx/polygraph`, `.nx/self-healing`, `.nx/migrate-runs`,
  `out-tsc/`, `tmp/`, `coverage/`.
- Checked: `yarn nx --version` → local v23.2.1; `yarn nx show projects` → empty, no error;
  Prettier check passes on the root config.
- Peer warnings for `next`, `react`, `react-dom`, `vite` are expected until Steps 6–8.

### Step 4 — `shared` types-only library
Notes: No tests — manual pass only (see Deviations).
- Generated with `nx g @nx/js:library code/shared --name=shared
  --importPath=@menu-labs/shared --bundler=tsc --linter=eslint --unitTestRunner=none
  --formatter=prettier --minimal`. `code/shared/.gitkeep` removed.
- The generator also wrote the root `eslint.config.mjs` (Nx flat config: base, typescript,
  javascript, module boundaries), added `@nx/eslint/plugin` to `nx.json`, the project
  reference in the root `tsconfig.json`, and `@eslint/js`, `eslint-config-prettier`,
  `jsonc-eslint-parser` to the root dev dependencies.
- Changed from the generated JavaScript library to types only:
  - removed `src/lib/shared.ts` (a runtime function); `src/index.ts` now exports only the
    placeholder type `SharedTypeCheck`
  - `package.json`: removed `main`, `module`, the `import`/`default` export conditions and
    the `tslib` dependency — only `types` and the `menu-labs` source condition remain, so
    nothing can import `shared` at runtime
  - `tsconfig.lib.json`: removed the generator's `emitDeclarationOnly: false` override
    (base is `true`), and set `importHelpers: false` — see Deviations
- No unit test runner on `shared`: it holds no behaviour to test.
- Checked: `yarn nx show projects` → `shared`; `yarn nx build shared` → `dist/` holds
  `index.d.ts`, `index.d.ts.map`, `tsconfig.lib.tsbuildinfo`, and no `.js` file;
  `yarn nx lint shared` passes; Prettier check passes.

### Step 5 — `backend` NestJS app
Notes: No tests written for acceptance criteria — manual pass only (see Deviations).
- Generated with `nx g @nx/nest:application code/backend --name=backend --linter=eslint
  --unitTestRunner=jest --e2eTestRunner=none --formatter=prettier`. `.gitkeep` removed.
  The generator has no `--dry-run`; it ran on a clean, committed tree.
- Nest's default starter, unchanged: `main.ts` (port `process.env.PORT || 3000`, global
  prefix `api`), `AppModule`, `AppController`, `AppService`, and the two generated spec
  files. Built with webpack (`@nx/webpack` plugin), tested with Jest via SWC.
- The generator also added: Nest runtime packages to the root `dependencies` and to
  `code/backend/package.json`; Jest, webpack and `@nx/node`/`@nx/web`/`@nx/webpack` to root
  dev dependencies; `@nx/webpack/plugin` and `@nx/jest/plugin` in `nx.json` plus a
  `test` → `^build` target default; root `jest.config.ts` and `jest.preset.js`;
  `test-output` in `.gitignore`.
- Added `"@menu-labs/shared": "workspace:*"` to `code/backend/package.json`; `yarn install`
  links `node_modules/@menu-labs/shared` → `code/shared`. `nx sync` then added the
  `../shared/tsconfig.lib.json` reference to `code/backend/tsconfig.app.json`.
- Removed `.vscode/launch.json` (see Deviations).
- Checked: `yarn nx run-many -t build lint test -p backend` passes (builds `shared` first);
  `yarn nx serve backend` → `GET http://localhost:3000/api` returns
  `{"message":"Hello API"}` with HTTP 200; Prettier check passes.

### Step 6 — `partners` Next.js app
Notes: No tests written for acceptance criteria — manual pass only (see Deviations).
- Generated with `nx g @nx/next:application code/partners --name=partners --appDir=true
  --style=none --unitTestRunner=vitest --e2eTestRunner=none --linter=eslint
  --formatter=prettier`. `.gitkeep` removed. The generator supports Vitest directly, so the
  `@nx/vite:vitest` fallback from the plan was not needed.
- Next **16.1.6**, React 19, App Router, `src/` layout. Kept as generated: `layout.tsx`, the
  Nx welcome `page.tsx`, `next.config.js`, `index.d.ts`, `next-env.d.ts`,
  `public/favicon.ico`, `.swcrc`, the generated `specs/index.spec.tsx` render test,
  `vitest.config.mts`, `tsconfig.json`, `tsconfig.spec.json`, `eslint.config.mjs`.
- The generator also added: Next/React runtime packages; Next ESLint config and React
  lint plugins, Testing Library, jsdom, Vite 8, Vitest 4.1 to root dev dependencies;
  `@nx/next/plugin` and `@nx/vitest` in `nx.json` plus an `@nx/next` generator default
  (`style: none`); root `vitest.config.mts`; `.next`, `out`, Vitest timestamp files in
  `.gitignore` and the root ESLint ignores.
- Removed after generation (see Deviations): `src/app/global.css` and its import in
  `layout.tsx`; `src/app/page.module.none`; `src/app/api/hello/route.ts`.
- Dev port: `nx.targets.dev.options.args: ["--port=4200"]` in `code/partners/package.json`
  (Nx infers `dev` as `next dev`, which defaults to 3000 and would clash with `backend`).
- Added `"@menu-labs/shared": "workspace:*"`; `nx sync` added the `../shared` reference to
  `code/partners/tsconfig.json`.
- Added the missing trailing newline the generator left at the end of `.gitignore`.
- Checked: `yarn nx run-many -t build lint test -p partners` passes (builds `shared`
  first); `yarn nx dev partners` → `http://localhost:4200/` returns HTTP 200 with
  "Welcome partners"; `/api/hello` returns 404.

### Step 7 — `customers` Next.js app
Notes: No tests written for acceptance criteria — manual pass only (see Deviations).
- Same generator command and options as Step 6, for `code/customers --name=customers`.
  `.gitkeep` removed. The workspace-level packages and `nx.json` plugins were already in
  place from Step 6, so only the project files and a root `tsconfig.json` reference were
  added.
- Same removals as Step 6 (see Deviations there): `global.css` and its import,
  `page.module.none`, `src/app/api/hello/route.ts`. The generator again stripped the final
  newline of `.gitignore`; restored.
- Dev port: `nx.targets.dev.options.args: ["--port=4300"]` in `code/customers/package.json`.
- Added `"@menu-labs/shared": "workspace:*"`; `nx sync` added the `../shared` reference.
- Checked: `yarn nx run-many -t build lint test -p customers` passes (builds `shared`
  first); `yarn nx dev customers` → `http://localhost:4300/` returns HTTP 200 with
  "Welcome customers"; `/api/hello` returns 404.

### Step 8 — `admin` React SPA
Notes: No tests written for acceptance criteria — manual pass only (see Deviations).
- Generated with `nx g @nx/react:application code/admin --name=admin --bundler=vite
  --unitTestRunner=vitest --e2eTestRunner=none --style=none --routing=false
  --useReactRouter=false --linter=eslint --formatter=prettier --port=4400`. `.gitkeep`
  removed.
- `--style=none` was honoured here — no stylesheet created. Kept as generated: `index.html`,
  `src/main.tsx`, `src/app/app.tsx`, the Nx welcome component `nx-welcome.tsx`,
  `src/app/app.spec.tsx`, `public/favicon.ico`, `vite.config.mts` (dev and preview on
  `localhost:4400`, build to `code/admin/dist`, Vitest in jsdom), tsconfig files,
  `eslint.config.mjs` (`nx.configs['flat/react']`).
- The generator also added: `@nx/vite/plugin` in `nx.json` and `@nx/react` generator
  defaults (Babel, `style: none`, ESLint, Vite); `jiti` to root dev dependencies; Vite
  timestamp files to `.gitignore` and the root ESLint ignores. `.gitignore` final newline
  restored again.
- Added `"@menu-labs/shared": "workspace:*"` to `code/admin/package.json`; `nx sync` added
  the `../shared/tsconfig.lib.json` reference to `tsconfig.app.json`.
- **ESLint moved from 10 to 9** (`eslint ^9.39.5`), by the developer's decision — see
  Deviations. `eslint-plugin-react-hooks` briefly upgraded to 7.1.1 and returned to the
  5.0.0 that Nx installs.
- Checked: `yarn nx run-many -t build lint test` passes for **all five** projects;
  `yarn nx build admin` writes a static `code/admin/dist` (`index.html`, `favicon.ico`,
  `assets/index-*.js`); `yarn nx serve admin` → `http://localhost:4400/` returns HTTP 200
  with the `Admin` page shell.
- Found, not changed (see Open issues): building or running the Next apps rewrites their
  `next-env.d.ts`. The rewrites were reverted with `git checkout` so this step's diff stays
  clean.

### Step 9 — Import the shared type in every app
Notes: No tests written for acceptance criteria — manual pass only (see Deviations).
- Added to each app's generated entry file — `code/backend/src/main.ts`,
  `code/admin/src/main.tsx`, `code/partners/src/app/page.tsx`,
  `code/customers/src/app/page.tsx`:
  `export type { SharedTypeCheck } from '@menu-labs/shared';` with a comment giving the
  reason. A type-only re-export rather than `import type` — see Deviations.
- Checked:
  - `yarn nx run-many -t build lint test typecheck` passes for all five projects
    (`partners` and `customers` have no separate `typecheck` target; `next build`
    type-checks them).
  - Negative check: renaming the export to a type `shared` does not have
    (`MissingSharedType`) fails all four — `backend` and `admin` typecheck with TS2305,
    `partners` and `customers` `next build` with "has no exported member". Reverted.
  - `yarn nx graph`: exactly five nodes; `backend`, `partners`, `customers`, `admin` each
    depend on `shared`; `shared` depends on nothing.
  - No `../` import reaching `shared` anywhere under `code/`.
  - Prettier check on `code/` flags only the two `next-env.d.ts` files (Open issues).

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **No test code for this story's acceptance criteria.** CLAUDE.md requires every
  criterion to be covered by a test. The developer chose a manual pass during the test
  phase instead (planning, 2026-09-14), because the story creates no application code and
  the infrastructure testing pattern is still TBD. Steps 2–9 write no tests.
- **Outside the plan, at the developer's request (2026-09-14, during Step 1):** removed
  `docs/claude/`. `conventions.md` and `local-development.md` moved to `.claude/`;
  `skills.md` and `agents.md` deleted. Every link was updated — CLAUDE.md, `docs/README.md`,
  the implement, review and document skills, the three agent files, the architecture docs
  and ADRs, both stories, this plan, and stale entries in `.claude/settings.local.json`.
  Follow-up review, same day: rules repeated in CLAUDE.md and `conventions.md` were kept
  in CLAUDE.md only (developer's choice). `conventions.md` lost its tech stack table and
  the testing, commit, `shared`, backend layering, scoping and AI-coupling bullets; CLAUDE.md
  gained the full `shared`-is-types-only rule, "not Plug'n'Play" and the AI swap wording.
  Citations in `overview.md`, `infrastructure.md`, ADR-0009, `docs/README.md` and this
  story now point at CLAUDE.md. The Corepack `npm` line was reworded as the one exception
  to "never npm".
  Second follow-up, same day: the two files still had no clear boundary, so
  `.claude/conventions.md` was deleted and its remaining content (naming, comments,
  shared import rule, workspace toolchain) became the **Coding standards** section of
  CLAUDE.md. Its two pointer-only bullets (error handling, local run) were dropped. The
  agent files, the implement/review/document skills, `docs/README.md`, this story, this plan,
  and ADR-0006/ADR-0013 now refer to CLAUDE.md. File roles: CLAUDE.md = every project-wide
  rule; agent files = per-layer patterns; `.claude/local-development.md` = local run;
  ADRs = decisions and why.
- **Step 3 — TypeScript is 6.0, not the latest 7.0** (2026-09-15). Nx 23.2.1's
  `@nx/eslint` depends on `typescript ~6.0.3` and `typescript-eslint` supports only
  `<6.1.0`, so 6.0.3 is the newest version the toolchain accepts.
- **Step 3 — root `eslint.config.mjs` moved to Step 4.** Nx 23 does not create a root
  ESLint config in an empty workspace; its generator writes it when the first project
  with a lint target is created. Letting the generator write it in Step 4 keeps Nx's own
  default instead of a hand-written file.
- **Step 3 — `.prettierrc` is `{ "singleQuote": true }`.** That is Nx's generated default,
  not a decision made in planning.
- **Step 3 — `@nx/vitest` added.** Nx 23 moved Vitest into its own plugin (`@nx/vite`
  depends on it); declared directly so its generators resolve.
- **Step 4 — root `eslint.config.mjs` created here**, by the library generator, as noted
  under Step 3.
- **Step 4 — `importHelpers: false` in `code/shared/tsconfig.lib.json`.** The base config
  (Nx default) has `importHelpers: true`, which makes Nx's `@nx/dependency-checks` lint
  rule require `tslib` as a runtime dependency. `shared` emits no JavaScript, so helpers are
  never used; turning the option off for `shared` keeps a runtime dependency out of a
  types-only package.
- **Step 4 — `@eslint/js ^9.8.0` alongside `eslint ^10`.** That is the range the Nx 23.2.1
  generator writes. Lint runs cleanly with it.
- **Step 5 — `.vscode/launch.json` removed.** The Nest generator creates a VS Code debug
  configuration at the repo root. Editor setup is not part of the plan or the story, so it
  was deleted rather than committed.
- **Step 5 — `backend` answers at `/api`, not `/`.** Nest's generated `main.ts` sets a
  global prefix of `api`. Kept as the framework default; the acceptance criterion only asks
  that it answers on its port.
- **Step 6 — styling files deleted by hand.** With `--style=none`, Nx 23.2.1 still writes a
  ~600-line `global.css` (imported from `layout.tsx`) and an empty `page.module.none`.
  Both removed as the plan says for a generator that does not honour `none`. The welcome
  page renders unstyled; its generated comment pointing at a styles file is left as Nx
  wrote it.
- **Step 6 — `src/app/api/hello/route.ts` removed.** Nx adds a sample Route Handler. The
  story allows no routes, and whether Route Handlers are used at all is still TBD in
  `react-dev.md`, so it is not shipped.
- **Step 8 — ESLint is 9, not 10** (developer's decision, 2026-09-15). `admin`'s lint crashed
  on ESLint 10: `eslint-plugin-react-hooks` 5.0.0 calls the removed `context.getSourceCode`.
  First tried, at the developer's choice, staying on 10 with `eslint-plugin-react-hooks`
  7.1.1 — lint then crashed in `eslint-plugin-react` 7.37.5 (`getFilename` removed), which
  has no ESLint 10 release; `eslint-plugin-jsx-a11y` and `eslint-plugin-import` also stop at
  ESLint 9. Moved to `eslint ^9.39.5`, the version line Nx 23.2.1's generators target
  (`@eslint/js ^9`). Revisit when the React plugins support ESLint 10.
- **Step 9 — a type re-export, not `import type`.** The plan said
  `import type { SharedTypeCheck } from '@menu-labs/shared'`. An import nothing uses fails
  the type check (`TS6133`, from Nx's `noUnusedLocals: true` in the base config). The
  one-line `export type { SharedTypeCheck } from '@menu-labs/shared'` resolves the same
  module through the same workspace path, is checked the same way (proven by the negative
  check), and adds no runtime code or extra declaration.
- **After Step 9 — `next-env.d.ts` untracked** (outside the plan, developer's call,
  2026-09-15). Found in Step 8: Next regenerates `code/partners/next-env.d.ts` and
  `code/customers/next-env.d.ts` on every run, switching the import between
  `./.next/types/routes.d.ts` (build) and `./.next/dev/types/routes.d.ts` (dev) and writing
  double quotes the Prettier check flags, so every run left a diff. Fix: `next-env.d.ts`
  added to `.gitignore` and both copies removed from git with `git rm --cached`. The
  approved `.prettierignore` entry was **not** added: Prettier 3 already skips files listed
  in `.gitignore`, so a second entry would only duplicate it. Checked: a build recreates the
  file, `git status` stays clean after it, all five projects pass
  `build lint test typecheck`, and Prettier passes on `code/` and the root config.
- **Review (2026-09-15) — 10 findings: 0 critical, 1 high, 4 medium, 5 low.** No partner
  scoping, data access or secrets in scope. All seven acceptance criteria are implemented.
  - **Developer's decisions on two findings (not fixed, by choice):**
    - *[MEDIUM] Tests — no automated test covers an acceptance criterion; the generated
      Next render tests assert almost nothing.* Every criterion was confirmed manually;
      no tests are needed for this story (consistent with the manual-pass deviation above).
    - *[MEDIUM] Pattern not defined — generated starter code (Nest controller, service,
      module; React `nx-welcome.tsx`; Next pages) sits in categories whose patterns are
      TBD.* Out of scope for this story; the patterns are defined when real code replaces
      the starters.
  - **Fixed** — code changed after Steps 5, 6, 7, 8 and 4 were verified:
    - *[HIGH] Comments* (Steps 6, 7): removed "The corresponding styles are in the
      ./index.none file" from `partners` and `customers` `src/app/page.tsx` — that file
      never existed and the styles were removed.
    - *[MEDIUM] Styling* (Step 8): removed the ~420-line inline `<style>` block from
      `code/admin/src/app/nx-welcome.tsx`, so no styling ships, matching the Next apps.
    - *[MEDIUM] Lint* (Steps 6, 7): `partners` and `customers` had 0 Next, 0 hooks and 0
      accessibility rules. Developer chose to match `admin` plus Next's own rules: both
      `eslint.config.mjs` now use `nextEslintPluginNext.configs['core-web-vitals']` (all 22
      Next recommended rules, Core Web Vitals ones as errors) and `nx.configs['flat/react']`
      instead of `flat/react-typescript`. Result: 22 Next, 2 hooks, 32 React, 18
      accessibility rules, same React set as `admin`. Probed: an `<img>` triggers
      `@next/next/no-img-element`.
    - *[LOW] Comments* (Steps 6, 7, 8): removed the `/* oxlint-disable … */` directives from
      both Next `page.tsx` files and `nx-welcome.tsx` — the workspace does not use oxlint.
    - *[LOW] Dead config* (Steps 6, 7): deleted `code/partners/.swcrc` and
      `code/customers/.swcrc` — nothing reads them; build, lint and test pass without.
    - *[LOW] Naming* (Step 5): `getData` → `getWelcomeMessage` in `AppController`,
      `AppService` and both generated backend specs (CLAUDE.md bans `data` in names).
    - *[LOW] Config* (Step 4): `code/shared/tsconfig.lib.json` `types: ["node"]` → `[]`, so
      Node-only types cannot enter a package the browser apps consume.
    - *[LOW] Config* (Steps 6, 7): removed `vitest/globals`, `vitest/importMeta`, `vitest`
      from the Next apps' `tsconfig.json`; they stay in `tsconfig.spec.json`, so test globals
      no longer type-check in app code.
    - *[LOW] Ports* (Steps 6, 7): `start` and `serve-static` now pass `--port=4200`
      (`partners`) and `--port=4300` (`customers`), like `dev`; they defaulted to 3000,
      clashing with `backend`.
  - Checked after the fixes: `yarn nx run-many -t build lint test typecheck` passes for all
    five projects; Prettier passes on `code/`; `backend` still returns
    `{"message":"Hello API"}` on `http://localhost:3000/api`.
- **Test (2026-09-15) — two lint warnings fixed.** The full run on a fresh clone passed but
  printed two ESLint warnings:
  - `code/admin/src/app/nx-welcome.tsx` (Step 8) — `react/jsx-no-useless-fragment`. Caused by
    the review fix that removed the `<style>` block, which left a `<>…</>` around a single
    `<div>`. Fragment removed.
  - `code/backend/jest.config.cts` (Step 5) — "Unused eslint-disable directive" on the
    generated `/* eslint-disable */`. Removed.
  After the fix: `build lint typecheck test` for all five projects passes with no warnings.
- **Test result (2026-09-15).** No automated test maps to any acceptance criterion, by the
  developer's decision (see above); each was checked by command on a fresh clone and by
  the developer's manual pass:
  - AC1 — `yarn install --immutable` on Node 24 / Yarn 4.18.0: exit 0, one `yarn.lock`, no
    `package-lock.json` or `pnpm-lock.yaml`.
  - AC2 — `yarn nx show projects`: exactly `backend`, `partners`, `customers`, `admin`,
    `shared`.
  - AC3, AC6 — `yarn nx run-many -t build lint typecheck test`: all five pass, no warnings.
  - AC4 — all four apps type-check the `@menu-labs/shared` re-export; no `../` import
    reaches `shared`; the Step 9 negative check failed all four as expected.
  - AC5 — `code/shared/dist` holds `index.d.ts`, `index.d.ts.map`,
    `tsconfig.lib.tsbuildinfo`; no JavaScript file.
  - AC7 — all four dev servers up at once: `:3000/api`, `:4200`, `:4300`, `:4400` each
    HTTP 200 with the expected page. Confirmed by the developer by hand, with a clean
    `git status` afterwards.
  - Existing generated tests: 6 passing (backend 2, admin 2, partners 1, customers 1).
  All seven criteria ticked in `1-plan.md`.

## Open issues
_None open._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
