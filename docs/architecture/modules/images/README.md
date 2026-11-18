# Module: images

**Code:** `code/backend/src/images/` · **Since:** ML-0017

## Responsibility

A restaurant's images ([ADR-0024](../../adr/ADR-0024-image-service.md)): one row per
image, its status, the proportion of each kind and the sizes it is shown at — on the
`storage` disk `IMAGES_DISK` names ([ADR-0029](../../adr/ADR-0029-storage-disks.md)),
whatever its provider. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): the route asking for an
upload is `storage-management`'s; attaching an image to a dish or a category is
`menu-management`'s.

## Tables

| Table               | Class            | Notes                                                                                                                                        |
| ------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `images`            | restaurant-owned | The file's id on its disk, `pending` or `ready`, who asked for it. In use while a dish or a category points at it. No delete for the API yet |
| `image_proportions` | restaurant-owned | Only a restaurant's own proportion per kind (`dish`, `category`); the defaults are in code. The API's role may only read it                  |

## What it provides

- `ImageService` (exported):
  - `createUpload(uploaderIdentityId)` — a pending image and its upload address, valid
    5 minutes.
  - `findUploadedImage(imageId)` — a pending image whose file the disk has; 404 for one
    not pending here, 400 `imageNotUploaded` while the file is missing or a draft. Asked
    before the transaction that attaches it.
  - `confirmUpload(image)` — inside that transaction, marks it ready while it is still
    pending, else 404; the rows before and after.
  - `findProportions()` — each kind's proportion, the restaurant's own laid over the
    default.
  - `addressesOf(fileId, proportion)` — the addresses at every preset, built with no call
    to the provider.
  - A disk's failure is 502 `imageServiceUnavailable`.
- `image-presets.ts` — the presets (`thumbnail`, `card`, `full`) and the default
  proportions (dish 16:10, category 21:9 — ML-0018).

## Depends on

- `database` — `PrismaService`.
- `storage` — `StorageManager`: the disk images are on.

## Rules

- A plain module: it imports only the foundation (ADR-0027, ADR-0029).
- Two statuses; whether an image is in use is never stored (ADR-0024, as noted in
  ML-0017).
- Asking for an upload writes no history: nothing in the menu changed (ML-0017 planning).
