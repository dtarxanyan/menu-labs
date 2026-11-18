# Module: storage

**Code:** `code/backend/src/storage/` · **Since:** ML-0017

## Responsibility

Every file the platform keeps, through disks chosen by configuration, as Laravel's
`Storage` ([ADR-0029](../../adr/ADR-0029-storage-disks.md)). A **foundation** module, as
`database`: any module may import it. It knows no partner and no restaurant — the modules
that use it keep their files' rows, and the isolation, in their own tables. It knows
nothing of images either: `images` is a service on one of its disks.

## Tables

None.

## What it provides

- `StorageManager` (exported) — `disk(name)`: the disk of that name, built once from its
  configuration (`storage.config.ts`), with everything it keeps.
- `StorageDisk` — the contract every disk keeps: an upload address for the browser,
  whether a file is uploaded, put, delete, and a file's public address, at a size or not.
  `StorageUnavailableError` when a provider fails.
- Disks: `cloudflareImages` (Cloudflare Images, `drivers/cloudflare-images/`) and `fake`
  (in memory, `drivers/fake/`, with `markUploaded` for tests).
- `storageConfiguration(readSetting)` — the disks from settings, for the seed, which runs
  outside Nest.

## Depends on

- `@nestjs/config` — the settings of the disks.

## Rules

- The drivers are the only code that knows a provider; a new provider is a new driver and
  a new disk in the configuration (ADR-0029).
- Startup checks the settings of the disks a setting such as `IMAGES_DISK` chooses, and no
  others (ADR-0029).
- An outside service is called through its own axios instance, the whole answer read, no
  retries ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Calling outside
  services).
- A disk that cannot do what it is asked throws when asked (ADR-0029).
