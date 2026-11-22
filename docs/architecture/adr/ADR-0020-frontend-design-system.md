# ADR-0020: One design system for every frontend — Tailwind CSS and shadcn/ui, themed by CSS variables, shared from `code/shared/`

- **Status:** accepted
- **Date:** 2026-11-10
- **Deciders:** <owner>

> **Note, 2026-11-10 (ML-0009, the developer's decision while building it).** The
> components are not one `@menu-labs/shared/ui` entry but one path each —
> `@menu-labs/shared/ui/components/<name>` — with the theme at
> `@menu-labs/shared/ui/theme.css`, and no index file: shadcn's components import each
> other that way in a monorepo. Its `cn` comes from shadcn's own npm package, so `shared`
> holds no helper. Where the decision below says `@menu-labs/shared/ui`, read that
> namespace. The rest stands.

> **Amended by [ADR-0021](ADR-0021-frontend-api-sdk.md)** (accepted). `shared` also holds
> the frontends' API SDK, at `@menu-labs/shared/api`. "No API calls" below still holds for
> the UI components; the backend may `import type` from the SDK, nothing else.
>
> **Note after [ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)** (accepted). The
> "chosen variant per section" below is a chosen variant per kind of component of the
> menu — the list of dishes, a header, a dish, an image — one each for now, chosen on the
> menu page itself.

> **Amended by [ADR-0030](ADR-0030-partner-landing-variants.md)** (proposed). The
> partner's landing page is a variant in `code/partners/` with its own fonts (from
> Fontsource) and palette; it sets the theme's variables on its own root so the shared
> components on it wear its look. "One font" and "every app wears the default theme" do
> not hold for that page. The rest stands.

## Context

Planning the first frontend story (ML-0009, the sign-up and sign-in pages in
`code/partners/`) needed a styling approach and components, and none was decided. The
choice is not one app's: three frontends — `partners` and `customers` (Next.js, server
rendered) and `admin` (React SPA on Vite) — would each make it on their own and drift
apart ([ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md),
[ADR-0014](ADR-0014-partners-signup-app.md)).

What the choice must carry:

- **The guest menu** is opened by NFC or QR, mostly on a phone, and renders on the server
  so it paints at once ([ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)). Styles must not
  be generated in the browser at run time.
- **Branding by AI** ([PRD](../../product/PRD.md) §3.1, §4.2): staff describe a direction,
  and the AI changes the guest menu's look — never its code. The developer decided on
  2026-11-10 that the AI also **chooses among predefined variants** of each section (a
  menu item, a header, …), each with its own layout, written and tested by us. The AI
  never writes a component.
- **The admin** needs a full set of components — tables, dialogs, forms.
- **Three languages, Armenian among them** (SPEC-0001, FR17) — most fonts have no
  Armenian letters, many no Cyrillic.
- **Shared components need a home.** `code/shared/` was types-only
  ([ADR-0009](ADR-0009-monorepo-nx.md)); where shared UI lives was an open question in
  ADR-0013 and ADR-0014.

## Decision

**Tailwind CSS (v4) and shadcn/ui, for `partners`, `customers` and `admin`.** shadcn's
components are copied into our code, built on Radix primitives for keyboard and
screen-reader access. Forms are shadcn's: React Hook Form with Zod. Icons:
**lucide-react**.

**Shared components live in `code/shared/`** (the developer's decision, 2026-11-10). The
rule "`code/shared/` holds types only" is replaced by:

- **Allowed:** types, for every app; and UI components, for the frontends only — the
  shadcn components, the section variants, and the theme.
- **Still not allowed:** helpers, constants, business logic, API calls, data loading,
  anything the backend runs.
- **Components only present.** Data and texts come in through props; a component never
  calls the API and never loads translations. Its own state is interface state only —
  open or closed, and the like.
- **Two entry points:** `@menu-labs/shared` — types only, imported by every app, the
  backend included; `@menu-labs/shared/ui` — the components, imported only by
  `partners`, `customers` and `admin`.
- **The backend never imports `@menu-labs/shared/ui`** — enforced by a lint rule
  (`no-restricted-imports`), not only by review.
- React and Tailwind are `peerDependencies` of `shared`: each app supplies them.

**The theme is a set of CSS variables**, in shadcn's form — `--background`,
`--foreground`, `--primary`, `--radius`, `--font-sans` and the rest. The platform's
default theme lives in `@menu-labs/shared/ui`.

- **Components use only those variables** — never a raw colour (`#ff0000`,
  `bg-red-500`). That line is the boundary between what branding may change and what it
  may not; review enforces it.
- **A restaurant's branding** reaches the guest menu as values for those variables and a
  chosen variant per section. `customers`, rendering on the server, gets them from the
  API and writes them into a `<style>` on `:root`, so the page arrives already branded.
- **Every branding value is checked by the API for its form** — a colour is a colour, a
  radius a number, a variant or font a name from the list — because the values land in
  a `<style>`; an unchecked value would let branding inject its own CSS.
- **Branding belongs to a restaurant** and is stored with `partner_id` and
  `restaurant_id` ([ADR-0010](ADR-0010-partner-as-tenant.md)). A cached guest page is
  keyed by partner and restaurant.
- **Today every app wears the platform's default theme.** Partner branding uses the same
  mechanism when it is built: `partners` writes it on the server; `admin`, a SPA with no
  server, gets it from the API when it loads.

**Branding by AI is choosing and configuring, never coding.** For each section the AI
picks one of the predefined variants and sets the theme's variables. The HTML of each
variant is fixed. An unknown variant is refused by the API.

**One font for now: Noto Sans with Noto Sans Armenian**, under `--font-sans` — Latin and
Cyrillic from the first, Armenian letters from the second, one design. They come from
the **Fontsource** packages (`@fontsource/noto-sans`, `@fontsource/noto-sans-armenian`):
the files come from npm and are served from our own domain, the same way in Next and in
Vite. The font is wired in one place in `@menu-labs/shared/ui`, so adding, removing or
changing a font changes that place, not the components.

**Layout is mobile-first**, with Tailwind's default breakpoints (`sm` 640, `md` 768,
`lg` 1024, `xl` 1280, `2xl` 1536) and none of our own. **No dark theme yet.**

### What this changes in earlier decisions

- **[ADR-0009](ADR-0009-monorepo-nx.md)** — `shared/` is no longer types-only; it holds
  types and the frontends' UI components, under the rule above. The rule in `CLAUDE.md`
  changes with it.
- **[ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)** and
  **[ADR-0014](ADR-0014-partners-signup-app.md)** — the open question of where shared UI
  lives is closed: `@menu-labs/shared/ui`.
- **[PRD](../../product/PRD.md)** — "the AI customizes branding only; the HTML structure
  and components stay unchanged" becomes: the AI chooses among predefined component
  variants and configures their styles, and never creates or changes code or HTML.

## Consequences

**Positive**

- One look, one theme and one way to build forms across all three apps.
- The components are our code: their HTML, and the section variants, are entirely ours,
  with no outside package to work around.
- Branding is data, not code — values of variables and names of variants, each checked by
  the API. Nothing the AI produces is ever run.
- Tailwind writes its CSS at build time; nothing styles the page in the browser, so the
  server-rendered guest menu paints at once.
- A font change, or a dark theme later, is a change of variables, not of components.

**Negative**

- **We maintain the copied shadcn components ourselves.** Upstream fixes arrive only
  when we copy them in again.
- **The admin's richer pieces are built, not installed** — a sortable, filterable table
  is shadcn's table plus TanStack Table, assembled by us.
- **Markup carries many Tailwind classes.**
- **`shared` loses its simplest rule.** "Types only" was easy to check; the new rule has
  edges — "only presents" — that review must hold.
- **Branding values written into a `<style>`** are an injection point; the API's check of
  every value's form is what keeps it closed.

**Neutral**

- Each app's Tailwind build must scan `code/shared/` for the classes its components use.
- The variants, the branding storage and the AI's part are designed in their own spec;
  this decision fixes only the mechanism.

## Alternatives considered

**Ant Design.** Since v6 (November 2025) its styles are CSS variables by default, with a
zero-runtime mode, so server rendering is no longer the obstacle. The strongest admin
set of the options. Rejected: it is built for the desktop — its mobile set is a separate
library, `antd-mobile`, with other components — so it does little for the guest menu,
the hardest requirement; its components are an outside package whose HTML we cannot
change; and its look is recognisably its own.

**Ant Design for the admin, Tailwind and shadcn for the guest menu and `partners`.** The
admin would come faster. Rejected: two styling systems, two themes, two ways to build
forms.

**Mantine.** A complete library, styled without run-time CSS-in-JS and themed by CSS
variables. Rejected: an outside package, harder to leave, and its HTML is not ours for
the section variants.

**MUI.** Styled with emotion, CSS-in-JS at run time, which needs extra setup for server
rendering in the App Router; a Material look that branding fights. Rejected.

**Radix primitives with CSS Modules.** Full control, but every style written by hand.
Rejected as the most work for the same result.

**A new library `code/ui/` (`@menu-labs/ui`)** for the components, leaving `shared`
types-only. Recommended during the discussion; the developer chose `code/shared/` with
two entry points instead.

**Fonts from Google Fonts**, or any font the AI names. Rejected for now: a request to an
outside server on every guest page, and a font without Armenian letters would break the
page. How the AI may choose fonts is decided with branding by AI.

## Open questions

- **Fonts for the AI** — a closed list we serve ourselves, how each font's support for
  Armenian, Cyrillic and Latin is checked, pairs for fonts without Armenian. Decided when
  branding by AI is designed.
- **The sections and their variants** — which sections, how many variants each, and
  whether staff may choose a variant by hand as well as the AI. The branding spec.
- **Partner branding** — where it is stored and who sets it
  ([ADR-0014](ADR-0014-partners-signup-app.md) wants the sign-up page in the partner's
  look).
- **Whether the admin is branded**, and in whose look — the partner's or the
  restaurant's.
- **A dark theme.**
