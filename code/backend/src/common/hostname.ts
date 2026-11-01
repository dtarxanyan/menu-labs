/**
 * An address as a hostname: without its port and in lower case. Hostnames ignore letter
 * case, and a caller may send the port its page is open on.
 */
export function normalizeHostname(address: string): string {
  return address.trim().toLowerCase().replace(/:\d+$/, '');
}

// Labels of letters, digits and inner hyphens, at most 63 long; the whole name at most
// 253 (RFC 1123). The length check comes first, so a long value fails fast.
const hostnamePattern =
  /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;

/**
 * Whether a normalised value can be a hostname at all — checked before the database is
 * asked, so a caller sending anything else costs no query.
 */
export function isHostname(hostname: string): boolean {
  return hostnamePattern.test(hostname);
}

/**
 * `demo.menulabs.localhost` → `demo` and `menulabs.localhost`: a restaurant's slug and its
 * partner's domain (ADR-0016). Null when there is no label on both sides of a dot.
 */
export function splitFirstLabel(
  hostname: string,
): { firstLabel: string; rest: string } | null {
  const firstDot = hostname.indexOf('.');
  if (firstDot <= 0 || firstDot === hostname.length - 1) {
    return null;
  }
  return {
    firstLabel: hostname.slice(0, firstDot),
    rest: hostname.slice(firstDot + 1),
  };
}
