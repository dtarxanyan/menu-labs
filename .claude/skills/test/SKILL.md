---
name: test
description: Verify a story actually works - map every acceptance criterion to a real test, run the suite, walk the developer through a manual pass on the running app, and report what breaks. Does not write tests; that happens during implement.
---

# Test Skill

**Invoke:** `/test ML-NNNN`  
**Output:** suite run, acceptance criteria confirmed and checked off in `1-plan.md`

## Purpose
The verification pass. The tests already exist — `implement` wrote them alongside the
code, step by step. This skill proves they are enough: that every acceptance criterion
is genuinely covered, that the suite is green, and that the feature behaves in the real
running app, not just in assertions.

**You do not write tests here.** If a criterion turns out to have no test, that is a
gap in the implementation, not work for this phase — report it (Step 2).

## Process

### Step 1 — Read the context
Open `docs/stories/ML-NNNN-*/`:
- `0-story.md` — the acceptance criteria. These are what "works" means for this story
- `1-plan.md` — the steps, and which criterion each one claimed to satisfy
- `2-report.md` — which steps are implemented and verified

If the story has a `parent_spec`, read its edge cases — they are the likely holes.

### Step 2 — Map every acceptance criterion to a real test
For each criterion, find the test that covers it. The tests carry the criterion in a
comment (`// AC1`), so start there, but read the test body — a test that names a
criterion and asserts nothing does not count as covered.

Present the map:

```
AC1  ingredient cost is recalculated when a unit price changes
     ✓ covered — backend/test/ingredient-cost.e2e-spec.ts:42
AC2  a cook only sees orders for their own position
     ✗ NO TEST
```

**If anything is uncovered, stop.** Do not write the missing test and do not carry on
to the suite. Write the gap under **Open issues** in `2-report.md` and report back:

> "AC2 has no test. That is an implementation gap — the step that claimed it did not
> cover it."

Stop there. The developer decides where that goes back to.

### Step 3 — Run the suite
Run the tests yourself and show the real output. Run the whole suite for the areas this
story touched, not only the new tests — a story that breaks an old test is not done.

If you cannot run them (no runner set up, missing service, missing credentials), say so
plainly, show the exact command the developer should run, and ask for the output.

### Step 4 — Manual pass on the running app
Automated tests do not catch how it feels, and this product's main interface is voice
and text — much of it can only be judged by a human using it.

Write a short checklist of what to exercise by hand: the path through the UI, what to
say or type, what should come back, and what to watch for. Keep it to what this story
changed. Then ask the developer to walk it and tell you what happened.

Cover, where the story touches them:
- the happy path a real user would take
- the same flow as a different role, and as a guest
- one wrong input, and one empty state
- what the other partner sees — nothing, ever

### Step 5 — Handle the results
- **A test fails** → diagnose first, then:
  - A **code bug** → fix it, note what changed under **Deviations**, run again
  - The **plan or story is wrong** (missing step, wrong criterion, bad design) → **stop
    patching**. Write what is wrong under **Open issues** and report back: "This is not
    a code problem — the plan is wrong: \<what\>." Never keep patching code against a
    bad target. Re-planning is the developer's call, not yours and not `flow`'s
  - **The same test fails after a fix** → do not loop. After a second failed attempt,
    stop, write it under **Open issues**, and report it back as a blocker
- **The manual pass finds something** → treat it exactly like a failing test

- **Everything green** → check off all acceptance criteria in `1-plan.md` (the
  `## Acceptance criteria` section), note any code you changed under **Deviations**, and
  report back:
  > "All tests passing — \<N\> tests, every acceptance criterion covered, manual pass clean."

  Stop there. Do not mark the phase and do not say what runs next — `flow` decides that.

## Rules
- **NON-NEGOTIABLE: never write a test here.** Tests are written during `implement`,
  next to the code they cover. A missing test is a gap to report, not a gap to fill —
  filling it here would hide that a step was marked done without being covered.
- **NON-NEGOTIABLE: never weaken a test to make it pass.** Deleting an assertion,
  loosening a matcher, or skipping a case turns a red suite green and proves nothing.
  If a test is genuinely wrong, that is a finding to report, not an edit to make.
- Every acceptance criterion must have at least one real test — no exceptions, and a
  test that asserts nothing does not count
- Tests must use the same partner scoping the real app uses
- Never touch the **Workflow phase** table — it belongs to `flow`. Your part of
  `2-report.md` is **Deviations** and **Open issues**; in `1-plan.md` it is the
  acceptance-criteria ticks
- Never mark a criterion passing on a suite you did not actually see run
- For Terraform and CI/CD, "run the suite" means the read-only checks — `terraform
  validate`, `terraform plan`, and the pipeline green on a branch. Never `apply` to
  prove something works
