# Plan: ML-0017 Images of categories and dishes, in the API

## Acceptance criteria

- [ ] AC1 — GIVEN an Owner, WHEN they ask for an upload address for a dish, THEN they get one, and the image is stored as pending; AND GIVEN a cook or an accountant, THEN it is refused with 403
- [ ] AC2 — GIVEN an upload confirmed for an image Cloudflare reports as a draft or unknown, WHEN it is confirmed, THEN it is refused and nothing is attached
- [ ] AC3 — GIVEN a confirmed image on a dish, WHEN the guest menu is read, THEN the dish carries an address for every preset, each with that preset's width, proportion, fit and `gravity=auto`
- [ ] AC4 — GIVEN a dish's image replaced, WHEN the database is read, THEN the old image's row is still there, no dish or category points at it, and nothing was deleted in Cloudflare
- [ ] AC5 — GIVEN the test suite, WHEN it runs with no Cloudflare settings, THEN it passes using the fake driver
- [ ] AC6 — GIVEN the seed run with a developer's Cloudflare key, WHEN the guest menu of Demo Restaurant is read, THEN its dishes and categories carry photos

## Decisions taken while planning (developer, 2026-11-18)

1. **The clean-up job is ML-0025's**, taken out of this story: background jobs need
   `/architecture` first. Until then uploads never confirmed stay as pending rows and
   Cloudflare drafts.
2. **Storage with disks, as Laravel's `Storage`** —
   [ADR-0029](../../architecture/adr/ADR-0029-storage-disks.md), accepted: a foundation
   module `storage`, disks named in a typed configuration, `StorageManager.disk(name)`
   building each disk with everything it keeps, one `StorageDisk` contract, drivers
   `cloudflareImages` and `fake` in `storage/drivers/`; `images` is a service on the disk
   `IMAGES_DISK` names. `fake` in `.env.example`, so tests need no key; no guard against
   `fake` on AWS.
3. **Outside services through axios**, one instance per service (here per disk), the
   whole answer read, no retries, 502 with the service's code on failure — `nest-dev.md`,
   Calling outside services.
4. **Presets** — `thumbnail` 160 wide and `card` 600 wide, both in the proportion of their
   kind, `fit` `cover`; `full` 1600 wide, the original's proportion, `scaleDown`. The
   same presets for dishes and categories.
5. **Proportions per restaurant and kind**, stored in the database with a default and,
   later, edited from the admin: defaults in code (dish 4:3, category 16:9); the
   restaurant-owned `image_proportions` holds only a restaurant's own choices, as
   `component_variants` does. Nothing written at sign-up; the API's role only reads it.
6. **The upload address is `images`' job**: `POST /api/staff/images`, with no record
   named. The right over the dish or category is checked when the image is attached —
   `PUT /api/staff/dishes/:id/image`, `PUT /api/staff/categories/:id/image` (note added
   to ADR-0024). No route to remove a photo.
7. **History** — asking for an address writes none; attaching writes one record: the dish
   or category before and after, and the image rows whose status changed.
8. **Two statuses**, `pending` and `ready`. An image is in use while a dish or a category
   — deleted ones included — points at it; nothing is stored for it, and deleting or
   bringing back a dish changes nothing on its image (note added to ADR-0024; AC4
   reworded).
9. **Seed photos** — chosen by Claude from free-licence photos, kept in the repository,
   the list shown to the developer, who may replace them later. Each has a fixed file id
   on the disk (`demo-omelette`) and is uploaded only when the disk lacks it; all
   categories and most dishes have one, two or three dishes none.

### Needs your OK in this plan (not asked before)

- **Only a pending image can be attached.** An `imageId` that is not a pending image of
  this restaurant — unknown, another restaurant's, or already attached — answers 404, as
  every record not here does. One the disk says is not uploaded (missing or a draft)
  answers 400 `imageNotUploaded` on `imageId` (AC2).
- **Names and lifetimes:** settings `IMAGES_DISK` (`cloudflareImages` | `fake`),
  `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_IMAGES_API_TOKEN`,
  `CLOUDFLARE_IMAGES_DELIVERY_ADDRESS` (`https://imagedelivery.net/<account hash>` —
  Cloudflare's delivery address carries the account *hash*, not its id). The last three
  are required only when `IMAGES_DISK` is `cloudflareImages`, and empty in
  `.env.example`. Constants: an upload address lives **5 minutes** (ADR-0024); a call to
  Cloudflare times out after **10 seconds**.
- **The `images` table** — `file_id` (the file's id on the disk, unique), `status`
  (enum `images_status`), `identity_id` (who uploaded it) → `identities`, `created_at`
  (when). No column for when the upload address runs out: ML-0025 counts it from
  `created_at` and the 5 minutes. The API's role: `SELECT, INSERT, UPDATE` — no `DELETE`
  until ML-0025.
- **`dishes.image_id`, `categories.image_id`** — nullable, tied to `images` by
  (`image_id`, `restaurant_id`).
- **The fake disk** answers an upload address `fake://upload/<fileId>`, a public address
  `fake://files/<fileId>?width=…&height=…&fit=…`; tests mark a file uploaded through a
  method only the fake disk has.
- **The Cloudflare disk's tests** run against axios's own `adapter` option, which answers
  in place of the network — no new test library.
- **`gravity=auto`** is the Cloudflare disk's own (ADR-0024); the contract's size is
  `{ width, height?, fit }`. AC3 is checked in two places: the guest menu carries every
  preset's width, height and fit (on the fake disk), and the Cloudflare disk turns them
  into `w=…,h=…,fit=…,gravity=auto`.
- **The seed's disk** is built outside Nest from the same configuration
  (`new StorageManager(storageConfiguration(process.env))`), so a seed run in the tests
  uses `fake` too.
- **The SDK and shared types** in this story, as in ML-0016: `api.staff.images.create()`,
  `api.staff.dishes.setImage()`, `api.staff.categories.setImage()`, and `image` on the
  menu types; the fake clients follow.

## Design (LLD)

### Components / classes

| What | Where | New / changed |
|---|---|---|
| `storage` — foundation: `storageConfiguration(environment)` (typed disks), `StorageManager.disk(name)`, `StorageDisk`, `StorageModule` (global, like `DatabaseModule`) | `src/storage/` | New module |
| `CloudflareImagesDisk` — axios instance from its disk's settings | `src/storage/drivers/cloudflare-images/` | New |
| `FakeDisk` — in memory, `markUploaded(fileId)` for tests | `src/storage/drivers/fake/` | New |
| Settings: `IMAGES_DISK`, the three Cloudflare ones when chosen | `src/config/configuration.ts`, `.env.example` | Changed |
| `images` — plain: `ImageRepository`, `ImageProportionRepository`, `ImageService`, `image-presets.ts` (presets, default proportions), `StaffImageController` (`staff/images`) | `src/images/` | New module |
| `DishRepository.setImage`, `CategoryRepository.setImage` | `src/dish/`, `src/category/` | Changed |
| `DishManagementService.setImage`, `CategoryManagementService.setImage`; `StaffDishController.setImage`, `StaffCategoryController.setImage` | `src/menu-management/` | Changed |
| `MenuCategoryRepository.listForMenu` — + each category's and dish's image file id; `MenuManagementService` — `image` on both menus | `src/menu-management/` | Changed |
| Route policies — `staffImage.create`, `staffDish.setImage`, `staffCategory.setImage`: `editMenuPolicy` | `src/app/route-policies.ts` | Changed |
| Seed — photos in `prisma/demo-photos/`, a photo name per category and dish in `demo-menus.ts` | `prisma/` | Changed |
| Types, SDK | `code/shared/src/api/` — `images/images-types.ts`, `staff/images-api.ts`; `menus-types.ts`, `dishes-api.ts`, `categories-api.ts` changed | New / changed |
| Module descriptions — `storage`, `images`; the modules list (foundation) | `docs/architecture/modules/` | New / changed |

### Key signatures

```ts
// storage — the contract every disk keeps (ADR-0029)
interface StorageDisk {
  createUploadAddress(expiresInSeconds: number): Promise<{ fileId: string; uploadAddress: string }>;
  isUploaded(fileId: string): Promise<boolean>;            // there and not a draft
  putFile(file: { fileId: string; contents: Buffer; fileName: string }): Promise<void>;
  deleteFile(fileId: string): Promise<void>;               // not used by this story's code
  publicAddress(fileId: string, size?: { width: number; height?: number; fit: 'cover' | 'contain' | 'scaleDown' }): string;
}
StorageManager.disk(name: DiskName): StorageDisk

// images
ImageService.createUpload(uploaderIdentityId): Promise<{ id: string; uploadAddress: string }>
ImageService.confirmUpload(imageId): Promise<{ before: Image; after: Image }>   // 404 / 400 imageNotUploaded
ImageService.findProportions(): Promise<Record<'dish' | 'category', Proportion>>
ImageService.addressesOf(fileId, proportion): ImageAddresses    // { thumbnail, card, full }
```

### Endpoints

| Method and path | Policy | Body → answer |
|---|---|---|
| `POST /api/staff/images` | edit | — → 201 `{ id, uploadAddress }`; the image pending; 502 `imageServiceUnavailable` |
| `PUT /api/staff/dishes/:id/image` | edit | `{ imageId }` → 204; 400 `imageNotUploaded`; 404; 502 |
| `PUT /api/staff/categories/:id/image` | edit | as for a dish |
| `GET /api/public/menus?slug=`, `GET /api/staff/menus?slug=` | as now | each category and dish + `image: { thumbnail, card, full }` or `null` |

### Flow — an upload

1. `POST /api/staff/images`: `ImageService.createUpload` asks the disk for an address
   valid 5 minutes, stores the row `pending` with the uploader, answers its id and the
   address.
2. The browser uploads to the address (ML-0019).
3. `PUT /api/staff/dishes/:id/image { imageId }`: in one unit of work,
   `DishManagementService.setImage` finds the dish (404), `ImageService.confirmUpload`
   finds the pending image (404) and asks the disk `isUploaded` (400 if not), marks it
   `ready`; the dish's `image_id` is set; history: `dishes` and `images`. The old image,
   if any, is left as it is — nothing points at it now.

### Flow — reading

`listForMenu` brings each category's and dish's image file id through the relation (same
class, tied by `restaurant_id`); `MenuManagementService` asks `ImageService` for the
restaurant's proportions once, and each image's addresses: `thumbnail` and `card` in the
kind's proportion with `cover`, `full` 1600 wide with `scaleDown`.

### Data

| Table / column | Columns | Rules | Grants to `menulabs_app` |
|---|---|---|---|
| `images` (restaurant-owned) | `file_id` text, `status` enum `images_status` (`pending`, `ready`), `identity_id` → `identities` | unique `file_id`; unique (`id`, `restaurant_id`) for the ties | `SELECT, INSERT, UPDATE` |
| `image_proportions` (restaurant-owned) | `kind` enum `image_proportions_kind` (`dish`, `category`), `width`, `height` | unique (`restaurant_id`, `kind`); `CHECK` both above 0 | `SELECT` |
| `dishes.image_id`, `categories.image_id` | nullable | tied to `images` by (`image_id`, `restaurant_id`) | as the tables |

`scoped-models.ts`: `Image` and `ImageProportion` `restaurantOwned`.

## Steps

### Step 1 — The `storage` module
- Scope: backend
- What: `storageConfiguration`, `StorageManager`, `StorageDisk`, `FakeDisk`,
  `CloudflareImagesDisk` (axios — new dependency: create an upload address with `expiry`,
  read an image's `draft`, upload a file with its own id, delete, the flexible-variant
  address with `gravity=auto`; 5404 as "not there"; `success: false` read); settings in
  `configuration.ts` and `.env.example`; `StorageModule` as a foundation; the
  module-imports test; `.claude/local-development.md`; module description.
- Verify: unit tests — the configuration builds each disk, a missing Cloudflare setting
  stops start-up only with `cloudflareImages` chosen, the Cloudflare disk's requests and
  answers through axios's `adapter` (each call's address and body, `gravity=auto`, draft
  and 5404, `success: false` and a timeout → `imageServiceUnavailable`), the fake disk.
- AC: AC5 (the configuration side), AC3 (the address)

### Step 2 — The `images` module and the upload address
- Scope: migration, backend (+ shared types and SDK)
- What: migration for `images`, `image_proportions`, `dishes.image_id`,
  `categories.image_id` (RLS, grants, `CHECK`s); schema, scoped models; the repositories,
  `ImageService.createUpload`, presets and default proportions; `StaffImageController`;
  route policy; module description.
- Verify: database tests (policies, grants, the ties to another restaurant refused);
  integration — the Owner gets an address and a pending row with who and when, the cook
  and the accountant 403, 502 when the disk fails.
- AC: AC1, AC5

### Step 3 — Attaching an image
- Scope: backend (+ SDK)
- What: `setImage` on the dish and category repositories, services and controllers; the
  unit of work and its history; route policies.
- Verify: integration — attached and `ready`; a draft or missing file 400 and nothing
  attached (AC2); an unknown, another restaurant's or already attached image 404; a
  replaced image's row still there, pointed at by nothing, no delete asked of the disk
  (AC4); history rows; 403 for the cook and the accountant.
- AC: AC2, AC4

### Step 4 — Images in the menus
- Scope: backend (+ shared types)
- What: the image file id in `listForMenu`; proportions read once; `image` on categories
  and dishes in the guest and staff menu.
- Verify: integration — a dish's and a category's `image` with every preset's width,
  height and fit, in the kind's default proportion and in a restaurant's own (a row
  written by the test as the owner); `null` with none.
- AC: AC3

### Step 5 — Demo's photos in the seed
- Scope: backend (seed)
- What: free-licence photos chosen and downloaded into `prisma/demo-photos/` (their
  source and licence listed in a file beside them); a photo per category and per dish in
  `demo-menus.ts` but two or three; the seed puts each on the disk under its fixed id
  when missing, writes the `images` rows ready, attaches them. The list shown to the
  developer before it is committed.
- Verify: the seed test (fake disk) — Demo's guest menu carries photos, the dishes left
  without carry `null`, a second run uploads nothing again; the developer runs the seed
  with their key and opens a photo's address (AC6).
- AC: AC6
