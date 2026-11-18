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
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The `storage` module | ✅ | ✅ |
| 2 | The `images` module and the upload address | — | — |
| 3 | Attaching an image | — | — |
| 4 | Images in the menus | — | — |
| 5 | Demo's photos in the seed | — | — |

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

### Step 3 — Attaching an image
Notes:

### Step 4 — Images in the menus
Notes:

### Step 5 — Demo's photos in the seed
Notes:

## Deviations
- **Step 1 — `createUploadAddress(expiresAt: Date)`**, not `expiresInSeconds`: the disks
  stay free of the current time; `ImageService` counts the 5 minutes from `Clock`
  (nest-dev.md, The current time). The fake disk takes no argument — nothing in memory
  expires.
- **Step 1 — a disk throws `StorageUnavailableError`, not `imageServiceUnavailable`:**
  `storage` knows no images. `ImageService` turns it into the 502 `imageServiceUnavailable`
  in Step 2. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
