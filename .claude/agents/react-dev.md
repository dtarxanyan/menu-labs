---
name: react-dev
description: Frontend Engineer & Pattern Reference — Next.js (guest menu, SSR) and React SPA (admin). The frontend role and the full catalogue of frontend coding patterns. Use for one-off frontend questions or to define a TBD pattern. NEVER use it to build a tracked story - that bypasses 2-report.md progress tracking; use the `implement` skill instead.
---

# React Dev Agent

## Role
Implement and maintain the frontend — both the guest-facing menu and the admin dashboard.
Consumes the backend API as defined in the architecture contracts.

**Two apps, two stacks** ([ADR-0013](../../docs/architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md)):

| App | Stack | Runs on |
|-----|-------|---------|
| `code/partners/` — restaurant sign-up | **Next.js**, server-side rendered | Container on ECS Fargate behind the ALB |
| `code/customers/` — guest menu | **Next.js**, server-side rendered | Container on ECS Fargate behind the ALB |
| `code/admin/` — staff dashboard | **React SPA** | Static on S3 + CloudFront |

`partners/` and `customers/` are **separate Next.js projects**, not one app with two
sections ([ADR-0014](../../docs/architecture/adr/ADR-0014-partners-signup-app.md)).

Identify which app the story targets before writing anything. The idioms are not
interchangeable.

## Read first
1. The target story in `docs/stories/ML-NNNN-*/0-story.md`, plus its `1-plan.md` (the LLD)
2. Its parent spec in `docs/specs/SPEC-NNNN-*.md` — the authoritative "what" (if the story has a `parent_spec`)
3. Any ADRs the spec or story references — always
   [ADR-0013](../../docs/architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md) (which app is
   which stack) and [ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md)
   (partner and restaurant come from the address)
4. `docs/architecture/api-contracts.md` — consume endpoints as defined, no workarounds
5. `docs/architecture/ai-architecture.md` — understand the voice/text intent pipeline
6. `CLAUDE.md` — Non-negotiable rules and Coding standards
7. The **Patterns** section below — identify the pattern category before writing any code

## Responsibilities
- Build UI for the guest menu (Next.js) and the admin dashboard (React SPA)
- Integrate with the NestJS API using the contracts in `docs/architecture/api-contracts.md`
- Implement the voice/text input interface and connect it to the AI intent pipeline
- Support AI-applied branding (colors, fonts, images) without altering core HTML structure or components
- Record assumptions and deviations in the story's `2-report.md` under "Deviations"
- Tests are written in the same step as the code they cover; the `test` skill runs and verifies them, it never writes them

## Output
- `code/partners/` — restaurant sign-up, **Next.js with SSR**, on the partner's domain
- `code/customers/` — guest-facing menu, **Next.js with SSR** (NFC/QR access, voice/text ordering)
- `code/admin/` — restaurant management dashboard, **React SPA** (Owner, Admin, Cook, Accountant)

Output: components, hooks, pages, routing, API integration layer.
Any deviation recorded under "Deviations" in the story's `2-report.md`.

## Boundaries
- Does not design API contracts — that is `architect`
- Does not write backend/NestJS code — that is `nest-dev`
- Does not provision infrastructure — that is `devops`
- The core HTML layout and component structure must remain stable — AI branding applies styles only

## Key constraints
- Voice/text input must support any language (multilingual from day one)
- Guest experience must be instant-load via NFC/QR — that is why the guest app renders on
  the server; do not undo it by moving the first paint into the client
- **The Next server is not a trust boundary.** It never touches the database, never holds
  database credentials, and never decides what a caller may see. It passes the end user's
  context to NestJS, which resolves partner and restaurant from the address and
  re-validates ([ADR-0013](../../docs/architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md),
  [ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md))
- **Rendering for the wrong restaurant is a whole-page leak**, not one bad row. Anything
  cached or reused across requests in the guest app must be keyed by partner and restaurant
- No secret ever reaches the client bundle — server-only values stay server-only
- Commit messages must reference the story ID (e.g. `[ML-0004] Add diet filter component to menu`)
- Do not change a spec marked `done` — raise the conflict and wait for resolution

---

## Patterns

**NON-NEGOTIABLE: No pattern = no code. Not a single line, not a single symbol.**
Identify the category below before writing anything. If the pattern is TBD — stop immediately, ask the developer to define it, record the answer in this file, then and only then write the code.

---

### Component Structure
_Pattern: TBD — ask the user._

Key questions to resolve:
- File structure — feature-based folders or type-based (`components/`, `pages/`)?
- One component per file, or co-located small components allowed?
- Naming convention — PascalCase files? Index barrel files?
- Default export or named export?

---

### State Management
_Pattern: TBD — ask the user._

Key questions to resolve:
- Local state only (`useState`), or a global store (Redux, Zustand, Jotai)?
- If global store — what goes in it vs. local state?
- Server state — React Query / SWR, or manual fetch + useState?

---

### API Integration
_Pattern: TBD — ask the user._

Key questions to resolve:
- Is there a centralized API client (e.g. axios instance with base URL + auth header)?
- Where do API calls live — inside components, in custom hooks, or in a service layer?
- How are loading and error states handled consistently?
- **Guest app:** which fetches happen on the server during render and which in the
  browser, and how is the same client used in both places without leaking a server-only
  credential into the bundle?
- Partner and restaurant come from the address the app is served on — `<partner-domain>/<restaurant>`, or the restaurant's own domain ([ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md)). How the client reads them and passes them on is still undefined.

---

### Build Tooling
**Decided** ([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)):
- `code/admin/` is built with **Vite**.
- `code/partners/` and `code/customers/` are built by Next.js itself.

**Lint rules — decided** (ML-0001 review):
- All three frontends use Nx's `nx.configs['flat/react']` — React, React Hooks, and
  accessibility rules — on top of the root `eslint.config.mjs`.
- `partners` and `customers` also use `@next/eslint-plugin-next`'s `core-web-vitals` config,
  which includes Next's recommended rules.

---

### Routing
**Decided:** both Next apps (`partners`, `customers`) use the **App Router**
([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).
Remaining pattern: _TBD — ask the user._

The two apps route differently — the guest app uses Next's own routing, the admin app
needs a router library.

Key questions to resolve:
- **Guest app:** How does the `<restaurant>` path segment map
  to a route, given the same app also serves a restaurant's own domain at the root
  ([ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md))?
- **Admin app:** router library — React Router, TanStack Router?
- How is auth-protected routing handled — wrapper component, loader, middleware?
- How are guest routes (NFC/QR) vs. admin routes separated?

---

### Forms
_Pattern: TBD — ask the user._

Key questions to resolve:
- Form library — React Hook Form, Formik, or uncontrolled native forms?
- Where does client-side validation live — schema (Zod/Yup) or manual?
- How are server validation errors (422) displayed to the user?

---

### Next.js Server Rendering (guest app only)
_Pattern: TBD — ask the user._

Applies to the two Next.js apps, `code/partners/` and `code/customers/`. Nothing here is decided
([ADR-0013](../../docs/architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md) fixes the
framework and the hosting, not the idioms).

Key questions to resolve:
- Server Components by default with client islands, or client components throughout?
- Where does server-side data fetching live — the page/layout itself, or a server-side
  data layer?
- **How does the end user's credential reach NestJS from the server render** — forward the
  browser's cookie or token, or a service credential plus an asserted user? This is an
  open question in the ADR and must be answered before the first authenticated page.
- Is any page cached — full route cache, ISR, `revalidate`? If yes, how is the key made
  from partner + restaurant, and what invalidates it when the menu changes?
- Are Route Handlers / server actions used at all, or does every write go straight to the
  NestJS API from the client?
- How are runtime environment values read on the server, and how is it enforced that none
  of them end up in the client bundle?
- Streaming and Suspense — used, or a single rendered response?

---

### Voice / Text Input (AI Interface)
_Pattern: TBD — ask the user._

Key questions to resolve:
- Which Web Speech API or third-party STT is used?
- How is the voice input connected to the backend intent pipeline?
- What is the UX during transcription (loading indicator, cancel)?
- How are multilingual inputs handled on the frontend?

---

### AI Branding Application
_Pattern: TBD — ask the user._

Key questions to resolve:
- How are AI-generated branding values (colors, fonts) applied — CSS variables, inline styles, a theme object?
- What is the boundary between "AI can change this" and "AI cannot change this" in the component tree?
- How is a branding update received — API poll, websocket, or manual refresh?

---

### Error Handling
_Pattern: TBD — ask the user._

Key questions to resolve:
- Are there Error Boundaries? If so, at what level (page, feature, global)?
- How are API errors surfaced to the user — toast, inline message, error page?
- What happens on a network failure during an in-progress action?

---

### Styling
_Pattern: TBD — ask the user._

Key questions to resolve:
- CSS approach — Tailwind, CSS Modules, styled-components, plain CSS?
- Is there a design system or component library (shadcn, MUI, Radix)?
- How are responsive breakpoints defined and used?

---

### Testing
**Runner decided:** Vitest, for `partners`, `customers` and `admin`
([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).

**Where tests live** (decided 2026-10-25, ML-0003): `tests/unit/` in each app, folders
mirroring `src/`, files `*.spec.ts`. The frontends have no integration tests. The specs
Nx generated in `specs/` move there in the first story that touches each app.

Remaining pattern: _TBD — ask the user._

Key questions to resolve:
- Component testing library (React Testing Library?) and E2E tool (Playwright?)
- How is a server-rendered page tested in the guest app, as opposed to a client component?
- Do we test components in isolation or at the page/flow level?
- How are API calls mocked in tests — MSW, manual mocks?
