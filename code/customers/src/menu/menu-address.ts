/** A menu's page, a path on the restaurant's own address (SPEC-0002, FR4, FR32). */
export function menuAddress(slug: string): string {
  return `/menu/${encodeURIComponent(slug)}`;
}
