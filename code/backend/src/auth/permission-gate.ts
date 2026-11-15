import { Inject, Injectable } from '@nestjs/common';
import { actionNameOf } from '../rbac/action-name';
import type { PersonHere, Policy } from '../rbac/policies';
import { routePoliciesToken, type RoutePolicy } from '../rbac/route-policy';

/**
 * Finds an action's policy and runs it (ADR-0022). The guard, a service and the allowed
 * actions all ask it, so they cannot disagree.
 */
@Injectable()
export class PermissionGate {
  private readonly policiesByAction: ReadonlyMap<string, Policy>;

  constructor(@Inject(routePoliciesToken) routePolicies: RoutePolicy[]) {
    const policiesByAction = new Map<string, Policy>();
    for (const entry of routePolicies) {
      const actionName = actionNameOf(entry.controller, entry.method);
      if (policiesByAction.has(actionName)) {
        // Two policies for one action: which one applies would depend on the order.
        throw new Error(`"${actionName}" has more than one policy`);
      }
      policiesByAction.set(actionName, entry.policy);
    }
    this.policiesByAction = policiesByAction;
  }

  /** Whether `person` may perform `actionName`. An action with no policy is refused. */
  allows(actionName: string, person: PersonHere): boolean {
    return this.policiesByAction.get(actionName)?.(person) ?? false;
  }

  /** Every action whose policy says yes for `person`. */
  allowedActions(person: PersonHere): string[] {
    return [...this.policiesByAction]
      .filter(([, policy]) => policy(person))
      .map(([actionName]) => actionName);
  }
}
