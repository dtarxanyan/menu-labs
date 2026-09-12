# Skills

The workflow skills Claude Code loads from [`/.claude/skills/`](../../.claude/skills/).
Each skill is a folder containing `SKILL.md`; invoke it with a slash: `/plan ML-0001`.

> **Skills vs. agents.** `/spec` `/story` `/plan` `/implement` `/review` `/test`
> `/document` `/architecture` are **skills** — they drive the workflow. `architect`,
> `nest-dev`, `react-dev`, `devops` are **agents** — role definitions and pattern
> references the skills draw on. See [`agents.md`](agents.md#agents-vs-skills).

> **Note on `/architecture`.** This skill was formerly invoked as `[design]`. It was
> renamed because Claude Code ships a built-in `/design` skill for visual design
> canvases — two different things that would otherwise collide on the same name.

## Entry point by task type

Claude should detect the correct entry point from context. Do not force the full pipeline when it isn't needed.

| Task type | Entry point | Skip |
|-----------|------------|------|
| New feature | `/spec` | nothing |
| Bug / hotfix | `/story` | spec |
| Refactor | `/story` | spec |
| Architecture / design | `/architecture` | spec, story (may create them after) |
| Infrastructure / CI-CD | `/story` | spec |
| Docs update | `/document` | everything else |

## Architecture track (precedes the story pipeline)

| Skill | Invoke | Output |
|-------|--------|--------|
| [architecture](../../.claude/skills/architecture/SKILL.md) | `/architecture <what to design or decide>` | Updated `docs/architecture/*.md` + ADR(s); may then hand off to `/spec` or `/story` |

`/architecture` is the guided procedure for architecture work; it adopts the rules in
[`.claude/agents/architect.md`](../../.claude/agents/architect.md).

## The controller

| Skill | Invoke | Output |
|-------|--------|--------|
| [flow](../../.claude/skills/flow/SKILL.md) | `/flow ML-NNNN` | The story moved forward one phase, `2-report.md` updated |

`/flow` drives a story through the pipeline. It reads `2-report.md`, works out which
phase the story is on, runs that phase's skill, records the result, and stops to ask
before moving on. It is the only thing that writes the **Workflow phase** table,
creates the report, and archives a finished story.

Run the phase skills below by hand only when you want one phase on its own.

Infrastructure and CI/CD run through this same pipeline — a story with `Scope: infra`
steps, built and reviewed against [`devops.md`](../../.claude/agents/devops.md). There
is no separate Terraform skill: a skill is a phase of work, and the stack it touches is
the agent's job. Claude writes the Terraform and runs `validate` and `plan`; `apply` is
always yours.

## Core workflow (all paths after story creation)

| Step | Skill | Invoke | Output |
|------|-------|--------|--------|
| — | [spec](../../.claude/skills/spec/SKILL.md) | `/spec <what to build>` | `docs/specs/SPEC-NNNN-title.md` |
| 1 | [story](../../.claude/skills/story/SKILL.md) | `/story SPEC-NNNN` or `/story <description>` | `docs/stories/ML-NNNN-title/0-story.md` |
| 2 | [plan](../../.claude/skills/plan/SKILL.md) | `/plan ML-NNNN` | `1-plan.md` inside the story folder |
| 3 | [implement](../../.claude/skills/implement/SKILL.md) | `/implement ML-NNNN` | Code **and its tests** + updated report (resumable) |
| 4 | [review](../../.claude/skills/review/SKILL.md) | `/review ML-NNNN` | Findings fixed, report updated |
| 5 | [test](../../.claude/skills/test/SKILL.md) | `/test ML-NNNN` | Suite run and green, manual pass done, ACs checked off in `1-plan.md` |
| 6 | [document](../../.claude/skills/document/SKILL.md) | `/document ML-NNNN` | Docs updated; `/flow` then archives the story |

## Quality skills (use anytime)

| Skill | Invoke | Purpose |
|-------|--------|---------|
| [review](../../.claude/skills/review/SKILL.md) | `/review ML-NNNN` | Deep code review — bugs, security, conventions |
| [document](../../.claude/skills/document/SKILL.md) | `/document <'all' / SPEC-NNNN / ML-NNNN / file>` | Audit and update stale docs |
