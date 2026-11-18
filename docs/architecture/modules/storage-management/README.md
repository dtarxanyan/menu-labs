# Module: storage-management

**Code:** `code/backend/src/storage-management/` · **Since:** ML-0017

## Responsibility

The routes of the platform's files, put together from `images` (and later other users of
`storage`). A **management** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): its routes need the
signed-in person, which a plain module does not know (developer's decision, ML-0017).
Attaching an image to a dish or a category is `menu-management`'s.

## Tables

None — `images` owns them.

## What it provides

- `StaffImageController` — `POST /api/staff/images`: a pending image and its upload
  address ([api-contracts.md](../../api-contracts.md)); `editMenuPolicy` while only the
  menu has images.

Nothing is exported: no module imports a management module.

## Depends on

- `images` — `ImageService`.

## Rules

- A management module: it imports plain modules and the foundation, never another
  management module (ADR-0027).
- Asking for an upload names no record; the right over a dish or a category is checked
  when the image is attached (ADR-0024, as noted in ML-0017).
