---
story: ML-0021
spec: SPEC-0002
started: 2026-11-22
last_updated: 2026-11-28
---

# Report: ML-0021 The partner's page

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
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The partner's name and the new addresses in `pages/links` | ✅ | ✅ |
| 2 | The page's frame: server read, variant, look, header and footer | ✅ | ✅ |
| 3 | Sign-up and sign-in in the dialog; `/signup` and `/login` removed | ✅ | ✅ |
| 4 | The first screen and its demo: a menu that switches language | ✅ | ✅ |
| 5 | AI: menu from a photo, the voice, the AI waiter | ✅ | ✅ |
| 6 | Marketing and staff | ✅ | ✅ |
| 7 | QR and NFC, comparison, how to start, prices, questions, closing | ✅ | ✅ |
| 8 | The whole page on three screens and in three languages | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The partner's name and the new addresses in `pages/links`
Notes:
- `pages`: `PartnerRepository.findName` (`partner.repository.ts`,
  `prisma-partner.repository.ts`), read in the request's scope; `findLinks` answers
  `partner.name`. `PageAddresses`: a page may carry a `fragment` (`PageTarget`); `signUp`
  and `signIn` are `/` with `signup` / `signin`, the hash set after the query —
  `/?restaurant=…#signin`. SDK: `PartnerPageLinks.name`.
- Tests: `page-addresses.spec` (both fragments, the query before the fragment, a `#` in
  the restaurant's value stays inside it, AWS shape); `links.spec` (name and `#` addresses
  on MenuLabs; a second partner answers its own name — the scope); `sso`, `refresh`,
  `sign-out` expect `/#signin`; the two unit tests that build `PagesService` by hand pass
  the new repository. Frontend test fakes of `PartnerPageLinks` (customers, admin) gain
  `name` and the new addresses.
- Checks: backend unit 353, integration 607, admin 42, partners 81, customers 228 green;
  typecheck and lint of backend and shared clean; customers' tests type-check with a
  temporary config.
- Found, not caused here: `admin:typecheck` fails on
  `tests/unit/home/home-screen.spec.tsx:119` (`null` given where
  `RestaurantPageLinks | undefined` is expected) — the same on the committed code. Left
  as it is (outside the plan); see Open issues.
- Docs: `pages` module README names the repository.

### Step 2 — The page's frame: server read, variant, look, header and footer
Notes:
- Settings: `INTERNAL_API_ADDRESS` required (`readServerSettings`); `.env.example` and the
  local `.env` gain it (`http://localhost:3000/api`). `api/server-api-client.ts` as
  `customers`'. `landings/load-partner-links.ts` (any failure throws, for `error.tsx`).
- `app/page.tsx`: the title is the partner's name; draws `landingVariants[shownLandingVariant]`
  (`landing-variants.ts`, `landing-props.ts`).
- `landings/menulabs/`: `menulabs-landing.tsx` (root, `.menulabs-landing`, `#top`),
  `menulabs.css` (Unbounded 500/700/800, Manrope 400–800, Noto Sans Armenian
  400/600/700/800 from Fontsource; palette; the theme's variables; `.menulabs-dark`;
  smooth scroll and the header's scroll padding), `menulabs-logo.tsx` (the cloche, its
  colours from the palette through `fill-(--…)`), `landing-header.tsx` (sticky; logo,
  word hidden on phones; section links `#ai #marketing #staff #qr #prices`, hidden under
  `lg`; the flag language switch; "Sign in"), `landing-footer.tsx` ("© name", the three
  languages' names), `page-width.tsx` (1180px with the safe-area gutter), `join-state.tsx`
  (which tab the dialog is open on, `JoinButton` — the dialog itself is step 3 of 8).
- `LanguageSelect` (shared) takes `display="flag"`: the trigger shows the flag alone and
  its label names the language ("Language: Русский"); `LanguageSwitcher` passes it on.
- The layout's own header with the language switch is gone; `/signup` and `/login`, still
  there until step 3 of 8, show no language switch meanwhile.
- `intl/landing/{hy,en,ru}.json`: header and footer texts.
- Dependencies (partners): `motion` 14.14, `qrcode.react` 4.2, `@fontsource/unbounded`,
  `@fontsource/manrope`, `@fontsource/noto-sans-armenian`, `server-only`.
- Tests: settings (server settings, the new required one), server client (internal
  address, host, no cookies, language), loader (success, 404, no answer), the page
  (title = name; draws the variant with "© MenuLabs"), the landing (footer name, any
  name; header links in order; Armenian with the flag-only switch; whole in ru and en),
  texts (no `—` or `–` in any language; the same keys in all three), shared
  `LanguageSelect` flag display. partners 102, shared 169 green; lint and build clean.
  (Corrected in step 4 of 8: `partners` has no `typecheck` target, so "typecheck" here
  checked `shared` only; the build checks `src`, and the tests are checked with a
  temporary tsconfig from step 4 on.)

### Step 3 — Sign-up and sign-in in the dialog; `/signup` and `/login` removed
Notes:
- shared: shadcn `dialog` and `tabs` added with its CLI (`yarn dlx shadcn@3.5.0 add dialog
  tabs`), unchanged.
- `landings/menulabs/join-dialog.tsx`: the mock-up's dialog — logo and close, the title by
  tab ("Welcome back" / "Sign up your restaurant"), tabs Sign in / Sign up, the app's
  forms, "No account? Sign up" / "Already have an account? Sign in" under them. Opened by
  `JoinButton`s and by `#signup` / `#signin` on load and on `hashchange`; the first field
  gets the cursor on open and on a tab change; closing takes a `#signup`/`#signin` out of
  the address (the query stays). shadcn's own close button (its text is English only) is
  replaced by ours, translated.
- `app/page.tsx` reads `restaurant` from the query and passes it through `LandingProps`
  to the sign-in form. `app/login/` and `app/signup/` removed; the forms lose their `h1`
  and `intl/{login,signup}` their `pageTitle` and `heading`.
- `intl/landing`: the dialog's texts in three languages.
- Tests (`join-dialog.spec`): closed on a plain visit; "Sign in" opens sign-in with the
  email focused; switching by the line and by the tab changes the title; `/#signup` and
  `/#signin` open at once; a `hashchange` opens it; with `?restaurant=` sign-in sends the
  restaurant and follows the API's address; closing removes the hash, keeps the query;
  the forms' placeholders in hy, ru, en. Form tests check the button instead of the
  removed heading; the page test passes `searchParams`. partners 113 green; lint,
  typecheck, build clean (routes: `/` only).
- Left for the document phase: `.claude/local-development.md` (lines 74, 86) and
  `react-dev.md` (Translations, line 389) still name `/signup`.

### Step 4 — The first screen and its demo: a menu that switches language
Notes:
- `use-scenario.ts`: `useScenario(steps: { name, at }[], roundLength)` → `{ step, round,
  reached(name), ref }`. Schedules one timer to the next step at a time; waits while the
  demo is off screen (`IntersectionObserver`, threshold 0.25) and goes on from the step it
  was on; with `prefers-reduced-motion` (`useSyncExternalStore` on `matchMedia`) the last
  step, still; no timer left after unmount. (`at` — from the start of the round — rather
  than the plan's `after`.)
- `menu-language-demo.tsx` with `menu-language-demo-content.ts`: the mock-up's phone —
  Bistro Verde in Armenian with four photos, the pill pressed, the sheet sliding up
  (spring) over a shade, "f / fr / fra" typed and the list closing up (Motion `layout`,
  `AnimatePresence`), Français picked, the sheet down, every text fading to French row by
  row (70 ms apart), the order: the button turns mint, the Russian ticket prints with the
  next number, the notice pops (spring). 18 s round, as the mock-up. `MotionConfig
  reducedMotion="user"`.
- `hero-section.tsx`: eyebrow, the headline with its red phrase (`translate.rich`), lede,
  "Start free" (opens sign-up), "See how it works" (`#ai`), the three promises with mint
  ticks. `menulabs.css` gains `--shadow-phone`, `--shadow-sheet`, `--shadow-cta` and
  `@keyframes menulabs-blink`.
- Photos: `pork-barbecue`, `dolma`, `khachapuri`, `gata` from Demo's photos, 320 × 320
  WebP (sharp-cli 5.1.0 through `yarn dlx`), credited in `photos/SOURCES.md`.
- Test setup: `MotionGlobalConfig.skipAnimations`; stand-ins for `matchMedia` and
  `IntersectionObserver` (every demo on screen).
- Tests: `use-scenario` (order and round; waits off screen and goes on; reduced motion
  shows the last step; no timer after unmount), `menu-language-demo` (every frame on fake
  timers — advanced 100 ms per `act`, since React draws a step only when `act` ends; the
  next round's order number; the "+100 languages" line in hy and ru), `hero-section`
  (Armenian headline and its red phrase; "Start free" opens sign-up; "See how it works"
  leads to `#ai`). partners 124 green; lint and build clean; tests type-check (temporary
  tsconfig).

### Step 5 — AI: menu from a photo, the voice, the AI waiter
Notes:
- `ai-section.tsx` (dark, `#ai`), `ai-showcase.tsx`: three tabs (`role="tab"`, arrows move,
  each with its description always shown, "● On screen now" / "Watch the demo →", a bar
  filling under the shown one while they rotate), the phone (`role="tabpanel"`), dots and
  "Next demo →". Rotation upload 9 s → voice 19 s → waiter 9 s, by `useScenario` paused
  once a tab, a dot or "Next" is picked; a picked demo plays from its start and loops. On
  phones (< 640 px) the phone and the cues are left out and the tabs read as a list.
- `menu-scan-demo.tsx`: viewfinder corners, the printed Armenian menu (warm paper, serif,
  dotted leaders, round photos) lit row by row, the beam sweeping twice, four steps
  (spinner → ✓), the meter; at 4 s the finished menu rises piece by piece (head, category
  bar, categories, dishes), a shine crosses it, the toast "✨ Menu ready in 4 seconds";
  at 6.3 s it scrolls to its second category; the category bar follows the scroll and
  scrolls when pressed.
- `voice-edit-demo.tsx`: the owner's request appears word by word (260 ms a word), the
  AI's dish card with its ingredients, the gluten question with "Yes / No", the "yes"
  (380 ms a word), a 2 s pause, then the menu with lula kebab arriving (spring) and its
  labels popping; the microphone's halo and level bars while listening. Its steps are
  built from the word counts of the page's language.
- `ai-waiter-demo.tsx`: the French chat, its pieces coming in one after another.
- `ai-phone-parts.tsx` (bar, chip, a dish's row), `ai-demo-content.ts` (the printed menu,
  the chat, photos and prices), `section-parts.tsx` (`Eyebrow`, `SectionTitle`, `Lede`:
  one size for every section title, as the mock-up's last pass). `menulabs.css`: the page
  rhythm (`--section-space`, `--head-space`), the AI palette and shadows, keyframes for
  the beam, the halo and the voice level. Photo `chefs-special.webp` (lula kebab).
  Dependency `lucide-react` 1.70 (camera, microphone; the waiter is drawn by hand).
- `use-scenario.ts`: `paused`; each step is now timed from the round's start
  (`Date.now()`), so a late timer never delays the next — found by the voice demo's
  thirteen word steps drifting in tests.
- The first screen took the mock-up's final sizes: headline `clamp(32px, 4.6vw, 54px)`,
  padding `clamp(40px, 6vw, 80px)` / `clamp(48px, 6vw, 80px)`.
- Tests: `ai-showcase` (three features with descriptions; rotation 9 s then 19 s; a pick
  stops it; arrows; "Next" and the dots; Armenian), `menu-scan-demo` (rows lit one by
  one, steps; the finished menu in en, ru, hy with plural counts), `voice-edit-demo`
  (words, card, question, answer, the new dish with "Contains gluten", "3 dishes"; ru),
  `ai-waiter-demo`, `use-scenario` (a late step does not delay the next),
  `landing-texts` (no dash in the demos' own content either). A shared
  `tests/support/advance-demo.ts`. partners 138 green; lint clean; src and tests
  type-check (temporary tsconfig). Not built: the developer's dev server is running and
  a build in the same `.next` broke its cache in step 4 of 8.
- Developer's review of step 5 of 8 (2026-11-22), checked on screenshots of the running
  page (headless Chrome driven over its debugging protocol, at chosen moments):
  - the language sheet's list squashed its rows while filtering (height animated with
    padding left): now `mode="popLayout"` — a row that no longer matches fades out of
    the flow, the rest glide up;
  - the waiter's notice covered the phone's search field and order button: the phone
    sits at the column's left, the ticket (220 px) and the notice (230 px) at its right;
    under 520 px they stack under the phone;
  - the Armenian headline ran to six lines: `h1:lang(hy)` a step smaller
    (`clamp(28px, 3.8vw, 46px)`); the eyebrow's lines no longer overlap when it wraps;
  - the AI phone's dark case was lost on the dark section: a light titanium-like case
    (`--phone-case-light` → `--phone-case-dark`);
  - the AI screens' top bar wrapped and its chip broke in two: one line, the title
    truncated, the chip never wrapping; shorter Armenian bar, chip and step texts; the
    scan steps a size smaller;
  - the voice demo no longer types word by word: each line comes in whole; the owner's
    request and "yes" are voice messages as a messenger shows them — play button, a wave
    filling as it plays, the length (0:08, 0:02) — with what was said written under them.
    Fixed steps (2.6 s request, 3.6 s card, 5.6 s question, 9.3 s answer, 11.3 s menu).
  - the toast "Menu ready in 4 seconds" was cut at the phone's sides (one line, wider
    than the Armenian screen): it may wrap within the screen, sits above "Publish"
    rather than over the restaurant's name, and its Armenian text is shorter.
  - the printed menu looked unreal (a bare card on a dark box): it is a burgundy leather
    folder with a gold line, a cream page with its own fine gold frame and a ribbon,
    lying on a wooden table; the camera's corners are white, the scan line stays green.
    Its colours are the variant's (`--table-*`, `--cover-*`, `--gold`, `--shadow-book`,
    `--shadow-page`). The developer could not tell the cover from the table: the table
    is now light oak, the cover a deeper burgundy, a little wider, with a light edge.

### Step 6 — Marketing and staff
Notes:
- `marketing-section.tsx` (tint, `#marketing`): head, the dark featured card "An AI
  waiter that sells better" (radial night glow, the waiter icon, its chat and "+ Gata ·
  900 ֏"), four cards (referral link, AI bonuses, own guest base, always in touch; lucide
  `Link2`, `Gift`, `UserPlus`, `Send`), each with its outcome; 3 columns from 980 px, 2
  from 621 px, 1 under.
- `staff-section.tsx` (dark, `#staff`) with `kitchen-scene.tsx`: the kitchen screen in a
  light bezel (stations Grill, Bar, Cold kitchen; ticking timers, the late order in red;
  the stop list; the cook's voice bar) and the waiter's phone in the same light case; a
  17 s round — a call (1 s), "Khorovats for table 4 is ready" said (4.2 s), table 4 ready
  and flashing (5.9 s), "We're out of tan" (8.4 s), tan on the stop list (9.8 s), the bill
  (12.6 s); each arrives on the phone as a notice, newest on top (Motion `layout`,
  `popLayout`, springs), four at most. What the cook says appears whole. The four
  features under it (lucide `Monitor`, `Bell`, `EyeOff`, `Users`). Under 680 px the cold
  kitchen, the stop list and the cook's role are left out; under 980 px the phone goes
  under the screen.
- Everything the staff see is in the page's language (as the ticket, step 4 of 8).
- `waiter-icon.tsx` shared by the AI tabs and the featured card. `useScenario` also
  returns `still` (less movement asked): the timers then do not tick. `menulabs.css`:
  `.menulabs-dark` moved into `@layer components`, so a gradient utility on the same
  element wins; new tokens `--night-glow`, `--apricot-deep`, `--scan-green-soft`,
  `--screen-dark`, `--late`.
- Tests: `marketing-section` (five cards in order with outcomes; Armenian),
  `kitchen-scene` (the round's notices newest first, the cook's words, "Ready" twice,
  tan on the stop list; timers tick; Russian), `staff-section` (the screen, the phone,
  four features). partners 145 green; lint clean; tests type-check.
- Developer's review (2026-11-23): an animation must not change its parents' size — the
  waiter's phone grew with each notice and moved the page. The kitchen screen and the
  phone have fixed heights (480 px; the phone 420 px under 980 px), the stop list and
  the stations clip inside, the cook's line is one line. Measured in Chrome at several
  moments of every demo (first screen, the AI rotation, the kitchen round) on 1280 px and
  390 px: the page's height never changed (4306 px and 7216 px). The rule is in
  `react-dev.md` ("An animation never changes the size of what holds it").

### Step 7 — QR and NFC, comparison, how to start, prices, questions, closing
Notes:
- `qr-section.tsx` (`#qr`) with `table-qr-demo.tsx`: three points; the table card (the
  mark alone, `QRCodeSVG` 168 px in the ink colour through `currentColor`, "Table n",
  the hint), the NFC disc with its spreading ring, the table number field — what is typed
  is kept from 1 to 999 (empty or 0 → 1), and the code (Bistro Verde's menu at that
  table) and the card change at once.
- `comparison-section.tsx`: eight rows, MenuLabs in a dark column with rounded ends
  against usual solutions; the table scrolls inside its own box under 620 px.
- `start-steps-section.tsx`: three numbered cards. `pricing-section.tsx` (`#prices`):
  "Every feature 0 ֏ forever" with eight free features (lucide icons), and the dark "Pay
  only for AI from 999 ֏" with `ai-balance-demo.tsx` — once seen, the bar fills to 80%,
  the balance counts down 899 → 200 ֏ (35 ֏ every 75 ms, as the mock-up), the top-up
  notice arrives at 2.1 s; its place is kept from the start (opacity), so nothing moves —
  and the three steps. `questions-section.tsx`: seven `details`, the first open.
  `closing-section.tsx` (dark): one line, "Start free".
- `MenulabsLogo` takes `word={false}` (the mark alone) and `onDark`.
- The balance counts with React state, not a Motion value: a Motion value drawn as text
  does not update in jsdom, so it could not be tested.
- Page height measured while every demo plays: 9544 px at 1280 px, 14415 px at 390 px,
  unchanged.
- Tests: `table-qr-demo` (code and card follow the number; 1 to 999; Armenian),
  `pricing-section` (0 ֏ and from 999 ֏, eight features and three steps, two "Start
  free"; 899 → 200 ֏ and the notice; Armenian), `closing-sections` (QR's points and
  `#qr`, eight comparison rows, three steps in Russian, seven questions with the first
  open), `hero-section` (the closing call opens sign-up). partners 158 green; lint clean;
  tests type-check.

### Step 8 — The whole page on three screens and in three languages
Notes:
- Checked in headless Chrome over its debugging protocol (scratchpad `shooter/check.mjs`)
  at 390, 768 and 1280 px in hy, en and ru: no horizontal scroll
  (`scrollWidth = clientWidth`) and no element past the screen's edge outside a box that
  clips or scrolls it, in all nine. Full-page shots read by eye.
- Fixed: on one column (< 900 px) the first screen's scene is centred, 560 px at most —
  on a tablet the phone sat left and the ticket and notice far right; the cart's sum no
  longer breaks over two lines in Armenian (one line, 13 px).
- The developer asked for every question open by default (2026-11-23): all seven
  `details` are `open`; the test checks all seven.
- The header's links reach their sections: `#ai`, `#marketing`, `#staff`, `#qr`,
  `#prices` (tested in the landing and the sections' tests).
- The Armenian texts, side by side with the Russian, are listed for the developer's
  reading in the scratchpad (`armenian-review.md`, 265 texts); the developer read them
  and found them right (2026-11-28) — AC8's second half.
- partners 158 green; lint clean.

## Deviations
- Step 2 of 8: the palette and the theme's variables are set on `:root:has(.menulabs-landing)`,
  not on the landing's own element as `react-dev.md` and the plan say — the dialog and
  the language list open in portals at the end of `<body>`, outside it, and must wear the
  same look. The effect is the same: only while the landing page is on the document.
- Step 2 of 8: the shared `LanguageSelect` gained `display="flag"` (not in the plan's
  LLD) — the mock-up's header shows the flag alone.
- Step 2 of 8: two small files beside the plan's list — `page-width.tsx` (the content
  width, used by every section) and `join-state.tsx` (the dialog's open tab, which the
  header's "Sign in" needs before the dialog exists).
- Step 2 of 8: the footer reads "© MenuLabs" (spec FR34), not the mock-up's "© Ереван".
- Step 4 of 8: the demo's own content — the guest's menu in Armenian and French, the
  language sheet — is constants in `menu-language-demo-content.ts`, not translation keys:
  it is what the demo shows, whatever the page's language. The texts around it (the
  notice, "+ 100 languages", the label) are translated.
- Step 5 of 8: what the owner sees and says in the AI demos — the finished menu, the
  scan steps, the voice conversation, the new dish — is in the page's language, not the
  mock-up's Russian, after the developer's remark on the ticket (2026-11-22). The guest's
  side stays the guest's: the printed menu in Armenian, the AI waiter's phone wholly in
  French (its title, chips and field too, which the mock-up had in Russian).
- Step 6 of 8: "↑ Fewer mistakes" (the mock-up's "↑ Меньше ошибок") reads as a
  contradiction; it is "↓" in all three languages. The developer caught a literal
  Armenian "↑ Միջին հաշիվ" (2026-11-22): the Armenian outcomes and the marketing lede
  were reworded ("↑ Ավելի մեծ պատվերներ", "↑ Կրկնվող այցեր" — "Կրկնակի" meant "double",
  "↑ Սեփական հյուրեր"). The Armenian is a translation and is read by the developer in
  step 8 of 8 (AC8).
- Step 8 of 8: the developer took out the AI price card's top-up notice ("80% of the
  AI balance used… Top up", 2026-11-23: it looked odd). The bar and the count down stay;
  so does the third step's "a notice at 80%" and the questions' answer about it. Its
  texts and `--shadow-notice` are gone; the test checks it is not there.
- Step 8 of 8 — a new pricing model, the developer's (2026-11-23), unlike the mock-up's
  and the roadmap's "everything free, pay only for AI": the platform (menu, orders,
  kitchen, marketing) free for 3 months, then 9 999 ֏ a month; AI paid apart from day
  one — the owner sets a limit from 999 ֏ and pays only what AI used, never more; at the
  limit the AI waiter hides from guests until a new limit, the rest works as usual. On
  the page: the prices' title "3 months free. Then one simple plan.", its lede, the
  first card "Platform" (not "Every feature": AI is not in it) with "3 months · 0 ֏ ·
  then 9 999 ֏ a month", the AI card "AI on your own limit · from 999 ֏" with three
  steps; the balance meter and its 80% mark are gone (`ai-balance-demo.tsx` deleted);
  the questions about the price and the limit rewritten, the one about refunding the
  balance removed (six questions). The AI card's button reads "Try MenuLabs", not "Start
  free" (AI is paid from day one). The roadmap's goal line, items 16 and 17 and a
  decision note were updated to the new model, the developer agreeing.
- Test phase (2026-11-28): AC5 became a recorded manual check — the page in a browser at a
  phone's, a tablet's and a computer's width, in hy, en and ru, the result written here —
  with no automated layout test in this story (developer's decision; `0-story.md` and the
  plan's copy of AC5 changed).
- Test (2026-11-28):
  - Suites: backend unit 353 and integration 607, partners 163, shared 169, customers
    228, admin 42 — all green.
  - **AC5, the recorded manual check** (2026-11-28, headless Chrome on the running app,
    `scratchpad/shooter/check.mjs`): at 390, 768 and 1280 px in hy, en and ru, `scrollWidth`
    equals the screen's width, no element runs past the edge outside a box that clips or
    scrolls it, the ten sections are on the page, the tab reads "MenuLabs"; full-page
    shots read by eye. Passed in all nine.
  - Manual pass by the developer: "all good". Found on the way: the dialog's tab list kept
    shadcn's 36 px height under its `group-data-[orientation=horizontal]` condition while
    the tabs were 40 px, so they stood out of the grey band — the height is now set under
    the same condition (step 3 of 8); the dialog's backdrop was shadcn's grey, not the
    mock-up's: `menulabs.css` gives `[data-slot='dialog-overlay']` the night colour at 55%
    and a 3 px blur, only while the landing page is on the document (`--backdrop`).
  - The comment over `pricing-section.spec.tsx`'s first test described the old pricing;
    the comment alone changed. Every acceptance criterion is ticked in `1-plan.md`.
- Document phase (2026-11-28), docs audit: `react-dev.md` — the partners folders
  (`landings/`, `server-api-client.ts`), the texts' folders, the exception for a demo's
  own content (constants beside the demo), how the demos are tested; the PRD's billing
  (the pricing of 2026-11-23; who bills whom still open); the roadmap's wrong remark
  about the PRD's languages removed; the glossary's "Partner's page"; SPEC-0002 1.15 —
  FR34 follows the developer's decisions where they differ from the mock-up, §14's
  Armenian reading closed.
- Document phase (2026-11-28): the developer asked for the older `admin` type error to be
  fixed in this story — one line of `home-screen.spec.tsx` (no `restaurant: null`). Not a
  step of the plan.
- Review (2026-11-28), 12 findings, all fixed with the developer's agreement:
  - HIGH: `use-scenario.ts` rushed through every missed step and round after a tab in the
    background or a laptop asleep — a step later than 1 s now restarts the clock from
    the step it is on (steps 4–6 of 8); test with a ten-minute clock jump.
  - HIGH: `.claude/local-development.md` said `partners` has two required settings and
    routed `menulabs.com/signup`: `INTERNAL_API_ADDRESS` described, the routes are `/`.
  - HIGH: `pricing-section.tsx`'s comment described the old pricing; rewritten. Its step
    keys renamed to what they say (`setLimit`, `works`, `neverOver`) in the three texts
    files (step 8 of 8).
  - MEDIUM: ADR-0030 note — the palette sits on `:root:has(.menulabs-landing)`;
    `react-dev.md`'s translation example no longer names `/signup`; the microphone with
    its rings and level bars, written twice, is `listening-microphone.tsx` (steps 5 and 6
    of 8); SPEC-0002 1.14 — §4 names "the subscription and the AI limit", not "the AI
    balance".
  - LOW: `reached()` is false for a step not in the scenario; the hook returns `playing`;
    the AI tab's filling bar is hidden to a visitor who asked for less movement (step 5
    of 8); the kitchen's timers tick only while the scene plays (step 6 of 8);
    `--shadow-paper` removed; the finished menu's scroll to a category is one function
    (step 5 of 8).
  - Tests added: the clock jump, an unknown step, `playing`, the timers off screen, no bar
    with less movement. partners 163 green; lint clean; tests type-check. The page's
    height was not measured again: the scratchpad with the measuring script had been
    cleared, and no fix changes a size.
- Step 4 of 8, after verification: the kitchen's ticket was in Russian on every page, as
  the mock-up; the developer saw Russian on the Armenian page (2026-11-22), so the ticket
  is in the page's language and the notice says the kitchen sees it in that language
  ("…the kitchen sees it in English"). Test: the ticket's station and first line in hy
  and ru.
- Step 4 of 8: the cart says "4 100 ֏", not the mock-up's "3 800 ֏" — khorovats 3 200 and
  gata 900, as the ticket lists.

## Open issues
- Test phase (2026-11-28): **AC5 has no test in the suite** — "on a phone, a tablet and a
  computer… nothing runs past the screen's edge and every section reads". Step 8 of 8
  checked it with a script driving headless Chrome (390, 768, 1280 px × hy, en, ru: no
  horizontal scroll, no element past the edge) kept in the session's scratchpad, which
  has since been cleared; nothing in the project runs it, and jsdom has no layout to
  test it in. An implementation gap of step 8 of 8 — resolved below. Also seen: the comment over `pricing-section.spec.tsx`'s first test still said
  "every feature free, AI paid from a balance" — fixed in the test phase.
- Resolved (2026-11-28): the developer chose to make AC5 a recorded manual check
  (`/story`); `0-story.md` and the plan's verbatim copy of AC5 changed with it. Test is
  back on.
- Resolved (2026-11-28, document phase): `admin:typecheck` failed on
  `code/admin/tests/unit/home/home-screen.spec.tsx` (a test gave `restaurant: null` where
  the SDK allows a block or none), older than this story; the developer asked for it to
  be fixed here: the test leaves the block out, as the API does. `admin` typecheck, 42
  tests and lint green.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
