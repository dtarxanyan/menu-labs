import { AuthController } from '../auth/auth.controller';
import { PublicSpotController } from '../auth/public/public-spot.controller';
import { publicEndpoint, type PublicEndpoint } from '../auth/public-endpoint';
import { PublicMenuController } from '../menu-management/public/public-menu.controller';
import { PagesController } from '../pages/pages.controller';

// At the application's level: it names controllers of every area, and only `src/app/`
// may import a management module (ADR-0027).
/** Every endpoint open without a sign-in. Anything not here is closed (ADR-0017). */
export const publicEndpoints: PublicEndpoint[] = [
  // A restaurant signs up on its partner's domain only (SPEC-0001, FR1).
  publicEndpoint({
    controller: AuthController,
    method: 'signUp',
    publicOn: 'partnerDomain',
  }),
  // Company staff sign in on their partner's domain only (ADR-0019).
  publicEndpoint({
    controller: AuthController,
    method: 'signIn',
    publicOn: 'partnerDomain',
  }),
  // It sends someone without a session to sign in, so it cannot need one (ADR-0019).
  publicEndpoint({
    controller: AuthController,
    method: 'sso',
    publicOn: 'partnerDomain',
  }),
  // The code is what signs the person in at a restaurant's address (SPEC-0001, FR10).
  publicEndpoint({
    controller: AuthController,
    method: 'exchange',
    publicOn: 'restaurantAddress',
  }),
  // Links to the partner's and the restaurant's pages: nothing in them is secret, and a
  // guest, a 404 page and an admin nobody is signed in to need them (ADR-0026).
  publicEndpoint({
    controller: PagesController,
    method: 'links',
    // Also where no restaurant is: the 404 page links to the partner (ML-0018 planning).
    publicOn: [
      'partnerDomain',
      'restaurantAddress',
      'unknownRestaurantAddress',
    ],
  }),
  // Guests read the restaurant's menus with no sign-in (SPEC-0002, FR18).
  publicEndpoint({
    controller: PublicMenuController,
    method: 'list',
    publicOn: 'restaurantAddress',
  }),
  // A QR code scanned by a guest, who has no sign-in (SPEC-0003, FR17; ADR-0033).
  publicEndpoint({
    controller: PublicSpotController,
    method: 'scan',
    publicOn: 'restaurantAddress',
  }),
  // The guest's current table, for the header (SPEC-0003, FR20).
  publicEndpoint({
    controller: PublicSpotController,
    method: 'current',
    publicOn: 'restaurantAddress',
  }),
];
