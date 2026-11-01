import { transliterate } from './transliteration';

// One DNS label: the slug is the first part of the restaurant's address (ADR-0016).
const maximumSlugLength = 63;

/** Never given to a restaurant as they are; a name that would get one gets `-2` and on. */
// prettier-ignore
export const reservedSlugs = new Set([
  'www', 'api', 'admin', 'app', 'mail', 'login', 'signup', 'auth', 'static', 'cdn',
]);

// Cut where a word ends, so the slug never stops mid-word — unless one word alone is
// longer than the limit.
function cutAtWordBoundary(slug: string, maximumLength: number): string {
  if (slug.length <= maximumLength) {
    return slug;
  }
  const lastHyphen = slug.slice(0, maximumLength + 1).lastIndexOf('-');
  return lastHyphen > 0
    ? slug.slice(0, lastHyphen)
    : slug.slice(0, maximumLength);
}

/** The slug a restaurant's name gives before any number is added (SPEC-0001, FR4). */
export function slugBase(restaurantName: string): string {
  const slug = transliterate(restaurantName)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cutAtWordBoundary(slug, maximumSlugLength) || 'restaurant';
}

/**
 * The `number`-th slug to try for `base`: the base itself first, then `-2`, `-3`, … The
 * base is shortened to make room, so the number is always kept.
 */
export function slugCandidate(base: string, number: number): string {
  if (number === 1) {
    return base;
  }
  const suffix = `-${number}`;
  return `${cutAtWordBoundary(base, maximumSlugLength - suffix.length)}${suffix}`;
}
