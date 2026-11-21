# Plan: ML-0019 Edit mode — the content

## Acceptance criteria

- [x] AC1 — GIVEN a guest, no sign-in, or a 401 or 403 from the allowed actions, WHEN a page opens, THEN there is no "Edit" and no "To admin", and the editing tools are not downloaded (spec AC15)
- [x] AC2 — GIVEN the Owner signed in, WHEN a page opens, THEN "Edit" shows, and in edit mode "To admin"; AND in edit mode they create and change menus, categories and dishes, show and hide them, and publish the restaurant and a menu (spec AC16, without reordering and deleting)
- [x] AC3 — GIVEN an unpublished restaurant, WHEN the Owner opens its home page, THEN in edit mode it is shown, marked "not published" (spec AC11)
- [x] AC4 — GIVEN a dish being edited, WHEN its English name is typed in the field's English tab, THEN the page's language does not change, and the Armenian name stays
- [x] AC5 — GIVEN the Owner in edit mode, WHEN they upload a JPEG for a dish, THEN the dish shows it; AND a GIF or a file over 10 MB is refused in the browser with an error
- [x] AC6 — GIVEN a cook signed in, WHEN they turn on edit mode, THEN they can show and hide a dish and nothing else (spec AC17)
- [x] AC7 — GIVEN edit mode, WHEN the sign-in ends and the next edit gets 401, THEN the person is sent to the partner's SSO endpoint carrying the restaurant's address (spec AC24)
- [x] AC8 — GIVEN the admin, WHEN "Menu" is chosen, THEN the restaurant's home page opens; AND "To admin" there leads back (spec AC26)
- [x] AC9 — GIVEN edit mode, WHEN any field of this story is shown, THEN a field where text is typed carries a placeholder with an example, and a time window's times or a photo their example or rule under them, in the page's language (spec AC31)

## Decisions taken while planning (developer, 2026-11-21)

1. **The look — agreed on the mock-up** (https://claude.ai/artifact/Ru6gNCYnm8PSbTZwvZBfMQ),
   the guest's page with the tools laid over it, phone first:
   - **"Edit" in the header** beside the language switcher, for a person allowed to edit
     here. On, a dark **edit bar** sticks to the top: "Editing", "To admin", "Done".
   - **Publishing rows:** "Restaurant published" on the home page, "Menu published" under
     the menu's title — a switch each, with what a guest sees now.
   - **Round tools** on a category's cover and a dish's card: 👁 hide / show, ✏️ edit.
     Dashed **"+ Dish"** at the end of a category, **"+ Category"** at the end of a menu,
     **"+ Menu"** on the home page.
   - **What a guest does not see** stays readable: its photo turns grey under a veil with a
     round drawing of why — eye crossed out "Hidden from guests", clock "Outside its time
     · 08:00–12:00", empty basket "Empty — guests do not see it", "Not published" — the
     dish's or category's texts are not faded. More reasons than one: the rest as badges.
   - **An edit sheet from the bottom** for a dish, a category or a menu: the photo (upload
     or replace, checked, with progress), name and description each with **its own
     language tabs** ՀԱՅ / EN / RU (a dot on each language that has text; opens in the
     restaurant's), the price with ֏; for a category: shown everywhere, its time window
     (a switch, then two 24-hour times; across midnight allowed), and shown in this menu.
     "Save" and "Cancel"; "Saved" after.
   - **A cook** sees 👁 on dishes only.
2. **After every save the page reads the whole staff menu (or staff home) again** from the
   API — what is on screen is what is stored, with the API's marks. No local patching.
3. **An unpublished restaurant or menu:** the server still answers every guest with the
   404 page (ADR-0013, ADR-0023 — the server asserts nobody). In the browser, the 404 page
   asks the allowed actions; staff then see the real page — the home page or the menu,
   from the staff endpoints — marked "Not published", with "Edit". A guest keeps the 404.
   The developer asked why the server must not know the person; the reasons (a cached page
   leaking staff data, the Next server holding no tokens, the refresh's `Set-Cookie`) kept
   the decision.

## Needs your OK — taken in this plan, not yet asked

- **What every visitor downloads is small: a probe and a button.** A client component asks
  `GET /api/rbac/allowed-actions` once; with an editing action it shows "Edit". The editing
  tools — the staff views, the sheets, the forms — are a separate chunk loaded with
  `next/dynamic` (`ssr: false`) only when "Edit" is pressed (or when the 404 page finds
  staff). A guest's browser never fetches it (AC1).
- **The browser gets two settings,** as in `partners`: `API_ADDRESS_TEMPLATE` (locally
  `http://{pageHost}:3000/api`) and `REQUEST_HOST_HEADER`, handed from the root layout
  through a settings context; the browser's SDK client sends cookies (react-dev.md, API
  Integration). The server's client stays as it is.
- **Each tool appears only when its action is allowed:** 👁 on a dish needs
  `staffDish.show` / `staffDish.hide`, ✏️ on a dish `staffDish.saveTexts`, a publishing
  switch `staffMenu.publish` / `staffRestaurant.publish`, and so on. A cook gets 👁 on
  dishes and nothing more, with no rule of ours about roles (ADR-0022).
- **Saving texts:** the sheet opens with every language read (`…/texts`); on "Save", each
  language whose text changed is written (`PUT …/texts/:language`), one emptied — not the
  restaurant's — removed (`DELETE`). A new dish or category is created in the
  restaurant's language with its place (`POST` with `categoryId` / `menuId`), then its
  other languages written.
- **A photo is uploaded straight to Cloudflare** with an `XMLHttpRequest`, for its
  progress — not through the SDK, which speaks only to our API — in
  `customers/src/editing/upload-file.ts`; attached to the dish or category on "Save"
  (`PUT …/image`).
- **The browser checks the API's rules** (spec FR7, FR11, FR12): names 1–120 characters
  with the characters of their kind, a description at most 500, a price a whole number
  0–10 000 000, a window's end not its start, a photo JPEG/PNG/WebP/HEIC at most 10 MB —
  the limits in `customers/src/forms/field-rules.ts`, as `partners` keeps its own; the
  API's errors still shown.
- **shadcn's `switch` and `textarea`** are added with the CLI.

## Design (LLD)

### `customers`

```
src/
  settings/settings.ts          + browser settings: API_ADDRESS_TEMPLATE, REQUEST_HOST_HEADER
  settings/settings-context.tsx the browser's settings (as partners)
  api/api-client-context.tsx    the browser's SDK client, made on first use, with cookies
  editing/
    edit-access.tsx             'use client' probe: allowed actions → which tools; "Edit"
    edit-mode-loader.tsx        next/dynamic(() => import('./edit-mode'), { ssr: false })
    edit-mode.tsx               the chunk: staff data, reload after save, the staff views
    staff-home-view.tsx, staff-menu-view.tsx
    dish-sheet.tsx, category-sheet.tsx, menu-sheet.tsx   forms (RHF + Zod)
    upload-file.ts              XHR to Cloudflare's one-time address, with progress
    session-ended.ts            a 401 → links.restaurant.signInUrl (goToAddress)
    hidden-reasons.ts           the API's codes → the veil's drawing and text
  forms/field-rules.ts, form-errors.ts   the API's limits and codes (as partners)
intl/editing/<lang>.json        every text of edit mode, placeholders included (AC9)
```

- `useEditAccess(): { allowed: Set<string> } | null` — `api.rbac.getAllowedActions()`; 401,
  403 or no answer → null (no button, AC1).
- `EditMode({ page: { kind: 'home' } | { kind: 'menu', slug } })` — reads
  `api.staff.menus.list()` or `.find(slug)`; `reload()` after every save (decision 2).
- Every call of the chunk goes through `callOrSignIn(call)`: a 401 sends the person to
  `signInUrl` (AC7).

### `shared` — editing components (they only present)

`code/shared/src/ui/editing/`: `edit-bar.tsx`, `item-tools.tsx` (👁 ✏️), `hidden-veil.tsx`
(drawing + text over a photo), `add-button.tsx`, `publish-row.tsx`, `edit-sheet.tsx` (on
shadcn's Sheet), `language-tabs-field.tsx`, `time-window-field.tsx`, `photo-field.tsx`.
The sections gain slots, empty for a guest: `Dish({ …, tools?, veil? })`, a category's
`tools?`, `veil?`, `badges?`, and `DishList`'s and `MenuList`'s `after?` (the "+" buttons).

### `admin`

`home/home-screen.tsx` — a "Menu" link to `links.restaurant.homeUrl` (AC8).

### Flow — the Owner edits a dish's English name

1. The page renders for a guest on the server, as now.
2. `useEditAccess` → allowed actions include `staffDish.saveTexts` → "Edit" shows.
3. "Edit" → the chunk loads → `GET /api/staff/menus?slug=main` → the staff view.
4. ✏️ → the sheet → `GET /api/staff/dishes/:id/texts` → EN tab → types → "Save" →
   `PUT /api/staff/dishes/:id/texts/en` → the staff menu read again → "Saved".

### Data

No migration, no table, no endpoint.

## Steps

### Step 1 — The browser's API in `customers`
- Scope: frontend
- What: the browser settings and their context, the browser's SDK client (cookies), the
  allowed actions probe, `goToAddress`, `callOrSignIn`.
- Verify: unit tests — settings, the client's address and cookies, the probe: an editing
  action → allowed, 401 / 403 / no answer → nothing; a 401 → the SSO address.
- AC: AC1, AC7

### Step 2 — Editing components in `shared`
- Scope: frontend (shared)
- What: the components above, shadcn's `switch` and `textarea`, the sections' slots.
- Verify: unit tests — each draws what it is given; the language tabs mark filled
  languages and report a choice; the time window field; the photo field's states; the
  veil's drawing and text; the slots empty draw nothing.
- AC: AC4, AC9

### Step 3 — Edit mode on a published page
- Scope: frontend
- What: "Edit" from the probe, the chunk loaded on demand, the staff home and menu views
  with the veils and badges, the edit bar ("To admin" from the links, "Done"), tools by
  allowed action.
- Verify: unit tests — no button without access and no chunk fetched; the Owner's tools;
  the cook's 👁 only; the marks from the API's codes. By hand: Demo, signed in as its owner.
- AC: AC1, AC2, AC6

### Step 4 — Show, hide and publish
- Scope: frontend
- What: 👁 on dishes and categories, publishing the restaurant and a menu, each followed by
  the staff data read again.
- Verify: unit tests — the right call for each, then the reload; a 401 → SSO.
- AC: AC2, AC6, AC7

### Step 5 — The dish sheet
- Scope: frontend
- What: create and change a dish: texts by language, price; the rules, errors and
  placeholders.
- Verify: unit tests — the English tab keeps the page's language and the Armenian name;
  only changed languages are written; the restaurant's language required; the price's
  rules; placeholders in the page's language.
- AC: AC2, AC4, AC9

### Step 6 — The category sheet
- Scope: frontend
- What: create in a menu and change a category: texts, shown everywhere, its time window,
  shown and windowed in this menu.
- Verify: unit tests — the calls for each switch and window, a window across midnight, an
  end equal to the start refused.
- AC: AC2, AC9

### Step 7 — The menu sheet
- Scope: frontend
- What: create and change a menu's texts, "+ Menu" on the home page.
- Verify: unit tests — created in the restaurant's language, other languages written; 409
  `menuAddressTaken` shown.
- AC: AC2, AC9

### Step 8 — Photos
- Scope: frontend
- What: the photo field in the dish and category sheets: checked in the browser, uploaded
  straight to Cloudflare with progress, attached on "Save".
- Verify: unit tests — a GIF and a file over 10 MB refused with an error, nothing sent; a
  JPEG: `POST /staff/images`, the upload, `PUT …/image` on "Save". By hand: a real JPEG
  on Demo appears on the page.
- AC: AC5

### Step 9 — Unpublished pages for staff
- Scope: frontend
- What: the 404 page's probe; staff get the home page or the menu from the staff endpoints,
  marked "Not published", with "Edit".
- Verify: unit tests — staff: the staff view for `/` and `/menu/<slug>`; a guest: the 404
  stays. By hand: Demo unpublished, its owner sees the home page marked.
- AC: AC3

### Step 10 — The admin's "Menu"
- Scope: frontend (admin)
- What: "Menu" in the admin to the restaurant's home page; "To admin" back (step 3).
- Verify: unit test — the link's address from the links. By hand: admin → Menu → To admin.
- AC: AC8
