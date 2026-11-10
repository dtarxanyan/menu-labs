/** Next runs this once as the server starts: a missing setting stops it there. */
export async function register(): Promise<void> {
  // Loaded only on Node: stopping uses `process.exit`, which the Edge runtime lacks.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { stopWithoutSettings } = await import(
      './settings/stop-without-settings'
    );
    stopWithoutSettings();
  }
}
