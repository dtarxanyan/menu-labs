import { pageHostPlaceholder } from '@menu-labs/shared/api';

export const requiredSettings = [
  'API_ADDRESS_TEMPLATE',
  'REQUEST_HOST_HEADER',
] as const;

/** The admin's settings, as the rest of the app uses them. */
export type BrowserSettings = {
  apiAddressTemplate: string;
  requestHostHeader: string;
};

/** Beside the app: `public/config.json` locally, written by the deploy on AWS. */
export const settingsFileName = 'config.json';

/**
 * A missing or unusable setting stops the admin with a clear message instead of a
 * half-working page (react-dev.md, Settings in the admin).
 */
export function checkSettings(values: unknown): BrowserSettings {
  const settings =
    typeof values === 'object' && values !== null
      ? (values as Record<string, unknown>)
      : {};
  const missingSettings = requiredSettings.filter(
    (name) => typeof settings[name] !== 'string' || settings[name] === '',
  );
  if (missingSettings.length > 0) {
    throw new Error(`Missing required settings: ${missingSettings.join(', ')}`);
  }
  const apiAddressTemplate = settings.API_ADDRESS_TEMPLATE as string;
  if (!apiAddressTemplate.includes(pageHostPlaceholder)) {
    throw new Error(
      `Invalid settings: API_ADDRESS_TEMPLATE must contain ${pageHostPlaceholder}`,
    );
  }
  return {
    apiAddressTemplate,
    requestHostHeader: settings.REQUEST_HOST_HEADER as string,
  };
}

/** The admin is static files, so its settings are a file it loads as it starts. */
export async function loadSettings(): Promise<BrowserSettings> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}${settingsFileName}`,
  );
  if (!response.ok) {
    throw new Error(
      `The settings could not be loaded: ${settingsFileName} answered ${response.status}`,
    );
  }
  return checkSettings(await response.json());
}
