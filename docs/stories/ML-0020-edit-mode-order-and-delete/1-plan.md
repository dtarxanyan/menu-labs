# Plan: ML-0020 Edit mode — order, take out and put in

## Acceptance criteria

- [ ] AC1 — GIVEN a category in two menus, WHEN it is dragged to another place in one, THEN its place in the other does not change (spec AC5)
- [ ] AC2 — GIVEN a phone and a menu's list view in edit mode, WHEN a dish is dragged to another place, THEN it moves there; AND GIVEN the photo view, THEN no drag and drop is offered, and the dish moves when its sort order is typed or "up" is pressed (spec AC32)
- [ ] AC3 — GIVEN five dishes, WHEN 9 is typed for one and 0 for another, THEN the first goes last and the second first (spec AC19)
- [ ] AC4 — GIVEN edit mode, WHEN a dish is taken out of a category, or hidden, THEN a confirmation naming the dish asks first; AND WHEN it is cancelled, THEN nothing changes; AND WHEN a dish is dragged, THEN nothing asks (spec AC34)
- [ ] AC5 — GIVEN a category taken out of its only menu, WHEN edit mode shows "No menu", THEN the category is there and can be put into a menu (spec FR25)
- [ ] AC6 — GIVEN edit mode, WHEN the sort order field is shown, THEN it carries a placeholder with an example in the page's language (spec AC31)
- [ ] AC7 — GIVEN an Owner in edit mode, WHEN any sheet or the edit bar is shown, THEN nothing offers to delete or to bring back a deleted one (spec AC33)

## Decisions taken while planning (developer, 2026-11-21)

1. **The look — agreed on the mock-up** (https://claude.ai/artifact/3QzXAYsY3BpckEgr3rKYQx,
   version 3), on top of ML-0019's:
   - **Order of dishes.** Edit mode gets the guest's two views. In the **list view** each
     dish is a row — grip ⠿, small photo, texts, 👁 ✏️ — and is dragged by its grip, on
     every screen, a phone too. In the **photo view** nothing is dragged (a big photo
     card is awkward to drag); each card ends with a strip "Place [2] of 4 ↑ ↓".
   - **While dragging, the others slide apart** and the free place shows where the item
     lands; near the screen's top or bottom the page scrolls on by itself.
   - **Menus** on the home page: each with the grip and the strip.
   - **Categories in a menu:** "Order of categories" opens a sheet — one row per
     category, grip, place field, ↑ ↓.
   - **Take out and delete** at the bottom of the item's sheet: "Take out of «Breakfast»"
     / "Take out of this menu", each saying where the item stays (or that it goes to
     "No category" / "No menu"), and "Delete". No question before deleting; the notice
     "Deleted" carries "Bring back".
   - **"Deleted"** — a 🗑 button on the edit bar opens a sheet: menus, categories,
     dishes, the last deleted first, each with "Bring back".
   - **"No menu" and "No category"** at the end of every menu page in edit mode: a
     category with "+ Into this menu", a dish with "+ Into a category" (a sheet of this
     menu's categories).
   - **"+ Category" / "+ Dish"** offer "New …" or one already made (another menu's
     category, another category's dish), with a search field; it goes in last.
   - A cook sees none of this.
2. **The menu spec and the story changed first:** SPEC-0002 1.10 — FR23 and AC32 (drag on
   every screen; dishes only in the list view); the story's AC2 and notes synced.
3. **Drag and drop: @dnd-kit** — `@dnd-kit/core` and `@dnd-kit/sortable`.
4. **Order shows at once — the one exception to "read again after every save"** (ML-0019,
   decision 2): after a drop, a typed place or ↑ ↓, the new order is drawn at once; then
   the move is sent and the page read again, which replaces it with what is stored. A
   failed move: the read puts the item back, and "Not saved" shows. Every other edit
   stays: save, then read.

## Re-plan (developer, 2026-11-22, while step 4 of 7 awaited its check)

Steps 1–3 are built and verified and stay as they were. What changed:

1. **No deleting in edit mode.** Deleting a menu, a category or a dish, and bringing one
   back, belong to the restaurant's admin — edit mode is for quick work on the menu
   (SPEC-0002 1.11, FR37, AC33; §14 holds when the admin gets it). Out: "Delete" in the
   three sheets, the "Deleted" sheet and its 🗑 (the old step 5), "Bring back" from
   restore. Step 4's delete code is taken out again.
2. **A confirmation before every one-press action** (FR38, AC34; `react-dev.md`,
   Styling): take out, put in, add one already made, hide, show, publish, unpublish — the
   ML-0019 eye and publish switches too. Not reordering, not saving a sheet's form.
   shadcn's `alert-dialog`, centred: a title naming the item, one line on what happens,
   "Cancel" and the action; the action red when it takes something away. Outside click or
   Esc cancels.
3. **No "Bring back" in the notice after take out** — the confirmation came first; the
   notice says "Taken out".
4. **"+ Dish" / "+ Category":** "New …" opened from the pick sheet gets "← Back" in the
   sheet's head, back to the pick list with the typed search kept. The search finds every
   dish of the restaurant not deleted — in any category, several or none — except those
   already in this category; the same for categories and this menu. Deleted ones are not
   found (they are not in edit mode at all).

The mock-up's parts on deleting and "Deleted" no longer apply; the rest of it stands.

## Needs your OK — taken in this plan, not yet asked

Kept from the first plan, already built in steps 1–3: @dnd-kit in `shared`
(`SortableList`, `OrderField`); the sections' edit slots; the view switch from the
`menuView` cookie; the place field checks whole numbers in the browser; each tool needs
its action; dragging tested with the keyboard.

New:
- **`ConfirmDialog` in `shared/ui/editing/`** — ours, on top of shadcn's `alert-dialog`
  (added by the CLI to `ui/components/`). Presenting only: `open`, `title`, `description`,
  `confirmLabel`, `cancelLabel`, `danger?`, `onConfirm`, `onCancel`.
- **One confirmation at a time, held by `EditMode`:** a tool does not call the API; it
  asks `EditMode` with `{ title, description, confirmLabel, danger?, run }`. "Cancel"
  drops it; the action closes the dialog, then runs as edits run today (call → read
  again → notice). The sheet a take out was pressed in closes with the confirmation.
- **The texts name the item in the page's language** — the name the staff page already
  carries:
  - take out: "Take «Tan» out of «Drinks»?" — "It stays in its other categories; in
    none, it goes to «No category»." — "Take out" (red);
  - hide / show a dish: "Hide «Tan» from guests?" — "Guests stop seeing it in every
    category." — "Hide"; "Show «Tan» to guests?" — "Show";
  - hide / show a category: the same, "…in every menu";
  - publish / unpublish a menu: "Publish «Main menu»?" — "Guests see it at /menu/main."
    — "Publish"; "Unpublish «Main menu»?" — "Guests get «not found» at /menu/main." —
    "Unpublish"; the restaurant the same, at its home page;
  - put in / add one already made: "Put «Breakfast» into «Main menu»?" — "It goes last."
    — "Put in".
  Final wording in three languages is written with the step; you check it then.
- **A cook gets the confirmation too** on hiding and showing a dish.
- **A switch (publish) does not move until confirmed** — it shows the stored value; the
  read after the call turns it.
- **What step 4 built and is no longer needed is removed, not left unused:** `deleteDish`,
  `deleteCategory`, `deleteMenu`, `restore…` and `BringBackEdits`' restore calls,
  `EditNotice`'s `action`, `SheetActionRow`'s `danger` (the sheet's "Take out" is a plain
  button — the red is in the confirmation), the router push to `/`, the delete texts and
  their tests. `putDishInto` / `putCategoryInto` stay for steps 6 and 7.
- **The report's step 4 deviations** ("Bring back" on take out, the home page after
  deleting the menu) no longer apply; the generic note under "Take out" stays.

## Design (LLD)

### `shared`

```
src/ui/components/
  alert-dialog.tsx      shadcn's, by its CLI
src/ui/editing/
  sortable-list.tsx, sortable-grip.tsx, order-field.tsx   steps 1–3, as built
  panel-sheet.tsx, pill-button.tsx                        step 2, as built
  confirm-dialog.tsx    ConfirmDialog — the confirmation (step 4)
  sheet-action-row.tsx  one row at a sheet's bottom: title, what happens, its button
  edit-notice.tsx       back to "Saved" / "could not" only — no action
src/ui/sections/
  dish/, menu-list/     the slots of step 1, as built
```

- `ConfirmDialog({ open, title, description, confirmLabel, cancelLabel, danger?,
  onConfirm, onCancel })` — `AlertDialog` controlled by `open`; outside click and Esc call
  `onCancel`.

### `customers`

```
src/editing/
  edits.ts             MenuEdits: − delete…; HomeEdits as is; BringBackEdits → PutInEdits
                       (putDishInto, putCategoryInto)
  edit-mode.tsx        + confirmation state and `confirm(request)`; every one-press edit
                       goes through it; − delete, restore, the notice's action
  confirm-texts.ts     the confirmation's texts for each edit, from the item's name
  staff-menu-view.tsx  "No menu" / "No category" at the end (step 6)
  into-category-sheet.tsx  "Into a category": this menu's categories (step 6)
  pick-sheet.tsx       "+ Category" / "+ Dish": "New …", or one already made, searched
                       (step 7)
  dish-sheet.tsx, category-sheet.tsx
                       take out at the bottom; "← Back" when opened from the pick sheet
  menu-sheet.tsx       − its delete row
intl/editing/<lang>.json  confirmation texts; the delete texts removed
```

### Flow — the Owner takes a dish out of a category

1. The dish's sheet, opened from "Drinks" → "Take out of «Drinks»" → "Take out".
2. `EditMode.confirm({ title: "Take «Tan» out of «Drinks»?", …, danger: true, run })` →
   the dialog opens over the sheet.
3. "Cancel" → the dialog closes, nothing is called; the sheet stays.
4. "Take out" → dialog and sheet close →
   `DELETE /api/staff/categories/drinks/dishes/tan` → `GET /api/staff/menus?slug=…` →
   "Taken out".

### Data

No migration, no table, no endpoint — every call exists (ML-0015, ML-0016).

## Steps

### Step 1 — Ordering pieces in `shared`
- Scope: frontend (shared)
- What: @dnd-kit added; `SortableList` and `OrderField`; the `handle` slot and the list
  view's veil on `Dish`; `MenuList`'s `handle` and `after`; drag and drop recorded in
  `react-dev.md`.
- Verify: unit tests — dragged with the keyboard, `onMove` gets the dropped place; the
  field: 9 → `onMove(9)`, 0 → `onMove(0)`, "abc" → its error and no call, ↑ off at 1 and
  ↓ off at the end, the placeholder given; the empty slots draw nothing.
- AC: AC2, AC3, AC6
- Done and verified.

### Step 2 — Order of menus and categories
- Scope: frontend
- What: `movedInList`; `EditMode.move` (drawn at once, then the call and the read, "Not
  saved" on failure); menus on the home page; the "Order of categories" sheet; tools by
  action; the order exception recorded in `react-dev.md`; texts in three languages.
- Verify: unit tests — `movedInList` with five items: 9 → last, 0 → first; a category
  moved in one menu calls `menuCategories.move` with that menu's id only; the new order
  is drawn before the API answers; a failed move → read again and "Not saved"; a cook gets
  no order tools; the placeholder in the page's language. By hand: Demo, "Breakfast" in
  "Main menu" and "Hotel".
- AC: AC1, AC3, AC6
- Done and verified.

### Step 3 — Order of dishes: the two views
- Scope: frontend
- What: the view switch in edit mode (from the `menuView` cookie, written back); photo
  view — `OrderField` on each card, no grip; list view — rows with the grip in a
  `SortableList`.
- Verify: unit tests — photo view: no grip, a typed place and ↑ call
  `categoryDishes.move`; list view: grips, a keyboard drag calls it with the dropped place;
  the switch writes the cookie. By hand: on a phone, a dish dragged in the list view.
- AC: AC2, AC3, AC6
- Done and verified.

### Step 4 — The confirmation, and take out
- Scope: frontend (shared + customers)
- What: shadcn's `alert-dialog` by its CLI; `ConfirmDialog`; `EditMode.confirm`; take
  out of a category (dish sheet) and of this menu (category sheet) through it, the
  notice "Taken out" with no action; everything about deleting from step 4's first build
  removed (see "Needs your OK").
- Verify: unit tests — `ConfirmDialog`: title, text, both buttons, Esc and "Cancel" call
  `onCancel`; take out: the press calls nothing and shows the dialog naming the dish and
  the category; "Cancel" — no call, the sheet still open; "Take out" — the call, the
  read, "Taken out", no "Bring back"; no "Delete" in any sheet; a person without
  `remove` sees no take out.
- AC: AC4, AC7

### Step 5 — The confirmation on hide, show and publish
- Scope: frontend
- What: the ML-0019 tools through `EditMode.confirm` — the dish's and the category's eye
  (both views), the menu's and the restaurant's publish switch; their texts.
- Verify: unit tests — the eye on a dish asks, "Cancel" calls nothing, "Hide" calls
  `dishes.hide`; the same for show, a category, a menu, the restaurant; a cook's eye asks
  too; a drag and a typed place call `move` with no question; ML-0019's tests changed to
  confirm first.
- AC: AC4

### Step 6 — "No menu" and "No category"
- Scope: frontend
- What: read with the menu page (`GET /staff/categories?inMenu=false`,
  `GET /staff/dishes?inCategory=false`); shown at its end, only when not empty; "+ Into
  this menu" → confirmation → `menuCategories.add`; "+ Into a category" → the sheet of
  this menu's categories → confirmation → `categoryDishes.add`.
- Verify: unit tests — the sections only when not empty; each asks, then calls, then the
  read; "Cancel" calls nothing. By hand: Demo, a category taken out of its only menu is
  under "No menu" and is put into "Main menu".
- AC: AC5

### Step 7 — "+ Category" and "+ Dish": new or one already made
- Scope: frontend
- What: the pick sheet — "New …" opens the sheet of ML-0019 with "← Back" to the pick
  list, the search kept; one already made, found by search among every category / dish
  not deleted (in any menu / category, or none) except those already here, is put in last
  after its confirmation (`menuCategories.add` / `categoryDishes.add`).
- Verify: unit tests — the list leaves out what is here and shows one of another
  category and one of none; the search; picking asks, then calls, then the read; "New …"
  opens the edit sheet, "← Back" returns with the search kept.
- AC: — (story, "Places" and "Add one already made")
