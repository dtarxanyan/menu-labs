import { Global, Module } from '@nestjs/common';
import { publicEndpointsToken } from '../auth/public-endpoint';
import { routePoliciesToken } from '../rbac/route-policy';
import { publicEndpoints } from './public-endpoints';
import { routePolicies } from './route-policies';

/**
 * The two lists that describe every route of the application — which are open, and the
 * policy of the closed ones. Global, so the guard and the gate in `auth` read them without
 * importing upwards (ADR-0027); tests override the tokens as before.
 */
@Global()
@Module({
  providers: [
    { provide: publicEndpointsToken, useValue: publicEndpoints },
    { provide: routePoliciesToken, useValue: routePolicies },
  ],
  exports: [publicEndpointsToken, routePoliciesToken],
})
export class RegistriesModule {}
