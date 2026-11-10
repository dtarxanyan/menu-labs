/**
 * The query parameter the SSO endpoint carries the restaurant asking in (ADR-0019) —
 * the API's `restaurantParameter`. Its own file, not the form's: a server page that
 * imported it from a client file would get a client reference, not the string.
 */
export const restaurantParameter = 'restaurant';
