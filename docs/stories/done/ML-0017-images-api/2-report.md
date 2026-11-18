---
story: ML-0017
spec: SPEC-0002
started: 2026-11-18
last_updated: 2026-11-18
---

# Report: ML-0017 Images of categories and dishes, in the API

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
| 1 | The `storage` module | ✅ | ✅ |
| 2 | The `images` module and the upload address | ✅ | ✅ |
| 3 | Attaching an image | ✅ | ✅ |
| 4 | Images in the menus | ✅ | ✅ |
| 5 | Demo's photos in the seed | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The `storage` module
Notes:
- `src/storage/`: `storage-disk.ts` (the `StorageDisk` contract, `FileSize` `{ width,
  height?, fit }` with `cover` | `contain` | `scaleDown`, `StorageUnavailableError`),
  `storage.config.ts` (typed disks, `DiskName`, `settingsRequiredByDisk`,
  `storageConfiguration(readSetting)`), `storage-manager.ts` (`disk(name)` builds once;
  a Cloudflare disk built with empty settings throws), `storage.module.ts` (the manager
  from `ConfigService`, exported).
- `drivers/cloudflare-images/`: `CloudflareImagesDisk` — direct upload v2 with `expiry`,
  `GET /v1/<id>` reading `draft`, 5404 as "not there", `POST /v1` with its own `id`,
  `DELETE` taking 5404 as done, `w=…,h=…,fit=…,gravity=auto` (`scale-down` for
  `scaleDown`), `public` with no size; its axios instance (`createCloudflareImagesClient`:
  base address, Bearer token, 10 s timeout, every status read); `success: false`, no body,
  a timeout or no network → `StorageUnavailableError`. `drivers/fake/`: `FakeDisk` in
  memory, `markUploaded` for tests.
- Settings: `IMAGES_DISK` required (`cloudflareImages` | `fake`); the three Cloudflare
  ones required only when it is `cloudflareImages`. `.env.example` has `fake` and the
  three empty. The developer's own `code/backend/.env` got the same lines (`fake`) — the
  unit tests and the local API read it, and stopped without `IMAGES_DISK`.
- axios 1.21.1 added to the backend.
- Tests: `config/configuration.spec.ts` (fake needs no Cloudflare setting — AC5;
  Cloudflare without them stops naming each; a wrong disk name), `storage/
  storage-manager.spec.ts`, `storage/fake.disk.spec.ts`, `storage/
  cloudflare-images.disk.spec.ts` through axios's `adapter` (each call's method,
  address, token and form; draft, uploaded, 5404; `success: false`, 500, no body,
  timeout, no network; the 10 s timeout; `gravity=auto` — AC3's disk side; no request to
  build an address). The module-imports test counts `storage` as a foundation and checks
  foundations import nothing. Unit 343, integration 559; lint and typecheck clean in all
  five projects.
- Docs: `modules/storage/README.md`; the modules list (a row, the foundation is `database`
  and `storage`); `.claude/local-development.md` (`IMAGES_DISK` and the Cloudflare
  settings).

### Step 2 — The `images` module and the upload address
Notes:
- Migration `20261118063500_add_images`: enums `images_status` (`pending`, `ready`) and
  `image_proportions_kind` (`dish`, `category`); `images` (`file_id` unique, `status`,
  `identity_id`), `image_proportions` (unique per restaurant and kind, `CHECK` both above
  0), `dishes.image_id` and `categories.image_id` tied by (`image_id`, `restaurant_id`);
  RLS; grants `images` `SELECT, INSERT, UPDATE`, `image_proportions` `SELECT`. In code
  `ImageStatus`, `ImageProportionKind` (model and column, as `TokenKind`).
- `src/images/` (plain): `ImageRepository.createPendingImage`,
  `ImageProportionRepository.listChosenProportions`, `image-presets.ts` (presets,
  defaults dish 4:3, category 16:9), `ImageService` — `createUpload` (5 minutes from
  `Clock`, the disk `IMAGES_DISK` names, a `StorageUnavailableError` logged and turned
  into 502 `imageServiceUnavailable`), `findProportions`; `ImagesModule` imports
  `database` and `storage`, provides `Clock`.
- `src/storage-management/` (management, new — see Deviations): `StaffImageController`
  (`POST /api/staff/images`, `staffImage.create`, `editMenuPolicy`). In `AppModule`.
- Shared: `images/images-types.ts` (`CreatedImageData`), `staff/images-api.ts` →
  `api.staff.images.create()`, `imageServiceUnavailable` in `ApiErrorCode`; the fake
  clients follow.
- Tests: `database/image-tables.spec.ts` (policies, RLS, grants, another restaurant's
  image refused on a dish and a category, a file id twice, the proportion `CHECK`, one
  proportion per kind, no `unused` status, a dish with no image);
  `images/image.service.spec.ts` (default proportions, a restaurant's own over one kind,
  not another restaurant's); `storage-management/staff/staff-images.spec.ts` (AC1: the
  Owner gets an address, the disk asked for 10:05 when it is 10:00, the row pending with
  Anna and A1, not uploaded on the disk; the Admin too, no history; the cook and the
  accountant 403, nothing kept; a disk failure 502, nothing kept). The module-imports,
  allowed-actions and SDK client tests list the new module, action and group;
  `removeTestPartner` cleans both tables. Unit 345, integration 579; lint, typecheck clean
  in all five.
- Docs: `modules/images/`, `modules/storage-management/`, the modules list;
  `data-model.md` (two tables, `image_id` on dishes and categories, the "not built yet"
  line gone); `api-contracts.md` (`POST /api/staff/images`); `nest-dev.md` and
  `overview.md` name `storage-management` among the management modules.

### Step 3 — Attaching an image
Notes:
- `ImageRepository.findPendingImage`, `markReady`; `ImageService.confirmUpload(imageId)` —
  not pending here → 404, the disk says not uploaded → 400 `imageNotUploaded` on
  `imageId`, a disk failure → 502; the rows before and after.
- `DishRepository.setImage`, `CategoryRepository.setImage`;
  `DishManagementService.setImage`, `CategoryManagementService.setImage` — one unit of
  work: the record (404), the confirmation, the pointer, the history (`dishes` or
  `categories`, and `images`). The disk is asked inside the unit of work, so nothing
  changes between the check and the attaching; it holds a connection for at most the
  10-second timeout. An image the record had is left as it is.
- `StaffDishController.setImage`, `StaffCategoryController.setImage` (`PUT …/:id/image`,
  `AttachImageRequest` with `imageId` UUID v7); route policies `editMenuPolicy`;
  `menu-management` imports `images`.
- Shared: `AttachImageRequestBody`; `api.staff.dishes.setImage`,
  `api.staff.categories.setImage`; the fake clients follow.
- Tests: `menu-management/staff/staff-attach-images.spec.ts` — attached and ready with
  the history; a category too; AC2 (a draft, and a file unknown to the disk: 400, nothing
  attached, still pending); AC4 (replaced: the old row still ready, no dish or category
  points at it, the disk's delete never called and the file still there); 404 for an
  unknown, attached or other restaurant's image, a deleted dish, another restaurant's
  dish or category; 502 with nothing attached; 400 for a bad id; 403 for the cook and the
  accountant on both routes. SDK unit tests; allowed actions. Integration 592, unit 345;
  lint, typecheck clean in all five.
- Docs: `api-contracts.md`, `modules/images`, `modules/menu-management`.

### Step 4 — Images in the menus
Notes:
- `MenuCategoryRepository.listForMenu` brings each category's and dish's image file id
  through the relation (same class, tied by `restaurant_id`), in the same one query.
- `ImageService.addressesOf(fileId, proportion)` — `thumbnail` 160 and `card` 600 wide,
  the height counted from the kind's proportion and rounded (600 × 9 / 16 = 338), `cover`;
  `full` 1600 wide, `scaleDown`, no height. `MenuManagementService` reads the proportions
  once per menu and puts `image` (or `null`) on every category and dish of both menus;
  the guest's keeps it.
- Shared: `ImageAddresses`; `image` on `GuestMenuCategory`, `GuestMenuDish`,
  `StaffMenuCategory`, `StaffMenuDish`.
- Tests: `menu-reading.spec.ts` — AC3 (a dish's and a category's photo at every preset in
  the default proportions, 4:3 and 16:9, in both menus; a dish with none `null`); a
  restaurant's own dish proportion (1:1) while the category keeps its default; the full
  answers of ML-0016's tests now carry `image: null`. Integration 594, unit 345; lint,
  typecheck clean in all five.
- Docs: `api-contracts.md` (both menus), `modules/images`.

### Step 5 — Demo's photos in the seed
Notes:
- `prisma/demo-photos/` — 34 free photos from Unsplash (Unsplash License), every one 1600 ×
  1200 (4:3), cropped by Unsplash's own image service, one dish in each (developer's
  request), 11 MB in all; `SOURCES.md` names each file's photographer and page. Chosen
  through the official web search and the photos' public download links; each checked to
  be served from `images.unsplash.com` (free), not Unsplash+, and looked at — eleven first
  picks replaced (two dishes on one table, a branded bottle, a dish that was not the one
  named, a bad crop). Unsplash's internal search API was refused by the safety rules and
  not used.
- `demo-menus.ts` — a `photo` on every category and on 25 of the 29 live dishes;
  `demoId` exported.
- `seed.ts` — `seedDatabase(prisma, storage?)`: the disks from the environment as the API
  builds them, the one `IMAGES_DISK` names; Demo's owner seeded first (images carry who
  uploaded them); each photo put on the disk under `demo-<photo>`, only when the disk lacks
  it, before the transaction; the transaction removes Demo's `images` and
  `image_proportions` too and writes the image rows ready, with fixed ids from
  `demoId(301)`, and the categories' and dishes' `image_id`.
- Tests: `prisma/demo-menus.spec.ts` — every category of Main menu has a photo, the
  Omelette's at every preset in 4:3, Eggplant salad, Harissa and Gata none (AC6 on the fake
  disk); a second run with the same disks uploads nothing and keeps the image ids.
  Integration 596, unit 345; lint, typecheck clean.
- Docs: `.claude/local-development.md` (the photos and what the seed does with a key),
  `nest-dev.md` (the seed's exception names the photos).
- AC6 itself — the seed run with a developer's Cloudflare key — is the developer's to run.

## Deviations
- **Step 1 — `createUploadAddress(expiresAt: Date)`**, not `expiresInSeconds`: the disks
  stay free of the current time; `ImageService` counts the 5 minutes from `Clock`
  (nest-dev.md, The current time). The fake disk takes no argument — nothing in memory
  expires.
- **Step 1 — a disk throws `StorageUnavailableError`, not `imageServiceUnavailable`:**
  `storage` knows no images. `ImageService` turns it into the 502 `imageServiceUnavailable`
  in Step 2.
- **Step 2 — a new management module, `storage-management`** (developer's decision,
  2026-11-18), holds `StaffImageController`; the plan had it in `images`. The route needs
  the signed-in person (`@SignedInStaff()` from `auth`), and a plain module may not lean
  on a management one (ADR-0027). Attaching an image stays in `menu-management`.
- **Step 5 — four live dishes without a photo, not two or three:** Eggplant salad,
  Harissa, Lavash chips and Gata — no free photo of one such dish alone was found (the
  candidates showed other food, or several dishes). The developer may add theirs:
  a file in `demo-photos/` and a `photo` in `demo-menus.ts`.
- **Review — step 3 of 5 changed: the disk is asked before the transaction.** Prisma
  closes an interactive transaction after 5 seconds and Cloudflare is waited on for 10,
  so a slow answer gave 500 instead of 502 and held a connection. `ImageService.confirmUpload`
  is split: `findUploadedImage(imageId)` (pending row, disk check — 404 / 400 / 502)
  runs before `transaction.run`; `confirmUpload(image)` inside it marks the image ready
  only while it is still pending (`updateManyAndReturn`), else 404 — so two requests
  attaching one image at once attach it once. A side effect: a request naming both a
  record not found and an image not uploaded now answers 400, not 404. nest-dev's unit
  of work rule now names a call to an outside service beside hashing. Tests: one image
  asked for by two dishes at once; a disk slower than 5 seconds; another restaurant's
  record test now uploads its image so only the record is missing.
- **Review — docs:** the images module's description of `ImageService` rewritten as a
  list (a code span was broken across lines); a comment in `menu-category.repository.ts`
  rejoined. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
