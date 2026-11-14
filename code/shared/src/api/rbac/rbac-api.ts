import type { SendToApi } from '@menu-labs/shared/api/client';
import type { AllowedActionsData } from '@menu-labs/shared/api/rbac/rbac-types';

/** The `rbac` module's endpoints (ADR-0022), one function each. */
export function rbacApi(send: SendToApi) {
  return {
    getAllowedActions: () =>
      send<AllowedActionsData>('GET', '/rbac/allowed-actions'),
  };
}
