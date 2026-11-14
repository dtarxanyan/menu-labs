import type { ExecutionContext } from '@nestjs/common';
import type { SessionService } from '../../../src/auth/session.service';
import {
  publicEndpoint,
  type PublicEndpoint,
} from '../../../src/auth/public-endpoints';
import {
  accessTokenCookieName,
  refreshTokenCookieName,
  type SessionCookies,
} from '../../../src/auth/session-cookies';
import type { SignedInStaff } from '../../../src/auth/signed-in-staff.decorator';
import { SignedInGuard } from '../../../src/auth/signed-in.guard';
import { ForbiddenError } from '../../../src/common/errors/forbidden.error';
import { UnauthorizedError } from '../../../src/common/errors/unauthorized.error';
import { PermissionGate } from '../../../src/rbac/permission-gate';
import type { RbacService } from '../../../src/rbac/rbac.service';
import { routePolicy } from '../../../src/rbac/route-policy';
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

  archiveMenu() {
    return 'archived';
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
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
    }),
  } as unknown as ExecutionContext;
}

const validAccessToken = 'valid-access-token';
const anna: SignedInStaff = { identityId: 'anna', signInId: 'annas-session' };

const rotatingRefreshToken = 'rotating-refresh-token';
const lateRefreshToken = 'late-refresh-token';

// The token checks and the permissions stand in for auth and rbac: Anna's access token
// is the only valid one, her rotating refresh token gets a new pair, her late one only an
// access token; her permissions here are what the test says. The gate is the real one:
// editing the menu needs the editor's permission, archiving it has no policy.
const sessionService = {
  findSignedInStaff: async (accessToken: string | undefined) =>
    accessToken === validAccessToken ? anna : null,
  refreshTokens: async (refreshToken: string | undefined) => {
    if (refreshToken === rotatingRefreshToken) {
      return {
        signedInStaff: anna,
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
      };
    }
    return refreshToken === lateRefreshToken
      ? { signedInStaff: anna, accessToken: 'new-access' }
      : null;
  },
} as unknown as SessionService;

// What the guard asked to be done with the cookies.
let cookieCalls: string[] = [];
const sessionCookies = {
  setRestaurantTokens: (
    _responseCookies: unknown,
    tokens: { accessToken: string; refreshToken: string },
  ) => cookieCalls.push(`both ${tokens.accessToken} ${tokens.refreshToken}`),
  setAccessToken: (_responseCookies: unknown, accessToken: string) =>
    cookieCalls.push(`access ${accessToken}`),
  clearRestaurantTokens: () => cookieCalls.push('cleared'),
} as unknown as SessionCookies;
const editorPermission = 'can_edit';
const permissionGate = new PermissionGate([
  routePolicy({
    controller: MenuController,
    method: 'editMenu',
    policy: (person) => person.permissions.has(editorPermission),
  }),
]);
const rbacServiceAllowing = (allowed: boolean) =>
  ({
    findPersonHere: async (identityId: string) => ({
      identityId,
      permissions: new Set(allowed ? [editorPermission] : []),
    }),
  }) as unknown as RbacService;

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
      sessionService,
      rbacServiceAllowing(true),
      permissionGate,
      sessionCookies,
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
    const checkClosed = (
      cookies: object | undefined,
      allowed = true,
      method: keyof MenuController = 'editMenu',
    ) => {
      const request = { cookies };
      const guard = new SignedInGuard(
        [],
        scopeContext,
        sessionService,
        rbacServiceAllowing(allowed),
        permissionGate,
        sessionCookies,
      );
      return {
        request,
        result: scopeContext.runWithScope(restaurantAddress, () =>
          guard.canActivate(contextFor(method, request)),
        ),
      };
    };

    // AC5
    it("lets in a valid access token whose person the route's policy allows, and keeps who they are", async () => {
      const { request, result } = checkClosed({
        [accessTokenCookieName]: validAccessToken,
      });

      await expect(result).resolves.toBe(true);
      expect(Object.getOwnPropertySymbols(request)).toHaveLength(1);
    });

    // AC5
    it("answers 403 when the route's policy says no for the person", async () => {
      const { request, result } = checkClosed(
        { [accessTokenCookieName]: validAccessToken },
        false,
      );

      await expect(result).rejects.toThrow(ForbiddenError);
      expect(Object.getOwnPropertySymbols(request)).toHaveLength(0);
    });

    it('answers 403 to a closed route with no policy, whatever the person may do', async () => {
      await expect(
        checkClosed(
          { [accessTokenCookieName]: validAccessToken },
          true,
          'archiveMenu',
        ).result,
      ).rejects.toThrow(ForbiddenError);
    });

    beforeEach(() => {
      cookieCalls = [];
    });

    it.each([
      ['no cookies', undefined],
      ['no access token', { other: 'x' }],
      ['an invalid access token', { [accessTokenCookieName]: 'invalid' }],
    ])('answers 401 to %s, and touches no cookie', async (_case, cookies) => {
      await expect(checkClosed(cookies).result).rejects.toThrow(
        UnauthorizedError,
      );
      expect(cookieCalls).toEqual([]);
    });

    // ML-0008 AC1
    it('refreshes from the refresh token when the access token is no good, and sets both cookies', async () => {
      const { request, result } = checkClosed({
        [accessTokenCookieName]: 'expired',
        [refreshTokenCookieName]: rotatingRefreshToken,
      });

      await expect(result).resolves.toBe(true);
      expect(cookieCalls).toEqual(['both new-access new-refresh']);
      expect(Object.getOwnPropertySymbols(request)).toHaveLength(1);
    });

    // ML-0008 AC7
    it('sets only the access cookie for a request a moment late', async () => {
      await expect(
        checkClosed({ [refreshTokenCookieName]: lateRefreshToken }).result,
      ).resolves.toBe(true);
      expect(cookieCalls).toEqual(['access new-access']);
    });

    // ML-0008 AC2, AC3
    it('clears both cookies and answers 401 when the refresh fails', async () => {
      await expect(
        checkClosed({ [refreshTokenCookieName]: 'copied-or-ended' }).result,
      ).rejects.toThrow(UnauthorizedError);
      expect(cookieCalls).toEqual(['cleared']);
    });

    it("still runs the route's policy after a refresh", async () => {
      await expect(
        checkClosed({ [refreshTokenCookieName]: rotatingRefreshToken }, false)
          .result,
      ).rejects.toThrow(ForbiddenError);
    });

    it('answers 401 on a partner domain, even with a valid token', async () => {
      const guard = new SignedInGuard(
        [],
        scopeContext,
        sessionService,
        rbacServiceAllowing(true),
        permissionGate,
        sessionCookies,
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
