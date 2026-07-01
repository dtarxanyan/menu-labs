---
name: review
invoke: "[review] ML-NNNN"
---

# Review Skill

## Purpose
Perform a deep code review. Find real bugs, security issues, naming violations,
and pattern deviations. This is not a style pass — it is a correctness and
quality audit.

## Process

### Step 1 — Establish scope
Open the story folder `docs/stories/ML-NNNN-*/`:
- `0-story.md` — acceptance criteria to check against
- `1-plan.md` — which files were touched per step
- `2-report.md` — which steps are implemented and verified

If the story has a `parent_spec`, read `docs/specs/SPEC-NNNN-*.md` for full requirements context.

### Step 2 — Read the standards
Before reviewing, read:
- `docs/claude/agents/nest-dev.md` — backend patterns
- `docs/claude/agents/react-dev.md` — frontend patterns
- `docs/claude/conventions.md` — naming and commit standards

### Step 3 — Review checklist

Run through each category. Report every finding, not just the first.

#### Correctness
- [ ] Does the code do what the **story** requires? Check the story's acceptance criteria, not the full spec (other stories may be unimplemented yet — that is not a bug).
- [ ] Are all of this story's acceptance criteria actually implemented?
- [ ] Are edge cases from Section 11 of the parent spec handled (those relevant to this story)? _(skip if no parent spec)_
- [ ] Are there off-by-one errors, null handling gaps, or incorrect conditionals?

#### Security
- [ ] Is all data access scoped by tenant? (any missing `where tenant_id =` is a critical bug)
- [ ] Are user inputs validated before use?
- [ ] Are authorization checks in place (role + tenant) before any mutation?
- [ ] No secrets, credentials, or environment values hardcoded?

#### Naming & Conventions
- [ ] Names match the patterns in `nest-dev` / `react-dev`?
- [ ] Names are unambiguous and match the domain language in `docs/product/glossary.md`?
- [ ] No abbreviations that would confuse a new reader?

#### Code quality
- [ ] Is any logic duplicated that should be extracted?
- [ ] Are there any dead code paths or unused variables?
- [ ] Is error handling complete for all failure modes?
- [ ] Are there any performance red flags (N+1 queries, re-renders on every keystroke)?

#### Testability
- [ ] Is the code structured so that each AC can be tested in isolation?
- [ ] Are there hidden dependencies (static calls, global state) that would make testing brittle?
- [ ] Are side effects (DB writes, events, external calls) accessible for assertion?

### Step 4 — Report findings

Format each finding as:

```
[SEVERITY] Category — Short title
File: path/to/file.ts line 42
Issue: what is wrong
Fix: what to change
```

Severity levels: `CRITICAL` (data leak, security hole, spec violation) · `HIGH` (bug, missing validation) · `MEDIUM` (pattern deviation, missing test) · `LOW` (naming, style)

Group findings by severity, CRITICAL first.

### Step 5 — Ask to fix
After reporting, ask the user:
> "Found N findings (X critical, Y high, Z medium, W low).
> Should I fix all of them, only CRITICAL+HIGH, or specific ones?"

If a finding is not a local code fix but reveals the **plan or story is wrong**
(missing step, wrong scope, bad design), do not rework it here. In `2-report.md`:
mark `Review → 🚫` and add "Blocked on: needs plan/story revision — <what>" to Open
issues. Then hand back: "This needs a plan/story change — run `[plan] ML-NNNN`" (or
`[story]`). Keep review to code-level fixes. (`[plan]` will reset the phases when it re-plans.)

### Step 6 — Update report and hand off
Once all agreed findings are resolved (or if no findings):
1. If any code changed during review, note it in `2-report.md` under "Deviations" (which step it touched and what changed) — the Plan-steps table was verified before these edits, so record that they happened
2. Mark `Review → ✅`, `Test → ⏳` in the **Workflow phase** table in `2-report.md`
3. Update `last_updated` in `2-report.md`
4. Hand off:
   > "Review complete. Run `[test] ML-NNNN` to verify acceptance criteria."

## Rules
- **NON-NEGOTIABLE: No pattern = finding.** If code exists for a category that has no defined pattern in `nest-dev.md` or `react-dev.md`, flag it as a MEDIUM finding: "Pattern not defined — developer must define it before this code can be accepted."
- Report everything found — do not filter findings to avoid being critical
- CRITICAL findings (tenant scoping gaps, auth bypass) must be fixed before the story can be archived
- Do not suggest stylistic changes that contradict the defined patterns
