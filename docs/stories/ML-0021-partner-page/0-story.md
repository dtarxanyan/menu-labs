---
id: ML-0021
title: The partner's page
parent_spec: SPEC-0002
depends_on: []
linked_stories: [ML-0013]
created: 2026-11-14
---

# ML-0021: The partner's page

**Scope:** backend — `code/backend/` (`pages`); shared — `code/shared/` (`api`);
frontend — `code/partners/`

## What to build
The landing page at the root of a partner's domain, `menulabs.com/` (SPEC-0002 FR34,
FR39; SPEC-0001 1.13), built as the mock-up agreed with the developer on 2026-11-22
(https://claude.ai/artifact/6n2MJXS8C3YE1FA1GCbCN2), as
[ADR-0030](../../architecture/adr/ADR-0030-partner-landing-variants.md) decides:

- **The variant `menulabs`** in `code/partners/src/landings/menulabs/`, its texts in
  `code/partners/intl/`, with every section and live demo of the mock-up: the header with
  the language switch and "Sign in", the first screen where a menu switches language, AI,
  marketing, staff, QR and NFC, the comparison, how to start, prices, questions and the
  closing call. Its own look: Unbounded and Manrope with Noto Sans Armenian, from
  Fontsource; its own palette as CSS variables on its root, setting the theme's variables
  for the shared components on it; dark sections.
- **Texts** in Armenian (first), English and Russian, translated from the mock-up's
  Russian, with no dashes in them. The developer reads the Armenian before the story is
  finished.
- **The partner's name** from `GET /api/pages/links` as the tab's title and in the footer
  ("© <name>").
- **Sign-up and sign-in in a dialog** built by the variant from the app's forms
  (`src/sign-up/`, `src/sign-in/`), with two tabs, opened by the page's buttons and at
  once on `/#signup`, `/#signin` and `/?restaurant=<address>#signin`. The `/signup` and
  `/login` pages are removed.
- **The API:** `pages` reads the partner's name from `partners` (without owning it) and
  answers it as `partner.name` in `GET /api/pages/links`; `signUp` and `signIn` become the
  partner site's `/#signup` and `/#signin`. The SDK's `PageLinksData` gains the name.

## Acceptance criteria
- [ ] AC1 — GIVEN `menulabs.localhost:4200/`, WHEN it is opened for the first time, THEN the partner's page shows every section of the mock-up, in Armenian, with "MenuLabs" from the API as the tab's title and in the footer; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (spec AC28)
- [ ] AC2 — GIVEN the partner's page, WHEN its sign-up button is pressed, THEN the dialog opens on sign-up; AND WHEN "Sign in" is pressed, THEN it opens on sign-in (spec AC35)
- [ ] AC3 — GIVEN `menulabs.localhost:4200/#signup` or `/#signin`, WHEN it is opened, THEN the page shows with the dialog already open on that tab; AND GIVEN `/?restaurant=<a restaurant's address>#signin`, WHEN its Owner signs in, THEN they reach that restaurant's admin (spec AC36)
- [ ] AC4 — GIVEN the MenuLabs domain, WHEN `GET /api/pages/links` is read, THEN `partner` carries the name "MenuLabs", `signUpUrl` is the partner's page with `#signup` and `signInUrl` with `#signin` (spec AC37)
- [ ] AC5 — GIVEN the partner's page on a phone, a tablet and a computer, WHEN it is scrolled from top to bottom, THEN nothing runs past the screen's edge and every section reads (spec AC38). A recorded manual check: the page opened in a browser at a phone's, a tablet's and a computer's width, in hy, en and ru, the result written in `2-report.md` — no automated layout test in this story (developer, 2026-11-28)
- [ ] AC6 — GIVEN a restaurant's admin with no sign-in and no SSO session, WHEN it is opened, THEN the person lands on the partner's page with the sign-in tab open, and after signing in is back in that admin; AND WHEN a signed-in Owner presses "Sign out", THEN the partner's page shows with the sign-in tab open (SPEC-0001 AC13, AC14, as of 1.13)
- [ ] AC7 — GIVEN the sign-up and sign-in forms in the dialog, WHEN shown in Armenian, English or Russian, THEN every field shows its placeholder in that language, and a sign-up or a sign-in works as before (SPEC-0001 AC1, AC5, AC20)
- [ ] AC8 — GIVEN the page's texts in the three languages, WHEN they are read, THEN none holds a dash; AND the developer has read the Armenian (spec FR34, §14)

## References
- Spec: SPEC-0002 — Menu display and editing (FR34, FR39; AC28, AC35–AC38; §14);
  SPEC-0001 — Restaurant sign-up and staff sign-in (1.13: FR7, FR19, §7, §9)
- Related: ML-0013 — the partner's home is a page `pages` knows
- Architecture: [ADR-0030](../../architecture/adr/ADR-0030-partner-landing-variants.md),
  [ADR-0014](../../architecture/adr/ADR-0014-partners-signup-app.md),
  [ADR-0019](../../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [ADR-0020](../../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0026](../../architecture/adr/ADR-0026-pages-module.md),
  [ADR-0027](../../architecture/adr/ADR-0027-management-and-plain-modules.md);
  [pages module](../../architecture/modules/pages/README.md)
- Mock-up: https://claude.ai/artifact/6n2MJXS8C3YE1FA1GCbCN2 (its source is a scratchpad
  file of the planning session; the plan says how it is carried over)

## Notes
- The page tells about features not built yet; it is not put online until they exist
  (developer, 2026-11-22). Nothing in this story deploys it.
- The demos' photos: the mock-up uses Demo Restaurant's photos
  (`code/backend/prisma/demo-photos`, Unsplash and Pexels licences).
- Open in the spec (§14), not decided here: what the old `/signup` and `/login`
  addresses answer.

### Explicitly out of scope
- Putting the page online.
- The features the page tells about — orders, AI, marketing, the kitchen screen, NFC,
  the AI balance.
- Choosing another variant, or storing which one a partner has (ADR-0030).
- The partner's own branding of the other apps; a list of restaurants; any partner
  account.
