import { checkSettings } from './settings';

/**
 * Next only logs an error thrown while the server starts and goes on serving; a server
 * without its settings must not run, so it stops, as the API does.
 */
export function stopWithoutSettings(): void {
  try {
    checkSettings(process.env);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
