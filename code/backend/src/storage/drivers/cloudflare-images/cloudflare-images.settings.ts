/** A disk on Cloudflare Images: the account it stores in, and how it is reached. */
export type CloudflareImagesDiskSettings = {
  driver: 'cloudflareImages';
  accountId: string;
  apiToken: string;
  /**
   * Where images are read from: `https://imagedelivery.net/<account hash>`. The hash is
   * not the account id; Cloudflare shows both on the Images page.
   */
  deliveryAddress: string;
};

/** The settings a `cloudflareImages` disk is built from, required when one is chosen. */
export const cloudflareImagesSettingNames = {
  accountId: 'CLOUDFLARE_ACCOUNT_ID',
  apiToken: 'CLOUDFLARE_IMAGES_API_TOKEN',
  deliveryAddress: 'CLOUDFLARE_IMAGES_DELIVERY_ADDRESS',
} as const;
