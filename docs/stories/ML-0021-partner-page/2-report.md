---
story: ML-0021
spec: SPEC-0002
started: 2026-11-22
last_updated: 2026-11-22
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
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The partner's name and the new addresses in `pages/links` | ✅ | ✅ |
| 2 | The page's frame: server read, variant, look, header and footer | ✅ | ✅ |
| 3 | Sign-up and sign-in in the dialog; `/signup` and `/login` removed | ✅ | ✅ |
| 4 | The first screen and its demo: a menu that switches language | ✅ | ✅ |
| 5 | AI: menu from a photo, the voice, the AI waiter | — | — |
| 6 | Marketing and staff | — | — |
| 7 | QR and NFC, comparison, how to start, prices, questions, closing | — | — |
| 8 | The whole page on three screens and in three languages | — | — |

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

### Step 6 — Marketing and staff
Notes:

### Step 7 — QR and NFC, comparison, how to start, prices, questions, closing
Notes:

### Step 8 — The whole page on three screens and in three languages
Notes:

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
  language sheet, the kitchen's ticket in Russian — is constants in
  `menu-language-demo-content.ts`, not translation keys: it is what the demo shows,
  whatever the page's language. The texts around it (the notice, "+ 100 languages", the
  label) are translated.
- Step 4 of 8: the cart says "4 100 ֏", not the mock-up's "3 800 ֏" — khorovats 3 200 and
  gata 900, as the ticket lists.

## Open issues
- `admin:typecheck` fails on `code/admin/tests/unit/home/home-screen.spec.tsx:119`
  before this story's changes too (found in step 1 of 8): a test gives `restaurant: null`
  where the SDK's type allows only a block or none. Not in this plan — the developer
  decides whether it is fixed here or apart.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
