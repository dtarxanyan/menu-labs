# Plan: ML-0012 Secrets out of git

## Acceptance criteria

- [x] AC1 — GIVEN the repository, WHEN `git ls-files` is run, THEN no `.env` file is tracked, and `code/backend/.env.example` and `code/partners/.env.example` are
- [x] AC2 — GIVEN a fresh clone, WHEN each `.env.example` is copied to `.env` and the apps are started as `local-development.md` says, THEN they run as before
- [x] AC3 — GIVEN a `.env` missing a required setting, WHEN the app starts, THEN it stops with "Missing required settings" naming it
- [x] AC4 — GIVEN a new `.env` in any app folder, WHEN `git status` is run, THEN it is not offered for commit

## Design (LLD)

- **Files:** `code/backend/.env` → `code/backend/.env.example`, `code/partners/.env` →
  `code/partners/.env.example`, both by `git mv`, values unchanged — today they hold no
  secret. Each developer's own `.env` is a copy of its example.
- **`.gitignore`:** every `.env` and `.env.*` ignored, with one exception, `.env.example`.
  The two `!code/…/.env` lines go.
- **What reads which file:**
  - the API (`localSettingsFiles`), Prisma (`prisma.config.ts`), Compose (`env_file`) and
    Next — the developer's `.env`, as today; nothing in them changes;
  - **the backend's integration tests** (`tests/support/test-database.ts`) — today
    `code/backend/.env`; this plan moves them to **`.env.example`**, so the tests run the
    same on every machine and in CI, without anyone's own `.env` or secrets (see
    Decision below).
- **Docs:** `.claude/local-development.md` — a fresh clone copies the examples; the two
  "committed `.env`" sections become `.env.example`. `.claude/agents/react-dev.md`
  (Settings in the Next apps) and `.claude/agents/devops.md` (Container Images: "the
  app's committed `.env`") say the same. `.dockerignore` keeps its rule: `next build`
  still copies a developer's `.env` into standalone.

### Decision for the developer
The tests read `.env.example`, not `.env`. A secret setting added later — the Cloudflare
token — stays empty there, so the tests must never need it: ML-0017's fake driver already
plans for that.

## Steps

### Step 1 — Move the files and ignore `.env`
- Scope: config
- What: `git mv` both `.env` files to `.env.example`; `.gitignore` ignores every `.env`
  and `.env.*` except `.env.example`. The developer then runs, once:
  `cp code/backend/.env.example code/backend/.env` and
  `cp code/partners/.env.example code/partners/.env`.
- Verify: `git ls-files | grep env` lists only the two examples; a new `code/admin/.env`
  is not in `git status`; the API and `partners` start with `yarn nx serve backend` and
  `yarn nx dev partners`; removing a line from `code/backend/.env` stops the API with
  "Missing required settings" naming it.
- AC: AC1, AC2, AC3, AC4

### Step 2 — The backend's tests read `.env.example`
- Scope: backend (tests)
- What: `startTestDatabase` parses `code/backend/.env.example`; its comments and error
  message name that file.
- Verify: the backend suite passes; it still passes with `code/backend/.env` renamed away.
- AC: AC2

### Step 3 — Docs
- Scope: docs
- What: `.claude/local-development.md` (fresh clone, both configuration sections, the
  "every other `.env` is ignored" line), `react-dev.md` (Settings in the Next apps),
  `devops.md` (Container Images), the comment in `compose.yaml` and the one in
  `.gitignore`.
- Verify: no doc or comment still says a `.env` is committed; following
  `local-development.md` from a fresh clone starts the apps.
- AC: AC2
