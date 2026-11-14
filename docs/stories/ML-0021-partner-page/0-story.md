---
id: ML-0021
title: The partner's page
parent_spec: SPEC-0002
depends_on: []
linked_stories: [ML-0013]
created: 2026-11-14
---

# ML-0021: The partner's page

**Scope:** frontend — `code/partners/`, `code/shared/`

## What to build
The page at the root of a partner's domain, `menulabs.com/` (SPEC-0002 FR34): the
partner's name, a few lines about the service, "Register a restaurant" and "Sign in", in
Armenian, English and Russian.

It is a marketing page and must be attractive. Its design — sections, texts, images,
look — is discussed at length with the developer at the start of this story.

## Acceptance criteria
- [ ] AC1 — GIVEN `menulabs.localhost:4200/`, WHEN it opens, THEN the partner's page shows, with "Register a restaurant" leading to `/signup` and "Sign in" to `/login` (spec AC28)
- [ ] AC2 — GIVEN the page opened for the first time, WHEN it renders, THEN it is in Armenian; AND a chosen language stays on the next visit
- [ ] AC3 — GIVEN a phone, a tablet and a computer, WHEN the page opens, THEN it reads well on each (mobile-first, ADR-0020)

## References
- Spec: SPEC-0002 — Menu display and editing (FR34; AC28)
- Related: ML-0013 — the partner's home is a page `pages` knows
- Architecture: [ADR-0014](../../architecture/adr/ADR-0014-partners-signup-app.md),
  [ADR-0020](../../architecture/adr/ADR-0020-frontend-design-system.md)

## Notes
- The partner's name comes from the API; the rest of the texts live in the app's
  translations.

### Explicitly out of scope
- The partner's own branding.
- A list of restaurants or any partner account.
