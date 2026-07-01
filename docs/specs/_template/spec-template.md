---
id: SPEC-XXX
title: <Short, specific feature name>
area: guest | admin | platform
status: draft            # draft → in-review → approved → in-progress → done → superseded
version: 0.1.0
owner: <name / role>
created: YYYY-MM-DD
updated: YYYY-MM-DD
related_prd: docs/product/PRD.md
related_adrs: []         # e.g. [ADR-0002]
depends_on: []           # other SPEC ids that must exist first
stories: []              # STORY ids derived from this spec
---

# SPEC-XXX: <Feature name>

> **One-line intent:** <what this delivers, in a single sentence a stranger could understand>

---

## 1. Summary
A short paragraph describing what this feature is and the value it delivers.
Written so someone with no prior context understands the "what" and "why".

## 2. Background & rationale
Why this exists. Link directly to the PRD problem/goal it serves.
State the user need or business driver. Avoid solutions here — that's Section 5+.

## 3. Goals & non-goals
Clarity on boundaries is the single most valuable part of a spec.

**Goals**
- <measurable, outcome-focused goal>

**Non-goals (explicitly out of scope)**
- <thing a reader might assume is included but isn't>

## 4. Definitions
Terms specific to this spec. Link shared terms to `docs/product/glossary.md`.

## 5. User stories
The user-facing increments this spec breaks into. Each maps to a STORY file.

- **STORY-XXX** — As a `<role>`, I want to `<action>` so that `<benefit>`.

## 6. Functional requirements
Numbered, testable, unambiguous. Use RFC-2119 keywords (SHALL / SHOULD / MAY).
Each requirement should be independently verifiable.

| ID | Requirement | Priority |
|----|-------------|----------|
| R1 | The system SHALL ... | Must |
| R2 | The system SHOULD ... | Should |
| R3 | The system MAY ... | Could |

## 7. User interaction & flows
For voice/text-driven features, give concrete example utterances and the
expected intent → action → result. Include the "happy path" and at least one
alternate path.

**Example**
- User (any language): "show me pork dishes, no gluten"
  → intent: `filter_menu(category=pork, exclude=gluten)`
  → API: `GET /menu?...`
  → result: filtered dish list rendered in guest menu

Include a flow diagram or step list for multi-step interactions.

## 8. Data
Entities created or touched, new/changed fields, relationships, lifecycle.
Reference `docs/architecture/data-model.md` rather than duplicating it.

## 9. API surface / contract
Operations this feature consumes or introduces. Method, path, request, response,
error codes. Reference `docs/architecture/api-contracts.md`.

## 10. Acceptance criteria
The definition of done. Written Given/When/Then so they convert directly into
automated tests. Every functional requirement should be covered by at least one.

- [ ] **AC1** — GIVEN `<state>` WHEN `<action>` THEN `<observable result>`
- [ ] **AC2** — ...

## 11. Edge cases & error handling
Enumerate failure modes and the expected behavior for each.
- Empty result / no match
- Invalid or ambiguous voice input
- Network / API failure
- Permission denied (wrong role)
- Concurrency / race conditions

## 12. Non-functional requirements
Performance, security, privacy, accessibility, localization, multi-tenancy
isolation, cost/usage limits. Only list those relevant to this feature.

## 13. Dependencies & risks
- **Depends on:** <specs, services, third parties>
- **Risks:** <what could go wrong, and mitigation>

## 14. Open questions
Unresolved decisions blocking or shaping implementation. Track and resolve
before status reaches `approved`.
- [ ] ...

## 15. Changelog
| Version | Date | Author | Change |
|---------|------|--------|--------|
| 0.1.0 | YYYY-MM-DD | <name> | Initial draft |
