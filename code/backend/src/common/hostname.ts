/**
 * An address as a hostname: without its port and in lower case. Hostnames ignore letter
 * case, and a caller may send the port its page is open on.
 */
export function normalizeHostname(address: string): string {
  return address.trim().toLowerCase().replace(/:\d+$/, '');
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
