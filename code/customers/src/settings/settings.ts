export const requiredSettings = [
  'INTERNAL_API_ADDRESS',
  'REQUEST_HOST_HEADER',
] as const;

/** What the server needs to call the API; none of it ever reaches the browser. */
export type ServerSettings = {
  internalApiAddress: string;
  requestHostHeader: string;
};

type Environment = Record<string, string | undefined>;

/**
 * Run as the server starts, so a missing setting stops it with a clear message, as the
 * API does, instead of failing on the first page that needs it; and again by
 * `readServerSettings`, before it hands the values on.
 */
export function checkSettings(environment: Environment): void {
  const missingSettings = requiredSettings.filter((name) => !environment[name]);
  if (missingSettings.length > 0) {
    throw new Error(`Missing required settings: ${missingSettings.join(', ')}`);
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
