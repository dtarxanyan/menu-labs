---
story: ML-0018
spec: SPEC-0002
started: 2026-11-18
last_updated: 2026-11-19
---

# Report: ML-0018 The guest's pages

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | skipped (developer) |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | `pages/links` on an unknown restaurant's address | ✅ | ✅ |
| 2 | Default image proportions: dish 16:10, category 21:9 | ✅ | ✅ |
| 3 | Demo: a description and a photo for every dish | ✅ | ✅ |
| 4 | `customers` groundwork | ✅ | ✅ |
| 5 | The sections in `shared` | ✅ | ✅ |
| 6 | The home page | ✅ | ✅ |
| 7 | The menu page | ✅ | ✅ |
| 8 | The 404 page | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — `pages/links` on an unknown restaurant's address
Notes:
- `AddressKind` gains `unknownRestaurantAddress`. `AddressScopeService.resolveRequestAddress`
  gives the scope and the kind; `resolveScope` is built on it and still gives nothing for
  an address naming no restaurant (the SSO keeps its behaviour).
- The middleware keeps the kind on the request (`auth/request-address-kind.ts`, as the
  request host is kept); the guard reads it instead of guessing from the scope. On the new
  kind a route not public there is **404**, never 401 — so every other endpoint on
  `nosuch.<partner>` answers as before.
- `PagesController.links` is public on all three kinds; `findLinks` is unchanged — no
  restaurant in scope gives the partner block alone.
- Tests: unit — the guard on the new kind (public → through; not listed or public on the
  partner's domain only → 404), `resolveRequestAddress` for each kind; integration —
  `GET /api/pages/links` on `nosuch.menulabs.localhost` 200 with the partner block alone,
  and `public/menus`, `rbac/allowed-actions`, `auth/sign-in`, `auth/sign-up`, `auth/sso`
  404 there; the closed-by-default walker covers the third kind (404 expected there).
- Docs: `nest-dev.md` (Permission / Role System), the `auth` and `pages` module
  descriptions, api-contracts (`pages/links`; prettier re-padded the table).

### Step 2 — Default image proportions: dish 16:10, category 21:9
Notes:
- `defaultImageProportions` in `images/image-presets.ts`: dish 16:10, category 21:9. The
  addresses follow: a dish 160×100 and 600×375, a category 160×69 and 600×257 (rounded);
  `full` keeps the image's own proportion. A restaurant's own row still wins.
- Tests updated to the new heights: `image.service.spec` (defaults, own over default),
  `menu-reading.spec` (guest and staff menu addresses), `demo-menus.spec` (Omelette).
- Docs: the `images` module description. data-model names no numbers, so it stays.
- Photos already on Cloudflare need nothing: each size is cut on the fly.

### Step 3 — Demo: a description and a photo for every dish
Notes:
- `DemoDish.descriptions` (required, the languages the dish is named in): short and
  ingredient-like, for all 30 dishes; the seed writes each translation's `description`.
  The Armenian texts are Claude's — the developer checks them.
- Photos for the live dishes that had none: `eggplant-salad`, `gata`, `lavash-chips`, and
  Harissa → **Manti** (`manti`), same id 212. Four Pexels photos, cut to 1600×1200 around
  the dish, credited in `SOURCES.md` (Pexels License). The deleted Old burger has none.
- `yarn workspace backend prisma db seed` against the developer's Cloudflare account put
  exactly the four new photos (`demo-eggplant-salad`, `demo-manti`, `demo-gata`,
  `demo-lavash-chips`); the 34 already there were left alone.
- Tests (`demo-menus.spec`): every category and every dish a guest sees in Main menu has a
  photo (was "most, and three without"); every dish is described in the page's language,
  Tabbouleh's English text checked, the dish named only in Armenian described in Armenian;
  Hot dishes' order now ends with Manti.

### Step 4 — `customers` groundwork
Notes:
- Dependencies added to `customers`: `next-intl`, `server-only`, Tailwind
  (`@tailwindcss/postcss`, `tailwindcss`), `country-flag-icons`; Testing Library's
  jest-dom and user-event for the tests. `next.config.js` gains the next-intl plugin and
  `transpilePackages`, as `partners`.
- As in `partners`: the shared theme, the root layout (`connection()`, `<html lang>`,
  `NextIntlClientProvider`), `error.tsx`, the language cookie, request config and switcher
  (copied — apps own their behaviour), settings checked in `instrumentation.ts`.
- Settings are server-only: `INTERNAL_API_ADDRESS`, `REQUEST_HOST_HEADER`
  (`.env.example`; a developer's `.env` copied from it). No browser settings yet.
- `api/server-api-client.ts` (`import 'server-only'`): the SDK client for the request —
  the internal address, the request's `host` as the request host, the cookie's language,
  `sendCookies: false`.
- The Nx starter page and `specs/` removed; tests in `tests/unit/`, setup in
  `tests/support/`. Until the home page (step 6 of 8), `/` is Next's own 404.
- Tests (28): settings, stopping without them, languages, request config, the switcher,
  the error page, and the server client (internal address, the guest's host, no cookies,
  `Accept-Language` from the cookie, Armenian first; no host refused). `yarn nx build
  customers` passes (Next's type check included; the app has no `typecheck` target).
- Docs: `react-dev.md` — Component Structure, State Management, API Integration, Settings,
  Translations, Next.js Server Rendering (the open list for `customers` is decided),
  Error Handling, Testing; `local-development.md` — `code/customers/.env`.
- Starting `yarn nx dev customers` was not checked by Claude: the safety classifier
  refused the run that stops the server and moves `.env` aside. Left to the developer.

### Step 5 — The sections in `shared`
Notes:
- `code/shared/src/ui/sections/`: `header`, `menu-list`, `dish-list` (with its sticky
  `category-bar.tsx`), `dish`, `image` (`MenuImage`) — each a picker by variant and its
  `standard` one, imported by package path as the rest of `shared`.
- `MenuImage` fills the frame its caller sizes by the photo's own width and height;
  moving, the picture is 150% tall, drifts ±6% and zooms to 1.12 at the screen's middle
  (one scroll listener for all, on animation frames) and breathes (`animate-breathe`,
  defined in the theme); still under "reduce motion" (the JS checks it, the CSS uses
  `motion-safe:`). Covers and list rows are still.
- `Dish`: `view` photos — a card; list — a row with the small photo. Texts in one block,
  where labels will join later. Photo `alt` is empty: the dish's name is beside it.
- `DishList`: the category bar (chips as links to `#category-<id>`, scripted to scroll the
  cover up to the bar; the current chip from the scroll; ‹ › and edge fades only when the
  chips overflow), the still 21:9-or-own cover edge to edge with the darker top and the
  fade into the page, name and number on the fade; or the heading alone; the empty text.
- Beside the sections: `ui/bottom-bar.tsx` (start and end places, the page's column on a
  wide screen) and `ui/menus-sheet.tsx`, on shadcn's Sheet (`ui/components/sheet.tsx`,
  added with the CLI, `yarn dlx shadcn@3.5.0 add sheet`; Radix Dialog came with
  `radix-ui` already).
- Tests (19 new, 96 in `shared`): the header's link and title, the menus as links or the
  empty text, the dish card and row, the photo moving on scroll and still under "reduce
  motion", the categories in order with numbers, covers and dishes, the empty menu, the
  chips (current, scroll to the category), the arrows only on overflow, the bottom bar's
  places, the menus sheet (current marked, home last). `customers`, `partners` and
  `admin` build with the changed theme.
- Docs: `react-dev.md`, Styling — the sections, `.tsx`-only exports, the theme's source.

### Step 6 — The home page
Notes:
- `app/page.tsx` loads through `loadHomePage(await serverApiClient())` — the API's 404 →
  `notFound()`, any other failure thrown to `error.tsx` — and draws `HomeView`: `Header`
  (the restaurant's name, the switcher, the name as the title) and `MenuList` by the
  answer's variants; each menu links to `/menu/<slug>` (`menu/menu-address.ts`, shared
  with the menu page). Title "Меню" from `intl/home`; "Menu coming soon" in three
  languages.
- `tests/support/fake-api-client.ts`: a client whose guest functions are `vi.fn()`.
- Tests (9 new, 37 in `customers`): `loadHomePage` (200 → data, 404 → null, 500 and no
  answer → thrown), `HomeView` (menus in order as links, "coming soon" in English and
  Armenian, the switcher), `menuAddress`.
- Checked by Claude on the running app: `demo.menulabs.localhost:4300/` answers 200 with
  Demo's three menus, in Armenian with no cookie and in Russian with `language=ru`;
  `nosuch.menulabs.localhost:4300/` answers 404 (Next's own page until step 8 of 8).

### Step 7 — The menu page
Notes:
- **API, first (developer's answer A, 2026-11-19):** the guest and the staff menu carry
  `imageProportions` `{ dish, category }` once per answer — the restaurant's own, else the
  default — which the page shapes every frame by before its photo arrives. `readCategories`
  returns them with the categories; `ImageProportion(s)` in the SDK's images types;
  api-contracts updated; `menu-reading.spec` checks the defaults in both answers and a
  restaurant's own 1:1.
- `app/menu/[slug]/page.tsx`: `loadMenuPage` reads the menu and the restaurant's menus
  side by side (the menu's 404 → `notFound()`), the `menuView` cookie gives the first
  view, `MenuView` draws.
- `MenuView` (client): `Header` (the restaurant's name → `/`), `DishList` with the
  category cover at `card` and each `Dish` at `card` (photos) or `thumbnail` (list), sized
  by the proportions; the number of dishes an ICU plural in `intl/menu`; prices through
  `formatPrice` — "2 500 ֏", grouped by a narrow no-break space, the sign after a no-break
  space; the bottom bar with the menus sheet (only with more than one menu) and the view
  switch. The switch changes the view in the browser at once and writes `menuView` for
  400 days; no request.
- Tests (21 new: 58 in `customers`, 2 in `shared`): `loadMenuPage` (both read, 404 → null,
  500 or no answer → thrown), `formatPrice`, `menuViewFromCookie`, `MenuView` (categories
  and dishes in order with photos at their sizes, numbers, prices, descriptions, the dish
  named only in Armenian, the empty menu, the list at once with the cookie and no fetch,
  opening in the remembered view, the menus sheet and its absence with one menu, the name
  linking home), `ViewSwitch`.
- Checked by Claude on the running app: `/menu/main` 200 with Demo's categories, covers,
  dishes, prices and descriptions, the bar and the bottom bar; `/menu/nosuch` 404.

### Step 8 — The 404 page
Notes:
- `app/not-found.tsx`, every 404 of the app (Next answers it with HTTP 404): it asks
  `GET /api/pages/links` through the server's client — answered on an address naming no
  restaurant too (step 1 of 8) — and draws `NotFoundView`: the language switcher, "404",
  "This page could not be found" in the page's language, and "To the main site" linking
  to `partner.homeUrl`. Any failure to get the links shows the page without the link.
- One page for an unknown restaurant, an unpublished one, and an unknown, unpublished or
  deleted menu — a guest cannot tell which (SPEC-0002, FR16, FR33).
- `fakeApiClient` names the SDK's `pages.getLinks`, as the SDK does.
- Tests (7 new, 65 in `customers`): `loadPartnerHomeAddress` (the partner's home, none on
  404 or no answer), `NotFoundView` (404 with the link, none without, Armenian and Russian
  with the switcher).

## Deviations
- **Step 5 of 8 — the theme scans all of `src/ui/`** (`@source "."`, was `./components`):
  the components of ours outside `components/` — `language-select.tsx` already — had their
  classes built only by chance. Every app's CSS now has them.
- **Step 5 of 8 — the motion hook lives in `standard-menu-image.tsx`**, not a file of its
  own: the package exports `.tsx` files only. Recorded in `react-dev.md`.
- **Step 5 of 8 — the category bar's edge fade uses `#000` in a CSS mask**, the only
  literal colour: a mask's colour is never drawn, only its opacity.
- **Step 7 of 8 — the API carries `imageProportions`** in the guest and staff menu
  answers, not in the plan: the page needs each frame's shape before its photo, and the
  answer had only addresses. Option A of three, the developer's choice (2026-11-19).
- **Step 7 of 8 — the view switch's look is in `shared`** (`ui/view-switch.tsx`), not in
  `customers` as the plan placed it: it is a component that only presents; the choice and
  its cookie stay in `customers`' `MenuView`.
- **Review — steps 5 and 7 of 8 changed (5 findings, all fixed):**
  - the category bar marks the current category at once, not only after the first
    scroll — a page reloaded part way down showed the first chip (test added);
  - its listeners hang on the categories' ids, not the array the page draws anew each
    render;
  - a list row's photo is 80 px, so the 160-px thumbnail is sharp on a double-density
    screen (was 96 px);
  - `DishList` says the page must give it 16 px of side padding (its covers and bar reach
    the edges through it);
  - the menu page's tab shows the menu's name: `generateMetadata` and the page read the
    menu once through React's `cache` (`loadMenuPageOnce`) — a new pattern, recorded in
    `react-dev.md` (Next.js Server Rendering); `intl/menu` loses its `pageTitle`.
- **Test phase skipped — the developer's decision (2026-11-19).** Not run: the test
  skill's map of every acceptance criterion to its test and the manual pass on the running
  app. What exists instead: each step's tests (backend 606 integration, `customers` 65,
  `shared` 97 unit) and the checks done on the running app while building (Demo's home
  and menu pages, 404 on an unknown restaurant and menu, the menu's tab title).
- **Document — docs brought up to date:** the story's scope and "What to build" rewritten
  to what was built; SPEC-0002 1.8 closes §14 (the 404 page's link); a note in ADR-0026
  (links on an address naming no restaurant); `infrastructure.md` names `customers`'
  settings.
<!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
