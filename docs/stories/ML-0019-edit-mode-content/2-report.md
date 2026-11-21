---
story: ML-0019
spec: SPEC-0002
started: 2026-11-21
last_updated: 2026-11-21
---

# Report: ML-0019 Edit mode — the content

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
| Document | 🚫 |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The browser's API in `customers` | ✅ | ✅ |
| 2 | Editing components in `shared` | ✅ | ✅ |
| 3 | Edit mode on a published page | ✅ | ✅ |
| 4 | Show, hide and publish | ✅ | ✅ |
| 5 | The dish sheet | ✅ | ✅ |
| 6 | The category sheet | ✅ | ✅ |
| 7 | The menu sheet | ✅ | ✅ |
| 8 | Photos | ✅ | ✅ |
| 9 | Unpublished pages for staff | ✅ | ✅ |
| 10 | The admin's "Menu" | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The browser's API in `customers`
Notes:
- Settings: `API_ADDRESS_TEMPLATE` (must hold `{pageHost}`) joins `INTERNAL_API_ADDRESS`
  and `REQUEST_HOST_HEADER`; `readBrowserSettings` hands the browser its two through
  `SettingsProvider` in the root layout; `ApiClientProvider` makes the browser's client on
  first use, with cookies — both as in `partners`. `.env.example` (and the developer's
  `.env`) gained the setting.
- `editing/edit-access.tsx`: `useEditAccess()` asks `GET /api/rbac/allowed-actions` once —
  the actions of a person who may make at least one edit (a staff action that is not a
  read), else null for a 401, 403, no answer or reading only (AC1).
- `editing/call-or-sign-in.ts`: a 401 sends the person to `restaurant.signInUrl` from the
  page links (AC7); `editing/go-to-address.ts` as in `partners`.
- Tests (21 new, 86 in `customers`): settings (the template's placeholder, the browser's two), the settings
  context, the browser client (the page's host, cookies), the probe (an Owner's and a
  cook's actions; nobody for 401, 403, no answer, reading only, none; asked once),
  `canEditAnything`, `callOrSignIn` (401 → SSO; success, 403, 404 stay). `yarn nx build
  customers` passes.
- Docs: `react-dev.md` (Settings in the Next apps), `local-development.md`,
  `infrastructure.md`.

### Step 2 — Editing components in `shared`
Notes:
- `code/shared/src/ui/editing/`: `EditBar`, `ItemTools` (hide / show / edit, in the
  corner or inline in a list row), `HiddenVeil` (grey veil with `backdrop-grayscale`, a
  round drawing — eye crossed out, clock, basket — and the words; compact on a cover),
  `ReasonBadges`, `AddButton`, `PublishRow`, `EditSheet` (on shadcn's Sheet, a form with
  "Cancel" and "Save", "Save" disabled while saving), `LanguageTabsField` (tabs with a dot
  on each language that has text; the app gives the input), `TimeWindowField` (switch,
  two 24-hour inputs), `PhotoField` (current photo or none, choose/replace, progress).
- shadcn's `switch` and `textarea` added with the CLI (`yarn dlx shadcn@3.5.0 add switch
  textarea`).
- The sections gain slots, empty for a guest: `Dish` `tools`, `veil`, `badges`,
  `photoPlaceholder`; a category's `tools`, `veil`, `badges`, `after`; `DishList`'s and
  `MenuList`'s `after` (shown with an empty list too); a menu's `badges`; `Header`'s
  `actions`.
- Tests (33 new, 130 in `shared`): every component, and the slots in place — none drawn
  for a guest.
- Docs: `react-dev.md`, Styling — the `editing/` folder and the slots.

### Step 3 — Edit mode on a published page
Notes:
- `EditModeHost` wraps the home page and the menu page: `useEditAccess()` once; while
  editing it draws `EditModeLoader` — `next/dynamic(() => import('./edit-mode'), { ssr:
  false })` — in place of the guest's page; "Done" → `router.refresh()`. `EditButton` in the
  header's `actions` (its look `StartEditButton` in `shared`, which holds the icons).
- `EditMode` (the chunk): reads `api.staff.menus.list()` or `.find(slug)` through
  `callOrSignIn`; "Loading…", or "could not be opened" with "Try again"; the edit bar
  with "To admin" from `restaurant.adminUrl` and "Done"; `reload()` for the steps to come.
- `StaffMenuView` / `StaffHomeView`: the guest's sections in the photos view, every
  category and dish not deleted, `HiddenVeil` on the photo of what a guest does not see
  (the first reason; the rest as `ReasonBadges`; a category's place window over its own),
  "No photo" where a dish has none, "Not published" on an unpublished menu, restaurant and
  menus; the publishing rows, tools and "+" buttons drawn where their edit is built and
  allowed (`allowedEdits`, `actionOfEdit`). No edit is built yet: they come in steps 4–8.
- Built `customers`: the edit mode code sits in chunks that are not among the menu page's
  own scripts — fetched only when edit mode opens (AC1).
- Tests (19 new: 105 in `customers`, 131 in `shared`): `allowedEdits` (the Owner's every
  edit, a cook's show and hide only, an edit not built left out), the marks, the host (no
  "Edit" and no chunk for 401, 403 or no action; "Edit" opens the chunk with the actions;
  "Done" back and refreshed), `EditMode` (staff menu read, "To admin", "Done", veil and
  marks, hidden dish listed and readable, "No photo", "Try again", 401 → sign in),
  `StaffMenuView` (the Owner's tools, the cook's 👁 only, "Not published"), the button.
- Docs: `react-dev.md` (Next.js Server Rendering — edit mode as a chunk).

### Step 4 — Show, hide and publish
Notes:
- `EditMode.save(call)`: one edit sent at once through `callOrSignIn`; success → the page
  read again (decision 2) and "Saved"; any other failure but 401 → "Could not save. Try
  again."; a 401 has already sent the person to sign in.
- Built edits: `hideDish` / `showDish` (`api.staff.dishes.hide|show`), `hideCategory` /
  `showCategory` (`api.staff.categories.hide|show` — everywhere; "in this menu" is the
  category sheet's, step 6 of 10), `publishMenu` (`api.staff.menus.publish|unpublish`),
  `publishRestaurant` (`api.staff.restaurant.publish|unpublish`). Their tools and switches
  now show, by allowed action.
- `EditNotice` in `shared`: the short notice at the bottom, `role="status"`.
- Tests (9 new: 112 in `customers`, 133 in `shared`): hide a dish (sent, menu read again,
  "Saved"), show a hidden one, hide a category, unpublish the menu, a 500 → "Could not
  save", a 401 → sign in and no notice, publish the restaurant from the home page; the
  notice.

### Step 5 — The dish sheet
Notes:
- `DishSheet` in `customers/src/editing/`: "Edit" on a dish opens it with the dish's
  texts read first (`api.staff.dishes.getTexts`); "+ Dish" opens it empty for that
  category. React Hook Form + Zod; the rules built once per restaurant language and page
  language.
- Saving a change: the price (`setPrice`) only if it changed, then each language whose
  texts changed (`saveTexts`), and each language emptied (`removeTexts`) — never the
  restaurant's. Creating: `create` in the restaurant's language with `categoryId`, then
  the other languages filled. Then the menu is read again and "Saved" shown.
- `TextsFields`: the name and the description, each with its own language tabs, opening in
  the restaurant's language; the page's language never changes. A field whose error is in
  another language turns to it.
- `texts-schema.ts`: the texts' rules (a name up to 120, a description up to 500; a name
  needed in the restaurant's language and in any language with a description) and
  `textChanges` (what to save, what to remove).
- `forms/field-rules.ts`: the limits and the name's signs (`hasNameCharacters`) and the
  error codes, shared by the sheets to come (category, menu).
- The API's field errors are shown under the field, in the language sent; any other
  failure above the buttons (`EditSheet`'s new `error`, with `role="alert"`).
- Placeholders and hints in the page's language (en, hy, ru — `intl/editing`).
- Tests (24 new): `field-rules` (9), `texts-schema` and `textChanges` (6), `DishSheet` (8 —
  the English tab keeping the Armenian name and writing only English, the price alone,
  create in its category, checks in the browser sending nothing, the API's error under the
  field, examples in the page's language, the tab turning to the language with an error,
  a failure above the buttons), `EditSheet`'s error (1, `shared`). Text in the tests is
  pasted, not typed key by key — the same change to the form, far fewer events.
- All pass alone and together while the machine was idle; under a machine load of
  70–165 (outside the project) slow first tests in several files — old ones too — ran
  past Vitest's 5-second limit.

### Step 6 — The category sheet
Notes:
- `CategorySheet` in `customers/src/editing/`: ✏️ on a category opens it with its texts
  read first (`api.staff.categories.getTexts`); "+ Category" opens it empty, for the end
  of this menu.
- Its fields: the texts (`TextsFields`, as the dish's); **Everywhere** — "Shown to guests"
  and "Time shown"; **In this menu only** — "Shown in this menu" and "Time shown in this
  menu", which here takes the place of the time above (spec FR10, FR11).
- Saving: the texts that changed, then each setting that differs from what was there —
  `categories.show|hide`, `categories.setTimeWindow|clearTimeWindow`,
  `menuCategories.show|hide`, `menuCategories.setTimeWindow|clearTimeWindow`. Creating:
  `create` with `menuId` in the restaurant's language, then the other languages, then
  the settings that differ from a new category's (shown, all day, shown here, all day).
- Each setting shows only when its action is allowed (`staffCategory.hide`,
  `staffCategory.setTimeWindow`, `staffMenuCategory.hide`,
  `staffMenuCategory.setTimeWindow`); a group with none is left out.
- `time-window-schema.ts`: "HH:MM" both ends, across midnight allowed, the end never the
  start (`sameAsStart`, under the window); `sameTimeWindow` tells what changed.
- `sheet-calls.ts` (`useSheetCalls`): the calls a sheet sends on "Save" and where their
  errors go — taken out of `DishSheet`, which now uses it too, unchanged in what it does.
- `SwitchField` in `shared`: a switch with its name and what it does.
- The labels "Name" and "Description" moved to `sheet` in `intl/editing`, shared by the
  sheets.
- `customers`' Vitest setup gets a `ResizeObserver` stub: Radix's Switch calls it inside
  a form, and jsdom lacks it.
- Tests (14 new): `CategorySheet` (9 — hide everywhere sending that alone, a window across
  midnight, clearing the window, hidden and windowed in this menu, an end equal to the
  start refused, the API's error under its window, create in this menu then the setting
  that differs, examples in the page's language, settings not allowed left out),
  `time-window-schema` (4), `SwitchField` (1, `shared`).

### Step 7 — The menu sheet
Notes:
- `MenuSheet` in `customers/src/editing/`: ✏️ beside the menu's title opens it with its
  texts read first (`api.staff.menus.getTexts`); "+ Menu" on the home page opens it
  empty. Texts only, with a menu's name rule (no dish signs such as `/`).
- Creating: `create` in the restaurant's language, then the other languages filled; the
  home page read again. A new menu's name says its address is made from it and never
  changes — only when creating.
- A 409 `menuAddressTaken` (two menus created at the same moment) has its own text above
  the buttons: "Another menu took this address just now. Save again." —
  `useSheetCalls` keeps the API's codes with a text of their own (`commonErrors` in
  `intl/editing`); any other is "Something went wrong".
- `Header` in `shared` gets a `titleTools` slot: the menu's ✏️ sits beside its title, as in
  the mock-up. `TextsFields` takes a hint under the name.
- Tests (8 new): `MenuSheet` (6 — create then the other languages, the address hint, only
  the changed language written in a menu there is, a dish's sign refused in a menu's
  name, the 409 shown, examples in the page's language), the menu's ✏️ in
  `StaffMenuView` (1), the title's slot in `Header` (1, `shared`).

### Step 8 — Photos
Notes:
- The photo field first in the dish and category sheets (`SheetPhotoField`,
  `useSheetPhoto` in `customers/src/editing/sheet-photo.tsx`): the stored photo at the
  card's size, in the kind's proportion (`imageProportions`), or "No photo"; "Upload" /
  "Replace".
- A chosen file is checked in the browser — JPEG, PNG, WebP or HEIC (a HEIC with no type
  known by its name), at most 10 MB (`photoTypes`, `maximumPhotoBytes` in
  `forms/field-rules.ts`); else an error under the photo and nothing sent.
- A good one shows at once from memory; `api.staff.images.create()` gives the one-time
  address; `uploadFile` (`upload-file.ts`) sends it there as the form's `file` with an
  `XMLHttpRequest`, the progress bar filling; "Save" waits until it is done. A failed
  upload: "The photo did not upload. Try again."
- On "Save", after the other calls: `dishes.setImage` / `categories.setImage` with the
  image's id; a refusal (`imageNotUploaded`) shown under the photo.
- **Fixed in the sheets of steps 5–7:** a record created on a "Save" whose later call
  failed was created again on the next "Save". Each sheet now keeps what it created and,
  on the next "Save", sends the rest to it.
- Tests (11 new): photos (7 — a GIF and a file over 10 MB refused sending nothing, a JPEG
  uploaded to its address and attached on "Save", "Save" waiting with the progress shown,
  a failed upload attaching nothing, the API's refusal under the photo, a category's
  photo attached to it), `uploadFile` (3 — the form's `file` posted with progress, a 400
  and a network error), a dish never created twice (1).
- By hand on Demo with a real JPEG: for the developer.

### Step 9 — Unpublished pages for staff
Notes:
- `UnpublishedPageForStaff` (`customers/src/editing/unpublished-page-for-staff.tsx`)
  wraps the 404 page (`app/not-found.tsx`): it reads the address (`pageAt` — `/` the home
  page, `/menu/<slug>` a menu, anything else none) and asks the allowed actions in the
  browser. A guest keeps the 404; the server still answers HTTP 404 and learns nobody
  (ADR-0023).
- Staff get the edit-mode chunk in a new **viewing** state (`EditMode`'s `editing`
  false): the page from the staff endpoints, "Not published" marked, no tools and no
  edit bar, "Edit" beside the language switcher (`headerActions` on the staff views).
  "Edit" → edit mode; "Done" → back to viewing, and the server asked again — published
  now, it draws the guest's page.
- A menu staff cannot find either (the staff endpoint's 404): the 404 page stays
  (`EditMode`'s `notFound`).
- Tests (10 new): `pageAt` (6), a guest keeping the 404 with no staff call, the Owner
  seeing the unpublished home page marked then editing it and "Done", an unpublished menu
  from its address, a menu not there keeping the 404.
- By hand on Demo unpublished: for the developer.

### Step 10 — The admin's "Menu"
Notes:
- `HomeScreen` in `admin`: once signed in, "Menu" — a link to the restaurant's home page,
  its address from the page links (`restaurant.homeUrl`, `useMenuAddress` in
  `admin/src/home/use-menu-address.ts`); no home page in the links, no "Menu". "To admin"
  on the guest's pages leads back (step 3 of 10).
- Texts: `home.menu` in `admin/intl/home` (en, hy, ru).
- Tests (2 new): "Menu" leads to the address the links give; none while the links give no
  home page.

## Deviations
- **Step 2 of 10 — a few pieces beyond the plan's list:** `ReasonBadges` (the reasons
  beyond the one a veil draws), `ItemTools`' inline placement (a list row has no photo
  corner), and the dish's `badges` and `photoPlaceholder` slots (a hidden dish with no
  photo still carries its veil).
- **Step 3 of 10 — edit mode always draws the photos view,** whatever the guest's
  choice: the tools sit on the photos (the mock-up's way).
- **Step 4 of 10 — `EditNotice`,** not in the plan's list of components: the mock-up's
  "Saved" — and "Could not save" — after an edit.
- **Step 6 of 10 — "Time shown in this menu" in the category sheet,** though the mock-up's
  sheet had only "Shown in this menu": the story and the plan's step ask for the window
  on a category's place in a menu too; it is laid out as the one above it.
- **Step 6 of 10 — the sheet's settings by allowed action,** as the tools on the page: a
  setting whose action is not allowed is not in the sheet.
- **Step 6 of 10 — `useSheetCalls` and `SwitchField`,** not in the plan's file list: the
  calls the dish and category sheets share, and the switch rows of the category sheet.
- **Step 7 of 10 — `Header`'s `titleTools` slot,** not in the plan's list of slots: the
  mock-up puts the menu's ✏️ beside its title.
- **Step 8 of 10 — a fix to steps 5–7,** beyond this step: a sheet whose record was
  created but a later call failed no longer creates it again on the next "Save".
- **Review — 7 findings, all fixed** (code of steps 5–9 of 10, verified before):
  - Step 5: `TextsFields` turned back to the language with an error whenever another tab
    was chosen; it now turns only when the errors change or "Save" is pressed again.
  - Steps 5–7: `useSheetCalls` shows a failure as `partners`' `applyApiError` does — the
    first code with a text, the API's `message` when it has one, "Something went wrong"
    whenever a field error could not be shown; a code with no text no longer shows as a
    key.
  - Steps 5–8: the three sheets' reading of texts and creating once moved into
    `editing/sheet-record.ts` (`useSheetRecord`).
  - Step 8: a file chosen while another uploads replaces it; the earlier one's late answer
    is ignored, so the photo shown is the one attached.
  - Step 9: `UnpublishedPageForStaff` keeps one page per address, so "Edit" and "Done"
    no longer read the staff page again.
  - `react-dev.md`: the edit sheets, the photo's upload outside the SDK, the unpublished
    page for staff; the full list of `shared/ui/editing` and the `titleTools` slot.
  - Tests (4 new): another tab open while an error is, a code with no text, the last
    photo attached, the staff page read once.
- **Test — every criterion mapped to its tests;** the suite last seen green after the
  review's fixes (lint, tests and build of `customers`, `shared`, `admin`, commit
  59cc1b3, no code changed since); the test phase's own run was stopped by the developer,
  who confirmed the manual pass.
<!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
- **Spec change asked for (document phase, developer, 2026-11-21) — not done yet, through
  `/spec` on SPEC-0002:** FR19, AC15 and AC16 (and this story's AC1, AC2) say a page shows
  an "Edit mode" button and a "To admin" link on opening. Built as agreed on the mock-up
  (planning decision 1): the page shows "Edit"; "To admin" is on the edit bar once edit
  mode is on. The spec is to say so.
- **Spec change asked for (document phase, developer, 2026-11-21) — not done yet, through
  `/spec` on SPEC-0002:** FR36 and AC31 (and this story's AC9) say every field of edit
  mode shows a placeholder with an example. Built: the name, the description and the price
  do; the time window's fields (the browser's own time input) and the photo field do not —
  an example and the rule are written under them. The spec is to say a placeholder goes
  where text is typed, and an explanation under the others.
Blocked on: the two SPEC-0002 changes above, made by the developer through `/spec`.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
