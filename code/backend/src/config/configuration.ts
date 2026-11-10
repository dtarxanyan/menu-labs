import { join } from 'node:path';

export const requiredSettings = [
  'DATABASE_URL',
  'REQUEST_HOST_HEADER',
  'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
  'PARTNER_SIGN_IN_ADDRESS_TEMPLATE',
  'PARTNER_SSO_ADDRESS_TEMPLATE',
  'ONE_TIME_CODE_LIFETIME_SECONDS',
  'ACCESS_TOKEN_LIFETIME_SECONDS',
  'SESSION_LIFETIME_SECONDS',
  'REFRESH_REUSE_GRACE_SECONDS',
  'SIGN_IN_FAILURE_LIMIT',
  'SIGN_IN_BLOCK_SECONDS',
  'SECURE_COOKIES',
] as const;

type RequiredSetting = (typeof requiredSettings)[number];

/** The place in RESTAURANT_ADMIN_ADDRESS_TEMPLATE that the restaurant's address fills. */
export const restaurantAddressPlaceholder = '{restaurantAddress}';

/** The place in the partner's address templates that the partner's address fills. */
export const partnerAddressPlaceholder = '{partnerAddress}';

const wholeNumberAboveZero = /^[1-9]\d*$/;

// A setting that is there but cannot work, or null when it can.
function invalidSettingReason(
  name: RequiredSetting,
  value: string,
): string | null {
  switch (name) {
    case 'RESTAURANT_ADMIN_ADDRESS_TEMPLATE':
      return value.includes(restaurantAddressPlaceholder)
        ? null
        : `must contain ${restaurantAddressPlaceholder}`;
    case 'PARTNER_SIGN_IN_ADDRESS_TEMPLATE':
    case 'PARTNER_SSO_ADDRESS_TEMPLATE':
      return value.includes(partnerAddressPlaceholder)
        ? null
        : `must contain ${partnerAddressPlaceholder}`;
    case 'ONE_TIME_CODE_LIFETIME_SECONDS':
    case 'ACCESS_TOKEN_LIFETIME_SECONDS':
    case 'SESSION_LIFETIME_SECONDS':
    case 'REFRESH_REUSE_GRACE_SECONDS':
    case 'SIGN_IN_FAILURE_LIMIT':
    case 'SIGN_IN_BLOCK_SECONDS':
      return wholeNumberAboveZero.test(value)
        ? null
        : 'must be a whole number above 0';
    case 'SECURE_COOKIES':
      return value === 'true' || value === 'false'
        ? null
        : 'must be true or false';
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
