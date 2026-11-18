import { CloudflareImagesDisk } from './drivers/cloudflare-images/cloudflare-images.disk';
import { FakeDisk } from './drivers/fake/fake.disk';
import type {
  DiskName,
  DiskSettings,
  StorageConfiguration,
} from './storage.config';
import type { StorageDisk } from './storage-disk';

/**
 * Builds the disk asked for from its configuration, once — as Laravel's
 * `Storage::disk()` (ADR-0029). What a disk keeps it receives here; a caller never
 * passes it.
 */
export class StorageManager {
  private readonly builtDisks = new Map<DiskName, StorageDisk>();

  constructor(private readonly configuration: StorageConfiguration) {}

  disk(name: DiskName): StorageDisk {
    const built = this.builtDisks.get(name);
    if (built) {
      return built;
    }
    const disk = this.build(name, this.configuration.disks[name]);
    this.builtDisks.set(name, disk);
    return disk;
  }

  private build(name: DiskName, settings: DiskSettings): StorageDisk {
    switch (settings.driver) {
      case 'cloudflareImages': {
        const missing = Object.entries(settings)
          .filter(([, value]) => value === '')
          .map(([setting]) => setting);
        if (missing.length > 0) {
          // Startup checks the chosen disks; this one was built without being chosen.
          throw new Error(`The disk ${name} lacks ${missing.join(', ')}`);
        }
        return new CloudflareImagesDisk(settings);
      }
      case 'fake':
        return new FakeDisk();
    }
  }
}
