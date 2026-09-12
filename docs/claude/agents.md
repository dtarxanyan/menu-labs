# Agents

The role definitions Claude Code loads from [`/.claude/agents/`](../../.claude/agents/).
One file per agent.

| Agent | File | Responsibility |
|-------|------|----------------|
| architect | [architect.md](../../.claude/agents/architect.md) | System design, data model, API contracts, ADRs |
| nest-dev | [nest-dev.md](../../.claude/agents/nest-dev.md) | NestJS backend — role, responsibilities, and all coding patterns |
| react-dev | [react-dev.md](../../.claude/agents/react-dev.md) | Frontend — Next.js guest menu (SSR) and React SPA admin; role, responsibilities, and all coding patterns |
| devops | [devops.md](../../.claude/agents/devops.md) | Terraform infra (`/infra/`) and GitHub Actions CI/CD |

These files serve two purposes at once, and both are intended:

1. **Pattern reference** — the skills read them directly. `/implement` opens
   `nest-dev.md` to find the pattern for the code it is about to write.
2. **Spawnable role** — each can be run as an agent for ad-hoc work, with its own
   isolated context.

## Agents vs. skills

**Skills are the workflow. Agents are the expertise the workflow draws on.**

- A **skill** (`/spec`, `/story`, `/plan`, `/implement`, `/review`, `/test`,
  `/document`, `/architecture`) drives the workflow. Most run a phase of the story
  pipeline and keep `2-report.md` up to date; `/spec` and `/architecture` run before it.
- An **agent** (`nest-dev`, `react-dev`, `architect`, `devops`) is a role definition
  plus pattern reference — the rulebook the skills adopt, **not** a second way to run
  the pipeline.

**Building a story always goes through `/implement`** (tracked, step-by-step,
resumable). `/implement` reads `nest-dev.md` / `react-dev.md` for the patterns to
apply.

> ⚠️ **Do not implement a tracked story by spawning `nest-dev` / `react-dev`.**
> An agent runs in its own isolated context: it cannot stop after each step for your
> verification, and its progress never reaches `2-report.md`. The story would lose
> its resumption record. This warning is repeated in each agent's `description` so
> it is visible at the point of use.

Use an agent directly only for work that is **not** a tracked story:

- `architect` — quick, ad-hoc design questions. For real architecture work use the
  **`/architecture` skill**, which adopts this agent's rules and runs the full
  Q&A → confirm → ADR → update-docs → review procedure.
- `devops` — infrastructure and CI/CD in `/infra/`
- `nest-dev` / `react-dev` — one-off engineering questions, or defining a TBD
  pattern in the agent file

## How to invoke an agent

Ask for it by name, or let Claude select it by its `description`:

```
Ask the architect agent: how should partner_id flow through the menu queries?

Use the devops agent to add a staging environment to the Terraform config.

nest-dev: define the controller pattern (currently TBD).
```

Each agent reads its own "Read first" list before acting.
