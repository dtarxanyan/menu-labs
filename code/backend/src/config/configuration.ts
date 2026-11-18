import { join } from 'node:path';
import {
  diskNames,
  settingsRequiredByDisk,
  type DiskName,
} from '../storage/storage.config';

export const requiredSettings = [
  'DATABASE_URL',
  'REQUEST_HOST_HEADER',
  'PARTNER_SITE_ADDRESS_TEMPLATE',
  'RESTAURANT_SITE_ADDRESS_TEMPLATE',
  'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
  'API_ADDRESS_TEMPLATE',
  'ONE_TIME_CODE_LIFETIME_SECONDS',
  'ACCESS_TOKEN_LIFETIME_SECONDS',
  'SESSION_LIFETIME_SECONDS',
  'REFRESH_REUSE_GRACE_SECONDS',
  'SIGN_IN_FAILURE_LIMIT',
  'SIGN_IN_BLOCK_SECONDS',
  'SECURE_COOKIES',
  'APP_ENV',
  'IMAGES_DISK',
] as const;

type RequiredSetting = (typeof requiredSettings)[number];

/** Every environment the API runs in, named by APP_ENV (SPEC-0001, FR20). */
export const appEnvironments = ['local', 'dev', 'stage', 'prod'] as const;

/** A developer's machine — the one environment that allows cross-origin calls. */
export const localAppEnvironment = 'local';

/** The place in a restaurant app's base address that the restaurant's address fills. */
export const restaurantAddressPlaceholder = '{restaurantAddress}';

/** The place in the partner site's base address that the partner's address fills. */
export const partnerAddressPlaceholder = '{partnerAddress}';

/** The place in the API's base address that any address it is reached on fills. */
export const apiAddressPlaceholder = '{address}';

const wholeNumberAboveZero = /^[1-9]\d*$/;

// A setting that is there but cannot work, or null when it can.
function invalidSettingReason(
  name: RequiredSetting,
  value: string,
): string | null {
  switch (name) {
    case 'RESTAURANT_SITE_ADDRESS_TEMPLATE':
    case 'RESTAURANT_ADMIN_ADDRESS_TEMPLATE':
      return value.includes(restaurantAddressPlaceholder)
        ? null
        : `must contain ${restaurantAddressPlaceholder}`;
    case 'PARTNER_SITE_ADDRESS_TEMPLATE':
      return value.includes(partnerAddressPlaceholder)
        ? null
        : `must contain ${partnerAddressPlaceholder}`;
    case 'API_ADDRESS_TEMPLATE':
      return value.includes(apiAddressPlaceholder)
        ? null
        : `must contain ${apiAddressPlaceholder}`;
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
    case 'APP_ENV':
      return (appEnvironments as readonly string[]).includes(value)
        ? null
        : `must be one of ${appEnvironments.join(', ')}`;
    case 'IMAGES_DISK':
      return (diskNames as readonly string[]).includes(value)
        ? null
        : `must be one of ${diskNames.join(', ')}`;
    default:
      return null;
  }
}

// The settings that choose a disk; the settings of the disks they choose are required
// too, and no others (ADR-0029).
const diskChoosingSettings = ['IMAGES_DISK'] as const;

function settingsOfChosenDisks(settings: Record<string, unknown>): string[] {
  return diskChoosingSettings.flatMap(
    (name) => settingsRequiredByDisk[settings[name] as DiskName] ?? [],
  );
}

/**
 * Checked once at startup, so a missing or unusable setting stops the API with a clear
 * message instead of failing on the first request that needs it.
 */
export function validateSettings(
  settings: Record<string, unknown>,
): Record<string, unknown> {
  const missingSettings = [
    ...requiredSettings,
    ...settingsOfChosenDisks(settings),
  ].filter(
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
