---
name: architecture
description: Architecture work for this project - structured Q&A, ADRs, and updates to docs/architecture. Use for hard-to-reverse or cross-cutting technical decisions, and before a spec when the architecture a feature needs is not yet defined. Not for visual or UI design.
---

# Design Skill

**Invoke:** `/architecture <what to design or decide>`  
**Output:** updated docs/architecture/*.md + docs/architecture/adr/ADR-NNNN-*.md

## Purpose
Act as the architect. Turn a design need into updated architecture docs — and, for
hard-to-reverse or cross-cutting choices, ADRs — after structured Q&A. Never commit
a silent architecture decision. This is the guided procedure for architecture work;
it adopts the rules in [`../../agents/architect.md`](../../agents/architect.md).

## Process

### Step 0 — Adopt the architect role and read current state
Read `.claude/agents/architect.md` (role, boundaries, constraints), then its
"Read first" list so you design against reality, not assumptions:
- `docs/product/PRD.md`
- `docs/architecture/overview.md`, `data-model.md`, `api-contracts.md`, `ai-architecture.md`
- All existing ADRs in `docs/architecture/adr/`

### Step 1 — Understand the input
Identify:
- What is being designed or decided
- Which architecture docs it touches (`overview`, `data-model`, `api-contracts`, `ai-architecture`)
- Whether any choice is **hard to reverse or spans multiple stories** → that needs an ADR

### Step 2 — Ask clarifying questions
Do NOT design yet. Ask only what is needed. Cover these angles (adapt to what's already clear):

- **Scope & boundaries** — which components/services are affected?
- **Data** — entities, relationships, ownership; how is `partner_id` carried?
- **API** — new/changed endpoints; request/response shape; error contract
- **Multi-tenancy** — how does isolation apply to this design specifically?
- **AI abstraction** — if AI agents are involved, how does the swappable provider layer apply?
- **Constraints** — performance, security, scale, compliance
- **Alternatives** — what options exist and their trade-offs?
- **Reversibility** — is this expensive to reverse or cross-cutting? (decides whether an ADR is required)
- **Dependencies** — does this depend on another undecided design?

Keep questions grouped and numbered. Wait for answers before proceeding.

### Step 3 — Confirm understanding
Summarize the design intent and which docs/ADRs will change in 3–5 bullets.
Ask the user to confirm or correct before writing anything.

### Step 4 — Record decisions as ADRs
For **each** decision that is expensive to reverse or spans multiple stories, create an
ADR using `.claude/templates/adr-template.md`:
- Assign the next `ADR-NNNN` (global counter, zero-padded to 4 digits; check existing ADRs for the highest number and increment)
- Filename: `ADR-NNNN-kebab-title.md`
- Set **Status: proposed** — never self-accept
- Fill Context, Decision, Consequences, and Alternatives considered

### Step 5 — Update the architecture docs
Update the affected docs to reflect the confirmed design:
- Use canonical names from `docs/product/glossary.md`
- Link each doc change to the ADR(s) that justify it
- Keep multi-tenancy isolation explicit and AI providers behind an abstraction layer

### Step 6 — Review pass
Re-read and check:
- [ ] Every affected doc is updated and internally consistent
- [ ] An ADR exists for every hard-to-reverse or cross-cutting decision
- [ ] Multi-tenancy isolation is addressed in the design
- [ ] Any AI integration sits behind the swappable abstraction
- [ ] No silent decisions; anything unresolved is left as an open question

Present the result. ADRs stay **proposed** until the **developer** marks them
**accepted** (the developer is the sole owner of that transition).

### Step 7 — Hand off
When the design is accepted and ready to build, suggest the next step:
- `/spec` if a feature contract is needed first, or
- `/story` to create the implementation stories directly.

## Rules
- **NON-NEGOTIABLE: No silent architecture decisions.** Any hard-to-reverse or
  cross-cutting choice MUST be captured as an ADR. If a decision has no precedent in
  the existing ADRs or architecture docs and has not been discussed, stop and raise it.
- **NON-NEGOTIABLE: No pattern = no doc.** If a section needs a convention that is not
  yet defined, flag it as an open question — do not invent one.
- Never self-accept an ADR — the developer moves it `proposed → accepted`.
- Never invent requirements or constraints — only record what was confirmed.
- All designs must be multi-tenant scoped, and AI providers must stay behind an abstraction layer.
- Web app only — no native mobile architecture (see `ADR-0001`).
