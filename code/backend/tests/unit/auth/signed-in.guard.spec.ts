import type { ExecutionContext } from '@nestjs/common';
import type { AuthService } from '../../../src/auth/auth.service';
import {
  publicEndpoint,
  type PublicEndpoint,
} from '../../../src/auth/public-endpoints';
import { accessTokenCookieName } from '../../../src/auth/session-cookies';
import type { SignedInStaff } from '../../../src/auth/signed-in-staff.decorator';
import { SignedInGuard } from '../../../src/auth/signed-in.guard';
import { ForbiddenError } from '../../../src/common/errors/forbidden.error';
import { UnauthorizedError } from '../../../src/common/errors/unauthorized.error';
import type { RbacService } from '../../../src/rbac/rbac.service';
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

function contextFor(
  method: keyof MenuController,
  request: object = {},
): ExecutionContext {
  return {
    getClass: () => MenuController,
    getHandler: () => MenuController.prototype[method],
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const validAccessToken = 'valid-access-token';
const anna: SignedInStaff = { identityId: 'anna', signInId: 'annas-session' };

// The token check and the access check stand in for auth and rbac: Anna's token is the
// only valid one, and only she has access.
const authService = {
  findSignedInStaff: async (accessToken: string | undefined) =>
    accessToken === validAccessToken ? anna : null,
} as unknown as AuthService;
const rbacServiceAllowing = (allowed: boolean) =>
  ({ hasAccessHere: async () => allowed }) as unknown as RbacService;

describe('SignedInGuard', () => {
  const scopeContext = new ScopeContextService();

  const canActivate = (
    publicEndpoints: PublicEndpoint[],
    scope: Scope | undefined,
    method: keyof MenuController,
  ) => {
    const guard = new SignedInGuard(
      publicEndpoints,
      scopeContext,
      authService,
      rbacServiceAllowing(true),
    );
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

  describe('a closed endpoint at a restaurant', () => {
    const checkClosed = (cookies: object | undefined, allowed = true) => {
      const request = { cookies };
      const guard = new SignedInGuard(
        [],
        scopeContext,
        authService,
        rbacServiceAllowing(allowed),
      );
      return {
        request,
        result: scopeContext.runWithScope(restaurantAddress, () =>
          guard.canActivate(contextFor('editMenu', request)),
        ),
      };
    };

    // AC9
    it('lets in a valid access token whose person has access here, and keeps who they are', async () => {
      const { request, result } = checkClosed({
        [accessTokenCookieName]: validAccessToken,
      });

      await expect(result).resolves.toBe(true);
      expect(Object.getOwnPropertySymbols(request)).toHaveLength(1);
    });

    // AC9
    it('answers 403 when the person has no access here', async () => {
      await expect(
        checkClosed({ [accessTokenCookieName]: validAccessToken }, false)
          .result,
      ).rejects.toThrow(ForbiddenError);
    });

    it.each([
      ['no cookies', undefined],
      ['no access token', { other: 'x' }],
      ['an invalid access token', { [accessTokenCookieName]: 'invalid' }],
    ])('answers 401 to %s', async (_case, cookies) => {
      await expect(checkClosed(cookies).result).rejects.toThrow(
        UnauthorizedError,
      );
    });

    it('answers 401 on a partner domain, even with a valid token', async () => {
      const guard = new SignedInGuard(
        [],
        scopeContext,
        authService,
        rbacServiceAllowing(true),
      );

      await expect(
        scopeContext.runWithScope(partnerDomain, () =>
          guard.canActivate(
            contextFor('editMenu', {
              cookies: { [accessTokenCookieName]: validAccessToken },
            }),
          ),
        ),
      ).rejects.toThrow(UnauthorizedError);
    });
  });
});
