# ADR-0024: Images through one service with swappable drivers — Cloudflare Images first, uploaded straight from the browser, every size cut on the fly

- **Status:** accepted
- **Date:** 2026-11-14
- **Deciders:** <owner>

> **Amended by [ADR-0029](ADR-0029-storage-disks.md)** (accepted). The provider is not a
> driver of `images` but a disk of a `storage` module, chosen by configuration
> (`IMAGES_DISK`); `images` is a service on it. Files other than images will be new disks
> of the same `storage`, not a service of their own. The upload flow, statuses, presets
> and settings below stand.
>
> **Note (developer's decision, planning ML-0017, 2026-11-18).** Step 2 asks for an
> upload address without naming the record: `POST /api/staff/images` belongs to `images`
> and its policy is the right to upload images at all (`editMenuPolicy` while only the
> menu has images). The right over the dish or category is checked in step 4, when the
> image is attached to it.
>
> **Note (developer's decision, planning ML-0017, 2026-11-18).** Two statuses, not three:
> **pending** (asked for, not confirmed) and **ready** (confirmed). Whether an image is in
> use is not stored: it is in use while a dish or a category — deleted ones included —
> points at it. "Unused" below means an image nothing points at, found by a query when
> deleting such images is built; a dish deleted or brought back changes nothing on its
> image.

## Context

The menu needs images: a dish and a category may each have one
([SPEC-0002](../../specs/SPEC-0002-menu-display-and-editing.md), FR8). Branding and other
features will need more. The architecture so far only says "S3 for branding images and
other assets, keyed by partner and restaurant" (overview §6); nothing is built.

The developer wants one service for files with switchable drivers, as Laravel's
filesystem disks are, and already runs Cloudflare Images in another project. One image
must be shown in several sizes, and the proportions of those sizes will become a
restaurant's own branding choice — so changing a proportion must not mean cutting every
image again.

## Decision

**One backend module, `images`, owns every image.** It keeps the images table, gives out
upload addresses, confirms uploads, builds the address of an image at a size, and cleans
up abandoned uploads. Other modules hold only an image's id and ask `images` for its
addresses; none of them knows the provider.

**The provider is a driver behind an interface**, as the AI provider is
([ADR-0004](ADR-0004-ai-pipeline-serverless.md)). **Only the Cloudflare Images driver is
built.** S3 or another service is not planned, only kept possible: a new driver, with the
modules that use images unchanged.

**Images only, for now.** Cloudflare Images stores nothing but images. A service for
other files — documents, exports — comes with the first such file, beside this one, with
its own drivers (S3 or R2).

**The browser uploads straight to Cloudflare**, so image bytes never pass through the API:

1. The browser checks the file: JPEG, PNG, WebP or HEIC, at most 10 MB. Anything else is
   refused there with an error.
2. The API checks the person's permission for the record the image is for
   ([ADR-0022](ADR-0022-permissions-gates-and-policies.md)), asks Cloudflare for a
   one-time upload address valid for 5 minutes, and stores the image as **pending**.
3. The browser uploads the file to that address. Cloudflare itself refuses what is not
   an image, or is over its limits (10 MB, 12 000 pixels a side, 100 megapixels).
4. The browser tells the API the upload is done and what the image is for. The API asks
   Cloudflare whether the image is really there and no longer a draft, and only then
   marks it **ready** and attaches it.

GIF and SVG are not accepted: the menu needs no animation, and an SVG can carry script.
Cloudflare takes AVIF uploads on its Enterprise plan only.

**One row per image, no stored sizes.** The images table is restaurant-owned —
`partner_id` and `restaurant_id` ([ADR-0010](ADR-0010-partner-as-tenant.md)). A row holds
the provider's id for the image, its status (pending, ready, unused), who uploaded it and
when. A dish or a category points at a row. Images of the partner itself — its branding,
its page — come later, with a table or class of their own decided then.

**Sizes are named presets, applied when the address is built.** One place in `images`
lists them — for example `thumbnail`, `card`, `full` — each a width, a proportion and a
way to fit. Code asks for "this image at `card`"; the Cloudflare driver turns the preset
into parameters of Cloudflare's **flexible variants**
(`imagedelivery.net/<account>/<image>/w=600,h=400,fit=cover`), and Cloudflare cuts the
image on the first request and caches it. So:

- **Changing a proportion re-cuts nothing.** The next address carries the new
  parameters. This is what lets a restaurant choose its own proportions for dishes and
  categories later, as part of its branding.
- **Format needs no work.** Cloudflare keeps the original and serves WebP or AVIF to a
  browser that takes it.
- **What a cut keeps:** presets use `gravity=auto`, so Cloudflare keeps the part of the
  picture it finds important. Later, staff may set a focus point on an image, stored with
  it, and passed instead (`gravity=0.5x0.3`).

Flexible variants are switched on once for the Cloudflare account. They do not work with
signed (private) delivery addresses; menu images are public. An S3 driver would need
the same: a service cutting on the fly in front of the bucket, not sizes cut at upload,
or changing a proportion would mean cutting every image again.

**Nothing is deleted from Cloudflare yet, except abandoned uploads.** A pending image
never confirmed is removed by a background job. An image that is replaced, or belongs to
a deleted dish, stays — a soft-deleted dish comes back with its image, and the menu's
history ([ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)) points at the images it
had, for the undo that comes later. Such rows are marked **unused**. When unused images
are deleted is decided together with how long the history is kept.

**Settings.** The Cloudflare account id, API token and delivery address are required
settings, like every other: without them the API stops at startup and names what is
missing. A developer uses their own key, never production's
([ADR-0025](ADR-0025-secrets-out-of-git.md)). **Tests never call Cloudflare**: they swap
in a fake driver, so neither tests nor CI need a key.

## Consequences

**Positive**

- The menu, branding and every later user of images know one service, not a provider.
- Proportions can change, and become a restaurant's choice, with nothing re-processed.
- Image bytes never load the API; Cloudflare checks and stores them.
- One row per image is the grouping of all its sizes.

**Negative**

- An upload is three calls — ask, upload, confirm — and an upload that is never
  confirmed leaves a pending row and a Cloudflare draft until the job cleans them.
- The browser's check is a convenience; the real limits are Cloudflare's, so the API
  learns a file was refused only from the browser.
- Images are never deleted for now, and Cloudflare charges for stored images.
- Images depend on a paid Cloudflare Images plan and its flexible variants; a move to
  another provider needs on-the-fly resizing there too.
- Developers' images land in a Cloudflare account; a separate account or a prefix for
  them may be needed later.

**Neutral**

- Replaces overview §6's "S3 for branding images": images are in Cloudflare Images, keyed
  by partner and restaurant in our table, not by a path in a bucket.
- A new module, `images`, described in `docs/architecture/modules/` when it is built.

## Open questions

- When unused images are deleted from Cloudflare — with the history's retention
  (ADR-0023).
- Whether Cloudflare deletes a draft that is never uploaded; the background job removes
  ours either way.
- Where staff set a focus point, and when.
- A separate Cloudflare account, or a prefix, for development images.

## Alternatives considered

**Upload through the API**, as the developer's other project does. Simpler, with the
check in one place. Rejected: the developer chose direct upload, so the API never carries
image bytes.

**Cut every size at upload and store each.** Works on any storage. Rejected: changing a
proportion — which restaurants will do — would mean cutting every image again, and one
image would be several rows or files.

**Cloudflare's named variants instead of flexible ones.** Fixed sizes for the whole
account, at most 100. Rejected: they cannot follow each restaurant's proportions.

**S3 now, or both drivers at once.** Rejected: Cloudflare Images is what the developer
runs today; a second driver waits until it is needed.
