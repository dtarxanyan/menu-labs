---
name: review
description: Deep correctness, security, partner-scoping and pattern-compliance review of a story's code. Use after implementation is verified and before tests are written.
---

# Review Skill

**Invoke:** `/review ML-NNNN`  
**Output:** findings reported and fixed, 2-report.md updated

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

If the story has a `parent_spec`, read `docs/specs/SPEC-NNNN-*.md` for full requirements
context. Also open the story's **References** section and read whatever its
`Architecture:` line points at.

### Step 2 — Read the standards
Before reviewing, read:
- `.claude/agents/nest-dev.md` — backend patterns
- `.claude/agents/react-dev.md` — frontend patterns
- `.claude/agents/devops.md` — Terraform and CI/CD patterns, if the story touches them
- `CLAUDE.md` — Coding standards and the commit rule
- `docs/product/glossary.md` — the domain words names must match
- Any decision record in `docs/architecture/adr/` that this story's code touches —
  code that contradicts an accepted decision is a finding, not a style choice
- `docs/architecture/data-model.md` and `api-contracts.md` — the entity, field, and
  endpoint shapes the code is supposed to match
- `docs/architecture/infrastructure.md` — for any step that touches `/infra/` or CI/CD
- `docs/architecture/modules/` and `.claude/templates/module-template.md` — the
  description of every backend module the story touches, and the rules it must keep to

### Step 3 — Review checklist

Run through each category. Report every finding, not just the first.

#### Correctness
- [ ] Does the code do what the **story** requires? Check the story's acceptance criteria, not the full spec (other stories may be unimplemented yet — that is not a bug).
- [ ] Are all of this story's acceptance criteria actually implemented?
- [ ] Are edge cases from Section 11 of the parent spec handled (those relevant to this story)? _(skip if no parent spec)_
- [ ] Are there off-by-one errors, null handling gaps, or incorrect conditionals?

#### Security
- [ ] Is all data access scoped by partner? (any missing `where partner_id =` is a critical bug)
- [ ] Are user inputs validated before use?
- [ ] Are authorization checks in place (role + partner) before any mutation?
- [ ] No secrets, credentials, or environment values hardcoded?

#### Docs written with the code
Docs that describe code are written in the same step as the code. A gap here is a
finding like any other — MEDIUM, or HIGH when the doc now says something false.
- [ ] **Modules** — does every backend module the story adds have `docs/architecture/modules/<name>/README.md`, and a row in `docs/architecture/modules/README.md`? Does every module it changes still match its description — tables, what it provides, what it depends on, its rules?
- [ ] **Module descriptions keep to the template** — the rules at the top of `.claude/templates/module-template.md`: five sections, no retold code, no decision without a source, fits on one screen?
- [ ] **Tables** — is every table the story adds or changes in `docs/architecture/data-model.md`, with its class, and does the migration match it — columns, unique rules, policy, grants?
- [ ] **Endpoints** — is every endpoint the story adds or changes in `docs/architecture/api-contracts.md`, matching the controller?
- [ ] **Running it locally** — is every new setting, command, service or port in `.claude/local-development.md`?
- [ ] **Patterns** — is every pattern the code follows written in `nest-dev.md`, `react-dev.md` or `devops.md`, and does the code follow what is written there?
- [ ] **Every doc the story changed** — do its links resolve, and does any line now contradict the code?
- [ ] **Roadmap** — is the story linked from its item in `docs/product/roadmap.md`?

#### Naming & Conventions
- [ ] `camelCase` for variables, functions, methods, properties — `PascalCase` only where the language forces it (classes, types, React components)?
- [ ] Is every name descriptive? Flag `data`, `info`, `temp`, `res`, `val`, `obj`, abbreviations, and single letters outside a loop index
- [ ] Names match the patterns in `nest-dev` / `react-dev` / `devops`?
- [ ] Names are unambiguous and match the domain language in `docs/product/glossary.md`?
- [ ] No abbreviations that would confuse a new reader?

#### Comments
- [ ] Does every comment explain **why**, not restate what the code already says?
- [ ] Is any comment wrong or out of date with the code beside it? That is worse than no comment — treat it as a HIGH finding, not a style note
- [ ] Is anything non-obvious left unexplained — a business rule, a trade-off, a workaround, an edge case that looks like a bug?
- [ ] Any commented-out code left behind?
- [ ] Any name that only makes sense because a comment explains it? The name is the fix, not the comment

#### Code quality
- [ ] Is any logic duplicated that should be extracted?
- [ ] Are there any dead code paths or unused variables?
- [ ] Is error handling complete for all failure modes?
- [ ] Are there any performance red flags (N+1 queries, re-renders on every keystroke)?

#### Tests
`implement` writes the tests alongside the code, so they exist by now. Review them like
any other code.

- [ ] Does every acceptance criterion this story claims have a test that actually asserts something?
- [ ] Do the tests fail for the right reason — or would they pass against broken code?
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
(missing step, wrong scope, bad design), do not rework it here. Write the finding under
**Open issues** in `2-report.md`, then report back:

> "This is not a code problem — the plan is wrong: <what>."

Keep review to code-level fixes. Stop there — re-planning is the developer's call, not yours and not `flow`'s.

### Step 6 — Write your notes and report back
Once all agreed findings are resolved (or if there were none):
1. If any code changed during review, note it under **Deviations** in `2-report.md` —
   which step it touched and what changed. Those steps were verified before your edits,
   so the change has to be on record.
2. Report back:
   > "Review done — <N> findings, <what was fixed>."

Stop there. Do not mark the phase and do not say what runs next — `flow` decides that.

## Rules
- **NON-NEGOTIABLE: No pattern = finding.** If code exists for a category that has no defined pattern in `nest-dev.md`, `react-dev.md`, or `devops.md`, flag it as a MEDIUM finding: "Pattern not defined — developer must define it before this code can be accepted."
- Report everything found — do not filter findings to avoid being critical
- CRITICAL findings (partner scoping gaps, auth bypass) must be fixed before the story can be archived
- Do not suggest stylistic changes that contradict the defined patterns
- Never touch the **Workflow phase** table — it belongs to `flow`. Your part of
  `2-report.md` is **Deviations** and **Open issues**
