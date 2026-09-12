---
name: spec
description: Turn a raw feature idea into a formal SPEC-NNNN contract through structured Q&A before any code is written. Use when starting a new feature that needs a written contract.
---

# Spec Skill

**Invoke:** `/spec <free-text description of what to build>`  
**Output:** docs/specs/SPEC-NNNN-<kebab-title>.md

## Purpose
Act as a senior product manager. Take a raw idea and turn it into a complete,
well-formed spec by asking targeted clarifying questions before writing anything.

## Process

### Step 1 — Understand the input
Read the user's description. Identify:
- What is already clear vs. what is ambiguous

### Step 2 — Ask clarifying questions
Do NOT write the spec yet. Ask only what is needed to fill the spec template.
Cover these angles (adapt to what's already clear — don't ask what was stated):

- **Who** — which user role(s) does this affect?
- **Trigger** — what starts this flow (user action, system event, schedule)?
- **Happy path** — step by step, what happens?
- **Alternate paths** — what if input is invalid, missing, or ambiguous?
- **Data** — what entities are created, read, updated, or deleted?
- **API** — does this need new endpoints or use existing ones?
- **Acceptance criteria** — how do we know it's done? (push for measurable outcomes)
- **Explicit non-goals** — what might someone assume is included but isn't?
- **Dependencies** — does this need another spec to exist first?
- **Open questions** — anything that needs a decision before building can start?

Keep questions grouped and numbered. Wait for answers before proceeding.

### Step 3 — Confirm understanding
Summarize what you understood in 3–5 bullet points. Ask the user to confirm or correct.

### Step 4 — Write the spec
Only after confirmation. Use `.claude/templates/spec-template.md` exactly.
- Assign the next available ID: `SPEC-NNNN` (global counter, zero-padded to 4 digits, e.g. `SPEC-0003`)
- Check existing spec files to find the highest current number and increment by 1
- Filename: `SPEC-NNNN-kebab-title.md` (kebab title in filename only, not in the ID)
- Set `status: draft`
- Place the file at `docs/specs/SPEC-NNNN-<kebab-title>.md`
- Every functional requirement must be independently testable
- Every acceptance criterion must be Given/When/Then

### Step 5 — Review pass
After writing, re-read the spec and check:
- [ ] Every section filled (no "TBD" left unless explicitly agreed)
- [ ] All acceptance criteria map to a functional requirement
- [ ] Non-goals explicitly listed
- [ ] Open questions section populated if anything remains unresolved

Present the spec to the user. It stays `draft` until the **developer** marks it
`done` — never self-mark a spec `done`. `done` means the spec is finalized and
ready to be taken for story creation.

## Rules
- **NON-NEGOTIABLE: No pattern = no spec section.** If a section of the spec requires a pattern or decision that is not yet defined (e.g. API contract format, data model conventions), flag it as an open question rather than inventing a convention.
- Never skip the Q&A phase — a spec written without questions is a guess
- Never invent requirements — only write what was confirmed
- If a requirement contradicts the PRD, flag it before writing
