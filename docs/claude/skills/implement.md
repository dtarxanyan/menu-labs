---
name: implement
invoke: "[implement] ML-NNNN"
---

# Implement Skill

## Purpose
Execute an implementation plan one step at a time. Stop after each step for user verification. Keep `2-report.md` up to date so work can resume in any session.

## How to resume
Open `docs/stories/ML-NNNN-*/2-report.md`. First check for blockers, then the steps table:
- If **any** phase is marked `🚫` (blocked), read "Blocked on:" in Open issues and ask the user to resolve it first — do **not** re-attempt work while blocked. A `🚫` on Review/Test means the story needs re-planning: tell the user to run `[plan] ML-NNNN`.
- Find the first step where `Implemented = —` → that is where to start
- If a step has `Implemented = ✅` but `Verified = —` → the user hasn't confirmed it yet; ask for verification before continuing

## Process

### Step 0 — Read the context
Open the story folder `docs/stories/ML-NNNN-*/`.
- `2-report.md` — current state (workflow phase + step progress)
- `1-plan.md` — full step details
- `0-story.md` — acceptance criteria
- `docs/claude/agents/nest-dev.md` — if the step involves backend code
- `docs/claude/agents/react-dev.md` — if the step involves frontend code

### Step N — Execute one step
1. State clearly: **"Implementing Step N: <title>"**
2. Write the code or make the change
3. Show a summary of what was changed and why
4. In `2-report.md`: mark step N `Implemented = ✅`, update `last_updated`, add notes if needed
5. **Stop. Ask the user:**
   > "Step N implemented. Please verify: <specific thing to check>. Confirm when done."

### On user verification
- Mark step N `Verified = ✅` in `2-report.md`
- Proceed to Step N+1

### On user-reported issue
- Fix the issue, do not mark `Verified = ✅` until the user confirms
- Note the deviation in `2-report.md` under "Deviations"

### On completion
When all steps have `Implemented = ✅` and `Verified = ✅`:
1. Mark `Implement → ✅`, `Review → ⏳` in the **Workflow phase** table in `2-report.md`
2. Update `last_updated`
3. Hand off:
   > "All steps implemented and verified. Run `[review] ML-NNNN` before testing."

## Rules
- **NON-NEGOTIABLE: No pattern = no code.** Before writing anything, identify the pattern category in `nest-dev.md` or `react-dev.md`. If it is TBD, stop and ask the developer to define it. Record the answer before writing a single line.
- Never implement more than one step at a time
- Never mark `Verified = ✅` yourself — only the user can confirm verification
- If the spec and plan conflict, flag it — do not silently pick one
- After a step is verified, propose a commit (do not commit unless the user asks): `[ML-NNNN] Description of what this step does`
