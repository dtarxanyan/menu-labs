import type { ExecutionContext } from '@nestjs/common';
import {
  publicEndpoint,
  type PublicEndpoint,
} from '../../../src/auth/public-endpoints';
import { SignedInGuard } from '../../../src/auth/signed-in.guard';
import { UnauthorizedError } from '../../../src/common/errors/unauthorized.error';
import {
  ScopeContextService,
  type Scope,
} from '../../../src/database/scope-context.service';

class MenuController {
  showMenu() {
    return 'menu';
  }

  editMenu() {
    return 'edited';
  }
}

const partnerDomain: Scope = { partnerId: 'partner' };
const restaurantAddress: Scope = {
  partnerId: 'partner',
  restaurantId: 'restaurant',
};

function contextFor(method: keyof MenuController): ExecutionContext {
  return {
    getClass: () => MenuController,
    getHandler: () => MenuController.prototype[method],
  } as unknown as ExecutionContext;
}

describe('SignedInGuard', () => {
  const scopeContext = new ScopeContextService();

  const canActivate = (
    publicEndpoints: PublicEndpoint[],
    scope: Scope | undefined,
    method: keyof MenuController,
  ) => {
    const guard = new SignedInGuard(publicEndpoints, scopeContext);
    return scope
      ? scopeContext.runWithScope(scope, async () =>
          guard.canActivate(contextFor(method)),
        )
      : Promise.resolve().then(() => guard.canActivate(contextFor(method)));
  };

  const showMenuOnRestaurants = publicEndpoint({
    controller: MenuController,
    method: 'showMenu',
    publicOn: 'restaurantAddress',
  });

  // AC1
  it('lets a public endpoint through on the kind of address it is public on', async () => {
    await expect(
      canActivate([showMenuOnRestaurants], restaurantAddress, 'showMenu'),
    ).resolves.toBe(true);
  });

  // AC1
  it('refuses a public endpoint on the other kind of address', async () => {
    await expect(
      canActivate([showMenuOnRestaurants], partnerDomain, 'showMenu'),
    ).rejects.toThrow(UnauthorizedError);
  });

  // AC1
  it('refuses another method of the same controller', async () => {
    await expect(
      canActivate([showMenuOnRestaurants], restaurantAddress, 'editMenu'),
    ).rejects.toThrow(UnauthorizedError);
  });

  // AC1
  it('refuses an endpoint that is not on the list', async () => {
    await expect(
      canActivate([], restaurantAddress, 'showMenu'),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('takes a list of kinds of address', async () => {
    const showMenuEverywhere = publicEndpoint({
      controller: MenuController,
      method: 'showMenu',
      publicOn: ['partnerDomain', 'restaurantAddress'],
    });

    await expect(
      canActivate([showMenuEverywhere], partnerDomain, 'showMenu'),
    ).resolves.toBe(true);
    await expect(
      canActivate([showMenuEverywhere], restaurantAddress, 'showMenu'),
    ).resolves.toBe(true);
  });

  it('names the method by its controller, so a wrong name does not compile', () => {
    // The check is the type checker's: `typecheck` fails if this line ever compiles.
    publicEndpoint({
      controller: MenuController,
      // @ts-expect-error — MenuController has no method `deleteMenu`
      method: 'deleteMenu',
      publicOn: 'partnerDomain',
    });
  });

  it('refuses a request with no scope at all', async () => {
    await expect(
      canActivate([showMenuOnRestaurants], undefined, 'showMenu'),
    ).rejects.toThrow(UnauthorizedError);
  });
});
