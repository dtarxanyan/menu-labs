# Agents

Reusable Claude agent definitions. One file per agent.

| Agent | File | Responsibility |
|-------|------|----------------|
| architect | [architect.md](architect.md) | System design, data model, API contracts, ADRs |
| nest-dev | [nest-dev.md](nest-dev.md) | NestJS backend — role, responsibilities, and all coding patterns |
| react-dev | [react-dev.md](react-dev.md) | React frontend — role, responsibilities, and all coding patterns |
| devops | [devops.md](devops.md) | Terraform infra (`/infra/`) and GitHub Actions CI/CD |

## Agents vs. skills

**Skills are the workflow.** **Agents are the expertise the workflow draws on.**

- A **skill** (`[spec]`, `[story]`, `[plan]`, `[implement]`, `[review]`, `[test]`,
  `[document]`, `[design]`) drives the workflow. Most run a phase of the story pipeline
  and keep `2-report.md` up to date; `[spec]` and `[design]` run before it.
- An **agent** (`[nest-dev]`, `[react-dev]`, `[architect]`, `[devops]`) is a
  role definition + pattern reference. It is the persona and rulebook the skills
  adopt — **not** a second way to run the pipeline.

**Building a story always goes through `[implement]`** (tracked, step-by-step,
resumable). `[implement]` reads `nest-dev.md` / `react-dev.md` for the patterns
to apply. Do **not** implement a tracked story by invoking `[nest-dev]` /
`[react-dev]` directly — that bypasses report tracking.

Invoke an agent directly only for work that is **not** a tracked story:
- `[architect]` — quick, ad-hoc design questions. For real architecture work use the
  **`[design]` skill**, which adopts this agent's rules and runs the full
  Q&A → confirm → ADR → update-docs → review procedure.
- `[devops]` — infrastructure and CI/CD in `/infra/`
- `[nest-dev]` / `[react-dev]` — one-off engineering questions or defining a
  TBD pattern in the agent file

## How to invoke an agent

Start your prompt with the agent's name and the task:

```
[architect] Design the multi-tenant data model for menus and ingredients.

[devops] Add a staging environment to the Terraform config.

[nest-dev] Define the controller pattern (currently TBD).
```

Each agent reads its own "Read first" list before acting.

