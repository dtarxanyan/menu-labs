import { CloudflareImagesDisk } from '../../../src/storage/drivers/cloudflare-images/cloudflare-images.disk';
import { FakeDisk } from '../../../src/storage/drivers/fake/fake.disk';
import { storageConfiguration } from '../../../src/storage/storage.config';
import { StorageManager } from '../../../src/storage/storage-manager';

const cloudflareSettings: Record<string, string> = {
  CLOUDFLARE_ACCOUNT_ID: 'account',
  CLOUDFLARE_IMAGES_API_TOKEN: 'token',
  CLOUDFLARE_IMAGES_DELIVERY_ADDRESS: 'https://imagedelivery.net/hash',
};

describe('StorageManager', () => {
  it('builds each disk with the driver its configuration names, once', () => {
    const storage = new StorageManager(
      storageConfiguration((name) => cloudflareSettings[name]),
    );

    expect(storage.disk('fake')).toBeInstanceOf(FakeDisk);
    expect(storage.disk('cloudflareImages')).toBeInstanceOf(
      CloudflareImagesDisk,
    );
    expect(storage.disk('fake')).toBe(storage.disk('fake'));
  });

  it('gives the Cloudflare disk its settings when it builds it', () => {
    const storage = new StorageManager(
      storageConfiguration((name) => cloudflareSettings[name]),
    );

    expect(storage.disk('cloudflareImages').publicAddress('photo-1')).toBe(
      'https://imagedelivery.net/hash/photo-1/public',
    );
  });

  // AC5 — with no Cloudflare setting, the fake disk still works
  it('builds the fake disk with no Cloudflare setting, and refuses to build Cloudflare without them', () => {
    const storage = new StorageManager(storageConfiguration(() => undefined));

    expect(storage.disk('fake')).toBeInstanceOf(FakeDisk);
    expect(() => storage.disk('cloudflareImages')).toThrow(
      'The disk cloudflareImages lacks accountId, apiToken, deliveryAddress',
    );
  });
});
