---
name: test
invoke: "[test] ML-NNNN"
---

# Test Skill

## Purpose
Identify what needs to be tested, write the tests, and guide the user through
running and verifying them. Tests must map to the story's acceptance criteria.

## Process

### Step 1 — Read the context
Open `docs/stories/ML-NNNN-*/`:
- `0-story.md` — acceptance criteria (source of truth for what to test)
- `1-plan.md` — ACs with checkboxes to mark off when passing
- Parent spec (`parent_spec` field) if present — for edge cases and data shape

Extract all acceptance criteria from `0-story.md`. These drive what gets tested.

### Step 2 — Identify test scope
For each acceptance criterion, decide the test type:
- **Unit** — isolated logic (calculation, transformation, validation rule)
- **Feature / Integration** — an API endpoint called with real DB (NestJS e2e test)
- **Component** — a React component renders and behaves correctly
- **E2E** — a full user flow from UI to API to DB

List the tests needed before writing any code.
Present the list to the user and confirm scope.

### Step 3 — Write the tests
Follow the pattern defined in:
- `docs/claude/agents/nest-dev.md` → Testing section (for backend)
- `docs/claude/agents/react-dev.md` → Testing section (for frontend)

If the testing pattern is TBD, ask the user before writing.

Each test must:
- Reference the AC it covers in a comment: `// AC1`
- Have a descriptive name that reads like a sentence
- Cover the happy path AND at least one failure/edge case per AC

### Step 4 — Show run command
After writing tests, show the exact command(s) to run them:
```
# Example:
npm run test:e2e -- menu-item
npx vitest run src/features/menu/MenuFilter.test.tsx
```

### Step 5 — Ask user to run and report
> "Please run the command above and paste the output here.
> I'll review the results and fix any failures."

### Step 6 — Review results
- Any failing → diagnose first, then:
  - If it is a **code bug**, fix it and repeat from Step 4.
  - If the failure reveals the **plan or story is wrong** (missing step, wrong AC, bad design), **stop patching**. In `2-report.md`: mark `Test → 🚫` and add "Blocked on: needs plan/story revision — <what>" to Open issues. Then hand back: "This needs a plan/story change — run `[plan] ML-NNNN`" (or `[story]`). Do not keep patching code against a bad target. (`[plan]` will reset the phases when it re-plans.)
  - If the same test still fails after a fix, do not loop indefinitely — after a second failed attempt, stop and flag it as a blocker for the developer.
- All passing → check off all ACs in `1-plan.md` (the `## Acceptance criteria` section), then:
  1. If any implementation code changed while fixing failures, note it in `2-report.md` under "Deviations" (the steps were verified before these edits)
  2. Mark `Test → ✅`, `Document → ⏳` in the **Workflow phase** table in `2-report.md`
  3. Update `last_updated` in `2-report.md`
  4. Hand off:
     > "All tests passing. Run `[document] ML-NNNN` to update docs and close the story."

## Rules
- **NON-NEGOTIABLE: No pattern = no test code.** Check the Testing pattern in `nest-dev.md` or `react-dev.md` before writing a single test. If it is TBD, stop and ask the developer to define the testing pattern first.
- Every AC must have at least one test — no untested acceptance criteria
- Tests must use the same tenant scoping the real app uses
