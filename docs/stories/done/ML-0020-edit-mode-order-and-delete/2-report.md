---
story: ML-0020
spec: SPEC-0002
started: 2026-11-21
last_updated: 2026-11-22
---

# Report: ML-0020 Edit mode — order, take out and put in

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
| 1 | Ordering pieces in `shared` | ✅ | ✅ |
| 2 | Order of menus and categories | ✅ | ✅ |
| 3 | Order of dishes: the two views | ✅ | ✅ |
| 4 | The confirmation, and take out | ✅ | ✅ |
| 5 | The confirmation on hide, show and publish | ✅ | ✅ |
| 6 | "No menu" and "No category" | ✅ | ✅ |
| 7 | "+ Category" and "+ Dish": new or one already made | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Ordering pieces in `shared`
Notes:
- `@dnd-kit/core` ^6.3.1, `@dnd-kit/sortable` ^10.0.0, `@dnd-kit/utilities` ^3.2.2 added
  to `code/shared/package.json` (the newest, all over a year old).
- `shared/ui/editing/sortable-list.tsx` — `SortableList`: pointer and keyboard sensors,
  vertical strategy (the others slide apart), the screen reader's words from `labels`;
  `onMove(id, place from 1)` only when the place changed.
- `shared/ui/editing/sortable-grip.tsx` — `SortableGrip`, bound to its item through a
  context from `SortableList`; outside a list it draws nothing; `touch-none`.
- `shared/ui/editing/order-field.tsx` — `OrderField`: "Place [n] of m", ↑ ↓ (off at the
  ends), sent on Enter or leaving the field; anything but a whole number → its error
  under the strip, nothing sent; a `handle` slot in front; `compact` for a sheet's row.
- `Dish`: `handle` (list view, in front), `after` (photo view, closing the card), `veil`
  now also over the list view's small photo. `MenuList`: an item's `after` (link and strip
  share one card) and `arrange`.
- `react-dev.md`: drag and drop (Styling) and how dragging is tested (Testing).
- Tests: `order-field.spec.tsx` (12) — 9 and 0 sent as typed (AC3), "2.5" refused, ↑ ↓
  and their ends (AC2), the placeholder (AC6); `sortable-list.spec.tsx` (4) — a keyboard
  drag reports place 3 (AC2), nothing when put back or cancelled; `edit-slots.spec.tsx`
  (+3) — the row's grip and veil, the card's `after`, the menus' `after` and `arrange`.
  `yarn nx test shared`: 155 passed; lint and typecheck of `shared`, `customers`,
  `partners` clean.
- Found, not from this story: `yarn nx typecheck admin` fails on
  `tests/unit/home/home-screen.spec.tsx:118` (`null` not assignable to
  `RestaurantPageLinks | undefined`) — the same before this step's changes.

### Step 2 — Order of menus and categories
Notes:
- `customers/src/editing/sort-order.ts` — `movedInList(items, id, sortOrder)`, the API's
  rule (below 1 first, past the end last).
- `edits.ts` — `moveCategory` (`staffMenuCategory.move`), `moveMenu` (`staffMenu.move`).
- `edit-mode.tsx` — `move(drawAtOnce, call)`: the new order drawn at once, then the call,
  then the page read again and "Saved", or "Could not save. Try again." (the existing
  `failed` notice); a 401 has sent the person to sign in.
- `category-order-sheet.tsx` — "Order of categories": one row per category — grip, name,
  dishes a guest sees, "guests do not see it" where so, a compact place field; opened by a
  "↕ Order of categories" button under the menu's publish row (`staff-menu-view.tsx`),
  only with `staffMenuCategory.move`.
- `staff-home-view.tsx` — each menu's card closes with its place strip, the grip in front;
  the cards laid out in a `SortableList` through `MenuList`'s `arrange`.
- `order-labels.ts` — `useOrderLabels()`: the field's and the list's words; texts under
  `editing.order` in `hy`, `en`, `ru`.
- `shared/ui/editing/panel-sheet.tsx` (`PanelSheet`) — a sheet with one closing button,
  for the sheets that save each action at once (this one, "Deleted", the pick sheets); and
  `pill-button.tsx` (`PillButton`) — the tools row's button.
- `react-dev.md`: the move exception, under API Integration.
- Tests: `sort-order.spec.ts` (3) — five items, 9 → last, 0 → first (AC3);
  `order-of-menus-and-categories.spec.tsx` (9) — a typed place calls
  `menuCategories.move('main', 'drinks', …)`, this menu only (AC1), then the read and
  "Saved"; the new order drawn before the API answers; a failed move read again, order
  back, "Could not save"; the sheet's description and marks; the placeholder in Russian
  (AC6); a menu moved down → `menus.move('main', { sortOrder: 2 })`; each menu's grip and
  place; a cook gets none of it. Shared: `panel-sheet.spec.tsx`, `pill-button.spec.tsx`.
  `customers` 190 and `shared` 157 passed; lint and typecheck of `shared`, `customers`,
  `partners` clean.
- The list's screen-reader region is a `status` too, so the tests find the notice by its
  words.

### Step 3 — Order of dishes: the two views
Notes:
- `staff-menu-view.tsx` — the guest's `ViewSwitch` in a tools row under the publish row
  (beside "Order of categories"), with a hint: in photos "dragged in the list view; here,
  type the place or ↑ ↓", in the list "drag a dish by ⠿". Edit mode opens in the view of
  the `menuView` cookie and writes a change to it.
  - Photo view: each card closes with its `OrderField`; no grip.
  - List view: rows at the thumbnail size, the grip in front, 👁 ✏️ in the row, a hidden
    dish's photo grey (`HiddenVeil bare`) and its reason as a badge; each category's
    rows in a `SortableList`. With no `staffCategoryDish.move` (a cook) — rows, no grip.
- `edits.ts` — `moveDish(categoryId, dishId, sortOrder)`, `staffCategoryDish.move`;
  `edit-mode.tsx` — drawn at once in that category, then `categoryDishes.move`, then read.
- `menu/menu-view-cookie.ts` — `menuViewInBrowser()`, `rememberMenuView(view)`; the guest's
  `menu-view.tsx` now writes its cookie through the latter (the same line it had).
- `shared/ui/editing/hidden-veil.tsx` — `bare`: the grey alone, hidden from a screen
  reader, for a list's small photo.
- Texts: `editing.order.hintPhotos`, `hintList` in three languages.
- Tests: `order-of-dishes.spec.tsx` (9) — photo view: no grip, a place strip on each card,
  ↑ → `categoryDishes.move('drinks', 'tan', { sortOrder: 1 })`, 9 typed sent (AC2, AC3),
  the hint; list view: opened from the cookie, a grip per row and no place field, a
  keyboard drag → `{ sortOrder: 2 }` (AC2), a hidden row marked, a cook has no grip; the
  switch writes the cookie. `menu-view-cookie.spec.ts` (+2), `hidden-veil.spec.tsx` (+1).
  `customers` 201 and `shared` 158 passed, each run alone; lint and typecheck clean.
- Run together with lint and typecheck, six sheet tests of ML-0019 (each near 4–5 s alone)
  passed Vitest's 5 s limit; alone they pass. Not changed here.

### Step 4 — The confirmation, and take out
Notes:
- First built 2026-11-22 as "Take out and delete" (delete for a dish, a category, the
  menu; "Deleted" / "Taken out" with "Bring back"; the menu one is on → `/`); after the
  re-plan the same day all of that was taken out again, as below.
- `shared/ui/components/alert-dialog.tsx` — shadcn's, `yarn dlx shadcn@3.5.0 add
  alert-dialog` (its offer to overwrite `button.tsx` declined; no new package).
- `shared/ui/editing/confirm-dialog.tsx` — `ConfirmDialog`: title, one line, "Cancel" and
  the action (red with `danger`); "Cancel" and Esc call `onCancel`, a tap outside does
  nothing (Radix's alert dialog — developer's OK, `react-dev.md` updated).
- `shared/ui/editing/sheet-action-row.tsx` — `SheetActionRow`, one row at a sheet's
  bottom: title, note, a plain button. `EditNotice` is back as it was before this story.
- `edits.ts` — `takeOutDish(category, dish)` (`staffCategoryDish.remove`),
  `takeOutCategory(category)` (`staffMenuCategory.remove`); they carry the items so the
  question can name them.
- `edit-mode.tsx` — one `confirmation` at a time (`{ title, description, confirmLabel,
  danger, run }`), drawn by `ConfirmDialog`; a take out sets it and calls nothing; once
  confirmed, `takeOut(call)` closes the sheet, calls, reads the page again, "Taken out".
- The dish's and the category's sheets take an `actions` slot at their bottom: "Take out
  of «Drinks»" (the category the dish's sheet was opened in) / "Take out of this menu",
  each with where the item stays.
- Texts: `editing.confirm` (`cancel`, `takeOutDish`, `takeOutCategory`) and
  `editing.removal` (take out only) in three languages; the Armenian question as
  «Հանե՞լ «…»-ը «…»-ից».
- Tests: `take-out.spec.tsx` (9) — the note; the press asks, naming «Tan» and «Drinks»,
  and calls nothing (AC4); "Cancel" — no call, the sheet still open (AC4); confirmed — the
  call, the read, "Taken out", no "Bring back"; a refusal; not offered without its
  action; a category taken out of «Main menu» after its question; no "Delete" in any of
  the three sheets and no "Deleted" on the bar, with every delete and restore action
  allowed (AC7). Shared: `confirm-dialog.spec.tsx` (4), `sheet-action-row.spec.tsx`.
  `customers` 210 and `shared` 163 passed; lint and typecheck of `shared`, `customers`,
  `partners` clean; Prettier clean.

### Step 5 — The confirmation on hide, show and publish
Notes:
- `edit-mode.tsx` — `saveOnceConfirmed(question, call)`: sets the confirmation, and once
  confirmed saves as every edit does (the call, the read, "Saved"). Through it: a dish's
  and a category's eye (both views — the tool is one), the menu's publish switch and the
  restaurant's. The switch is drawn from what is stored, so it does not move until the
  edit is confirmed and the page read again.
- Not through it: the switches inside a category's sheet (saved with the form), and every
  move.
- Texts: `editing.confirm` — `hide`, `show`, `publish`, `unpublish`, and a question with its
  line for each: hide/show a dish ("…in every category"), a category ("…in every menu"),
  publish/unpublish a menu (its `/menu/<slug>`), the restaurant; three languages.
- Tests: `show-hide-publish.spec.tsx` — ML-0019's tests now confirm first; new: the eye
  asks, naming «Omelette», and "Cancel" calls nothing and reads nothing (AC4); the menu's
  switch stays on while asked, the question names «Main menu» and `/menu/main`; each
  question's title for show, a category, the restaurant; a cook is asked too (AC4).
  `order-of-dishes.spec.tsx` — a drag and a typed place ask nothing (AC4). `customers` 212
  passed; lint, typecheck and Prettier clean.


### Step 6 — "No menu" and "No category"
Notes:
- `edit-mode.tsx` — a menu page's every reload reads, beside the menu,
  `staff.categories.list({ inMenu: false })` and `staff.dishes.list({ inCategory: false })`,
  in parallel, each only in edit mode and with `staffCategory.list` / `staffDish.list`.
- `edits.ts` — `putCategoryIntoMenu(category)` (`staffMenuCategory.add`): asks
  "Put «Salads» into «Main menu»? It goes last.", then `menuCategories.add`;
  `putDishIntoCategory(dish)` (`staffCategoryDish.add`): opens "Into which category?".
- `into-category-sheet.tsx` — `IntoCategorySheet`: this menu's categories, one row each
  with its dish count; a press asks "Put «Lahmajo» into «Drinks»?", then
  `categoryDishes.add`. Each put-in then reads the page, the two lists with it.
- `staff-menu-view.tsx` — an `outside` slot after the categories: "No menu" and "No
  category", each only when it holds something and its put-in is allowed.
- `shared/ui/editing/outside-section.tsx` — `OutsideSection`: the dashed box, its count,
  one line, a row per item with "+ Into this menu" (its accessible name carries the item's
  name); `choice-row.tsx` — `ChoiceRow`, a whole-row button with a chevron (step 7's
  "New …" uses it too).
- Texts: `editing.outside` and `editing.confirm.putIn…` in three languages.
- Tests: `outside-menu-and-category.spec.tsx` (6) — both lists read with the menu and shown
  at its end, the dish with its price; none when empty; neither read nor shown without
  the actions; a category put into this menu after its question, then the page and the
  lists read again (AC5); a dish's category chosen, asked, put in; cancelled — nothing.
  Shared: `outside-section.spec.tsx` (2). `customers` 218 and `shared` 165 passed; lint,
  typecheck and Prettier clean.
- Testing Library reads a page's no-break space as a plain one but compares the expected
  text as written, so a price is expected as `'900 ֏'`.


### Step 7 — "+ Category" and "+ Dish": new or one already made
Notes:
- `pick-sheet.tsx` — `PickSheet`: "Add a dish" / "Add a category", "Into «Drinks»";
  "New dish — Create from scratch" (only with `staffDish.create` / `staffCategory.create`);
  a search field with its hint; the list read once when it opens — `staff.dishes.list()` /
  `staff.categories.list()`, every one not deleted — less those already in this category
  or menu, each with a line: a dish's price and its categories or "No category", a
  category's "In menus: …" or "No menu". The search matches the name, any case.
- `edits.ts` — `pickDish(category)` (`staffCategoryDish.add`), `pickCategory()`
  (`staffMenuCategory.add`); `edit-mode.tsx` defines them only with `staffDish.list` /
  `staffCategory.list`. "+ Dish" / "+ Category" open the pick sheet where it is allowed,
  else the new one's sheet at once, as before.
- `edit-mode.tsx` — `pick` holds the sheet's target; while "New …" is open the pick sheet
  stays mounted but closed, so "Back" finds the search as it was. Picking asks "Put
  «Lahmajo» into «Drinks»?"; once confirmed the pick sheet closes, `categoryDishes.add` /
  `menuCategories.add`, the page read again. Cancelling or saving "New …" closes both.
- `shared/ui/editing/edit-sheet.tsx` — `back?: { label, onClick }`: "‹ Back" before the
  title; `DishSheet` and `CategorySheet` pass it through. `shared/ui/editing/add-row.tsx`
  — `AddRow`, the row with its "+" button, now used by `OutsideSection` too.
- Texts: `editing.pick` in three languages.
- Tests: `pick-sheet.spec.tsx` (7) — the dish list leaves out Tan (here), shows Khachapuri
  (another category) and Lahmajo (none) with their lines; the search, any case, and
  "Nothing found."; picking asks, then `categoryDishes.add('drinks', 'lahmajo')` and the
  read; "New dish" → "Back" with the search kept; no "New dish" without create; with
  create alone "+ Dish" opens "New dish" with no "Back"; categories: Salads "In menus:
  Bar", Soups "No menu", Drinks left out, Soups put into Main menu.
  `edit-sheet.spec.tsx` (+2). `customers` 225 and `shared` 167 passed; lint, typecheck of
  `shared`, `customers`, `partners` and Prettier clean.


## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Step 1 — the grip is its own component, and `MenuList` takes `arrange`, not
  `handle`.** The plan had `SortableList` draw each item's grip and `MenuList` a `handle`
  slot. `MenuList` draws its cards itself, so a list outside it cannot wrap them; instead
  `MenuList` hands its cards to `arrange`, and the grip (`SortableGrip`) finds its item
  through a context, wherever it is put — in the `OrderField`'s `handle`, as on the
  mock-up. `Dish` also got an `after` slot, for the photo card's order strip, which the
  plan's step 3 needs but its design did not list.
- **Step 2 — two shared pieces the plan did not list:** `PanelSheet` (a sheet with one
  closing button — `EditSheet` has "Save" and "Cancel", and these sheets save each action
  at once) and `PillButton` (the "↕ Order of categories" button; `customers` has no icon
  library of its own). The plan's "Not saved" is the existing "Could not save. Try again."
  notice.
- **Step 4 — three small departures:**
  - the notes under "Take out" are one sentence for every case ("It stays in its other
    categories; in none, it goes to «No category»") where the mock-up named the other
    categories: naming them needs `GET /staff/dishes` or `/staff/categories` read each
    time a sheet opens, since the staff menu holds only this menu's places;
  - "Taken out" carries "Bring back" too, as on the mock-up (the plan named it for
    "Deleted");
  - after the menu one is on is deleted, the home page opens as a guest's page, with
    "Edit" to press — the plan said edit mode opens again there, but the home page and the
    menu are two pages, and carrying edit mode across needs something to carry it (a
    query or browser storage) that no pattern has.
- **Re-plan, 2026-11-22 (developer's decision, while step 4 of 7 awaited its check).**
  Deleting and bringing back left edit mode — they belong to the restaurant's admin
  (SPEC-0002 1.11, FR37, AC33) — and every one-press action now asks for a confirmation
  first (FR38, AC34; `react-dev.md`). The story became "Edit mode — order, take out and
  put in" (AC4 → the confirmation, AC5 → a category taken out of its only menu, AC7 new).
  Step 4 became "The confirmation, and take out" (reset to not implemented); step 5, "The
  'Deleted' sheet", became "The confirmation on hide, show and publish"; steps 6 and 7
  gain the confirmation, and step 7 "← Back" and a search over every dish or category not
  deleted. Step 4's second and third departures above no longer apply. Steps 1–3 stand.

- **Step 4 (rebuilt) — small departures from the re-plan:**
  - no `confirm-texts.ts`: each edit takes its question's words from `editing.confirm`
    where it is defined in `edit-mode.tsx`, as every other text there;
  - `putDishInto` / `putCategoryInto` are removed with the rest of "Bring back" rather
    than kept unused — steps 6 and 7 add what they call;
  - the menu's sheet loses its `actions` slot: it held only "Delete";
  - a tap outside the question does nothing, not "cancel" — Radix's alert dialog
    (developer's OK, 2026-11-22; `react-dev.md` changed).

- **Step 6 — two shared pieces the plan did not list:** `OutsideSection` and
  `ChoiceRow`; and a category under "No menu" shows its name alone — the mock-up showed its
  dish count, which `GET /staff/categories` does not answer.

- **Step 7 — the pick sheet's rows need one more read and a shared row:** each "+ Dish"
  reads `GET /staff/dishes` when it opens (the plan said so); `AddRow` is a shared piece
  the plan did not list, taken out of `OutsideSection` so both draw the same row.

- **Review, 2026-11-22 — 8 findings, all fixed (developer's call), in verified steps:**
  - step 1 — `OrderField` shows its place again after a move that leaves the item where it
    was (0 typed on the first, a failed move); before, it kept what was typed (+1 test);
  - step 2 — `PanelSheet`'s comment no longer names the "Deleted" sheet;
  - step 6 — a list of "No menu" / "No category" that cannot be read again keeps what was
    shown (+1 test); "Into which category?" counts the dishes a guest sees, as "Order of
    categories" does, and says "This menu has no categories yet." when empty (+1 test);
  - steps 6–7 — the "Put … into …?" question built once (`putInOnceConfirmed`) for "No
    menu", "Into a category" and the pick sheet;
  - step 7 — `pick-sheet.tsx`: `readPickList`, `pickList`, `stillOpen` for names that
    shadowed or said nothing;
  - `react-dev.md` — the `editing/` layout lists this story's new pieces.
  `customers` 227 and `shared` 168 passed; lint, typecheck and Prettier clean.
- **Document phase, 2026-11-22 — two code changes:**
  - `edit-access.tsx` — deleting and bringing back (`staff{Menu,Category,Dish}.delete` /
    `.restore`) no longer open edit mode alone, as reading does not (SPEC-0002, FR37);
    `actionsOutsideEditMode` replaces `readingActions` (+1 test in `edit-access.spec.tsx`);
  - `tests/unit/editing/edits.spec.ts` — `everyMenuEdit` lists this story's edits, which
    `Required<MenuEdits>` asks for; the file had a type error since step 2 that Vitest,
    which does not check types, let pass.
  - `customers` has no `typecheck` target, so "typecheck clean" in the step notes above
    covered `shared` and `partners` only; `customers` was then checked with `tsc` on its
    app and test configs (with the DOM types the test config leaves out): clean after the
    fix above. `customers` 228 passed.

## Open issues
_None._ The document phase's code mismatch was fixed in this story and checked by the
developer (2026-11-22).
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
