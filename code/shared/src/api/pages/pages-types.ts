// The `pages` module's endpoints (ADR-0026). The API's DTOs implement these and its
// answers carry them, so a field that drifts fails a build on either side (ADR-0021).

/**
 * The partner's name, for its page's title and footer, and its pages: its own page, and
 * that page opened on sign-up and on sign-in (ADR-0030).
 */
export type PartnerPageLinks = {
  name: string;
  homeUrl: string;
  signUpUrl: string;
  signInUrl: string;
};

/**
 * A restaurant's pages: its home page, its admin, and where to sign in for it — the
 * partner's SSO endpoint carrying the restaurant's address.
 */
export type RestaurantPageLinks = {
  homeUrl: string;
  adminUrl: string;
  signInUrl: string;
};

/**
 * `GET /api/pages/links` — the addresses of the pages around the address asked from;
 * `restaurant` only on a restaurant's address.
 */
export type PageLinksData = {
  partner: PartnerPageLinks;
  restaurant?: RestaurantPageLinks;
};
