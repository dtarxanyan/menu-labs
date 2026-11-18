import {
  cloudflareImagesSettingNames,
  type CloudflareImagesDiskSettings,
} from './drivers/cloudflare-images/cloudflare-images.settings';

/** A disk that keeps files in memory (`drivers/fake/`). */
export type FakeDiskSettings = { driver: 'fake' };

/** Every disk's settings, by its driver. */
export type DiskSettings = CloudflareImagesDiskSettings | FakeDiskSettings;

/**
 * Every disk the platform has, by name, and the driver each is built with — as Laravel's
 * `config/filesystems.php` (ADR-0029). Typed by driver: a disk missing a setting its
 * driver needs does not compile.
 */
export type StorageConfiguration = {
  disks: {
    cloudflareImages: CloudflareImagesDiskSettings;
    fake: FakeDiskSettings;
  };
};

/** A disk's name — a wrong one does not compile. */
export type DiskName = keyof StorageConfiguration['disks'];

export const diskNames: readonly DiskName[] = ['cloudflareImages', 'fake'];

/**
 * The settings each disk needs. Checked at startup only for the disks a setting such as
 * `IMAGES_DISK` chooses, so a machine with no Cloudflare key runs on `fake` (ADR-0029).
 */
export const settingsRequiredByDisk: Record<DiskName, readonly string[]> = {
  cloudflareImages: Object.values(cloudflareImagesSettingNames),
  fake: [],
};

/**
 * The disks, from the settings `readSetting` gives — the API's configuration, or the
 * environment when the seed runs outside Nest. A disk not chosen may have empty settings;
 * it is never built.
 */
export function storageConfiguration(
  readSetting: (name: string) => string | undefined,
): StorageConfiguration {
  const setting = (name: string) => readSetting(name) ?? '';
  return {
    disks: {
      cloudflareImages: {
        driver: 'cloudflareImages',
        accountId: setting(cloudflareImagesSettingNames.accountId),
        apiToken: setting(cloudflareImagesSettingNames.apiToken),
        deliveryAddress: setting(cloudflareImagesSettingNames.deliveryAddress),
      },
      fake: { driver: 'fake' },
    },
  };
}
