import type { IncomingMessage } from 'node:http';
import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ForbiddenError } from '../common/errors/forbidden.error';
import { UnauthorizedError } from '../common/errors/unauthorized.error';
import { ScopeContextService } from '../database/scope-context.service';
import { RbacService } from '../rbac/rbac.service';
import { AuthService } from './auth.service';
import {
  publicEndpointsToken,
  type AddressKind,
  type PublicEndpoint,
} from './public-endpoints';
import { accessTokenCookieName } from './session-cookies';
import { rememberSignedInStaff } from './signed-in-staff.decorator';

type RequestWithCookies = IncomingMessage & { cookies?: unknown };

/**
 * Closes every route that is not public on the kind of address the request arrived on
 * (ADR-0017). At a restaurant's address it lets in a valid access token of a live SSO
 * session — else 401 — whose person has access to this restaurant — else 403 — and keeps
 * who they are for `@SignedInStaff()`. Registered for the whole application by `auth`.
 */
@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(
    @Inject(publicEndpointsToken)
    private readonly publicEndpoints: PublicEndpoint[],
    private readonly scopeContext: ScopeContextService,
    private readonly authService: AuthService,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const scope = this.scopeContext.currentScope();
    if (!scope) {
      throw new UnauthorizedError();
    }
    const addressKind: AddressKind = scope.restaurantId
      ? 'restaurantAddress'
      : 'partnerDomain';
    const controller = context.getClass();
    const handler = context.getHandler();

    const isPublicHere = this.publicEndpoints.some(
      (entry) =>
        entry.controller === controller &&
        entry.controller.prototype[entry.method] === handler &&
        entry.publicOn.includes(addressKind),
    );
    if (isPublicHere) {
      return true;
    }
    // No access token ever reaches a partner domain: its cookie is a restaurant's
    // (ML-0007 planning).
    if (addressKind === 'partnerDomain') {
      throw new UnauthorizedError();
    }

    const request = context.switchToHttp().getRequest<RequestWithCookies>();
    const signedInStaff = await this.authService.findSignedInStaff(
      accessTokenOf(request),
    );
    if (!signedInStaff) {
      throw new UnauthorizedError();
    }
    if (!(await this.rbacService.hasAccessHere(signedInStaff.identityId))) {
      throw new ForbiddenError();
    }
    rememberSignedInStaff(request, signedInStaff);
    return true;
  }
}

function accessTokenOf(request: RequestWithCookies): string | undefined {
  const cookies = request.cookies;
  if (typeof cookies !== 'object' || cookies === null) {
    return undefined;
  }
  const accessToken: unknown = (cookies as Record<string, unknown>)[
    accessTokenCookieName
  ];
  return typeof accessToken === 'string' ? accessToken : undefined;
}
