# ADR-0030: The partner's landing page is a variant with its own look, kept in `code/partners/`

- **Status:** accepted
- **Date:** 2026-11-22
- **Deciders:** <owner>

> **Note, 2026-11-28 (ML-0021, built and reviewed).** The palette and the theme's
> variables are set on `:root:has(.menulabs-landing)` — the document's root while the
> landing page is on it — not on the page's own element: the dialog and the language list
> open in portals at the end of `<body>`, outside it, and must wear the same look. The
> effect is the one decided below. The rest stands.

## Context

ML-0021 builds the page at the root of a partner's domain (SPEC-0002, FR34). The story
asked for "a few lines about the service" and links to `/signup` and `/login`. While
planning it, the developer had a full landing page designed with them — the mock-up at
https://claude.ai/artifact/6n2MJXS8C3YE1FA1GCbCN2 — and it set the roadmap's order of work
(2026-11-22). Its sign-up and sign-in open in a dialog on the page itself.

Three things in the architecture did not fit it:

- **The look.** [ADR-0020](ADR-0020-frontend-design-system.md) gives every frontend one
  theme: one font (Noto Sans with Noto Sans Armenian), colours only from the theme's
  variables, no dark theme. The mock-up has its own fonts (Unbounded for headings, Manrope
  for text — neither has Armenian letters), its own palette and dark sections.
- **One page for every partner.** The developer decided on 2026-11-22 that the landing page
  can differ per partner: it is one of the interchangeable components, and MenuLabs's page
  is the default.
- **The partner's name.** `partners.name` exists, but no endpoint returns it.

Where the variants live, how a partner gets one, the fonts, the colours, who owns the
dialog and which module reads `partners` were settled with the developer one question at a time (2026-11-22).

## Decision

**A landing page is a variant, kept in the app that shows it:**
`code/partners/src/landings/<variant>/`, its texts in `code/partners/intl/`. It is not in
`@menu-labs/shared/ui`: only `partners` uses it, and it carries hundreds of texts in three
languages, live demos and its own dialog — none of which fits "components only present,
texts through props". The rule of `shared` does not change.

- **One variant today, `menulabs`, always drawn.** The app keeps its variants as a map
  from a name to a component, so a second one is a new folder and one line there.
- **Which partner gets which variant is not stored yet.** With one variant there is
  nothing to choose. Storage — a column on `partners`, or a partner-owned table like the
  restaurant's `component_variants` — is decided when a second variant or a second
  partner needs it.

**A variant has its own look, on top of the platform's theme:**

- **Fonts** are its own, installed from **Fontsource** and served from our domain, as
  ADR-0020 requires — never Google Fonts. `menulabs` uses **Unbounded** for headings and
  **Manrope** for text; for Armenian letters, **Noto Sans Armenian** follows each in the
  same font stack, so the browser takes it letter by letter — bold in headings, regular in
  text. The variant's fonts load only on the landing page.
- **Colours** are its own palette, as CSS variables on the landing page's root. On the same
  root the variant sets the **theme's** variables (`--primary`, `--font-sans` and the
  rest), so the shared buttons, dialog and form fields wear the landing page's look. A dark
  section sets dark values of the same variables for itself. ADR-0020's rule stands inside
  the variant: no raw colour in markup.
- **No dark theme for the page.** It has one look, as the mock-up.

**Sign-up and sign-in move into the landing page.** The pages `/signup` and `/login` are
removed. Each variant builds its own dialog from the app's forms (`src/sign-up/`,
`src/sign-in/`), and must open it:

- on `/#signup` — on the sign-up form;
- on `/#signin` — on the sign-in form, passing the form the `restaurant` address from the
  query when there is one: `/?restaurant=<address>#signin`, where the SSO endpoint sends a
  person with no session ([ADR-0019](ADR-0019-partner-sso-sign-in.md)).

That is the contract every variant keeps, because these addresses come from the API and
are linked from other apps.

**The `pages` module builds the new addresses** ([ADR-0026](ADR-0026-pages-module.md)):
`signUp` is the partner site's `/#signup`, `signIn` its `/#signin`.
`GET /api/pages/links` also answers with the partner's **name**:

```json
{ "data": { "partner": { "name": "…", "homeUrl": "…", "signUpUrl": "…", "signInUrl": "…" } } }
```

**`pages` reads the partner's name; it does not own `partners`.** No module owns that
table yet, and none is named here — the owner is decided when partners are managed. The
module that finds the partner from an address may read its name, and only that, so the
endpoint stays in `pages` ([ADR-0027](ADR-0027-management-and-plain-modules.md)). The
API's role still only reads `partners`.

### What this changes in earlier decisions

- **[ADR-0020](ADR-0020-frontend-design-system.md)** — "one font for now" and "every app
  wears the platform's default theme" no longer hold for the landing page: a landing page
  variant brings its own fonts and palette as above, and sets the theme's variables for
  the shared components on it.
- **[ADR-0014](ADR-0014-partners-signup-app.md)** — `partners` serves the landing page,
  with sign-up and sign-in inside it, not separate sign-up and sign-in pages.
- **[ADR-0019](ADR-0019-partner-sso-sign-in.md)** — "the partner's sign-in page" is the
  landing page opened on `#signin`, carrying the restaurant in the query.
- **[ADR-0026](ADR-0026-pages-module.md)** — the paths of `signUp` and `signIn` change,
  the `partner` block of `GET /api/pages/links` gains `name`, which `pages` reads from
  `partners` without owning it.

## Consequences

**Positive**

- The page sells with the look it was designed with, and Armenian still renders in a font
  made for it.
- A partner with its own look later gets a new variant folder, without touching the
  others or the shared components.
- The sign-up and sign-in forms stay one piece of code, whatever variant shows them.
- The theme's variables still decide every shared component's look, so the dialog on the
  landing page matches it without new rules.

**Negative**

- **Armenian headings look different from Russian and English ones:** Noto Sans Armenian
  beside Unbounded. To be checked by eye on the built page.
- **More fonts to download** on the landing page — two families and Noto Sans Armenian
  in several weights. Only on that page.
- **Each variant must keep the `#signup` / `#signin` contract by itself**, since it builds
  its own dialog. A variant that forgets it breaks links from other apps and the SSO
  redirect; its tests must cover both.
- **A hash is not sent to the server.** The page opens the dialog in the browser after it
  loads, not in the first HTML.

**Neutral**

- Partner branding of the other apps ([ADR-0020](ADR-0020-frontend-design-system.md), open
  question) is not decided here.
- Nothing is stored per partner yet; nothing in the database changes.

## Alternatives considered

**The landing page on the platform's theme** — Noto Sans and the theme's colours. Keeps
ADR-0020 untouched. Rejected by the developer: the brand is what sells the page.

**Variants in `@menu-labs/shared/ui/sections/partner-landing/`**, as the restaurant's
section variants. Rejected: only `partners` uses it, and all its texts would pass through
props.

**Storing the variant now** — a `landing_variant` column on `partners`, or a
`partner_component_variants` table. Rejected for now: one variant, nothing to choose.

**Only fonts that have Armenian themselves** (the Noto families). Even Armenian, but the
headings lose the mock-up's character. Rejected.

**Colours written straight into Tailwind classes** in the variant, the shared components
keeping the platform's colours. Rejected: the dialog would not match the page, and the
"no raw colour" rule would get an exception.

**One dialog owned by the app** that every variant opens. Recommended during the
discussion; the developer chose a dialog built by each variant.

**`pages` owning `partners`**, or a new plain `partner` module owning it. Rejected by the
developer: `pages` only needs the name; who owns `partners` is a question for when
partners are managed.

**Keeping `/signup` and `/login` as pages** beside the dialog. Rejected by the developer:
the landing page replaces them.
