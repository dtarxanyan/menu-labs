# Plan: ML-0018 The guest's pages

## Acceptance criteria

- [ ] AC1 — GIVEN Demo Restaurant's menus, WHEN `demo.menulabs.localhost:4300/menu/<slug>` opens, THEN the categories and dishes a guest may see show, in order, with photos (spec AC9, AC6 on the page)
- [ ] AC2 — GIVEN a restaurant not published, WHEN its home page or a menu opens, THEN the answer is the 404 page, the same as for an unknown address (spec AC11, AC27)
- [ ] AC3 — GIVEN one published and one unpublished menu, WHEN the home page opens, THEN only the published one is listed and no jump happens; AND the other's address answers 404 (spec AC12)
- [ ] AC4 — GIVEN no published menu, and a published menu with nothing to show, WHEN they open, THEN they answer 200 with "Menu coming soon" and "Nothing in this menu right now" (spec AC13)
- [ ] AC5 — GIVEN a dish named only in Armenian and the page in English, WHEN the menu opens, THEN the dish shows its Armenian name (spec AC14)
- [ ] AC6 — GIVEN the pages opened for the first time, WHEN they render, THEN they are in Armenian; AND a chosen language stays on the next visit (spec FR17)
- [ ] AC7 — GIVEN `nosuch.menulabs.localhost:4300/`, WHEN it opens, THEN HTTP 404 with the 404 page and a link to the partner's page (spec AC27)

## Decisions taken while planning (developer, 2026-11-18)

1. **The 404 page's link to the partner (spec §14), answer A.** `GET /api/pages/links` on an
   address under a partner's domain that names no restaurant answers 200 with the
   `partner` block only. An existing restaurant, published or not, answers as today, with
   its `restaurant` block — staff need it. Existence is already visible through other
   endpoints (`GET /api/rbac/allowed-actions`: 401 for an existing restaurant, 404 for an
   unknown one); the guest's pages stay the same 404 for both.
2. **The Next server reads the API while it builds the page.** `page.tsx` calls a load
   function of its feature (`src/menu/load-menu-page.ts`), which builds a client of the
   SDK for this request in a server-only file. The API's address is a new setting,
   `INTERNAL_API_ADDRESS` (locally `http://localhost:3000/api`; on AWS the API's internal
   address, ADR-0016). `X-Request-Host` is the address the guest opened (the request's
   `host`); `Accept-Language` the page's language. The guest's cookies are not sent: the
   server render asserts nobody (ADR-0013, ADR-0023). The API's 404 → `notFound()`. No Route
   Handlers, no Server Actions. Registered guests later: decided with their spec.
3. **The rest of `customers` follows `partners`:** server components by default, client
   ones only where the browser is needed (decision 5 lists them); nothing cached
   (`connection()`); one rendered response, no streaming; next-intl, cookie `language`,
   Armenian first, texts in `intl/<page>/<lang>.json` and `intl/common/`; settings checked
   as the server starts; `error.tsx`; folders by feature, kebab-case.
4. **Components by kind and variant** in `code/shared/src/ui/sections/<kind>/`:
   `<kind>.tsx` picks the variant by its name, `standard-<kind>.tsx` draws it. The page
   passes the variant from the answer's `componentVariants`. They only present: data and
   finished texts come in through props; interface state only. The dish card leaves room
   for labels later. **A variant is a whole different look a restaurant picks**
   (e.g. qarte.app/preview/maison, tamararestauranteg.com) — not the guest's photos or
   list (decision 5).
5. **The look — agreed on the mock-up** (https://claude.ai/artifact/P7dq1ceiefBDeNYzj8KpBK):
   - **Mobile first** (react-dev.md, Styling; ADR-0020): built for a phone's width and
     checked on it first; wider screens get the same single column, centred. Tailwind and
     the shared theme only; Noto Sans.
   - **Home page:** the restaurant's name, the language switcher, its menus as a list of
     links; with none, "Menu coming soon".
   - **Menu page, top:** the restaurant's name as a link to `/`, the language switcher,
     the menu's name.
   - **The category bar** sticks to the top: the categories as chips, the current one
     filled; a chip scrolls its category's cover up to touch the bar; ‹ › arrows and a
     fade on each side that has more chips; no arrows when all fit.
   - **A category** opens with a **still cover, 21:9, edge to edge** with square corners;
     its top darkened a little, its bottom fading into the page; on the fade the name, dark
     and large, and the number of dishes a guest sees ("4 блюда"). 26px before its first
     dish. A category with no photo: the name and number alone.
   - **A dish, two views, the guest's choice:**
     - **photos** — a card: the photo, 16:10, then the name, the price on the right, the
       description under them in grey, two lines at most (later the ingredients);
     - **list** — rows: a small photo on the left, the same texts beside it.
     A small floating switch at the bottom right (glass, clear of the phone's bar) changes
     it **in the browser, at once, with no request** — the data is the same, only drawn
     differently (developer, 2026-11-18: not through the server, unlike the language,
     which changes the texts themselves). The choice is also written to a cookie,
     `menuView`, which the server reads on the next visit so the page arrives in it.
     Photos when there is none.
   - **A bottom bar — a layout element of the guest's pages**, floating at the bottom,
     with places of its own: the **left** one holds the **menus button**, which opens a
     small sheet from the bottom with the restaurant's menus (the current one marked, each
     a link) and a link to the home page — another menu in one tap; the **right** one
     holds the view switch on a menu page. On a wide screen the bar keeps to the page's
     column, not the window's corners. Built so more can join later — an account, a
     sign-in — without mixing with these; how they share the bar is decided when they
     come (developer, 2026-11-18). The menu page therefore also reads the restaurant's
     menus (`GET /api/public/menus`), at the same time as the menu.
   - **The photos move inside their frame, in the photos view only:** parallax (the
     picture moves ±6% of its height slower than the page), a zoom up to 1.12 as the card
     reaches the middle of the screen, and a slow "breathing" (×1.09 and a 4% drift over
     8 s, back and forth). Off with the phone's "reduce motion". No motion in the list
     view and on category covers.
   - **Price:** a whole number grouped by spaces and the currency's sign, "2 500 ֏".
   - **Photos** as Cloudflare delivers them, which Next does not process. A dish with no
     photo shows none, no placeholder. **No labels**, not even mocked.
   - **Client components** (decision 3): the language switcher, the category bar, the
     menu's view (it holds the guest's choice), the view switch, the menus sheet, the
     moving photo.
6. **Default image proportions change** (to match the look): a dish **16:10** (was 4:3), a
   category **21:9** (was 16:9), in `images/image-presets.ts`. A restaurant's own choice in
   `image_proportions` still wins.
7. **Demo Restaurant** (spec FR35 leaves its content to the stories): **every dish gets a
   description** in Armenian, English and Russian — ingredient-like, short — except the
   dish named only in Armenian, described only in Armenian; **every dish gets a photo**:
   four new ones from Pexels (free licence; Unsplash is now behind a bot check, not
   bypassed) — eggplant salad, gata, lavash chips, and **Harissa is replaced by Manti**
   (Մանթի, Manti, Манты), as no good free photo of harissa exists. The developer checks
   the Armenian texts.
8. **Tests:** the components with made-up data; the load functions with a fake client (the
   request's address, language, no cookies; the API's 404 → not found); the cookies of the
   language and the view. The thin pages and the real 404 status are walked by hand in the
   test phase, in the browser on Demo Restaurant (no end-to-end tests yet). The backend
   changes have backend tests.
9. **Not in this story:** a restaurant turning the view switch off (no settings table, no
   settings screen in the admin yet — the developer: skip for now).

## Needs your OK — taken in this plan, not yet asked

- **How the API tells an unknown restaurant's address apart.** A third kind of address,
  `unknownRestaurantAddress`, beside `partnerDomain` and `restaurantAddress`. The
  middleware gives such a request the partner's scope alone and remembers its kind; the
  guard lets through only endpoints public on that kind — `GET /api/pages/links` alone —
  and answers **404** to everything else, as today. Without the new kind, the request
  would look like the partner's domain and the sign-in, sign-up and SSO would answer on
  `nosuch.menulabs.com`.
- **The 404 page is in the page's language**, from the cookie (Armenian first), with the
  language switcher, as the other pages. Not all three languages at once.
- **No settings and no API client in the browser yet.** Nothing in this story calls the API
  from the browser; edit mode (ML-0019) adds them.
- **`next/image` is not used:** a plain `<img>`, with its width and height so nothing
  jumps while it loads, and `loading="lazy"`.
- **The menus button shows only on a menu page, and only when the restaurant has another
  published menu** to go to. On the home page the menus are the page itself.

## Design (LLD)

### Backend — `GET /api/pages/links` on an unknown restaurant's address

- `auth/public-endpoint.ts` — `AddressKind` gains `'unknownRestaurantAddress'`.
- `auth/address-scope.service.ts` — new `resolveRequestAddress(requestHost):
  Promise<{ scope: Scope; addressKind: AddressKind } | null>`: a partner's domain →
  `partnerDomain`; `<slug>.<partner-domain>` of a restaurant → `restaurantAddress`; of no
  restaurant → the partner's scope and `unknownRestaurantAddress`; anything else → null.
  `resolveScope` stays as it is for the SSO (an unknown address there is still nothing).
- `common/request-context.middleware.ts` — uses it, remembers the kind on the request
  beside the host (`rememberAddressKind`), still 404 for null.
- `auth/signed-in.guard.ts` — reads the remembered kind instead of deriving it from the
  scope. On `unknownRestaurantAddress`, an endpoint not public there is **404**
  (`NotFoundError`), never 401.
- `app/public-endpoints.ts` — `PagesController.links` public on all three kinds.
- `pages/pages.service.ts` `findLinks` — unchanged: no restaurant in scope gives the
  partner block alone.

### Backend — proportions and Demo

- `images/image-presets.ts` — `defaultImageProportions`: dish `{ 16, 10 }`, category
  `{ 21, 9 }`; the addresses follow (`thumbnail` 160×100, `card` 600×375 for a dish;
  160×69, 600×257 for a category).
- `prisma/demo-menus.ts` — `DemoDish` gains `descriptions: DemoNames`-shaped texts
  (Armenian always); Harissa → Manti; `photo` on every live dish.
- `prisma/seed.ts` — writes each dish translation's `description`.
- `prisma/demo-photos/` — `eggplant-salad.jpg`, `manti.jpg`, `gata.jpg`,
  `lavash-chips.jpg`, 1600×1200 as the others; `SOURCES.md` gains the four, with the
  Pexels photographer, page and licence.

### `customers` — groundwork

```
code/customers/
  .env.example            INTERNAL_API_ADDRESS, REQUEST_HOST_HEADER
  postcss.config.mjs      as partners
  intl/common|home|menu|not-found/<hy|en|ru>.json
  src/
    instrumentation.ts    stops the server without its settings
    app/
      global.css          the shared theme
      layout.tsx          connection(), <html lang>, NextIntlClientProvider
      error.tsx           "Something went wrong", "Try again"
      not-found.tsx       the 404 page (loads the partner's link)
      page.tsx            home
      menu/[slug]/page.tsx
    settings/settings.ts, stop-without-settings.ts
    language/languages.ts, request-config.ts, language-switcher.tsx
    api/server-api-client.ts   'server-only': the SDK client for this request
    home/load-home-page.ts, home-view.tsx
    menu/load-menu-page.ts, menu-view.tsx, price.ts,
         menu-view-cookie.ts (photos | list), view-switch.tsx ('use client')
    not-found/load-partner-home-address.ts, not-found-view.tsx
  tests/support/vitest-setup.ts, render-with-texts.tsx, fake-api-client.ts
  tests/unit/…            mirroring src/; specs/ removed (react-dev.md, Testing)
```

- `serverApiClient(): Promise<ApiClient>` — `createApiClient({ apiAddress:
  INTERNAL_API_ADDRESS, requestHostHeader: REQUEST_HOST_HEADER, requestHost: (await
  headers()).get('host'), sendCookies: false, language })`, the language from the cookie.
- `loadHomePage(apiClient): Promise<GuestMenusData | null>` — `api.public.menus.list()`;
  404 → null; any other failure throws (→ `error.tsx`).
- `loadMenuPage(apiClient, slug): Promise<{ menu: GuestMenuData; menus: GuestMenusData['menus'] } | null>`
  — `api.public.menus.find(slug)` and `api.public.menus.list()` side by side; the menu's
  404 → null.
- `loadPartnerHomeAddress(apiClient): Promise<string | null>` — `api.pages.links()` →
  `partner.homeUrl`; any failure → null (the 404 page shows without the link).
- `formatPrice(price, currency): string` — "2 500 ֏".
- `menuViewFromCookie(value): 'photos' | 'list'` — anything else is `photos`.
- `MenuView` is a client component: it starts from the view the server read in the
  cookie, keeps the guest's choice in its state and hands it to `DishList`; `ViewSwitch`
  changes that state at once and writes `menuView` (400 days, as the language). No
  refresh, no request.
- The number of dishes is an ICU plural in `intl/menu` ("{count, plural, one {# блюдо} …}").

### `shared` — the sections

`code/shared/src/ui/sections/`, one folder per kind of the API's `ComponentKind`:

| Kind | Picker (props) | `standard` draws |
|---|---|---|
| `header` | `Header({ variant, restaurantName, restaurantHomeAddress?, title?, languageSwitcher })` | the restaurant's name (a link when given an address), the switcher slot, the page's title |
| `menuList` | `MenuList({ variant, menus: { name, address }[], emptyText })` | the menus as links, or the empty text |
| `dishList` | `DishList({ variant, view, categories, texts, … })` | the sticky category bar (chips, arrows, fades, scroll to a category under it, the current one marked) and each category: its still cover with the fade, name and number, then its dishes; or the empty text |
| `dish` | `Dish({ variant, view, imageVariant, name, description, price, image })` | `photos`: card with the image, name, price, description; `list`: row with a small image; room for labels |
| `image` | `MenuImage({ variant, address, width, height, alt, moving })` | `<img>` with its size, `loading="lazy"`; `moving` adds the parallax, zoom and breathing (a client component; still under "reduce motion") |

The price and the number come formatted, the texts translated. Import:
`@menu-labs/shared/ui/sections/dish/dish`.

Beside the sections, the page's own frame — not a kind a restaurant picks a variant of:

- `@menu-labs/shared/ui/bottom-bar` — `BottomBar({ start?, end? })`: the floating bar and
  its places, nothing in it of its own; later places are added beside these.
- `@menu-labs/shared/ui/menus-sheet` — `MenusSheet({ label, menus: { name, address,
  current }[], homeLink: { label, address } })`: the button and the sheet it opens.

### Flow — a guest opens `demo.menulabs.com/menu/main`

1. `layout.tsx` calls `connection()`; next-intl reads the `language` cookie (none →
   Armenian).
2. `menu/[slug]/page.tsx` → `loadMenuPage(await serverApiClient(), 'main')` →
   `GET {INTERNAL_API_ADDRESS}/public/menus?slug=main` with `X-Request-Host:
   demo.menulabs.com` and `Accept-Language`; the `menuView` cookie read.
3. 404 → `notFound()` → `not-found.tsx` → `GET /api/pages/links` → the page with the link
   to `partner.homeUrl`, status 404.
4. 200 → `MenuView` → `Header`, `DishList`, `Dish`, `MenuImage` by the answer's variants and
   the guest's view; prices through `formatPrice`; `ViewSwitch` floating.

### Data

No migration, no table. The default proportions (code) and Demo's seed change.

## Steps

### Step 1 — `pages/links` on an unknown restaurant's address
- Scope: backend
- What: the new address kind, `resolveRequestAddress`, the middleware and the guard as
  above; `PagesController.links` public on the three kinds.
- Verify: integration tests — `nosuch.<partner-domain>`: `GET /api/pages/links` 200 with
  `partner` only, `GET /api/public/menus` 404, `POST /api/auth/sign-in` 404,
  `GET /api/rbac/allowed-actions` 404; a known restaurant and the partner's domain as
  before. Docs: api-contracts (`pages/links`), the `pages` and `auth` module descriptions,
  `nest-dev.md` (address kinds).
- AC: AC7

### Step 2 — Default image proportions: dish 16:10, category 21:9
- Scope: backend
- What: `defaultImageProportions` in `images/image-presets.ts`.
- Verify: the image and menu-reading tests updated to the new heights (dish `card`
  600×375, category `card` 600×257); a restaurant's own proportion still wins. Docs: the
  `images` module description, data-model (`image_proportions` note).
- AC: AC1

### Step 3 — Demo: a description and a photo for every dish
- Scope: backend (seed)
- What: descriptions in `demo-menus.ts` and the seed; four photos and their sources;
  Harissa → Manti.
- Verify: `demo-menus.spec.ts` — every live dish of Main menu has an image and a
  description in the page's language; the dish named only in Armenian is described only
  in Armenian. `yarn workspace backend prisma db seed` uploads only the four new photos.
  The developer checks the Armenian texts.
- AC: AC1

### Step 4 — `customers` groundwork
- Scope: frontend
- What: dependencies (`next-intl`, `server-only`, Tailwind as in `partners`), the shared
  theme, the layout, settings checked at start, `.env.example`, the language cookie,
  request config and switcher, `serverApiClient`, `error.tsx`, `intl/common`, the test
  setup in `tests/`, `specs/` removed. The patterns of decisions 2–5 and 8 recorded in
  `react-dev.md`; `INTERNAL_API_ADDRESS` in `local-development.md`.
- Verify: unit tests — settings (missing, present), `languageFromCookie`, the switcher
  writes the cookie, `serverApiClient` sends the host, the language and no cookies;
  `yarn nx dev customers` starts, and stops without its settings.
- AC: AC6

### Step 5 — The sections in `shared`
- Scope: frontend (shared)
- What: the five kinds, each a picker and its `standard` variant, as in the table: the
  category bar, the covers, both views of a dish, the moving image.
- Verify: unit tests with made-up data — the menus as links, or the empty text; the
  categories and dishes in the order given, with their numbers; a dish with a photo shows
  it, one without none; the description shown; the list view draws rows and no moving
  image; a chip asks to scroll to its category; the arrows only when the chips overflow;
  the moving image still under "reduce motion"; the restaurant's name a link when given
  an address.
- AC: AC1, AC4

### Step 6 — The home page
- Scope: frontend
- What: `app/page.tsx`, `loadHomePage`, `HomeView` (Header + MenuList by variants), menus
  linked as `/menu/<slug>`, "Menu coming soon", `intl/home`.
- Verify: unit tests — `loadHomePage`: 200 → data, 404 → null; `HomeView`: the menus in
  order as links, the empty text with none.
- AC: AC2, AC3, AC4

### Step 7 — The menu page
- Scope: frontend
- What: `app/menu/[slug]/page.tsx`, `loadMenuPage`, `MenuView` (Header + DishList + Dish +
  MenuImage by variants and view; category `card`, dish `card` or `thumbnail`),
  `formatPrice`, the view cookie and `ViewSwitch`, the bottom bar with the menus sheet,
  the number of dishes, "Nothing in this menu right now", `intl/menu`.
- Verify: unit tests — `loadMenuPage`: the slug, 200 → data, 404 → null; `formatPrice`:
  "2 500 ֏"; `menuViewFromCookie`; `MenuView`: categories and dishes in order with their
  photos and descriptions, the empty text; the switch turns photos into the list at once,
  with no call to the API, and writes the cookie; the menus sheet lists the menus with
  the current one marked and links home, and the button is absent with one menu.
- AC: AC1, AC3, AC4, AC5

### Step 8 — The 404 page
- Scope: frontend
- What: `app/not-found.tsx`, `loadPartnerHomeAddress`, `NotFoundView` ("404", a short line,
  the link to the partner's page), `intl/not-found`.
- Verify: unit tests — `loadPartnerHomeAddress`: the partner's home address, a failure →
  null; `NotFoundView`: the link when given, none without. By hand in the test phase:
  `nosuch.menulabs.localhost:4300/`, an unpublished restaurant and menu answer 404 with
  the page.
- AC: AC2, AC3, AC7
