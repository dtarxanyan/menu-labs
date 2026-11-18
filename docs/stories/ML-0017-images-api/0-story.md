---
id: ML-0017
title: Images of categories and dishes, in the API
parent_spec: SPEC-0002
depends_on: [ML-0012, ML-0016]
linked_stories: [ML-0018, ML-0019, ML-0025]
created: 2026-11-14
---

# ML-0017: Images of categories and dishes, in the API

**Scope:** backend — `code/backend/src/images/`, the menu module, seed

## What to build
The image service, and real photos in Demo Restaurant's menus so the frontend is built
with them ([ADR-0024](../../architecture/adr/ADR-0024-image-service.md); SPEC-0002 FR12).

- **The `images` module:** the restaurant-owned images table — one row per image, its
  status pending or ready; the Cloudflare Images driver behind an interface; size
  presets in one place, turned into flexible-variant parameters with `gravity=auto`.
- **Direct upload:** ask for an upload address — the permission for the dish or category
  checked, 5 minutes, the image pending — then confirm: the API asks Cloudflare that the
  image is there and no longer a draft, marks it ready and attaches it.
- **Answers:** every page answer carries each image's addresses at the presets.
- **Replacing:** a replaced image stays; nothing points at it any more.
- **Settings:** the Cloudflare account id, token and delivery address, required.
- **Tests** use a fake driver; no key in tests or CI.
- **The seed** uploads a few real photos to Cloudflare for Demo Restaurant's dishes and
  categories.

## Acceptance criteria
- [ ] AC1 — GIVEN an Owner, WHEN they ask for an upload address for a dish, THEN they get one, and the image is stored as pending; AND GIVEN a cook or an accountant, THEN it is refused with 403
- [ ] AC2 — GIVEN an upload confirmed for an image Cloudflare reports as a draft or unknown, WHEN it is confirmed, THEN it is refused and nothing is attached
- [ ] AC3 — GIVEN a confirmed image on a dish, WHEN the guest menu is read, THEN the dish carries an address for every preset, each with that preset's width, proportion, fit and `gravity=auto`
- [ ] AC4 — GIVEN a dish's image replaced, WHEN the database is read, THEN the old image's row is still there, no dish or category points at it, and nothing was deleted in Cloudflare
- [ ] AC5 — GIVEN the test suite, WHEN it runs with no Cloudflare settings, THEN it passes using the fake driver
- [ ] AC6 — GIVEN the seed run with a developer's Cloudflare key, WHEN the guest menu of Demo Restaurant is read, THEN its dishes and categories carry photos

## References
- Spec: SPEC-0002 — Menu display and editing (FR12)
- Depends on: ML-0012 — the key stays out of git; ML-0016 — the dishes and categories
  images belong to
- Related: ML-0018 — shows the photos; ML-0019 — uploads them from the page; ML-0025 —
  removes the uploads never confirmed
- Architecture: [ADR-0024](../../architecture/adr/ADR-0024-image-service.md),
  [ADR-0025](../../architecture/adr/ADR-0025-secrets-out-of-git.md)
- Reference implementation: the developer's `CloudflareImageService` in
  `~/Desktop/catalogs/backend` (`Modules/Warehouse/Services/CloudflareImageService.php`)

## Notes

### Before the story starts
- Flexible variants switched on for the Cloudflare account — the developer does it.

### Explicitly out of scope
- The upload button on the page — ML-0019.
- The background job removing pending images never confirmed — ML-0025 (developer's
  decision, 2026-11-18: background jobs need `/architecture` first). Until it is built,
  such uploads stay as pending rows and Cloudflare drafts.
- Deleting images nothing points at, a focus point, a separate account for development images
  (ADR-0024 open questions).
