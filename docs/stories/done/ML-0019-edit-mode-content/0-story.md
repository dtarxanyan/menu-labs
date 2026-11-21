---
id: ML-0019
title: Edit mode — the content
parent_spec: SPEC-0002
depends_on: [ML-0014, ML-0018]
linked_stories: [ML-0020]
created: 2026-11-14
---

# ML-0019: Edit mode — the content

**Scope:** frontend — `code/customers/`, `code/admin/`, `code/shared/`

## What to build
Staff edit the menus on the guest's pages (SPEC-0002 FR8, FR12, FR19–FR22, FR27, FR28,
FR30, FR31, FR36; [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)).

- **Edit mode:** the pages read the allowed actions; with an editing one, "Edit". The
  editing tools load only when edit mode is on, with "To admin" on its bar; the pages then
  read the staff endpoints and show what a guest does not see, marked.
- **Editing in place:** create and change menus, categories and dishes; the multilingual
  field with its own language picker, opening in the restaurant's language; the time
  window in 24-hour format, on a category and on its place in a menu; show and hide;
  publish and unpublish the restaurant and each menu.
- **Photos:** upload, replace and see the photo of a dish or a category, straight to
  Cloudflare.
- **The cook** sees edit mode with only show and hide of a dish.
- **Every field where text is typed** shows a placeholder with an example — a time
  window's times and a photo, their example or rule under them; a short description only
  where a person could still go wrong — the texts settled in this story.
- **Session ends** during editing → the partner's SSO endpoint, carrying the restaurant.
- **The admin** gets a "Menu" item to the restaurant's home page; "To admin" leads back —
  both from the links.

## Acceptance criteria
- [ ] AC1 — GIVEN a guest, no sign-in, or a 401 or 403 from the allowed actions, WHEN a page opens, THEN there is no "Edit" and no "To admin", and the editing tools are not downloaded (spec AC15)
- [ ] AC2 — GIVEN the Owner signed in, WHEN a page opens, THEN "Edit" shows, and in edit mode "To admin"; AND in edit mode they create and change menus, categories and dishes, show and hide them, and publish the restaurant and a menu (spec AC16, without reordering and deleting)
- [ ] AC3 — GIVEN an unpublished restaurant, WHEN the Owner opens its home page, THEN in edit mode it is shown, marked "not published" (spec AC11)
- [ ] AC4 — GIVEN a dish being edited, WHEN its English name is typed in the field's English tab, THEN the page's language does not change, and the Armenian name stays
- [ ] AC5 — GIVEN the Owner in edit mode, WHEN they upload a JPEG for a dish, THEN the dish shows it; AND a GIF or a file over 10 MB is refused in the browser with an error
- [ ] AC6 — GIVEN a cook signed in, WHEN they turn on edit mode, THEN they can show and hide a dish and nothing else (spec AC17)
- [ ] AC7 — GIVEN edit mode, WHEN the sign-in ends and the next edit gets 401, THEN the person is sent to the partner's SSO endpoint carrying the restaurant's address (spec AC24)
- [ ] AC8 — GIVEN the admin, WHEN "Menu" is chosen, THEN the restaurant's home page opens; AND "To admin" there leads back (spec AC26)
- [ ] AC9 — GIVEN edit mode, WHEN any field of this story is shown, THEN a field where text is typed carries a placeholder with an example, and a time window's times or a photo their example or rule under them, in the page's language (spec AC31)

## References
- Spec: SPEC-0002 — Menu display and editing (FR8, FR12, FR19–FR22, FR27, FR28, FR30, FR31, FR36; AC11, AC15–AC17, AC24, AC26, AC31)
- Depends on: ML-0014 — the allowed actions; ML-0018 — the pages edit mode is on
- Related: ML-0020 — reordering and deleting
- Architecture: [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md),
  [ADR-0024](../../architecture/adr/ADR-0024-image-service.md),
  [ADR-0026](../../architecture/adr/ADR-0026-pages-module.md)

## Notes
- The look of the editing tools is discussed with the developer in this story — they want
  them comfortable and intuitive.

### Explicitly out of scope
- Reordering, deleting and bringing back, "No menu" and "No category" — ML-0020.
- Voice, AI translation, choosing a variant.
