import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { UnauthorizedError } from '../common/errors/unauthorized.error';
import { ScopeContextService } from '../database/scope-context.service';
import {
  publicEndpointsToken,
  type AddressKind,
  type PublicEndpoint,
} from './public-endpoints';

/**
 * Closes every route that is not public on the kind of address the request arrived on
 * (ADR-0017). Registered for the whole application by the `auth` module.
 */
@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(
    @Inject(publicEndpointsToken)
    private readonly publicEndpoints: PublicEndpoint[],
    private readonly scopeContext: ScopeContextService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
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
    // Nobody can be signed in yet: tokens come with ML-0007.
    throw new UnauthorizedError();
  }
}
