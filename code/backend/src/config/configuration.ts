import { join } from 'node:path';

const requiredSettings = [
  'DATABASE_URL',
  'REQUEST_HOST_HEADER',
  'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
  'ONE_TIME_CODE_LIFETIME_SECONDS',
] as const;

/** The place in RESTAURANT_ADMIN_ADDRESS_TEMPLATE that the restaurant's address fills. */
export const restaurantAddressPlaceholder = '{restaurantAddress}';

// A setting that is there but cannot work, or null when it can.
function invalidSettingReason(
  name: (typeof requiredSettings)[number],
  value: string,
): string | null {
  switch (name) {
    case 'RESTAURANT_ADMIN_ADDRESS_TEMPLATE':
      return value.includes(restaurantAddressPlaceholder)
        ? null
        : `must contain ${restaurantAddressPlaceholder}`;
    case 'ONE_TIME_CODE_LIFETIME_SECONDS':
      return /^[1-9]\d*$/.test(value) ? null : 'must be a whole number above 0';
    default:
      return null;
  }
}

/**
 * Checked once at startup, so a missing or unusable setting stops the API with a clear
 * message instead of failing on the first request that needs it.
 */
export function validateSettings(
  settings: Record<string, unknown>,
): Record<string, unknown> {
  const missingSettings = requiredSettings.filter(
    (name) => typeof settings[name] !== 'string' || settings[name] === '',
  );
  if (missingSettings.length > 0) {
    throw new Error(`Missing required settings: ${missingSettings.join(', ')}`);
  }
  const invalidSettings = requiredSettings.flatMap((name) => {
    const reason = invalidSettingReason(name, settings[name] as string);
    return reason ? [`${name} ${reason}`] : [];
  });
  if (invalidSettings.length > 0) {
    throw new Error(`Invalid settings: ${invalidSettings.join('; ')}`);
  }
  return settings;
}

// Locally the API starts from the repository root (`nx serve`) or from code/backend; on
// AWS there is no file and the container's environment holds every value. A value
// already in the environment always wins over the file.
export const localSettingsFiles = [
  join(process.cwd(), 'code', 'backend', '.env'),
  join(process.cwd(), '.env'),
];
