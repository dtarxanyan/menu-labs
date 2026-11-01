import { join } from 'node:path';

const requiredSettings = ['DATABASE_URL', 'REQUEST_HOST_HEADER'] as const;

/**
 * Checked once at startup, so a missing setting stops the API with a clear message
 * instead of failing on the first request that needs it.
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
  return settings;
}

// Locally the API starts from the repository root (`nx serve`) or from code/backend; on
// AWS there is no file and the container's environment holds every value. A value
// already in the environment always wins over the file.
export const localSettingsFiles = [
  join(process.cwd(), 'code', 'backend', '.env'),
  join(process.cwd(), '.env'),
];
