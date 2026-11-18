---
name: flow
description: Drive a story through the workflow. Reads 2-report.md, works out which phase the story is on, runs the skill for that phase, records the result, and decides what comes next. Use to start or continue work on any story instead of running the phase skills by hand.
---

# Flow Skill

**Invoke:** `/flow ML-NNNN`  
**Output:** the story moved forward one phase, `2-report.md` updated

## Purpose
The controller for the story workflow. It is the **only** thing that owns the
**Workflow phase** table, decides what runs next, and archives a finished story.

The phase skills (`plan`, `implement`, `review`, `test`, `document`) do the work and
write their own notes into the report — step notes, deviations, findings, what broke.
They do not decide what comes after them, and they do not touch the phase table.

**Who writes what in `2-report.md`:**

| Section | Owner |
|---|---|
| Frontmatter, `last_updated` | `flow` |
| **Workflow phase** table | `flow` — nobody else |
| **Plan steps** — the rows | `flow` builds them; `implement` ticks them |
| **Step notes** | `implement` |
| **Deviations** | whichever skill deviated |
| **Open issues** | whichever skill found the issue; `flow` writes the `Blocked on:` line |

## Process

### Step 1 — Find the story
Look for `docs/stories/ML-NNNN-*/`.

- **No folder, and none in `docs/stories/done/`** → stop. Tell the developer the story
  does not exist and that `/story` creates it.
- **Folder is in `docs/stories/done/`** → stop. The story is already finished and
  archived. Do not reopen it.

### Step 2 — Read the state
Open `2-report.md` in the story folder and read the **Workflow phase** table.

If there is no `2-report.md`, the story has never been planned.

### Step 3 — Route

Check these in order. The first one that matches wins.

| State in `2-report.md` | What to run |
|---|---|
| No `2-report.md` | `plan`, then create the report (Step 4) |
| Any phase marked `🚫` | **stop** — see Step 6 |
| `Implement ⏳` | `implement` |
| `Review ⏳` | `review` |
| `Test ⏳` | `test` |
| `Document ⏳` | `document`, scoped to this story, then archive (Step 7) |
| All four `✅` | archive (Step 7) — the story is finished but was never moved |

Whenever a step is named — in any message to the developer, in any phase — name it with
the total from the **Plan steps** table: "Step 2 of 5", never "Step 2" alone (developer's
request, 2026-11-18).

Say which phase you are on and why before you start:

> "This story is on Review. Running the review skill now."

Then open that skill's `SKILL.md` in `.claude/skills/<name>/` and follow it exactly.
Do not improvise the phase work — the skill file is the procedure.

### Step 4 — Create or update the report

**The plan is approved before anything else happens.** When `plan` finishes, show the
developer `1-plan.md` and wait. Do not create the report, do not start `implement`,
do not treat silence as a yes. They read the steps and either approve them or send them
back for changes — the plan is theirs to sign off, and everything downstream is built
against it.

Once approved:

`2-report.md` belongs to this skill. `plan` writes `1-plan.md` and nothing else.

**After a first plan** — copy `.claude/templates/report-template.md` to
`docs/stories/ML-NNNN-*/2-report.md`, fill in the frontmatter and title, and build the
**Plan steps** rows from the steps in `1-plan.md` (one row and one notes heading per
step). Leave `Implement ⏳` and the rest `—`.

**After a re-plan** — never recreate the file, it holds the history. Instead:
- Update the **Plan steps** table for added, removed, or changed steps, keeping the
  notes of finished steps as history
- Reset the phases the re-plan invalidated: `Implement → ⏳`, and `Review` / `Test` /
  `Document` back to `—`
- Clear the `🚫` and add a line under **Deviations** saying what changed and why
- Update `last_updated`

### Step 5 — Record the result
When the phase skill finishes, **you** write the outcome into `2-report.md`:

1. Mark the finished phase `✅` and the next one `⏳`
2. Update `last_updated`
3. Check the skill wrote its own notes. If it changed code or deviated from the plan
   and left nothing under **Deviations**, ask it to record that before you move on —
   do not write the note for it

Then stop and report:

> "Review is done — 2 findings fixed. Test is next. Run it?"

Wait for the developer. Do not roll straight into the next phase.

### Step 6 — Blocked
A phase is blocked when a skill reports it cannot finish, or when a phase is already
marked `🚫`.

There are two kinds:

**The plan or the story is wrong** (review or test found the target itself is bad —
a missing step, a wrong acceptance criterion, a bad design):
1. Mark that phase `🚫`
2. Under **Open issues**, write `Blocked on: needs plan/story revision — <what>`
3. Tell the developer what is wrong and stop. **Re-planning is their call — never
   yours.** If they decide the plan should change, they run `/plan ML-NNNN` themselves;
   `/flow` picks the story up again afterwards. They may equally decide the plan is fine
   and something else is wrong

**Waiting on a human decision** (an undefined pattern, an unanswered question, an
unaccepted decision record):
1. Mark that phase `🚫`
2. Under **Open issues**, write `Blocked on: <exactly what is needed, and from whom>`
3. Say where it gets resolved, so the developer is not left guessing:

   | What is blocking | Where it is closed |
   |---|---|
   | A pattern is TBD | Answer it, and the answering skill records it in the agent file |
   | A system-level question — architecture, hosting, a cross-cutting choice | `/architecture`, which updates the architecture docs and writes an ADR |
   | A requirement is unclear or missing | `/spec`, on the parent spec |
   | The story's scope is wrong | `/story` |
| The plan itself is wrong | `/plan`, if the developer decides to re-plan — never started by you |
   | A decision record is still `proposed` | The developer accepts it — nobody else may |

4. Stop. Do not attempt the work anyway, and do not guess the answer

Most open questions should be closed **before** a story enters the pipeline — a
system-level question blocks many stories at once, not just this one. This route is for
the ones that only surface mid-build.

Never clear a `🚫` because the work looks doable now. Only the developer's answer,
or a re-plan, clears it.

### Step 7 — Archive
Only when `Document` is the current phase and its audit is finished.

**First check it is archivable.** Read **Open issues** in `2-report.md`. If `document`
left anything open — a mismatch the developer said should be fixed in the code, a spec
change they asked for — the story is **not** finished. Do not archive. Mark `Document`
`🚫`, say what is unresolved, and let the developer decide where it goes (Step 6).

When nothing is open:

1. Mark `Document → ✅` and update `last_updated`
2. Move the whole folder from `docs/stories/ML-NNNN-*/` to `docs/stories/done/ML-NNNN-*/`
3. Report:
   > "<Story title> is finished. Every step verified, every acceptance criterion
   > passing, docs up to date. Archived."
4. **If this was the last story of its spec** — check whether any story in
   `docs/stories/` still names this `parent_spec`. If none is left, the feature is
   complete. Say so and offer the wider pass:
   > "That was the last story of <spec title>. The feature is complete. Want a full
   > docs audit across it — `/document SPEC-NNNN`?"

   Offer it, do not run it. A story with no parent spec skips this entirely.

Do **not** touch the parent spec's `status`. On a spec, `done` means "ready to be
built", not "finished", and only the developer sets it.

## Rules
- **NON-NEGOTIABLE: the phase table has one owner.** Only this skill writes the
  **Workflow phase** table. A phase skill that tries to set its own phase is a bug —
  report it instead of following it.
- **NON-NEGOTIABLE: never assume the phase.** If the report is missing, contradicts
  itself, or does not match what is on disk, stop and ask the developer. Do not guess
  which phase the story is really on.
- Never skip a phase, and never run two in one go without being asked.
- Never mark `Verified = ✅` on a step — only the developer confirms a step.
- You build the **Plan steps** table and its rows (Step 4). Ticking a row
  `Implemented` belongs to `implement` — never tick one yourself.
- Notes belong to the skill that did the work. Do not write step notes, findings, or
  deviations on a skill's behalf — only check that they are there.
- One story at a time. If asked to drive several, do them one after another and stop
  between each.
