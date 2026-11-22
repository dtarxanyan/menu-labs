---
story: ML-0020
spec: SPEC-0002
started: 2026-11-21
last_updated: 2026-11-22
---

# Report: ML-0020 Edit mode — order, delete and bring back

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | 🚫 |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Ordering pieces in `shared` | ✅ | ✅ |
| 2 | Order of menus and categories | ✅ | ✅ |
| 3 | Order of dishes: the two views | ✅ | ✅ |
| 4 | Take out and delete | ✅ | — |
| 5 | The "Deleted" sheet | — | — |
| 6 | "No menu" and "No category" | — | — |
| 7 | "+ Category" and "+ Dish": new or one already made | — | — |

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

### Step 4 — Take out and delete
Notes:
- The dish, category and menu sheets take an `actions` slot, drawn at their bottom; edit
  mode fills it with `SheetActionRow`s (new in `shared/ui/editing/`): "Take out of
  «Drinks»" (the category the dish's sheet was opened in — `editDish` now passes it),
  "Take out of this menu", and "Delete" for a dish, a category, the menu; each with what
  happens, and only with its action allowed.
- `edits.ts` — `takeOutDish`, `deleteDish`, `takeOutCategory`, `deleteCategory`,
  `deleteMenu`; and `BringBackEdits` — `restoreDish`, `restoreCategory`, `restoreMenu`,
  `putDishInto`, `putCategoryInto` — call builders, each kept only with its action
  (`staffDish.restore`, `staffCategoryDish.add`, …), for the notice now and for
  "Deleted", "No menu" and "No category" next.
- `edit-mode.tsx` — `takeAway(call, { text, undo, then })`: the sheet closes, the call,
  then the page read again and the notice "Deleted" / "Taken out" with "Bring back" for
  5 s; `bringBack(calls)` sends them in turn, reads the page, "Brought back". Taking out is
  brought back with "in" then "move" to its old place, since "in" alone puts it last. A
  refused call: "Could not save. Try again.", nothing to bring back. Deleting the menu one
  is on goes to `/` (`router.push`).
- `EditNotice` takes an `action` — its button, "Bring back".
- Texts: `editing.removal` in three languages.
- Tests: `take-out-and-delete.spec.tsx` (9) — the notes; a dish taken out of Drinks and
  brought back (`add`, then `move` to 2); a dish deleted, the sheet closed, "Deleted",
  brought back with `restore` (AC4); a refused delete; no "Bring back" without
  `staffDish.restore`; no actions without their actions; a category taken out of this menu
  and put back at 2; a category deleted and restored (AC4); the menu deleted → `/` (AC4).
  Shared: `sheet-action-row.spec.tsx`, `edit-notice.spec.tsx` (+1). `customers` 210 and
  `shared` 160 passed; lint and typecheck clean.
- Where a deleted dish, category or menu lands when brought back (spec AC21–AC23) is the
  API's, built in ML-0015 and ML-0016; it is walked by hand on Demo in step 5's check.

### Step 5 — The "Deleted" sheet
Notes:

### Step 6 — "No menu" and "No category"
Notes:

### Step 7 — "+ Category" and "+ Dish": new or one already made
Notes:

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

## Open issues
- Blocked on: needs spec, story and plan revision — the developer decided on 2026-11-22
  that deleting (and so bringing back) menus, categories and dishes is not part of edit
  mode: it belongs to the restaurant's admin; edit mode keeps what is about the menu
  (order, take out, put in). Also: actions like take out, hide, show, publish ask for a
  confirmation first (not ordering). Open questions with the developer before SPEC-0002,
  this story and `1-plan.md` change; re-planning is the developer's call (`/plan ML-0020`).
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
