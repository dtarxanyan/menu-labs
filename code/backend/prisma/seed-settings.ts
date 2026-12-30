/** The settings the seed reads, by what each one is. */
const seedSettingNameOf = {
  partnerDomain: 'SEED_PARTNER_DOMAIN',
  demoOwnerEmail: 'SEED_DEMO_OWNER_EMAIL',
  demoOwnerPassword: 'SEED_DEMO_OWNER_PASSWORD',
} as const;

export const seedSettingNames: readonly string[] =
  Object.values(seedSettingNameOf);

export type SeedSettings = Record<keyof typeof seedSettingNameOf, string>;

/**
 * What differs between environments: the partner's domain, and whom to sign in as on Demo.
 * Never written in the code — a password known from the repository would open Demo
 * wherever the seed runs (ML-0038). A file of its own, so the tests' global setup can read
 * the names without loading the database client.
 */
export function seedSettings(): SeedSettings {
  const missingSettings = seedSettingNames.filter((name) => !process.env[name]);
  if (missingSettings.length > 0) {
    throw new Error(`Missing required settings: ${missingSettings.join(', ')}`);
  }
  const setting = (name: string) => process.env[name] as string;
  return {
    partnerDomain: setting(seedSettingNameOf.partnerDomain),
    demoOwnerEmail: setting(seedSettingNameOf.demoOwnerEmail),
    demoOwnerPassword: setting(seedSettingNameOf.demoOwnerPassword),
  };
}
