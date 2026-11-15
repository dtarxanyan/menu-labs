import { transliterate } from './transliteration';

// The rules of a restaurant's slug (SPEC-0001, FR4), which a menu's slug follows too
// (SPEC-0002, FR4). One DNS label: a restaurant's slug is the first part of its address
// (ADR-0016).
const maximumSlugLength = 63;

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
