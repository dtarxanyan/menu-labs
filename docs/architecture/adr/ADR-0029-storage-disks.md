# ADR-0029: One `storage` module with disks chosen by configuration, as Laravel's `Storage` — images sit on it

- **Status:** proposed
- **Date:** 2026-11-18
- **Deciders:** <owner>

## Context

[ADR-0024](ADR-0024-image-service.md) put every image in one `images` module, the
provider "a driver behind an interface", and left other files for a separate service
later. Planning ML-0017, which builds it, the developer wanted the provider chosen the
way Laravel chooses a filesystem — named disks in configuration, a manager that builds the
disk asked for, one contract every disk keeps — and the core of it to know nothing about
images. What is about images (the images table, the statuses, the size presets, the
confirmation of an upload) is a service on top of it (developer's decisions, planning
ML-0017 and `/architecture`, 2026-11-18).

The backend calls no outside service yet; this is the first, so how it calls one is
decided here too.

## Decision

**A `storage` module holds every file the platform keeps, through disks.**

- **The disks are configuration.** A storage configuration names each disk and gives its
  driver and that driver's settings — as `config/filesystems.php` does:
  `cloudflareImages: { driver: 'cloudflareImages', account, token, delivery address,
  timeout }`, `fake: { driver: 'fake' }`. The configuration is typed by driver, so a disk
  missing a setting its driver needs does not compile; disk names are a type, so a wrong
  name does not either.
- **A manager builds them.** `StorageManager.disk(name)` builds the disk of that name from
  its configuration, once. Everything a disk keeps — its account, its token, its
  addresses, its HTTP client — it receives when it is built; a caller never passes it.
- **One contract for every disk**, the same methods with the same arguments, holding
  only what a caller knows: give a one-time address to upload a file straight from the
  browser, valid for a given time; say whether a file is uploaded; put a file; delete a
  file; and build a file's **public address** (`publicAddress`), optionally at a size —
  a width, a height and a way to fit, in the contract's own terms. Each disk turns these
  into its provider's form inside: Cloudflare Images into flexible-variant parameters
  (`w=600,h=400,fit=cover,gravity=auto`), a later S3 disk into its own. A disk whose
  provider cannot do something — S3 cannot cut a size — throws a clear error when it is
  asked, as Laravel's drivers do. Nothing checks this at start-up.
- **The drivers live in the module** — `storage/drivers/<driver>/` — and are the only
  code that knows a provider. Two are built: **`cloudflareImages`** and **`fake`**, which
  keeps files in memory, as `Storage::fake()` does. Another provider is another driver
  and another disk in the configuration; the code using disks does not change.
- **Private files** will have their own method, a signed address valid for a time
  (`temporaryAddress`, as Laravel's `temporaryUrl`), and a disk's visibility will be set
  in its configuration. Not built: no file is private yet, and Cloudflare's flexible
  variants do not work with signed addresses (ADR-0024).
- **It knows no partner and no restaurant.** Isolation stays in the tables of the modules
  that use it ([ADR-0010](ADR-0010-partner-as-tenant.md)): an image's row carries its
  partner and restaurant, the file in the disk does not.
- **Start-up checks the disks in use.** A setting names the disk each user takes —
  `IMAGES_DISK` for images — and only the settings of the disks so named are required
  ([ADR-0025](ADR-0025-secrets-out-of-git.md)). `.env.example`, which the tests read,
  names `fake`, so the tests and CI need no key; a developer's `.env` names
  `cloudflareImages` with their own key, and so does AWS. Nothing stops `fake` from being
  chosen on AWS (the developer's choice: a guard would be a complication for nothing).

**`images` is a service on `storage`.** It keeps what ADR-0024 decided — the images
table, pending, ready and unused, the presets in one place, the three-call upload, the
check with the provider before an image is attached — and reaches the files only through
the disk `IMAGES_DISK` names. It does not know the provider. Files other than images
(documents, exports) will be new disks of the same `storage`, not a service of their
own.

**`storage` is a foundation module, as `database` is.** Every module may import it, plain
modules included ([ADR-0027](ADR-0027-management-and-plain-modules.md)); it imports
neither plain nor management modules. The test of module imports counts it as a
foundation.

**An outside service is called through axios**, one instance per service, built from
that service's settings — its address, its authorisation, its timeout — and kept by the
code that owns the service (here, each disk). A provider's answer is read in full, since
some answer 200 with a failure in the body; no request is retried. The pattern is
recorded in `nest-dev.md`, Calling outside services.

## Consequences

**Positive**

- The provider is a line of configuration; moving images to another provider, or adding
  storage for documents, touches no code that uses a disk.
- The tests run every path on the fake disk with no key and no network, chosen the same
  way as the real one.
- One place knows each provider, and one contract says what every provider must do.

**Negative**

- A contract shared by every disk can only hold what every disk can mean; what a provider
  cannot do is an error at the call, not at compile time.
- A disk with the fake driver can be chosen anywhere, AWS included; only a wrong setting
  stands between production and a store that keeps nothing.
- One more foundation module for every module to know.

**Neutral**

- Amends [ADR-0024](ADR-0024-image-service.md): its "driver behind an interface" is a
  disk of `storage`, and "a service for other files comes later, beside this one" becomes
  "other files are new disks of the same `storage`". Its upload flow, statuses, presets and
  settings stand.
- Amends [ADR-0027](ADR-0027-management-and-plain-modules.md): the foundation is
  `database` and `storage`.
- A new dependency, axios, in the backend.

## Alternatives considered

**An image driver in `images`** — an `ImageDriver` interface with a Cloudflare class,
picked by dependency injection and replaced in the tests. What was first proposed.
Rejected by the developer: the provider is chosen in code, not configuration, and the
core abstraction is about images, not files.

**The fake disk only in the tests**, replacing the real one with `overrideProvider`.
Rejected: the tests read `.env.example`, which has no key, so the real disk's settings
would stop the application before a test could replace it; choosing `fake` by
configuration needs no exception.

**Node's built-in `fetch`** for outside services. Enough for two small JSON calls, with
no dependency. Rejected by the developer for axios: an instance holds its address,
headers and timeout, as Guzzle's client does, and grows with interceptors when more
services come.

**Methods per provider on the disks** — `disk('cloudflareImages')` typed as the
Cloudflare class, with its own methods. Rejected: the code using it would be tied to the
provider, and changing the disk would mean changing that code.
