/**
 * Sends the browser to an address the API built (ADR-0019) — the partner's SSO endpoint,
 * a whole new page on another host. Its own function so tests can stand in for it:
 * jsdom's `window.location.assign` cannot be replaced.
 */
export function goToAddress(address: string): void {
  window.location.assign(address);
}
