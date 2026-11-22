export const requiredSettings = [
  'INTERNAL_API_ADDRESS',
  'API_ADDRESS_TEMPLATE',
  'REQUEST_HOST_HEADER',
] as const;

/** The place in API_ADDRESS_TEMPLATE that the host the page is open on fills. */
export const pageHostPlaceholder = '{pageHost}';

/**
 * What the server needs to read the API while it renders the partner's page — its name
 * for the title and footer (ML-0021); never handed to the browser.
 */
export type ServerSettings = {
  internalApiAddress: string;
  requestHostHeader: string;
};

/** The only settings the browser receives — never the whole environment. */
export type BrowserSettings = {
  apiAddressTemplate: string;
  requestHostHeader: string;
};

type Environment = Record<string, string | undefined>;

/**
 * Run as the server starts, so a missing or unusable setting stops it with a clear
 * message, as the API does, instead of failing on the first page that needs it; and
 * again by `readBrowserSettings`, before it hands the values on.
 */
export function checkSettings(environment: Environment): void {
  const missingSettings = requiredSettings.filter((name) => !environment[name]);
  if (missingSettings.length > 0) {
    throw new Error(`Missing required settings: ${missingSettings.join(', ')}`);
  }
  if (!environment.API_ADDRESS_TEMPLATE?.includes(pageHostPlaceholder)) {
    throw new Error(
      `Invalid settings: API_ADDRESS_TEMPLATE must contain ${pageHostPlaceholder}`,
    );
  }
}

/** Read on the server for every request, so one build runs in every environment. */
export function readServerSettings(
  environment: Environment = process.env,
): ServerSettings {
  checkSettings(environment);
  return {
    internalApiAddress: environment.INTERNAL_API_ADDRESS as string,
    requestHostHeader: environment.REQUEST_HOST_HEADER as string,
  };
}

/** The browser's two, read on the server for every request and handed on by the layout. */
export function readBrowserSettings(
  environment: Environment = process.env,
): BrowserSettings {
  checkSettings(environment);
  return {
    apiAddressTemplate: environment.API_ADDRESS_TEMPLATE as string,
    requestHostHeader: environment.REQUEST_HOST_HEADER as string,
  };
}
