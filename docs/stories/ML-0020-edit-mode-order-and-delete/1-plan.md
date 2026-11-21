# Plan: ML-0020 Edit mode — order, delete and bring back

## Acceptance criteria

- [ ] AC1 — GIVEN a category in two menus, WHEN it is dragged to another place in one, THEN its place in the other does not change (spec AC5)
- [ ] AC2 — GIVEN a phone and a menu's list view in edit mode, WHEN a dish is dragged to another place, THEN it moves there; AND GIVEN the photo view, THEN no drag and drop is offered, and the dish moves when its sort order is typed or "up" is pressed (spec AC32)
- [ ] AC3 — GIVEN five dishes, WHEN 9 is typed for one and 0 for another, THEN the first goes last and the second first (spec AC19)
- [ ] AC4 — GIVEN a dish, a category and a menu, WHEN each is deleted and brought back, THEN each ends where spec AC21–AC23 say, on the page
- [ ] AC5 — GIVEN a category's only menu deleted, WHEN edit mode shows "No menu", THEN the category is there and can be put into a menu (spec AC23)
- [ ] AC6 — GIVEN edit mode, WHEN the sort order field is shown, THEN it carries a placeholder with an example in the page's language (spec AC31)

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

## Needs your OK — taken in this plan, not yet asked

- **@dnd-kit lives in `shared`**, inside two presenting components of
  `shared/ui/editing/` — `SortableList` (the drag, the grip, the room made while dragging,
  pointer, touch and keyboard) and `OrderField` (the strip "Place [n] of m ↑ ↓"). They
  hold interface state only and tell the app `onMove(id, sortOrder)`; the app calls the
  API. `customers` gets the library only through them. Added to `code/shared/package.json`
  at the newest version at least two weeks old.
- **Sections gain edit-mode slots** (react-dev.md, Styling): `Dish` in the list view a
  `handle` slot before the photo, and its `veil` laid over the small photo (edit mode
  gives it a plain grey veil there and the reason as a badge, as on the mock-up);
  `MenuList`'s items a `handle` and an `after` (the strip). Empty for a guest.
- **The view switch in edit mode** sits in a tools row under the menu's publish row,
  beside "Order of categories", as on the mock-up. It starts from the guest's `menuView`
  cookie and writes it, so after "Done" the guest's page is in the same view. Today edit
  mode always draws the photo view (ML-0019).
- **The 🗑 button shows no count.** A count needs the three deleted lists read on every
  reload; the lists are read when the sheet opens.
- **Deleting the menu one is on** sends the page to the restaurant's home page (`/`), where
  edit mode opens again; that menu's "Bring back" is then in "Deleted".
- **"Bring back" in the notice** stays for 5 s and calls the item's `restore`; the notice
  then says "Brought back".
- **"No menu" and "No category"** are read with the menu page on every reload —
  `GET /staff/categories?inMenu=false` and `GET /staff/dishes?inCategory=false` — two more
  reads beside the staff menu.
- **"+ Category" / "+ Dish" with one already made** read `GET /staff/categories` /
  `GET /staff/dishes` when the sheet opens and leave out those already here; the search
  matches the name in the page's language, in the browser.
- **The place field checks in the browser** that a whole number was typed; anything else
  shows its error under the strip ("Type a whole number, e.g. 3") and nothing is sent.
  Below 1 and past the end are sent as typed — the API puts them first and last (FR23).
- **Each tool needs its action** (`editing/edits.ts`, ADR-0022): move —
  `staffMenu.move`, `staffMenuCategory.move`, `staffCategoryDish.move`; take out / put in —
  `staffMenuCategory.remove` / `.add`, `staffCategoryDish.remove` / `.add`; delete /
  bring back — `staff{Menu,Category,Dish}.delete` / `.restore`; "Deleted" needs the three
  `listDeleted`; "No menu", "No category" and the pickers need `staffCategory.list`,
  `staffDish.list`.
- **Tests of dragging:** `SortableList` is dragged with the keyboard (Space, arrows,
  Space) in jsdom, with each row's size stubbed, since jsdom measures nothing; a real drag
  by finger and by mouse is walked by hand in the test phase.
- **Patterns recorded in `react-dev.md`** in the step that first needs them: drag and drop
  (@dnd-kit in `SortableList`, dishes dragged only in the list view), and the order
  exception under API Integration.

## Design (LLD)

### `shared`

```
src/ui/editing/
  sortable-list.tsx   SortableList — DndContext + SortableContext (vertical); each item with
                      its grip; onMove(id, sortOrder)
  order-field.tsx     OrderField — "Place [n] of m", the field, ↑ ↓; whole numbers; error
                      under it; compact form for the sheet's rows
  edit-bar.tsx        + `deleted?: { label; onClick }` — the 🗑 button
  edit-notice.tsx     + `action?: { label; onClick }` — "Bring back"; stays 5 s with one
  sheet-action-row.tsx  one row at a sheet's bottom: title, what happens, its button
                      (plain or danger)
src/ui/sections/
  dish/               DishProps + `handle?` (list view); `veil` over the list's photo
  menu-list/          an item + `handle?`, `after?`
```

- `SortableList({ items: { id: string; content: ReactNode }[]; gripLabel: string;
  onMove: (id: string, sortOrder: number) => void })` — `sortOrder` is the dropped place,
  from 1.
- `OrderField({ sortOrder, count, labels: { place, of, up, down, placeholder,
  wholeNumber }, onMove, compact? })` — up disabled at 1, down at `count`.

### `customers`

```
src/editing/
  sort-order.ts        movedInList(ids, id, sortOrder) — the API's rule, for the order
                       drawn at once (below 1 first, past the end last)
  edits.ts             + moveMenu, moveCategory, moveDish, takeOut…, putInto…, delete…,
                       restore…, the lists — each with its action
  edit-mode.tsx        + move(): draw at once → call → read again; "Not saved" on failure;
                       + the view; + "No menu" / "No category" read with the menu page
  staff-home-view.tsx  menus in a SortableList, each with its OrderField
  staff-menu-view.tsx  the view switch; photo view: OrderField on each card; list view:
                       rows in a SortableList; "No menu" and "No category" at the end
  category-order-sheet.tsx  "Order of categories"
  deleted-sheet.tsx    "Deleted": three lists, last deleted first, "Bring back"
  pick-sheet.tsx       "+ Category" / "+ Dish": new, or one already made, with search;
                       also "Into a category" for a dish in no category
  dish-sheet.tsx, category-sheet.tsx, menu-sheet.tsx
                       + take out / delete at the bottom; the dish's target carries the
                       category it was opened in
intl/editing/<lang>.json  every new text, the place field's placeholder (AC6)
```

### Flow — the Owner drags a dish in the list view

1. "List" in the tools row → the cookie `menuView=list` → rows with grips.
2. The grip is dragged; the rows slide apart; dropped at place 1 →
   `SortableList.onMove(dishId, 1)`.
3. `EditMode.move` → the staff menu drawn at once with `movedInList` →
   `PUT /api/staff/categories/:categoryId/dishes/:dishId/sort-order { sortOrder: 1 }` →
   `GET /api/staff/menus?slug=…` (+ the two "No …" lists) → drawn as stored → "Saved".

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

### Step 3 — Order of dishes: the two views
- Scope: frontend
- What: the view switch in edit mode (from the `menuView` cookie, written back); photo
  view — `OrderField` on each card, no grip; list view — rows with the grip in a
  `SortableList`.
- Verify: unit tests — photo view: no grip, a typed place and ↑ call
  `categoryDishes.move`; list view: grips, a keyboard drag calls it with the dropped place;
  the switch writes the cookie. By hand: on a phone, a dish dragged in the list view.
- AC: AC2, AC3, AC6

### Step 4 — Take out and delete
- Scope: frontend
- What: at the bottom of the dish, category and menu sheets — take out of this category /
  this menu, delete; "Deleted" with "Bring back" in the notice; the menu one is on →
  the home page.
- Verify: unit tests — each button's call, then the read; "Bring back" calls `restore`;
  the note says where the item stays, or "No category" / "No menu"; a deleted menu's own
  page goes to `/`.
- AC: AC4

### Step 5 — The "Deleted" sheet
- Scope: frontend
- What: 🗑 on the edit bar; the sheet reads the three deleted lists; "Bring back" →
  `restore` → the page read again.
- Verify: unit tests — the three groups, last deleted first; "Bring back" calls the right
  `restore` and reloads; no 🗑 without `listDeleted`. By hand: a dish, a category and a
  menu deleted and brought back on Demo end where spec AC21–AC23 say.
- AC: AC4

### Step 6 — "No menu" and "No category"
- Scope: frontend
- What: read with the menu page; shown at its end; "+ Into this menu" →
  `menuCategories.add`; "+ Into a category" → the sheet of this menu's categories →
  `categoryDishes.add`.
- Verify: unit tests — the sections only when not empty; each call, then the read. By
  hand: Demo's "Bar" deleted → a category only in it is under "No menu" and is put into
  "Main menu".
- AC: AC5

### Step 7 — "+ Category" and "+ Dish": new or one already made
- Scope: frontend
- What: the pick sheet — "New …" opens the sheet of ML-0019; one already made, found by
  search, is put in last (`menuCategories.add` / `categoryDishes.add`); those already
  here are left out.
- Verify: unit tests — the list leaves out what is here; the search; the call, then the
  read; "New …" opens the edit sheet as before.
- AC: — (story, "Places": a category into a menu, a dish into a category)
