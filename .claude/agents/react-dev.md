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
**Decided for `code/partners/`** (2026-11-10, planning ML-0009):

- **Next's pages are thin.** `src/app/<route>/page.tsx` is a server component that loads
  the page's translations and renders the feature's component — nothing more.
- **Folders by feature, not by kind:**
  ```
  code/partners/src/
    app/        pages and the layout (Next requires it)
    sign-up/    sign-up-form.tsx, sign-up-form-schema.ts
    sign-in/    sign-in-form.tsx, sign-in-form-schema.ts
    language/   language-switcher.tsx, the language cookie
    settings/   reading settings on the server, the React context for the browser
    api/        the app's SDK client and the React context that hands it out (API Integration)
    forms/      what every form shares: field-rules.ts (the API's limits and codes),
                form-errors.ts, use-api-form-submit.ts, go-to-address.ts (Forms)
    landings/   the partner's page: landing-variants.ts (name → variant),
                load-partner-links.ts, and one folder per variant — menulabs/ (ML-0021,
                "The partner's landing page" under Styling)
  ```
  `api/` also holds `server-api-client.ts`, the server's own client (API Integration,
  ML-0021). The root page `app/page.tsx` draws the landing page; sign-up and sign-in
  have no pages of their own — they are the landing page's dialog (ADR-0030).
  A folder for what several features share is named after what it holds (`forms/`),
  never `utils/` or `common/`.
- **File names in kebab-case**, as in the backend (`sign-up-form.tsx`); components in
  PascalCase (`SignUpForm`).
- **Named exports.** `export default` only where Next requires it — `page.tsx`,
  `layout.tsx`.
- **One exported component per file.** A small component used by that file alone may
  sit beside it, not exported.
- **Server components by default.** `'use client'` only where state or the browser is
  needed — forms, the language switcher.
- **A value a server component needs never lives in a `'use client'` file.** Imported
  from one, it arrives as a client reference, not the value — so a constant both sides
  use gets a plain file of its own (`sign-in/restaurant-parameter.ts`, ML-0009).
- **Leaving for another app's address** — the restaurant's admin — goes through
  `goToAddress` (`forms/go-to-address.ts`), a whole-page `window.location.assign`;
  its own function so tests can replace it, which jsdom does not allow for
  `window.location`.

**`code/admin/` follows the same rules** (decided 2026-11-10, planning ML-0010) —
folders by feature (`home/`, `language/`, `settings/`, `api/`, and `app/` for the root
— `App` and the error boundary), kebab-case files,
named exports, one exported component per file. A Vite SPA has no server components, so
`'use client'` does not apply. Since ML-0029 (2026-12-03): `app/` also holds the routes,
the layout and the header; `session/` signing in, the allowed actions and the session's
context; `access/` what each page needs (`actions.ts`), `RequireAction` and the
not-available page; `forms/` what every admin form shares (Forms); one folder per page
beside `home/` (`tables/`). A page with many dialogs keeps them in one file beside it
(`tables/tables-dialogs.tsx`: the open dialog as a union, `TablesDialog`, and the
component that draws it), so the page file holds the list (ML-0029 review).

**`code/customers/` follows the `partners` rules** (decided 2026-11-18, planning ML-0018) —
thin pages, folders by feature (`home/`, `menu/`, `not-found/`, `language/`,
`settings/`, `api/`), kebab-case files, named exports. Server components by default;
client ones only where the browser is needed: the language switcher, the category bar,
the menu's view (it holds the guest's photos-or-list choice), the view switch, the menus
sheet, the moving photo.

---

### State Management
**Decided for `code/partners/`** (2026-11-10, recorded in the ML-0009 docs audit):

- **Local state only.** A form's values, errors and "sending" live in React Hook Form; a
  page's own flags (the common error, "leaving") in `useState`. No global store, no
  server-state library (React Query, SWR): its pages only send forms.
- **One React context, for the settings** the server read for the request (Settings in
  the Next apps). The language lives in a cookie, read on the server (Translations).

**`code/admin/` the same** (decided 2026-11-10, planning ML-0010): local state only, and
React contexts for the settings from `config.json` and for the SDK client — and, since
ML-0029, for the signed-in session and the allowed actions (`session/session-context.tsx`),
set by the layout before any page is drawn. **A page with data reads it again after every
successful save** (decided 2026-12-03, planning ML-0029), as `customers`' edit mode does;
nothing is patched in the browser.

**`code/customers/` the same** (decided 2026-11-18, planning ML-0018): local state only, no
store and no server-state library — the server reads the data while it renders. The
guest's choice of view lives in the menu view's state, and in a `menuView` cookie the
server reads on the next visit.

Still open, for an app not yet built (every app today has its answer above):
- Local state only (`useState`), or a global store (Redux, Zustand, Jotai)?
- If global store — what goes in it vs. local state?
- Server state — React Query / SWR, or manual fetch + useState?

---

### API Integration
**Every frontend calls the API through the SDK at `@menu-labs/shared/api`**
([ADR-0021](../../docs/architecture/adr/ADR-0021-frontend-api-sdk.md), accepted,
2026-11-10, planning ML-0010). It replaces the per-app client `partners` had in ML-0009.

- **The SDK** holds every request and response type, `createApiClient` and one function
  per endpoint grouped by API module (`api.auth.signIn`). Every call through it carries
  the request-host header, JSON, and — when the app asks — cookies, and comes back as
  success `{ data }`, error `{ statusCode, message?, fields? }`
  ([api-contracts](../../docs/architecture/api-contracts.md)) or no answer at all.
  Components call these functions, never `fetch`.
- **The SDK reads nothing itself; the app creates its client once** and passes
  everything: the API's address, the header's name (`REQUEST_HOST_HEADER`), the address
  the person has open, and whether cookies go with the call. It knows nothing of React,
  forms or translations.
- **The app hands the client to its components through a React context**, beside the
  settings it was built from. In a Next app the context gives `GetApiClient`, a function
  that makes the client on first use: a client component is rendered on the server too,
  where `window` does not exist; first use is always in the browser (ML-0010).
- **The SDK's own files import each other by package path**
  (`@menu-labs/shared/api/client`), as shadcn's do — Turbopack does not map `./client.js`
  to `client.ts` inside a package. Apps import only `@menu-labs/shared/api`.
- **Browser apps** (`partners`, `admin`): `apiAddressFromTemplate` fills
  `API_ADDRESS_TEMPLATE` with `window.location.hostname`; the request host is the same;
  cookies go with every call (`credentials: 'include'`), so the browser sends and accepts
  them on a cross-origin call locally.
- **In `partners`, calls go from the browser straight to the API**, from client
  components — on AWS through the proxy at `/api` on the page's own domain, locally to
  the API's port ([ADR-0016](../../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)).
  No Server Actions, no route handlers: the API sets the `ssoToken` cookie, and the
  browser must receive it from the API itself, not from the Next server.

Still open, for an app not yet built (every app today calls the API through the SDK as
above):
- Is there a centralized API client (e.g. axios instance with base URL + auth header)?
- Where do API calls live — inside components, in custom hooks, or in a service layer?
- How are loading and error states handled consistently?

**`code/customers/`'s edit mode calls the API from the browser** (decided 2026-11-21,
planning ML-0019), as `partners` does: the browser's client with cookies, from the
settings context; every call through `editing/call-or-sign-in.ts`, which sends the person
to the restaurant's `signInUrl` on a 401. **The one call not through the SDK** is a photo's
upload: `editing/upload-file.ts` posts the file as the form's `file` to the one-time
address the API gave, straight to the image service (ADR-0024), with an `XMLHttpRequest` —
the SDK speaks only to the API, and `fetch` tells no upload progress.

**After a save edit mode reads the page again** (ML-0019) — **except a move** (decided
2026-11-21, planning ML-0020): after a drop, a typed place or ↑ ↓, `EditMode.move` draws
the new order at once (`editing/sort-order.ts`, `movedInList` — the API's rule), then
sends the move and reads the page again, which replaces it with what is stored. A failed
move: the read puts the item back, and "Could not save" shows. So a dropped item does not
jump back while the API answers.

**`code/customers/` reads the API on the server, while it renders** (decided 2026-11-18,
planning ML-0018):
- **The page loads its data:** `page.tsx` calls a load function of its feature
  (`menu/load-menu-page.ts`), which calls the SDK and gives `null` for the API's 404 —
  the page then calls `notFound()`. Any other failure throws, to `error.tsx`. No Route
  Handlers, no Server Actions.
- **One client per request, on the server only:** `api/server-api-client.ts` starts with
  `import 'server-only'`, so it can never reach the browser's bundle. Its address is
  `INTERNAL_API_ADDRESS`; the request host is the address the guest opened (the request's
  `host` header) — the API resolves partner and restaurant from it, as for every caller
  (ADR-0012, ADR-0016); the language is the page's, for `Accept-Language`.
- **No cookies are sent.** The server render asserts nobody (ADR-0013, ADR-0023): it reads
  only open endpoints, which answer what any guest may see. A registered guest's pages
  will decide how a person's sign-in reaches the API — with their spec.

**`code/partners/` reads the API on the server too, for what the page shows before any
click** (decided 2026-11-22, planning ML-0021): the partner's name for the tab's title and
the footer, from `GET /api/pages/links`. The same shape as `customers` — a load function
of the feature, `api/server-api-client.ts` with `import 'server-only'`,
`INTERNAL_API_ADDRESS`, the request's `host` as the request host, no cookies. Sign-up and
sign-in still call the API from the browser (above): the browser must receive the
`ssoToken` cookie from the API itself.

---

### Settings in the Next apps
**Decided for `code/partners/`** (2026-11-10, planning ML-0009).

- **A value that differs between environments is a setting**, read on the server **at
  request time** — never a `NEXT_PUBLIC_…` variable, which is baked in at build time and
  would need one image per environment. One image runs on dev, stage and prod.
- **Local values live in `code/partners/.env`**, a developer's copy of the committed
  `code/partners/.env.example` — no secrets in it; no `.env` is in git (ADR-0025). On AWS the values are given to the container.
- **Required settings are checked at server start** in `instrumentation.ts`; a missing
  one stops the server with "Missing required settings", as the API does.
- **A setting the browser needs** is passed from the root layout to client components
  through a React context. Only those settings are passed, never the whole environment.
- **The API's address is `API_ADDRESS_TEMPLATE`**, with `{pageHost}` for the host the
  page is open on: locally `http://{pageHost}:3000/api`, on AWS `https://{pageHost}/api`.
  The browser fills it with `window.location.hostname`, so it works on any host the page
  is served on — a partner domain, a restaurant's subdomain or its own domain
  ([ADR-0016](../../docs/architecture/adr/ADR-0016-restaurant-subdomains.md)).

---

**`code/customers/`** (decided 2026-11-18, planning ML-0018) — the same rules, with
`INTERNAL_API_ADDRESS` (locally `http://localhost:3000/api`, on AWS the API's internal
address), for the server only, and `REQUEST_HOST_HEADER`, checked as the server starts.
The browser calls the API too, for a guest's table (ML-0031) and edit mode (ML-0019), so
it gets, as in `partners`, `API_ADDRESS_TEMPLATE` and `REQUEST_HOST_HEADER` through the
settings context, and the SDK's client with cookies through the client context.
`proxy.ts` builds the address of a table's scan from the same template (ML-0031).

**`code/partners/`** gains `INTERNAL_API_ADDRESS` the same way, for the server only
(decided 2026-11-22, planning ML-0021), beside `API_ADDRESS_TEMPLATE` and
`REQUEST_HOST_HEADER`.

---

### Settings in the admin
**Decided** (2026-11-10, planning ML-0010). The admin is static files with no server, so
nothing reads its settings per request.

- **One build for every environment**, as for the Next apps: no `VITE_…` variable holds
  a value that differs between environments — it would be baked into the JavaScript.
- **The settings are a file beside the app, `config.json`**, at `/admin/config.json`.
  The admin loads it when it starts and renders nothing before it has it. Locally it is
  `code/admin/public/config.json`, committed — local values, no secrets; on AWS the
  deploy writes the environment's own (an infrastructure question before the first
  deploy).
- **The same settings and template as the Next apps**: `API_ADDRESS_TEMPLATE` with
  `{pageHost}`, `REQUEST_HOST_HEADER`.
- **A missing or unusable setting shows the error page**, never a half-working admin.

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
**Admin — React Router** (decided 2026-12-03, planning ML-0029: the admin will grow past
a few pages). `react-router` 7 in declarative mode, `app/admin-routes.tsx`:
`<BrowserRouter basename="/admin">` (Vite's `base`), one layout route, `AdminLayout`,
around every page — it signs the person in (signing in, leaving to sign in and a failure
are its states, as `HomeScreen`'s were), asks `GET /api/rbac/allowed-actions` once, and
only then draws the header and the `<Outlet />`. An unknown path goes home.
- **A page some roles may not open** is wrapped in `RequireAction action="…"` — the API's
  action name (`<controller>.<method>`, ADR-0022), kept in `access/actions.ts`. Anyone
  without it gets the not-available page in its place; its link in the header is not
  drawn. The admin only hides: the API refuses the calls by itself.
- **On AWS** every path under `/admin/` must be answered with `index.html` — for the
  admin's first deploy.
- **A print page** (decided 2026-12-19, planning ML-0030; the table cards,
  `tables/print/`) is an ordinary page of the layout, opened in the same tab. What it
  prints is drawn in millimetres (`width: 210mm`), so the screen shows the sheets as they
  will print; a pure function places things on the sheet and is unit-tested. The page
  renders `<style>{'@page { size: A4; margin: 0; }'}</style>` while it is open; the header,
  the page's own controls and the captions are `print:hidden`, the layout's `<main>` drops
  its width and padding in print, and each sheet is `print:break-after-page`. "Print"
  calls `window.print()`; there is no PDF library: the browser's dialog saves the PDF.
- **A table's QR code** (ML-0030) is `qrcode.react`'s `QRCodeSVG`, as on the landing page,
  but always black on white and at level `H`, since a fork and knife covers its centre
  (`tables/print/table-qr-code.tsx`); the card and the SVG download draw the same component.
- **A choice kept in the browser** (decided 2026-12-19, planning ML-0030): a setting that
  belongs to this browser, not the person or the restaurant — the cards on a sheet — is in
  `localStorage`, read and written by one small module beside its page, with a default
  for nothing stored, a value not ours, or storage refused.

Key questions to resolve:
- **Guest app:** How does the `<restaurant>` path segment map
  to a route, given the same app also serves a restaurant's own domain at the root
  ([ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md))?
- **Admin app:** router library — React Router, TanStack Router?
- How is auth-protected routing handled — wrapper component, loader, middleware?
- How are guest routes (NFC/QR) vs. admin routes separated?

**A resource with a page of its own is a link to it** (decided 2026-11-16, planning
ML-0016, the developer's rule for every app — `partners`, `customers`, `admin` — and every
component). Wherever a resource is shown — its name, its id in a list, or a related
resource's name in another's row (the menus a category stands in, the guest on an order)
— it links to that resource's page, when such a page exists. A resource with no page yet
(a category, a dish) is plain text until it gets one. The API's answer carries what
builds the address (`nest-dev.md`, Serialization); paths on the same address are built by
the app, addresses of another app come from `GET /api/pages/links`.

---

### Forms
**Decided** (2026-11-10, planning ML-0009; the library by
[ADR-0020](../../docs/architecture/adr/ADR-0020-frontend-design-system.md)):

- **shadcn's form, on React Hook Form with Zod.** The Zod schema sits next to the form
  that uses it.
- **The browser checks the same rules the API does**, with the API's limits as named
  constants in the app. The API stays the authority: its errors are always shown too.
  When an API rule changes, the app's copy changes with it.
- **The same error codes as the API** — `required`, `invalidEmail`, `tooShort`,
  `tooLong`, `doesNotMatch`, `invalidCharacters` — so one set of texts serves the browser's checks and the
  API's.
- **Every field explains itself** (decided 2026-11-15, implementing ML-0015; the PRD's
  goal of a simple, clear interface, above all in the admin):
  - **a placeholder with a real example** of what goes in it (`Ресторан «Арарат»`,
    `name@example.com`), or the rule when an example would say nothing (`At least 8
    characters`);
  - **a short description under the field only where a person could still go wrong**
    with the placeholder alone — a clear field gets nothing more;
  - **an error says what is wrong and how to fix it** — the allowed characters, not
    "Invalid";
  - placeholders and descriptions are texts in the translation files, like every other.
- **Checked on submit**; after that, a field with an error is checked again on every
  change.
- **Where errors show:**
  - **every field error under its field** — the browser's, and each code in the API's
    `fields` (set with `setError`);
  - **a common error above the submit button**, when there is one — the API's `message`
    for an error with no `fields` (`wrongEmailOrPassword`, `tooManyAttempts`,
    `emailAlreadyRegistered`), a network failure, `internalError`. Shown in addition to
    field errors, never instead of them.
- **While the request is in flight the submit button is disabled**, so a form is never
  sent twice — and it stays disabled once the API has said where to go, while the
  browser leaves.
- **In the code** (ML-0009): every form submits through `useApiFormSubmit`
  (`forms/use-api-form-submit.ts`), which goes where the API said or hands the failure to
  `applyApiError` (`forms/form-errors.ts`). The Zod schema is built with the page's
  texts, not codes, because shadcn's `FormMessage` shows a message as it is; the API's
  limits and the codes live in `forms/field-rules.ts`.
- **Forms in `admin`** (decided 2026-12-03, implementing ML-0029): the same rules, with
  `admin/src/forms/` copied from `partners` — `field-rules.ts` (the API's limits and
  codes), `form-errors.ts` (`applyApiError`, and `failureText` for a failure with no form
  to show it in) — and the admin's own `use-api-form-submit.ts`: the admin stays on the
  page, so it takes `onSaved` (the page closes the form and reads its data again),
  `onFailed`, and `fieldOfMessage`, which puts an API `message` about one field under it
  (`areaNameTaken` under the name). A form opens in a dialog: centred on a wide screen,
  the whole screen on a phone (`tables/form-dialog.tsx`), its common error, "Cancel" and
  the action at the bottom, stacked on a phone, the action on top
  (`tables/form-buttons.tsx`). A choice from a list is shadcn's Select inside the form's
  field (`MenuField`, `AreaField`); Radix's Select takes no empty value, so "none" is the
  value `'none'`.
- **Edit sheets in `customers`** (decided 2026-11-21, ML-0019 review): a sheet's "Save"
  is several calls in turn — create, texts by language, price, settings, photo — so it
  does not use `useApiFormSubmit`; and its fields are edit mode's own, from
  `shared/ui/editing` (`LanguageTabsField`, `TimeWindowField`, `SwitchField`,
  `PhotoField`), each with its label and its error, joined to React Hook Form with
  `register` or `Controller` — not shadcn's `FormField` (ML-0019 document phase):
  - `editing/sheet-calls.ts` (`useSheetCalls`) sends each and shows a failure by the rules
    above, as `applyApiError` does; it writes only the languages whose texts changed
    (`textChanges`);
  - `editing/sheet-record.ts` (`useSheetRecord`) reads a record's texts in every language
    when the sheet opens, and creates a new one in the restaurant's language once — a
    "Save" pressed again after a later call failed writes to it, never a second record;
  - a photo is uploaded as soon as it is chosen, checked first in the browser
    (`photoTypes`, `maximumPhotoBytes`), and attached on "Save" (`editing/sheet-photo.tsx`);
    "Save" waits while it uploads, and only the last file chosen counts.

---

### Translations
**Decided for `code/partners/`** (2026-11-10, planning ML-0009). The other apps decide
in their first story.

- **Library: next-intl**, without the language in the address — the page stays `/`,
  never `/hy/`.
- **Languages:** Armenian `hy` (the default), English `en`, Russian `ru` (SPEC-0001,
  FR17).
- **The choice is remembered in a cookie.** The server reads it on every request and
  renders the page in that language from the first byte; no cookie means Armenian. Not
  `localStorage`: the server cannot read it, so the page would paint in Armenian first
  and switch after.
- **Where the texts live:** `code/partners/intl/<folder>/<lang>.json`, one folder per
  feature: `landing` (the partner's page), `signup` and `login` (the forms in its
  dialog); text used by more than one goes in `code/partners/intl/common/<lang>.json`.
- **Every text a person sees is a key** in those files, never a string in the code —
  with one exception (developer, 2026-11-22, ML-0021): what a landing page's demo
  *shows*, the same whatever language the page is read in — a guest's menu in Armenian
  and French, a French chat, a printed Armenian menu — is constants beside the demo
  (`<demo>-content.ts`). What the visitor reads around it, and whatever the restaurant's
  own staff see in it, are keys.

**`code/customers/` the same as `partners`** (decided 2026-11-18, planning ML-0018):
next-intl, cookie `language`, Armenian first (SPEC-0002, FR17), `intl/<page>/<lang>.json`
and `intl/common/`. The menu's own texts come from the API in the page's language, else
the restaurant's.

**Decided for `code/admin/`** (2026-11-10, planning ML-0010) — the same rules, on a SPA:

- **Library: `use-intl`** — next-intl's own core for plain React: the same text format
  and the same `useTranslations`.
- **The same languages, default and cookie** — `language`, `hy`/`en`/`ru`, 400 days,
  anything else Armenian — read in the browser, so one rule holds in both apps.
- **Where the texts live:** `code/admin/intl/<screen>/<lang>.json`, and
  `code/admin/intl/common/<lang>.json` — the header and the not-available page too; the
  screens are `home` and `tables` (ML-0029).
- **One exception to "every text is a key"** (developer, 2026-12-20, ML-0030): what a
  printed table card says in English whatever the restaurant's language — "Scan for
  Menu", "Powered by Menu Labs" — is constants beside the card
  (`tables/print/card-texts.ts`). The table's name on the card is a key, taken in the
  restaurant's language with `createTranslator`, not the page's.
- **The SDK's client sends the page's language** as `Accept-Language` (ML-0029), so the
  API names menus in it; a new language makes a new client.
- **Every text is in the bundle**, all three languages — a few kilobytes — so a switch
  needs no request: `LanguageProvider` remembers the choice and the texts change in
  place, with no reload (ML-0010).
- **Each address remembers its own language.** The cookie belongs to its host, so a
  language chosen on the partner's sign-in page does not reach a restaurant's admin.
  Carrying it across is a later improvement, not in the spec.

---

### Next.js Server Rendering
Applies to the two Next.js apps, `code/partners/` and `code/customers/`
([ADR-0013](../../docs/architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md) fixes the
framework and the hosting, not the idioms).

**Decided for `code/partners/`** (2026-11-10, ML-0009):

- **Server components by default**, `'use client'` only for forms and the language
  switcher (Component Structure).
- **The server fetches nothing from the API yet**: every call goes from the browser
  (API Integration). The partner's branding, when it comes, will be the first server
  fetch.
- **Nothing is cached.** The root layout calls `connection()`, so every page renders per
  request — with this request's settings and language cookie, never the build
  machine's.
- **No Route Handlers, no Server Actions** (API Integration).
- **Runtime values** are read on the server at request time, and only the two the
  browser needs are handed to it (Settings in the Next apps).
- **No streaming or Suspense** — one rendered response.

**Decided for `code/customers/`** (2026-11-18, planning ML-0018):

- **Server components by default, client islands** where the browser is needed
  (Component Structure).
- **Data is read on the server, in the page** — API Integration.
- **The server sends no person's credential**: only open endpoints, no cookies (API
  Integration).
- **Nothing is cached** — `connection()` in the root layout; no full route cache, ISR or
  `revalidate` (SPEC-0002, FR13). A cache would have to be keyed by partner and
  restaurant (Key constraints).
- **No Route Handlers, no Server Actions.** Edits go from the browser straight to the API
  (ADR-0023, ML-0019).
- **`src/proxy.ts`** (decided 2026-12-21, planning ML-0031; Next 16's name for middleware)
  runs before every page and does one thing: an address with `?table=` — a table's QR
  code, on any guest page — is answered with a 302 to the API's scan at the same host
  (`spot/scan-address.ts`). A redirect that holds for every page goes there, not into each
  `page.tsx`; it calls no API and reads no cookie.
- **Runtime values** are read on the server at request time; the server-only ones live
  in files that import `server-only`.
- **No streaming or Suspense** — one rendered response.
- **Edit mode is a chunk of its own** (decided 2026-11-21, ML-0019): every page is wrapped
  in `EditModeHost`, which asks the allowed actions once in the browser; "Edit" shows only
  with an editing action, and pressing it loads `editing/edit-mode.tsx` through
  `next/dynamic` (`ssr: false`). A guest's browser fetches no part of it.
  "Done" calls `router.refresh()`, so the guest's page is rendered again with what was
  saved. Each tool needs its action allowed (`editing/edits.ts`, `actionOfEdit`).
- **A guest's page calls the API from the browser twice**, once each per page load: the
  allowed actions (above), and the guest's current table (ML-0031) —
  `spot/current-spot-context.tsx`, in the root layout, so edit mode does not ask again.
  Both need a cookie the server render does not send. What such an answer adds to a page
  already drawn takes no room of its own: nothing moves when it arrives.
- **An unpublished page for staff** (decided 2026-11-21, ML-0019): the server still
  answers the 404 page, knowing nobody. The 404 page wraps itself in
  `editing/unpublished-page-for-staff.tsx`, which reads the address (`/` or
  `/menu/<slug>`) and asks the allowed actions; staff get the edit-mode chunk in its
  viewing state — the page from the staff endpoints, marked "Not published", no tools,
  "Edit" to start; a guest keeps the 404.
- **A page and its `generateMetadata` read the same data once** (decided 2026-11-19, ML-0018
  review): the page's load function wrapped in React's `cache` at the top of `page.tsx`
  (`loadMenuPageOnce`) — `cache` keeps an answer for one request only, so nothing is
  shared between requests or restaurants.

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
**Decided** ([ADR-0020](../../docs/architecture/adr/ADR-0020-frontend-design-system.md),
accepted, 2026-11-10):

- **Branding is CSS-variable values** — the theme's `--background`, `--primary`,
  `--radius`, `--font-sans` and the rest — plus, for each guest-menu section, the choice
  of one of its **predefined variants**. The AI never writes a component.
- **The boundary:** components use only the theme's variables, never a raw colour
  (`#ff0000`, `bg-red-500`). What a variable sets, branding may change; nothing else.
- **Applied on the server:** `customers` writes the restaurant's values into a `<style>`
  on `:root` while rendering, so the page arrives branded. Values are trusted only
  because the API checked each one's form; never write an unchecked value there.
- **A cached guest page is keyed by partner and restaurant.**

Still open:
- How a branding update is received — API poll, websocket, or manual refresh?
- Which sections there are and which variants each offers — the branding spec. How a
  chosen variant is rendered is decided (ML-0018): Styling, `sections/<kind>/`.

---

### Error Handling
**Decided for `code/partners/`** (2026-11-10, planning ML-0009):

- **Errors show in place, in the form** (Forms). No toasts.
- **No answer from the network, a 5xx, or a code we have no text for** → the common
  error above the submit button, "Something went wrong, try again" (a key in
  `intl/common`). The form keeps its values and the button is enabled again.
- **An error while rendering a page** — a bug, not an API answer — is caught by Next's
  `error.tsx` at the root of `app/`: "Something went wrong" in the page's language and a
  "Try again" button. No error boundaries below it.
- **An unknown address** gets Next's default 404. What a partner domain answers at its
  root is an open question of
  [ADR-0016](../../docs/architecture/adr/ADR-0016-restaurant-subdomains.md).

**`code/customers/`** (decided 2026-11-18, planning ML-0018) — the same `error.tsx`; and its
own `not-found.tsx`, the 404 of an unknown or unpublished restaurant or menu (SPEC-0002,
FR16, FR33): HTTP 404, "404" in the page's language, a link to the partner's page from
`GET /api/pages/links`.

**`code/admin/`** (decided 2026-11-10, planning ML-0010) — the same, on a SPA:
- **API errors show in place**, no toasts; no answer, a 5xx or a code with no text →
  "Something went wrong, try again".
- **One error boundary of our own at the root of the app** — a small class component, no
  library — showing the same page as `partners`' `error.tsx`: "Something went wrong" in
  the page's language and "Try again".
- **While a code is exchanged or the session loads**, the screen shows only a translated
  "Loading…" — no spinner, no flash of an empty page.
- **A confirmed one-press action that fails** (ML-0029): its confirmation has closed, so
  the error shows above the page's list; it clears when the next dialog opens.
- **An answer meaning someone else changed the data** — 404, 409 — shows its error and
  the page reads its data again (ML-0029); an action of two calls whose second failed
  reads it again after any failure, since the first has changed it.
- **A page the person may not open** (decided 2026-12-03, planning ML-0029) shows, in its
  place, "This page is not available to you" and a link home — for every admin page
  (`access/not-available.tsx`).

---

### Styling
**Decided** ([ADR-0020](../../docs/architecture/adr/ADR-0020-frontend-design-system.md),
accepted, 2026-11-10), for `partners`, `customers` and `admin`:

- **Tailwind CSS v4 + shadcn/ui.** Icons: **lucide-react**. Forms: shadcn's, on React
  Hook Form with Zod.
- **Components live in `code/shared/`, at `@menu-labs/shared/ui`** — the shadcn
  components, the section variants and the theme. They only present: data and texts
  through props, no API calls, no translations loaded, interface state only. Anything
  that fetches, translates or decides stays in the app.
- **Colours, radius and font come only from the theme's CSS variables** — never a raw
  colour (AI Branding Application).
- **Font:** Noto Sans + Noto Sans Armenian from Fontsource, under `--font-sans`, wired in
  one place in `@menu-labs/shared/ui`.
- **Mobile-first**, Tailwind's default breakpoints, none of our own. **No dark theme.**
- Each app's Tailwind build scans `code/shared/` for the classes its components use.

**Inside `@menu-labs/shared/ui`** (decided 2026-11-10, planning ML-0009):

- **shadcn components are added with its CLI** (`shadcn add button`), configured by
  `components.json` in `code/shared/`, so the code is exactly shadcn's and upstream
  fixes can be copied in again.
- **Layout:**
  ```
  code/shared/src/
    index.ts              types — @menu-labs/shared
    ui/
      components/         shadcn's components: button.tsx, input.tsx, label.tsx, form.tsx…
      theme.css           the theme's CSS variables, Tailwind's @theme, the font imports
      sections/<kind>/    the guest menu's components, one folder per kind (ML-0018)
      editing/            edit mode's pieces: the edit bar, "Edit", item tools, the hidden
                          veil and reason badges, "+" buttons, the publish row, the edit
                          sheet, the switch, language-tabs, time-window and photo fields,
                          the "Saved" notice (ML-0019); the sortable list, its grip, the
                          place field, the panel sheet, a sheet's action row, the
                          confirmation, the "No menu" / "No category" section, the row
                          with its "+" button and the whole-row choice (ML-0020)
      bottom-bar.tsx, menus-sheet.tsx, language-select.tsx,
      warning-mark.tsx                                       ours, beside them
  ```
- **A section is a kind of component a restaurant picks a variant of** (SPEC-0002, FR29;
  the API's `ComponentKind`): `sections/<kind>/<kind>.tsx` takes `variant` and draws
  `standard-<kind>.tsx` through a `Record<ComponentVariantName, …>`; a new variant is a new
  file and one line there. A variant is a whole different look — not a guest's choice such
  as photos or list, which is a prop (`view`). The page's own frame — the bottom bar, the
  menus sheet — is not a kind and has no variants (ML-0018).
- **Edit mode lays its pieces into the sections through slots** — `tools`, `veil`,
  `badges`, `after`, `actions`, `titleTools`, `photoPlaceholder` — empty on a guest's page, so a section
  draws the guest's look and the staff's from one component (ML-0019).
- **Drag and drop** (decided 2026-11-21, planning ML-0020): **@dnd-kit** (`@dnd-kit/core`,
  `@dnd-kit/sortable`), only inside `shared/ui/editing/sortable-list.tsx` — the apps never
  import it. `SortableList({ items: { id, content }[], labels, onMove(id, sortOrder) })`
  moves the items on screen — the others slide apart while one is dragged — and tells the
  app the place it was dropped at, from 1; the app calls the API. An item is dragged only
  by its `SortableGrip`, put anywhere inside it (a row's front, a card's order strip); the
  grip takes the touch, so it works by finger with no long press. Pointer, touch and
  keyboard; what a screen reader hears comes in `labels`. Beside it, `OrderField` — "Place
  [n] of m ↑ ↓", whole numbers only, the rest left to the API (SPEC-0002, FR23).
  **Dishes are dragged only in the list view**; in the photo view they get the
  `OrderField` alone (SPEC-0002, AC32). A section whose items it draws itself takes an
  `arrange` slot to lay them out in a `SortableList` (`MenuList`).
- **A warning on an item** (decided 2026-12-03, planning ML-0029): `WarningMark`
  (`shared/ui/warning-mark.tsx`) — a red triangle, a button named by its `label`, its
  `text` in shadcn's `popover`. A tap, a click or a key toggles it; a mouse also opens it
  on hover and closes it on leaving, and its click does not close it under the pointer.
  Not a tooltip: a phone has no hover.
- **An item's actions behind "⋯"** (ML-0029): shadcn's `dropdown-menu`, through the app's
  `ActionsMenu` (`admin/src/tables/actions-menu.tsx`), the button 44 px, a red item for an
  action that takes something away. It is `modal={false}`: a modal menu leaves the page
  locked under a dialog opened from one of its items.
- **A one-press action asks first** (developer, 2026-11-22, implementing ML-0020), in
  every frontend: a button that changes something at once — delete, restore, take out,
  put in, add one already made, show, hide, publish, unpublish and the like — opens a
  confirmation, and the change is made only when it is confirmed, so nothing happens by
  accident. Not asked: reordering (drag, a typed place, ↑ ↓) and saving a form, which the
  person already chose to fill in. The confirmation is shadcn's **`alert-dialog`**, added
  with its CLI to `ui/components/` (Radix is already there through `radix-ui`) — never the
  browser's `window.confirm`, which cannot be styled or translated. Centred: a title
  naming the item ("Hide «Tan» from guests?"), one line on what will happen, "Cancel" and
  the action named as a verb ("Hide"); the action in the destructive colour when it takes
  something away (take out, delete). Esc cancels; a click outside does nothing, as Radix's
  alert dialog has it, so a stray tap on a phone decides nothing (developer, 2026-11-22,
  implementing ML-0020). Its texts come from
  the app, through props. With a confirmation before it, the notice after the action
  offers no "Bring back".
- **The package exports `.tsx` files only** (`./ui/*`): a hook or helper a component alone
  uses sits in that component's file, not exported (ML-0018).
- **Theme's `@source "."`** scans all of `src/ui/`, so every app builds the classes of
  shadcn's components, ours and the sections (it named `./components` alone before
  ML-0018).
- **One component per import, no index file** (decided 2026-11-10, implementing
  ML-0009): `import { Button } from '@menu-labs/shared/ui/components/button'`. The
  package exports `./ui/components/*` and `./ui/theme.css`. shadcn's components import
  each other the same way, as shadcn does in a monorepo, so `components.json` aliases
  them to `@menu-labs/shared/ui/components`.
- **`cn` is a package, not our code** — shadcn's own `cn` on npm, which its components
  import (`import { cn } from "cn"`). `shared` holds no helper of its own.
- **Files shadcn generates keep its names and style** and are not rewritten to our
  naming and comment rules; otherwise every `shadcn add` would need the same edits
  again. Everything of ours in `ui` — the theme, the section variants — follows our
  rules.
- **Our own shared components live outside `components/`**, which is shadcn's alone —
  `src/ui/<name>.tsx`, imported as `@menu-labs/shared/ui/<name>`
  (`@menu-labs/shared/ui/language-select`); they follow our rules, lint and Prettier
  (decided 2026-11-10, planning ML-0010).

**The partner's landing page** ([ADR-0030](../../docs/architecture/adr/ADR-0030-partner-landing-variants.md);
decided 2026-11-22, planning ML-0021). It is the one place with a look of its own; the
rules above hold everywhere else.

- **A variant is a folder in the app:** `code/partners/src/landings/<variant>/`, its texts
  in `code/partners/intl/landing/`. `landings/landing-variants.ts` maps each name to its
  root component; the root page draws `menulabs`, the only one, until storing a choice is
  decided. Sections, demos and the dialog are the variant's own files.
- **Its styles live in one CSS file of its own,** `landings/<variant>/<variant>.css`,
  imported by its root component: the Fontsource imports of its fonts, its palette as CSS
  variables and the theme's variables (`--primary`, `--font-sans`, …) on
  `:root:has(.<variant>-landing)` — the document's root while the page is on it, so the
  dialogs and lists Radix opens in portals outside the page wear its look too (ML-0021,
  step 2) — dark sections' values, and its `@keyframes`. The markup stays Tailwind, reading those
  variables (`bg-(--night)`) — no raw colour in a class.
- **Fonts with no Armenian letters are followed by Noto Sans Armenian** in the same stack,
  so Armenian falls back letter by letter.
- **Animations: Motion** (`motion`, `motion/react`), only inside `landings/` — the
  developer wants the landing's movement first-rate (2026-11-22): layout moves when items
  come and go (`layout`, `AnimatePresence`), springs. A demo is a client component; its
  scenario is a list of steps with delays, played in a loop by the variant's own hook,
  which clears its timers when the demo leaves the page, pauses while the demo is off
  screen (`IntersectionObserver`) and, with `prefers-reduced-motion`, shows the last
  frame at once. Tests drive it with Vitest's fake timers.
- **An animation never changes the size of what holds it** (developer, 2026-11-23: the
  page moving under the reader is an anti-pattern). Every demo has a fixed size — a phone
  its height, a screen its height, a line of text one line (`truncate`) — and what comes
  and goes moves only inside it (`overflow-hidden`, absolute layers). Checked by
  measuring the page's height at several moments of each demo.
- **Images belong to the variant:** `landings/<variant>/photos/`, resized, WebP,
  imported (`import tan from './photos/tan.webp'`) and drawn with `next/image`, so Next
  knows their size and serves the right one.
- **QR codes: `qrcode.react`** (`QRCodeSVG`), drawn as SVG, its colours from the
  variant's palette.
- **Its texts carry no dash** — no `—` or `–` as punctuation (developer, 2026-11-22: they
  read as machine-written). A test checks the landing's texts in every language.

---

### Testing
**Runner decided:** Vitest, for `partners`, `customers` and `admin`
([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).

**Where tests live** (decided 2026-10-25, ML-0003): `tests/unit/` in each app, folders
mirroring `src/`, files `*.spec.ts`. The frontends have no integration tests. The specs
Nx generated in `specs/` move there in the first story that touches each app. Helpers
the tests share live in `tests/support/`, as in the backend — in `partners`, the Vitest
setup file (`vitest-setup.ts`: jest-dom, and the three DOM methods jsdom lacks and
Radix's Select calls) and `render-with-texts.tsx`, which renders a component with the
real texts of a language (decided 2026-11-10, ML-0009).
`code/admin/` the same (planning ML-0010): `tests/unit/` and `tests/support/`, React
Testing Library, user-event and jest-dom; the Nx starter test goes with the starter page.

**Decided** (2026-11-10, planning ML-0009):

- **Components are tested with React Testing Library**, input and clicks through
  `@testing-library/user-event`, assertions with `@testing-library/jest-dom`.
- **What is tested:** client components (forms, the language switcher) and plain
  functions (reading the language cookie, building the API's address). Next's thin
  pages — async server components — are not unit-tested.
- **Mocking the API:** the SDK's own tests (`code/shared/tests/unit/api/`) stub the
  global `fetch` and check the address, the request-host header and `credentials`; an
  app's tests give its components a client whose functions are `vi.fn()`, through the
  same React context the app uses (ADR-0021). No MSW.
- **No automated end-to-end tests yet.** A path that crosses the browser, the API and
  its cookies is covered in parts by each side's unit tests and walked whole by hand in
  the test phase. How end-to-end runs is decided separately.

**Dragging is tested with the keyboard** (decided 2026-11-21, planning ML-0020): jsdom
measures nothing, so a `SortableList` test stubs `getBoundingClientRect` — each row 50 px
under the one before — and drags with Space, the arrows and Space. A real drag by finger
and by mouse is walked by hand in the test phase.

**A page's test data lives in `tests/support/`** (ML-0029): `admin`'s
`tables-data.tsx` holds the "Tables" page's answers and opens the page with a fake
client, for every test file of the page. A test that opens Radix's Select may print an
`act` warning from inside Radix in jsdom; it does not change the result.

**A confirmation is tested both ways** (2026-11-22, ML-0020): pressing the button calls
nothing and shows the dialog naming the item; "Cancel" closes it with no call; the
action calls the API once.

**A landing page's demos** (decided 2026-11-22, ML-0021) are tested on Vitest's fake
timers: `tests/support/advance-demo.ts` moves the clock 100 ms per `act`, since React
draws a step only when `act` ends and only then does the demo set its next timer. The
setup file switches Motion's animations off (`MotionGlobalConfig.skipAnimations`) and
gives jsdom the `matchMedia` and `IntersectionObserver` it lacks (no one asks for less
movement; every demo is on screen); a test that needs otherwise stubs them itself. A
press under fake timers is `fireEvent` inside `act` — user-event waits on the timers.
How a page looks on three screens is a recorded manual check in the test phase.

**A server-rendered page in `code/customers/`** (decided 2026-11-18, planning ML-0018) is
tested in its parts: its load functions with a fake SDK client (the request's address,
language and no cookies; the API's 404 → `null`), its views and the shared sections with
made-up data, the cookies of the language and the view. `server-only` and `next/headers`
are replaced with `vi.mock`. The thin page itself and the real 404 status are walked by
hand in the test phase.

Still open:
- End-to-end testing.
