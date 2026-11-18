import type { IncomingMessage } from 'node:http';
import type { Response } from 'express';
import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ForbiddenError } from '../common/errors/forbidden.error';
import { NotFoundError } from '../common/errors/not-found.error';
import { readCookie } from '../common/request-cookie.decorator';
import { responseCookiesOf } from '../common/response-cookies.decorator';
import { UnauthorizedError } from '../common/errors/unauthorized.error';
import { ScopeContextService } from '../database/scope-context.service';
import { actionNameOf } from '../rbac/action-name';
import { AuthService } from './auth.service';
import { PermissionGate } from './permission-gate';
import { SessionService } from './session.service';
import { publicEndpointsToken, type PublicEndpoint } from './public-endpoint';
import { addressKindOf } from './request-address-kind';
import {
  accessTokenCookieName,
  refreshTokenCookieName,
  SessionCookies,
} from './session-cookies';
import {
  rememberSignedInStaff,
  type SignedInStaff,
} from './signed-in-staff.decorator';

/**
 * Closes every route that is not public on the kind of address the request arrived on
 * (ADR-0017); on an address that names no restaurant, with 404 (ML-0018). At a restaurant's address it lets in a valid access token of a live SSO
 * session — or, without one, refreshes from the refresh token on the same request
 * (SPEC-0001, FR12) — else 401; then the route's policy, through the gate, for the
 * person's permissions here — a no, or no policy, is 403 (ADR-0022) — and keeps who they
 * are for `@SignedInStaff()`. Registered for the whole application by `auth`.
 */
@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(
    @Inject(publicEndpointsToken)
    private readonly publicEndpoints: PublicEndpoint[],
    private readonly scopeContext: ScopeContextService,
    private readonly sessionService: SessionService,
    private readonly authService: AuthService,
    private readonly permissionGate: PermissionGate,
    private readonly sessionCookies: SessionCookies,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const scope = this.scopeContext.currentScope();
    if (!scope) {
      throw new UnauthorizedError();
    }
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    const addressKind = addressKindOf(request);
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
    // An address that names no restaurant answers as if it were not there, as before
    // ML-0018 — only its few public endpoints are reached.
    if (addressKind === 'unknownRestaurantAddress') {
      throw new NotFoundError();
    }
    // No access token ever reaches a partner domain: its cookie is a restaurant's
    // (ML-0007 planning).
    if (addressKind === 'partnerDomain') {
      throw new UnauthorizedError();
    }

    const signedInStaff =
      (await this.sessionService.findSignedInStaff(
        readCookie(request, accessTokenCookieName),
      )) ?? (await this.refresh(request, context));
    if (!signedInStaff) {
      throw new UnauthorizedError();
    }
    const person = await this.authService.findPersonHere(
      signedInStaff.identityId,
    );
    // Without a record: a service that needs one runs the gate again (ADR-0022).
    if (
      !this.permissionGate.allows(
        actionNameOf(controller, handler.name),
        person,
      )
    ) {
      throw new ForbiddenError();
    }
    rememberSignedInStaff(request, signedInStaff);
    return true;
  }

  // Here and not in a middleware, so only a route that needs a sign-in refreshes
  // (ML-0008 planning). The new cookies ride on this request's response.
  private async refresh(
    request: IncomingMessage,
    context: ExecutionContext,
  ): Promise<SignedInStaff | null> {
    const refreshToken = readCookie(request, refreshTokenCookieName);
    if (!refreshToken) {
      return null;
    }
    const responseCookies = responseCookiesOf(
      context.switchToHttp().getResponse<Response>(),
    );
    const refreshed = await this.sessionService.refreshTokens(refreshToken);
    if (!refreshed) {
      // The sign-in is over here: cleared, the admin goes to the SSO endpoint at once.
      this.sessionCookies.clearRestaurantTokens(responseCookies);
      return null;
    }
    if (refreshed.refreshToken) {
      this.sessionCookies.setRestaurantTokens(responseCookies, {
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
      });
    } else {
      this.sessionCookies.setAccessToken(
        responseCookies,
        refreshed.accessToken,
      );
    }
    return refreshed.signedInStaff;
  }
}
