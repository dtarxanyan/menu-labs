# Skills

Reusable Claude skill definitions. Invoke with `[skill-name] <input>`.

> **Skills vs. agents.** Everything with brackets uses the same `[name]` syntax,
> but `[spec] [story] [plan] [implement] [review] [test] [document] [design]` are
> **skills** (they drive the workflow) while `[architect] [nest-dev] [react-dev]
> [devops]` are **agents** (roles + pattern references the skills draw on). See
> [`../agents/README.md`](../agents/README.md#agents-vs-skills).

## Entry point by task type

Claude should detect the correct entry point from context. Do not force the full pipeline when it isn't needed.

| Task type | Entry point | Skip |
|-----------|------------|------|
| New feature | `[spec]` (skill) | nothing |
| Bug / hotfix | `[story]` (skill) | spec |
| Refactor | `[story]` (skill) | spec |
| Architecture / design | `[design]` (skill) | spec, story (may create them after) |
| Docs update | `[document]` (skill) | everything else |

## Architecture track (precedes the story pipeline)

| Skill | Invoke | Output |
|-------|--------|--------|
| [design](design.md) | `[design] <what to design or decide>` | Updated `docs/architecture/*.md` + ADR(s); may then hand off to `[spec]`/`[story]` |

`[design]` is the guided procedure for architecture work; it adopts the rules in
[`../agents/architect.md`](../agents/architect.md).

## Core workflow (all paths after story creation)

| Step | Skill | Invoke | Output |
|------|-------|--------|--------|
| — | [spec](spec.md) | `[spec] <what to build>` | `docs/specs/SPEC-NNNN-title.md` |
| 1 | [story](story.md) | `[story] SPEC-NNNN` or `[story] <description>` | `docs/stories/ML-NNNN-title/0-story.md` |
| 2 | [plan](plan.md) | `[plan] ML-NNNN` | `1-plan.md` + `2-report.md` inside story folder |
| 3 | [implement](implement.md) | `[implement] ML-NNNN` | Code + updated report (resumable) |
| 4 | [review](review.md) | `[review] ML-NNNN` | Findings fixed, report updated |
| 5 | [test](test.md) | `[test] ML-NNNN` | Tests written and passing, ACs checked off in `1-plan.md` |
| 6 | [document](document.md) | `[document] ML-NNNN` | Docs updated + story archived to `done/` |

## Quality skills (use anytime)

| Skill | Invoke | Purpose |
|-------|--------|---------|
| [review](review.md) | `[review] ML-NNNN` | Deep code review — bugs, security, conventions |
| [document](document.md) | `[document] <'all'/SPEC-NNNN/ML-NNNN/file>` | Audit and update stale docs |
