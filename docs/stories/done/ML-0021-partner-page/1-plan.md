# Plan: ML-0021 The partner's page

## Acceptance criteria

- [x] AC1 — GIVEN `menulabs.localhost:4200/`, WHEN it is opened for the first time, THEN the partner's page shows every section of the mock-up, in Armenian, with "MenuLabs" from the API as the tab's title and in the footer; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (spec AC28)
- [x] AC2 — GIVEN the partner's page, WHEN its sign-up button is pressed, THEN the dialog opens on sign-up; AND WHEN "Sign in" is pressed, THEN it opens on sign-in (spec AC35)
- [x] AC3 — GIVEN `menulabs.localhost:4200/#signup` or `/#signin`, WHEN it is opened, THEN the page shows with the dialog already open on that tab; AND GIVEN `/?restaurant=<a restaurant's address>#signin`, WHEN its Owner signs in, THEN they reach that restaurant's admin (spec AC36)
- [x] AC4 — GIVEN the MenuLabs domain, WHEN `GET /api/pages/links` is read, THEN `partner` carries the name "MenuLabs", `signUpUrl` is the partner's page with `#signup` and `signInUrl` with `#signin` (spec AC37)
- [x] AC5 — GIVEN the partner's page on a phone, a tablet and a computer, WHEN it is scrolled from top to bottom, THEN nothing runs past the screen's edge and every section reads (spec AC38). A recorded manual check: the page opened in a browser at a phone's, a tablet's and a computer's width, in hy, en and ru, the result written in `2-report.md` — no automated layout test in this story (developer, 2026-11-28)
- [x] AC6 — GIVEN a restaurant's admin with no sign-in and no SSO session, WHEN it is opened, THEN the person lands on the partner's page with the sign-in tab open, and after signing in is back in that admin; AND WHEN a signed-in Owner presses "Sign out", THEN the partner's page shows with the sign-in tab open (SPEC-0001 AC13, AC14, as of 1.13)
- [x] AC7 — GIVEN the sign-up and sign-in forms in the dialog, WHEN shown in Armenian, English or Russian, THEN every field shows its placeholder in that language, and a sign-up or a sign-in works as before (SPEC-0001 AC1, AC5, AC20)
- [x] AC8 — GIVEN the page's texts in the three languages, WHEN they are read, THEN none holds a dash; AND the developer has read the Armenian (spec FR34, §14)

## Design (LLD)

Patterns: ADR-0030; `react-dev.md` — Styling, "The partner's landing page"; API
Integration and Settings, the `partners` lines added 2026-11-22; `nest-dev.md` —
repositories.

- **Components / classes:**
  - *backend, `pages`*
    - `partner.repository.ts` + `prisma-partner.repository.ts` (new) —
      `PartnerRepository.findName(partnerId)`: the one column `pages` may read from
      `partners`, which it does not own (ADR-0030). Read in the request's scope; the
      policy lets a request see only its own partner's row.
    - `page-addresses.ts` (changed) — a page gains an optional `fragment`; `signUp` is
      `{ path: '/', fragment: 'signup' }`, `signIn` `{ path: '/', fragment: 'signin' }`.
      `addressOf` sets `URL.hash`, so the query stays before it:
      `http://menulabs.localhost:4200/?restaurant=…#signin`.
    - `pages.service.ts` (changed) — `findLinks` adds `partner.name`.
  - *shared, `api`* — `pages-types.ts`: `PartnerPageLinks` gains `name: string`.
  - *shared, `ui`* — shadcn's `dialog` and `tabs`, added with its CLI to
    `ui/components/`.
  - *partners*
    - `settings/settings.ts` (changed) — `INTERNAL_API_ADDRESS`, required, server only;
      `.env.example` gains it.
    - `api/server-api-client.ts` (new) — as `customers`' (`server-only`, the request's
      `host`, no cookies, the page's language).
    - `landings/load-partner-links.ts` (new) — reads `pages.getLinks()` on the server for
      the page; any failure throws to `error.tsx`.
    - `app/page.tsx` (new, thin) — `generateMetadata` gives the partner's name as the
      title; the page loads the links, reads `restaurant` from the query, and draws the
      variant through `landing-variants.ts`.
    - `landings/landing-variants.ts` (new) — `{ menulabs: MenulabsLanding }`.
    - `landings/menulabs/` (new) — the variant:
      - `menulabs-landing.tsx` — the root: `.menulabs-landing`, imports `menulabs.css`,
        lays out the sections, holds which tab of the dialog is open;
      - `menulabs.css` — fonts (Unbounded, Manrope, Noto Sans Armenian, from
        Fontsource), the palette, the theme's variables on the root, dark sections,
        `@keyframes`;
      - `use-scenario.ts` — the hook that plays a demo's steps (loop, pause off screen,
        last frame with reduced motion, timers cleared);
      - one file per section: `landing-header.tsx`, `hero-section.tsx`,
        `ai-section.tsx`, `marketing-section.tsx`, `staff-section.tsx`,
        `qr-section.tsx`, `comparison-section.tsx`, `start-steps-section.tsx`,
        `pricing-section.tsx`, `questions-section.tsx`, `closing-section.tsx`,
        `landing-footer.tsx`;
      - one file per live demo: `menu-language-demo.tsx` (hero), `menu-scan-demo.tsx`,
        `voice-edit-demo.tsx`, `ai-waiter-demo.tsx`, `kitchen-screen-demo.tsx`,
        `table-qr-demo.tsx`, `ai-balance-demo.tsx`;
      - `join-dialog.tsx` — the dialog with the two tabs, holding `SignUpForm` and
        `SignInForm`, opened by the page's buttons and by the address's hash;
      - `photos/` — the Demo photos the demos show, resized, WebP.
    - `sign-up/sign-up-form.tsx`, `sign-in/sign-in-form.tsx` (changed) — lose their `h1`:
      the dialog's tabs name them.
    - `app/layout.tsx` (changed) — loses its header with the language switcher: the
      variant's header holds it.
    - `app/signup/`, `app/login/` (removed).
    - `language/request-config.ts` (changed) — texts folder `landing`.
    - `intl/landing/{hy,en,ru}.json` (new) — every text of the page; `intl/signup` and
      `intl/login` stay, now the forms' texts.
  - *dependencies (partners):* `motion`, `qrcode.react`, `@fontsource/unbounded`,
    `@fontsource/manrope`, `@fontsource/noto-sans-armenian`.
- **Key signatures:**
  - `PartnerRepository.findName(partnerId: string): Promise<string>`
  - `PartnerPageLinks = { name; homeUrl; signUpUrl; signInUrl }`
  - `loadPartnerLinks(): Promise<PartnerPageLinks>`
  - `MenulabsLanding({ partnerName, restaurantAddress? })`
  - `JoinDialog({ tab: 'signUp' | 'signIn' | null, onTabChange, restaurantAddress? })`
  - `useScenario(steps: { name; after: number }[], { loop }): { step, ref }`
- **Flow:**
  1. `menulabs.localhost:4200/?restaurant=burger-house.menulabs.localhost#signin` is
     opened. The server reads `pages/links` with the request's host and draws the
     page in the cookie's language, the partner's name in `<title>` and the footer.
     The hash never reaches the server.
  2. In the browser, `MenulabsLanding` reads `location.hash`: `#signin` opens the dialog
     on sign-in with the restaurant from the query; `#signup` on sign-up. A later
     `hashchange` does the same; closing the dialog clears the hash.
  3. The sign-in form calls the API from the browser, as before; the answer's address
     is followed with `goToAddress`.
  4. The SSO endpoint and sign-out send a person without a session to
     `signInUrl` — the page opened on `#signin`.
  5. Each demo plays its scenario while it is on screen.
- **Data:** none. `pages` reads `partners.name`; no migration.

## Steps

### Step 1 — The partner's name and the new addresses in `pages/links`
- Scope: backend, shared (`api`)
- What: `PartnerRepository` (`findName`) in `pages`; `findLinks` answers
  `partner.name`; `signUp` and `signIn` become `/#signup` and `/#signin` (the fragment
  in `PageAddresses`); `PartnerPageLinks.name` in the SDK. Update the expected addresses
  in the unit test of `PageAddresses` and in the integration tests of the links, SSO,
  refresh and sign-out; `pages` module doc lists its new repository.
- Verify: backend unit and integration tests green; `GET /api/pages/links` on
  `menulabs.localhost` answers `name: "MenuLabs"` and the two `#` addresses; the SSO
  endpoint with no session redirects to `/?restaurant=…#signin`.
- AC: AC4, AC6

### Step 2 — The page's frame: server read, variant, look, header and footer
- Scope: frontend (`partners`)
- What: `INTERNAL_API_ADDRESS` setting; `api/server-api-client.ts`;
  `landings/load-partner-links.ts`; `app/page.tsx` with the title; `landing-variants.ts`;
  `menulabs-landing.tsx` and `menulabs.css` (fonts, palette, theme variables, dark
  sections); `landing-header.tsx` (cloche logo, section links, the flag language
  switch, "Sign in"); `landing-footer.tsx` ("© MenuLabs"); the layout's own header
  removed; `intl/landing/{hy,en,ru}.json` started; a test that no text of
  `intl/landing` holds `—` or `–`. Add the dependencies.
- Verify: `menulabs.localhost:4200/` opens in Armenian with "MenuLabs" in the tab and
  the footer; switching to English or Russian stays on reload; Armenian letters show in
  Noto Sans Armenian; tests for the title, the footer, the language and the no-dash
  check green.
- AC: AC1, AC8

### Step 3 — Sign-up and sign-in in the dialog; `/signup` and `/login` removed
- Scope: shared (`ui`), frontend (`partners`)
- What: shadcn `dialog` and `tabs` with its CLI; `join-dialog.tsx` with the two tabs and
  the existing forms (their `h1` removed); the header's "Sign in" and the page's sign-up
  buttons open it on their tab; `#signup` / `#signin` open it at once, and on
  `hashchange`; the `restaurant` from the query goes to the sign-in form; closing clears
  the hash. `app/signup/` and `app/login/` removed; their tests moved to the dialog.
- Verify: tests — each button opens its tab; each hash opens its tab on load and on
  change; the restaurant reaches the form; the forms' placeholders in three languages
  and their submissions as before. By hand: sign up a new restaurant from the dialog;
  open an admin with no session and land on `#signin`, sign in, return to that admin;
  sign out and land on `#signin`.
- AC: AC2, AC3, AC6, AC7

### Step 4 — The first screen and its demo: a menu that switches language
- Scope: frontend (`partners`)
- What: `use-scenario.ts`; `hero-section.tsx` (headline with its red phrase, lede,
  "Start free" opening sign-up, "See how it works", promises); `menu-language-demo.tsx`
  — the Armenian menu of Bistro Verde with photos, the language sheet searched
  "f/fr/fra", Français, the menu turning French row by row, "Commander", the kitchen
  ticket in Russian and its notice; Motion for every move. The photos it needs into
  `photos/`.
- Verify: tests on fake timers — the scenario's steps in order and its loop; paused off
  screen; the last frame at once with reduced motion; timers cleared on leaving. By eye
  against the mock-up, in three languages.
- AC: AC1

### Step 5 — AI: menu from a photo, the voice, the AI waiter
- Scope: frontend (`partners`)
- What: `ai-section.tsx` (dark; tabs with their descriptions, progress bars, rotation
  until one is picked, "Next demo"); `menu-scan-demo.tsx` (a printed Armenian menu
  scanned, steps, meter, the finished menu with its category bar and scrolling rows);
  `voice-edit-demo.tsx` (lula-kebab added by voice, the gluten question, the answer,
  the dish appearing with its labels, the pause before approval); `ai-waiter-demo.tsx`
  (the French chat). On phones the phone is hidden and only the list shows.
- Verify: tests — the tabs switch the demo, rotation stops once one is picked, each
  scenario's steps; by eye against the mock-up, phone and computer.
- AC: AC1, AC5

### Step 6 — Marketing and staff
- Scope: frontend (`partners`)
- What: `marketing-section.tsx` (the dark card "AI waiter that sells better" with its
  chat, and the four cards: referral link, AI bonuses, own guest base, guests always in
  touch); `staff-section.tsx` with `kitchen-screen-demo.tsx` (stations, ticking
  timers, new orders sliding in, stop-list, the cook's voice bar, the waiter's phone and
  its notices) and the four features in a row.
- Verify: tests — the kitchen scenario's steps and the timers' ticking; by eye against
  the mock-up.
- AC: AC1

### Step 7 — QR and NFC, comparison, how to start, prices, questions, closing
- Scope: frontend (`partners`)
- What: `qr-section.tsx` with `table-qr-demo.tsx` (the table number the visitor types
  redraws the `QRCodeSVG` and the table card); `comparison-section.tsx` (MenuLabs
  against "Usual solutions", 8 rows); `start-steps-section.tsx`;
  `pricing-section.tsx` with `ai-balance-demo.tsx` ("All features 0 ֏ forever", "Pay
  only for AI from 999 ֏", the wallet meter and the 80% notice); `questions-section.tsx`
  (the 7 questions); `closing-section.tsx` ("Start free").
- Verify: tests — the table number changes the code and the card (1 to 999); the
  closing button opens sign-up; by eye against the mock-up.
- AC: AC1, AC2

### Step 8 — The whole page on three screens and in three languages
- Scope: frontend (`partners`)
- What: the page scrolled top to bottom at a phone's, a tablet's and a computer's
  width, in Armenian, English and Russian; whatever runs past the edge or reads badly
  fixed; the header's links reach their sections. The developer reads the Armenian
  texts; their corrections go in.
- Verify: no horizontal scroll and every section readable on the three widths (by hand,
  browser's device sizes); the no-dash test green; the developer's "the Armenian is
  right".
- AC: AC1, AC5, AC8

## Risks and open points

- **Open in the spec (§14):** what the old `/signup` and `/login` answer. With the pages
  removed they get Next's default "not found" until it is decided.
- **The mock-up's source** is a scratchpad file of the planning session
  (`/private/tmp/claude-501/…/scratchpad/partner-page/menulabs-partner.html`) and may be
  cleared; the published artifact (v63) is the reference that lasts — it is read again
  with the Artifact tool when needed.
- **Unbounded beside Noto Sans Armenian** — Armenian headings look different; checked
  by eye in step 8 (ADR-0030).
- **jsdom has no `IntersectionObserver`** and no `matchMedia`; the test setup gets
  stand-ins, as it already has for Radix.
- **The photos to WebP** need a converter once (for example `sharp`, through
  `yarn dlx`); nothing of it stays in the repository.
- **Size:** eight steps, five of them large; each stops for verification.
