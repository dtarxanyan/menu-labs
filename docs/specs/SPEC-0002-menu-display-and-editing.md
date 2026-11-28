---
id: SPEC-0002
title: Menu display and editing
status: done
version: 1.16
created: 2026-11-13
updated: 2026-11-28
---

# SPEC-0002: Menu display and editing

## 1. Overview
A restaurant's menus — each made of categories and dishes — shown to guests at the
restaurant's address, and edited by its staff on those same pages. A restaurant has a
home page at `/` listing its menus, and each menu has its own address, `/menu/<slug>`, so
each can have its own QR code. The pages are in `code/customers/`: the server always
renders the guest's page, and a person whose permissions allow it turns on an edit mode
in the browser and edits in place
([ADR-0023](../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)); what each
person may do comes from their permissions
([ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md)). Nothing
reaches guests until the restaurant and the menu are published. It also brings the 404
page, the partner's page at the root of its domain, and Demo Restaurant's menus.

## 2. Problem statement
A restaurant can sign up and sign in ([SPEC-0001](SPEC-0001-restaurant-sign-up-and-staff-sign-in.md)),
but has nothing to show a guest: there is no menu. The PRD's guest goals — open the menu
instantly by NFC or QR, in their own language — and its admin goal of managing the menu
without learning several tools ([PRD](../product/PRD.md) §3.1, §4.1, §4.2) both start here.

## 3. Goals
- A guest opens a restaurant's address or one of its menus and sees it, in Armenian,
  English or Russian.
- Staff edit the menus where guests see them, so what they edit is exactly what guests
  get.
- A restaurant prepares its menus in peace and shows them only when it publishes them.
- Reordering is easy: drag and drop, or typing a sort order.
- Every edit is kept, with who made it, so it can be shown and undone later.
- The pages are built so branding, a landing page, a choice of component variants,
  ingredients, labels, translation by AI and voice can come later without rebuilding
  them.

## 4. Non-goals
- The restaurant's landing page — templates, changeable components, theme editing on its
  home page. Its own spec; here the home page only lists the menus.
- Ingredients and labels such as "spicy" — the ingredients spec. This spec only leaves
  room for labels on a dish.
- Translating the menu by AI, and its "Translate using AI" tool — the translation spec.
- Prices in other currencies — the currencies spec.
- Orders, kitchen positions, displays, printing — their own specs.
- A screen showing the history, undo and redo.
- Choosing a component variant in the frontend, and branding.
- Editing by voice.
- Days of the week in a time window.
- Hiding a dish in one category only; a dish is hidden everywhere at once.
- Changing a restaurant's time zone, currency or language.
- Guest accounts and guest sign-in.
- Caching the pages.
- A table number in the QR or NFC link.
- Putting the partner's page online. It shows features not built yet, and goes online
  only once they exist (developer, 2026-11-22).
- The features the partner's page tells about — orders, AI, marketing, the kitchen
  screen, NFC, the subscription and the AI limit — each in its own spec.
- Choosing another variant of the partner's page, or storing which one a partner has
  ([ADR-0030](../architecture/adr/ADR-0030-partner-landing-variants.md)).

## 5. User stories
- As a Guest, I open a restaurant's menu from a QR code or an NFC tag and see it in my
  language, so that I can choose what to eat.
- As an Owner or Admin, I prepare menus, categories and dishes, and publish them when they
  are ready, so that guests never see work in progress.
- As an Owner or Admin, I turn on edit mode on the restaurant's pages and change menus,
  categories and dishes in place, so that what I edit is what guests see.
- As an Owner or Admin, I drag a dish, a category or a menu to its place, or type its
  sort order, so that everything is in the order I want.
- As an Owner or Admin, I show a category in one menu but not in another, or at other
  hours there.
- As a Cook, I switch a dish off when it runs out, so that guests stop seeing it.
- As an Owner, I bring back a menu, a category or a dish deleted by mistake.
- As a visitor of the partner's domain, I see what the service is and how to register a
  restaurant or sign in.

## 6. Functional requirements

**The restaurant**
- FR1: A restaurant has a time zone, a currency, a language and a "published" flag.
  Sign-up sets `Asia/Yerevan`, AMD, Armenian, and not published; restaurants that exist
  already get the same, and the seed publishes Demo Restaurant. Nobody can change the
  time zone, currency or language yet.
- FR2: A new restaurant gets one menu, "Main menu" — «Հիմնական մենյու», «Основное меню» —
  at `/menu/main`, not published. Restaurants that exist already get it too.

**Menus**
- FR3: A menu has a name, an optional description, a "published" flag, and an order among
  the restaurant's menus.
- FR4: A menu's address is `/menu/<slug>`. The slug is made from the name when the menu is
  created, by the rules of a restaurant's slug (SPEC-0001, FR4), unique within the
  restaurant, and never changes — even when the menu is renamed — since printed QR codes
  point at it.

**Categories and dishes**
- FR5: A category has a name, an optional description, an optional image, a "shown to
  guests" flag, and an optional time window.
- FR6: A dish has a name, an optional description, a price, an optional image and a
  "shown to guests" flag.
- FR7: Names are 1 to 120 characters, spaces at either end removed; a description is at
  most 500 characters, with no rule on its characters. Names allow only these characters,
  with at least one letter or digit:
  - **a menu's name** — the characters of a restaurant's name (SPEC-0001, FR2): Armenian,
    Russian or Latin letters, Latin with accents too (é, ü, ñ), digits, spaces and
    `& ' - . , ( ) « » “ ” " ’ –` — so its slug is never empty (FR4);
  - **a category's or a dish's name** — the same, and `/ % № + # : ! ?`.

  Any other character, or none of a letter or a digit, is refused with the code
  `invalidCharacters` on the name, shown as the text of SPEC-0001, FR2, listing that
  name's own signs. The price is a whole number from 0 to 10 000 000, in the
  restaurant's currency. Each failing field is named in the answer.
- FR8: Names and descriptions — of menus, categories and dishes — are kept per language:
  Armenian, English, Russian. Only the restaurant's language is required. The input is one
  field with its own language picker, unrelated to the language of the page, and opens in
  the restaurant's language.
- FR9: A category can be in several menus, and a dish in several categories. Each menu
  orders its categories, and each category orders its dishes; a place in one does not
  depend on a place in another.
- FR10: A category's place in a menu has its own "shown" flag and an optional time window
  of its own. The category's own flag hides it from every menu; the place's flag hides it
  from that menu only. A window on the place replaces the category's window in that menu.
- FR11: A time window is one window a day, a start and an end in the restaurant's time
  zone, in 24-hour format. The end is after the start as a person reads it — 22:00 to
  02:00 runs across midnight. A start equal to its end is refused. With no window, a
  category is always in its time.
- FR12: Images of categories and dishes go through the image service
  ([ADR-0024](../architecture/adr/ADR-0024-image-service.md)): uploaded straight from the
  browser — JPEG, PNG, WebP or HEIC, at most 10 MB — and shown at named sizes.

**What a guest sees** — rendered on the server by `customers`, with no cache.
- FR13: The restaurant's home page, `<restaurant address>/`, shows its name, a language
  switcher, and its published menus in their order, as links. It does not jump to a menu,
  even when there is only one. With no published menu it says "Menu coming soon".
- FR14: A menu's page, `/menu/<slug>`, shows the menu's name, a language switcher, and the
  categories a guest sees in their order, each with its dishes in their order. A dish in
  several categories shows in each. With no category a guest sees, it says "Nothing in
  this menu right now".
- FR15: In a menu a guest sees a category that is shown, shown in that menu, not deleted,
  in its window now — the place's, else the category's — and that holds at least one dish
  a guest sees; and a dish that is shown, not deleted, and in such a category.
- FR16: A restaurant that is not published answers every page with the 404 of FR33, as an
  unknown address does. A menu that is not published, or is deleted, answers its address
  with that 404 and is not listed on the home page.
- FR17: The pages are in Armenian on a first visit; choosing English or Russian switches
  them and keeps it on the next visit, as on the partner's page (SPEC-0001,
  FR17). Each text shows in the page's language, or in the restaurant's language when it
  has none in that one.
- FR18: Guests read the home page and the menus through endpoints open without a sign-in
  on a restaurant's address. They answer only what FR13–FR16 let a guest see.

**Edit mode**
- FR19: In the browser, the home page and the menu pages ask for the allowed actions
  (`GET /api/rbac/allowed-actions`, ADR-0022). When an editing action is among them they
  show an "Edit" button; otherwise — a guest, nobody signed in, a 401 or a 403 — none.
  The editing tools are loaded only when edit mode is on; its bar then carries "To admin"
  and "Done".
- FR20: In edit mode the pages are read through closed endpoints of their own. They answer
  everything not deleted, marking what a guest does not see and why: not published,
  hidden, hidden in this menu, outside its time window, empty, in no menu, in no
  category. Unpublished restaurants and menus are shown at their own addresses, marked
  "not published". Each pair of guest and staff endpoints shares one reading, differing
  only in the filter.
- FR21: Each edit is its own API operation and is saved at once — no draft. Once the
  restaurant and the menu are published, guests see an edit on their next load. When two
  people edit at once, the last save wins.
- FR22: Staff can create, change and delete menus, categories and dishes; publish and
  unpublish the restaurant and each menu; put a category into a menu or take it out, and
  set its flag and window there; put a dish into a category or take it out; and show or
  hide a category or a dish.
- FR23: Menus, categories within a menu, and dishes within a category are reordered, on
  every screen — a phone too:
  - menus on the home page and categories within a menu, by drag and drop, by typing a
    sort order, or with "up" and "down";
  - dishes, by drag and drop in the menu's list view (dishes as rows); the photo view
    (dishes as photo cards) offers no drag and drop — there a dish's sort order is typed
    or moved with "up" and "down".

  Sort orders are whole numbers; one past the end puts the item last, one below 1 puts it
  first.
- FR24: Deleting is soft: the menu, category or dish stays stored, marked deleted, and
  staff can bring it back. A deleted row never blocks a uniqueness rule — except a
  menu's slug, which stays taken while its deleted menu is stored, so an old QR code never
  leads into another menu.
  - Deleting a dish takes it out of every category. Bringing it back puts it back into
    those of its categories that still exist, at its old sort orders; whatever is there
    moves down one.
  - Deleting a category takes it out of every menu and leaves its dishes in their other
    categories. Bringing it back brings back its places in menus and its links to dishes
    that still exist, in their old order.
  - Deleting a menu removes only its places for categories; the categories stay. Bringing
    it back brings those places back, in their old order.
- FR25: A category in no menu is kept and shown in edit mode under "No menu"; a dish in no
  category, under "No category". From there each can be put back.
- FR26: Every edit writes a row in the menu's history: the action's name, who made it,
  when, and the changed records before and after.
- FR27: When the sign-in ends during editing, the page sends the person to the partner's
  SSO endpoint carrying the restaurant's address, as the admin does (SPEC-0001, FR15).
- FR37: Edit mode is for quick work on the menu: it offers no deleting of a menu, a
  category or a dish, and no bringing one back — those belong to the restaurant's admin
  (§14). It keeps reordering, taking a category out of a menu or a dish out of a
  category, putting one in, and adding one already made.
- FR38: In edit mode, an action done with one press — take out, put in, add one already
  made, hide, show, publish, unpublish — asks for a confirmation first, naming the item
  and what will happen; cancelling changes nothing. Reordering and saving a sheet's form
  do not ask.

**Who may do what** (ADR-0022)
- FR28: `has_full_owner_access` and `has_full_admin_access` allow every edit of
  FR22–FR25. `has_full_cook_access` allows only showing and hiding a dish.
  `has_full_accountant_access` allows no edit and no staff endpoint: an accountant sees
  what a guest sees.

**Component variants** (ADR-0023)
- FR29: The pages are drawn from components of several kinds — such as the list of menus,
  the list of dishes, a header, a dish, an image. For each kind a restaurant has a chosen
  variant, stored by the API, and starts with the default one; for now each kind has one
  variant. Every page endpoint carries the chosen variants, and the page draws each
  component by its variant. Nothing changes a variant yet.

**Around the menu** — addresses across apps come from `GET /api/pages/links`
([ADR-0026](../architecture/adr/ADR-0026-pages-module.md)).
- FR30: The admin gets a "Menu" item that leads to the restaurant's home page
  (`restaurant.homeUrl`).
- FR31: "To admin" leads to `restaurant.adminUrl`.
- FR32: Links inside the guest pages — the home page to a menu — are paths on the same
  address.
- FR33: An address under a partner's domain that names no restaurant gets HTTP 404 and a
  plain "404" page — not "restaurant not found" — in the three languages, with a link to
  the partner's page.
- FR34: The root of a partner's domain shows the partner's page, in `code/partners/`. For
  MenuLabs it is the variant `menulabs`, with its own look
  ([ADR-0030](../architecture/adr/ADR-0030-partner-landing-variants.md)), built as the
  mock-up agreed on 2026-11-22 (https://claude.ai/artifact/6n2MJXS8C3YE1FA1GCbCN2), with
  every section and live demo of it: the header with the language switch and "Sign in",
  the first screen where a menu switches language, AI, marketing, staff, QR and NFC, the
  comparison, how to start, prices, questions and the closing call.
  - In Armenian, English and Russian, Armenian on a first visit, the choice kept (FR17).
    The texts are the mock-up's, in the three languages, with no dashes in them.
  - Where the developer decided otherwise while building it (ML-0021), the page follows
    the decision, not the mock-up: the prices are the developer's model of 2026-11-23 —
    the platform free for 3 months, then 9 999 AMD a month; AI paid apart, from day one,
    up to a limit the restaurant sets from 999 AMD and only as used — with no AI balance
    meter, no 80% notice and no question about refunding a balance; the kitchen's ticket
    and whatever the restaurant's staff see in the demos are in the page's language;
    every question is open.
  - The partner's name, from `GET /api/pages/links`, is the browser tab's title and in the
    footer ("© <name>"); the logo and the texts belong to the variant.
  - It reads well on a phone, a tablet and a computer.
- FR39: Sign-up and sign-in (SPEC-0001) are a dialog on the partner's page with two tabs,
  sign-up and sign-in, holding SPEC-0001's forms. The page's buttons open it on the right
  tab. Opened at `/#signup` or `/#signin`, the page shows it at once on that tab; at
  `/?restaurant=<address>#signin` the sign-in form takes that restaurant (SPEC-0001, FR7).
  There are no `/signup` and `/login` pages. `GET /api/pages/links` gives these two
  addresses as `partner.signUpUrl` and `partner.signInUrl`.
- FR35: Demo Restaurant gets menus in the seed that show everything this spec does,
  published. Their contents are settled in the story.

**Forms**
- FR36: Every field of edit mode where text is typed shows a placeholder with an example
  of what goes in it, in the page's language; a field where nothing is typed — a time
  window's times, a photo — carries its example or its rule under it instead. A short
  description under a field only where a person could still go wrong (PRD, Goals). The
  texts are chosen by the story that builds the form.

## 7. UX flow
Layout and the editing tools' look are settled in the stories.

**A guest**
1. The guest scans the QR code on the bar and lands on `demo.menulabs.com/menu/bar`, in
   Armenian.
2. They see the menu's name and the categories now in their time there.
3. They switch to English; texts with no English show in Armenian.
4. At `demo.menulabs.com/` they see the restaurant's published menus and open another.

**Preparing a restaurant**
1. A new Owner, signed in to the admin, chooses "Menu" and lands on the home page; it is
   marked "not published", and guests get 404 there.
2. They turn on edit mode, fill "Main menu", add a "Bar" menu, and upload images.
3. When ready they publish the restaurant and both menus; guests now see them.

**Editing**
1. The Owner renames a dish in the field's English tab, drags "Desserts" above "Drinks"
   in "Main menu", and hides "Breakfast" in "Bar" only; each change is saved as it is
   made.
2. They choose "To admin" to go back.

**A cook**
1. A dish runs out; the cook opens a menu, turns on edit mode and hides the dish.
2. Nothing else can be edited by them.

## 8. Data
Classes per [data-model](../architecture/data-model.md); tables and columns are settled in
the plan.

| Table | Class | New / changed | Holds |
|---|---|---|---|
| `restaurants` | The restaurant table | Changed | Its time zone, currency, language and "published" flag (FR1) |
| Menus | Restaurant-owned | New | Name and description per language, slug, published flag, order, deleted mark |
| Categories | Restaurant-owned | New | Name and description per language, image, shown flag, time window, deleted mark |
| Categories in menus (`menu_categories`) | Restaurant-owned | New | A category, a menu, its order there, its shown flag and time window there |
| Dishes | Restaurant-owned | New | Name and description per language, price, image, shown flag, deleted mark |
| Dishes in categories | Restaurant-owned | New | A dish, a category, and the dish's order in that category |
| Menu history | Restaurant-owned | New | Action name, the identity who made it, when, records before and after (ADR-0023) |
| Images | Restaurant-owned | New | One row per image, as ADR-0024 has it |
| Image proportions | Restaurant-owned | New | A restaurant's own proportion for the images of one kind, dish or category; a kind with none takes the default |
| Component variants | Restaurant-owned | New | The chosen variant for each kind of component (ADR-0023) |
| `permissions`, `role_permissions` | Platform-level, read-only to the API | New | The four permissions and which role holds which (ADR-0022) |

## 9. API surface
JSON in camelCase; bodies as in [api-contracts](../architecture/api-contracts.md). Paths,
request and answer shapes are settled in the plan.

| Endpoint | Public on | What it does |
|---|---|---|
| Guest home page | restaurant address | The published menus, in order, with the chosen variants (FR13, FR18) |
| Guest menu | restaurant address | One published menu as a guest sees it now (FR14–FR16, FR18), with the chosen variants |
| Staff home page and staff menu | — (closed) | Everything not deleted, with what a guest does not see marked (FR20), with the chosen variants |
| `GET /api/rbac/allowed-actions` | — (closed) | The actions allowed to this person here (ADR-0022) |
| `GET /api/pages/links` | partner domain, restaurant address | The addresses of the partner's and the restaurant's pages, and the partner's name (ADR-0026, ADR-0030) |
| Image upload | — (closed) | An address to upload one image to, before the file; the image is attached by a dish's or a category's operation (FR12, ADR-0024) |
| Menu, category and dish operations | — (closed) | One per edit of FR22–FR25, each with its policy; errors 400 naming each failing field, 401, 403, 404 |

## 10. Acceptance criteria
- [ ] AC1 — GIVEN a restaurant signed up after this spec, WHEN it is stored, THEN its time zone is `Asia/Yerevan`, its currency AMD, its language Armenian, it is not published, and it has one unpublished "Main menu" at `/menu/main` (FR1, FR2)
- [ ] AC2 — GIVEN a menu, a dish or a category with an empty or 121-character name, a 501-character description, a price of -1, 10 000 001 or 1.5, or no text in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field, and nothing changes (FR7, FR8)
- [ ] AC3 — GIVEN a menu "Бар" created, WHEN it is renamed "Night bar", THEN its address is `/menu/bar` before and after (FR4)
- [ ] AC4 — GIVEN a deleted menu at `/menu/bar`, WHEN a new menu named "Bar" is created, THEN it does not get `/menu/bar`; AND `/menu/bar` answers 404 (FR4, FR16, FR24)
- [ ] AC5 — GIVEN "Desserts" in "Main menu" at sort order 1 and in "Bar" at sort order 3, and a dish in "Mains" at sort order 1 and in "Popular" at sort order 3, WHEN each is moved to sort order 2 in its first place, THEN each is still at 3 in its second (FR9, FR23)
- [ ] AC6 — GIVEN "Breakfast" with the window 08:00–12:00, its place in "Hotel" with 07:00–11:00, and "Bar" with 22:00–02:00, WHEN the guest menus are read at 07:30, 11:30, 23:00 and 01:00 restaurant time, THEN "Breakfast" is in "Main menu" only at 11:30 and in "Hotel" only at 07:30, and "Bar" only at 23:00 and 01:00 (FR10, FR11, FR15)
- [ ] AC7 — GIVEN a window whose start equals its end, WHEN it is saved, THEN it is refused with 400 naming the field (FR11)
- [ ] AC8 — GIVEN a category hidden in "Bar" only, WHEN both menus are read by a guest, THEN it is in "Main menu" and not in "Bar"; AND GIVEN the category itself hidden, THEN it is in neither (FR10, FR15)
- [ ] AC9 — GIVEN a hidden dish, a deleted dish, a dish in no category, a category in no menu, a category with only hidden dishes and a category outside its window, WHEN the guest menu is read, THEN none of them is in the answer (FR15, FR18)
- [ ] AC10 — GIVEN the same menu, WHEN the staff menu is read with editing permission, THEN each is there except the deleted dish, marked with why a guest does not see it (FR20)
- [ ] AC11 — GIVEN a restaurant not published, WHEN a guest opens `/` or any of its menus, THEN the answer is the 404 page, the same as for an unknown address; AND an Owner signed in there sees the pages marked "not published" in edit mode (FR16, FR20)
- [ ] AC12 — GIVEN a published restaurant with one published and one unpublished menu, WHEN a guest opens `/`, THEN only the published menu is listed and no jump happens; AND the unpublished menu's address answers 404 (FR13, FR16)
- [ ] AC13 — GIVEN a published restaurant with no published menu, and a published menu with no category a guest sees, WHEN a guest opens them, THEN they answer 200 with "Menu coming soon" and "Nothing in this menu right now" (FR13, FR14)
- [ ] AC14 — GIVEN a dish named only in Armenian and the page in English, WHEN a guest opens the menu, THEN the dish shows its Armenian name (FR17)
- [ ] AC15 — GIVEN a guest with no sign-in, a 403 or a 401 from the allowed actions, WHEN a page opens, THEN there is no "Edit" and no "To admin", and the editing tools are not downloaded (FR19)
- [ ] AC16 — GIVEN an Owner signed in at the restaurant, WHEN a page opens, THEN "Edit" is shown, and in edit mode "To admin"; AND in edit mode the Owner can create, change, reorder, publish, hide, take out and put in menus, categories and dishes (FR19, FR22, FR23, FR28, FR37)
- [ ] AC17 — GIVEN a person with only `has_full_cook_access`, WHEN they hide or show a dish, THEN it succeeds; AND WHEN they try any other edit, THEN it is refused with 403 (FR28)
- [ ] AC18 — GIVEN a person with only `has_full_accountant_access`, WHEN they read a staff endpoint or try any edit, THEN it is refused with 403 (FR28)
- [ ] AC19 — GIVEN five dishes in a category, WHEN one is moved to sort order 9 and another to sort order 0, THEN the first is last and the second is first (FR23)
- [ ] AC20 — GIVEN two edits of one dish's name, saved one after the other, WHEN the dish is read, THEN it has the second name; AND the history holds both edits, each with who made it, when, and the dish before and after (FR21, FR26)
- [ ] AC21 — GIVEN a dish at sort order 2 in "Mains" and 4 in "Popular", WHEN it is deleted, another dish takes sort order 2 in "Mains", and the first is brought back, THEN while deleted it is in neither and stays stored; AND after, it is at 2 in "Mains" — the other at 3 — and at 4 in "Popular" (FR24)
- [ ] AC22 — GIVEN a category holding two dishes, one of them also in another category, WHEN the category is deleted, THEN the second dish stays in its other category and the first is under "No category" in edit mode; AND WHEN the category is brought back, THEN both are in it again, in their old order, and it is back in its menus (FR24, FR25)
- [ ] AC23 — GIVEN a menu with three categories, WHEN it is deleted, THEN the categories still exist, under "No menu" if they are in no other; AND WHEN it is brought back, THEN they are in it again, in their old order (FR24, FR25)
- [ ] AC24 — GIVEN a page in edit mode, WHEN the sign-in ends and the next edit gets 401, THEN the person is sent to the partner's SSO endpoint carrying the restaurant's address (FR27)
- [ ] AC25 — GIVEN any restaurant, WHEN any page endpoint is read, THEN the answer carries a chosen variant for every kind of component (FR29)
- [ ] AC26 — GIVEN the admin of a restaurant, WHEN "Menu" is chosen, THEN the restaurant's home page opens; AND "To admin" there leads back to the admin (FR30, FR31)
- [ ] AC27 — GIVEN `nosuch.menulabs.com/`, WHEN it is opened, THEN the answer is HTTP 404 with the "404" page and a link to the partner's page (FR33)
- [ ] AC28 — GIVEN `menulabs.com/`, WHEN it is opened for the first time, THEN the partner's page shows every section of the mock-up, in Armenian, with "MenuLabs" from the API as the tab's title and in the footer; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (FR34)
- [ ] AC29 — GIVEN a restaurant, WHEN a guest endpoint, a closed endpoint or an edit names a menu, a category or a dish of another restaurant, THEN it is not found (FR18, FR20, FR22)
- [ ] AC30 — GIVEN the names menu "Бар!", dish "🍔", dish "Бургер 1/2", category "Сок 100%" and menu "Café", WHEN each is saved, THEN "Бар!" and "🍔" are refused with 400 and the code `invalidCharacters` on the name, the other three are saved, and "Café" gets the address `/menu/cafe` (FR4, FR7)
- [ ] AC31 — GIVEN edit mode, WHEN any of its fields is shown, THEN a field where text is typed carries a placeholder with an example, and a time window's times or a photo their example or rule under them, in the page's language (FR36)
- [ ] AC32 — GIVEN a phone and a menu's list view in edit mode, WHEN a dish is dragged to another place, THEN it moves there; AND GIVEN the photo view, THEN no drag and drop is offered, and the dish's sort order is typed or moved with "up" and "down" (FR23)
- [ ] AC33 — GIVEN an Owner in edit mode, WHEN a menu's, a category's or a dish's sheet is open, or the edit bar is shown, THEN nothing offers to delete it or to bring back a deleted one (FR37)
- [ ] AC34 — GIVEN edit mode, WHEN a dish's "hide" is pressed, THEN a confirmation naming the dish asks first; AND WHEN it is cancelled, THEN nothing is saved; AND WHEN it is confirmed, THEN the dish is hidden — the same for take out, put in, add one already made, show, publish and unpublish; AND WHEN a dish is dragged to another place, THEN no confirmation is asked (FR38)
- [ ] AC35 — GIVEN the partner's page, WHEN its sign-up button is pressed, THEN the dialog opens on sign-up; AND WHEN "Sign in" is pressed, THEN it opens on sign-in (FR39)
- [ ] AC36 — GIVEN `menulabs.com/#signup` or `menulabs.com/#signin`, WHEN it is opened, THEN the page shows with the dialog already open on that tab; AND GIVEN `menulabs.com/?restaurant=burger-house.menulabs.com#signin`, WHEN its Owner signs in, THEN they reach Burger House's admin (FR39)
- [ ] AC37 — GIVEN `menulabs.com`, WHEN `GET /api/pages/links` is read, THEN `partner` carries the name "MenuLabs", `signUpUrl` is the partner's page with `#signup` and `signInUrl` with `#signin` (FR34, FR39)
- [ ] AC38 — GIVEN the partner's page on a phone, a tablet and a computer, WHEN it is scrolled from top to bottom, THEN nothing runs past the screen's edge and every section reads (FR34)

## 11. Edge cases & error states
- An edit of a menu, category or dish deleted meanwhile by someone else — 404.
- A dish whose every category is hidden, out of its window or in no published menu — not
  seen by guests, though itself shown.
- A guest's page opened just before a window closes keeps showing the category until it
  is loaded again.
- A cook in edit mode sees the pages as staff do but can change only whether a dish is
  shown.
- A restaurant unpublished while guests have its pages open — their next load gets 404.
- Two menus created at the same moment whose names give the same slug — the second gets
  409 `menuAddressTaken` and is not retried; created again, it gets the next number.

## 12. Security & permissions
- Role required: none for the guest pages; for the staff endpoints and every edit, a
  permission its policy accepts (FR28). Policies check permissions, never roles
  (ADR-0022).
- Partner scoping: every menu table is restaurant-owned and carries `partner_id` and
  `restaurant_id`, enforced in the app scope and the database policies
  ([ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md)); a menu, category or
  dish of another restaurant is never found (AC29).
- The server render of `customers` holds nothing only staff may see, and asserts nobody's
  identity ([ADR-0013](../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md), ADR-0023).
  Hidden and unpublished things leave the API only through the closed staff endpoints.
- An unpublished restaurant answers as an unknown address does, so a guest cannot tell it
  exists.
- The edit mode only decides what is shown; every edit is checked by the API.
- Every call that is not a `GET` carries `X-Request-Host`, as on every endpoint
  ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).

## 13. Dependencies
- Specs: [SPEC-0001](SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) — sign-in, the
  SSO endpoint, the admin; v1.11 for `GET /api/pages/links`; v1.13 for sign-up and sign-in
  in the partner's page's dialog.
- ADRs: [ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0013](../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md),
  [ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [ADR-0020](../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0021](../architecture/adr/ADR-0021-frontend-api-sdk.md),
  [ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0023](../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md),
  [ADR-0024](../architecture/adr/ADR-0024-image-service.md),
  [ADR-0025](../architecture/adr/ADR-0025-secrets-out-of-git.md),
  [ADR-0026](../architecture/adr/ADR-0026-pages-module.md),
  [ADR-0029](../architecture/adr/ADR-0029-storage-disks.md),
  [ADR-0030](../architecture/adr/ADR-0030-partner-landing-variants.md).
- **Images** (FR12): ADR-0024, as amended by ADR-0029 — the `images` module on a disk of
  the `storage` module, Cloudflare Images first.
- **Secrets out of git:** ADR-0025 — `.env` files leave the repository for a committed
  `.env.example` before the Cloudflare key is used. Its own story.
- **The `pages` module** (FR30–FR33): ADR-0026 — every address across apps.
- The `customers` patterns (Server and client components, data loading) were decided
  planning ML-0018 and are in `react-dev.md`. Soft delete,
  texts per language, order among siblings and an edit's history were decided planning
  ML-0015 and are in `nest-dev.md`.
- The gates' open questions (ADR-0022): where the config and the policies live, and the
  policies of the routes closed before this spec, were answered planning ML-0014 and are
  in `nest-dev.md` (Permission / Role System). How a frontend asks about one record stays
  open, decided at the first case that needs it.

## 14. Open questions
- Deleting a menu, a category or a dish, and bringing one back, in the restaurant's
  admin (FR37): its own work, item 12 of the [roadmap](../product/roadmap.md); its spec is
  written when that item starts. Until then the API does it (FR24) and no screen offers
  it.

Closed: `/signup` and `/login`, gone since ML-0021, answer "not found", as any address
`partners` does not serve; no redirect to `/#signup` and `/#signin` (developer,
2026-11-28).

Closed: the partner's page's Armenian texts, translated from the mock-up, were read by
the developer and found right (2026-11-28, ML-0021).

Closed: how the 404 page on an address naming no restaurant gets the partner's page
— `GET /api/pages/links` answers there with the partner's links alone, and every other
endpoint there answers 404; an unpublished restaurant's links stay as they were, since
its staff need them (ML-0018 planning, 2026-11-18).

## 15. References

### Architecture
- Data model: Table classification, Menu, Permissions — [data-model](../architecture/data-model.md)
- API contracts: the constraints on every endpoint, `GET /api/rbac/allowed-actions`, `GET /api/pages/links` — [api-contracts](../architecture/api-contracts.md)
- ADRs: ADR-0010, ADR-0013, ADR-0016, ADR-0019, ADR-0020, ADR-0021, ADR-0022, ADR-0023, ADR-0024, ADR-0025, ADR-0026, ADR-0029, ADR-0030

### Product
- PRD goals: guests open the menu by NFC or QR in their language; staff manage the menu
  in one place; branding by choosing predefined variants later ([PRD](../product/PRD.md)
  §3.1, §4.1, §4.2)
- Glossary terms: Partner, Restaurant, Domain, Guest, Role, Admin Interface

## Changelog
| Version | Date | Change |
|---------|------|--------|
| 1.0 | 2026-11-13 | Initial draft |
| 1.1 | 2026-11-14 | FR8, §8, §13: images through the image service of ADR-0024; secrets out of git, ADR-0025 (`/architecture` 2026-11-14) |
| 1.2 | 2026-11-14 | Several menus per restaurant at `/menu/<slug>`, and the restaurant's home page listing them; a "published" flag on the restaurant and each menu; categories in several menus with a flag and a window per menu; time windows refuse a start equal to the end; positions past the ends; restore rules for dishes, categories and menus; an accountant sees only the guest's pages; addresses across apps from `GET /api/pages/links` (ADR-0026); the six open questions of 1.1 closed, two new (developer's answers, 2026-11-14) |
| 1.3 | 2026-11-15 | §13: two of the gates' open questions answered while planning ML-0014 — where the config and the policies live, and the policies of the routes closed before this spec (recorded in `nest-dev.md`) |
| 1.4 | 2026-11-15 | FR7: a menu's name allows only the characters of a restaurant's name (SPEC-0001, FR2), a category's or a dish's those and `/ % № + # : ! ?`, each with at least one letter or digit, refused otherwise with `invalidCharacters`; AC30. FR36 and AC31: every field of edit mode shows a placeholder with an example (developer's decisions while implementing ML-0015) |
| 1.5 | 2026-11-15 | §11: two menus created at once with one slug — the second gets 409 `menuAddressTaken`; §13: soft delete and the other patterns ML-0015 needed are decided, in `nest-dev.md`; §14: the order question closed — a whole-number position from 1, the others shifted, no fractional keys (decided planning ML-0015) (documentation audit of ML-0015) |
| 1.6 | 2026-11-15 | §3, §5, FR23, FR24, AC5, AC19, AC21: an item's place in order is its *sort order*, not its position — "position" is the kitchen station of the glossary; no requirement changes (developer's decision, ML-0022) |
| 1.7 | 2026-11-18 | §8: image proportions, a restaurant's own per kind; §9: the image upload; §13: images on a disk of the `storage` module (ADR-0029). No requirement changes (developer's decisions, ML-0017) |
| 1.8 | 2026-11-19 | §14: the 404 page's link to the partner decided — `pages/links` answers on an address naming no restaurant with the partner's links alone. No requirement changes (developer's decision, ML-0018) |
| 1.9 | 2026-11-21 | FR19, AC15, AC16: staff see "Edit" on the page, and "To admin" on edit mode's bar once it is on. FR36, AC31: a placeholder with an example in every field where text is typed; a time window's times and a photo carry their example or rule under them. No new requirements (developer's decisions, ML-0019 mock-up and document phase) |
| 1.10 | 2026-11-21 | FR23, AC32: drag and drop on every screen, a phone too — menus and categories by drag and drop, a typed sort order or "up" and "down"; dishes dragged in the menu's list view only, and in the photo view given a typed sort order or "up" and "down" (developer's decision, ML-0020 mock-up) |
| 1.11 | 2026-11-22 | FR37, AC16, AC33: edit mode offers no deleting and no bringing back — they belong to the restaurant's admin, an open question in §14; FR38, AC34: one-press actions in edit mode ask for a confirmation first, reordering and saving a form do not. FR24's soft delete and AC21–AC23 stand for the API (developer's decisions, ML-0020 implementation) |
| 1.12 | 2026-11-22 | §13: the `customers` patterns are no longer listed as undecided — they were decided planning ML-0018 and are in `react-dev.md`. No requirement changes (documentation audit of ML-0020) |
| 1.13 | 2026-11-22 | FR34, AC28: the partner's page is the landing page of the agreed mock-up, the variant `menulabs` with its own look (ADR-0030), every section and demo, in three languages with no dashes in its texts, the partner's name in the tab's title and the footer; FR39, AC35–AC37: sign-up and sign-in in a dialog on it, opened on `/#signup` and `/#signin`, no `/signup` and `/login` pages, `pages/links` gives the partner's name; AC38: phone, tablet and computer; §4: putting it online, the features it tells about and choosing a variant are out; §14: two open questions (developer's decisions, ML-0021 planning) |
| 1.14 | 2026-11-28 | §4: the features the partner's page tells about name "the subscription and the AI limit", not "the AI balance" — the pricing changed while building ML-0021 (developer, 2026-11-23). No requirement changes (review of ML-0021) |
| 1.15 | 2026-11-28 | FR34: the partner's page follows the developer's decisions made while building ML-0021 where they differ from the mock-up — the prices (platform 3 months free, then 9 999 AMD a month; AI on the restaurant's own limit from 999 AMD, only as used; no balance meter, 80% notice or refund question), staff-facing demo texts and the kitchen's ticket in the page's language, every question open; §14: the Armenian texts' reading closed (developer, 2026-11-28; documentation audit of ML-0021) |
| 1.16 | 2026-11-28 | §14: the old `/signup` and `/login` answer "not found", no redirect — closed; deleting in the admin points at roadmap item 12. No requirement changes (developer, documentation audit of SPEC-0002) |
