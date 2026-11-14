import {
  hasFullAccountantAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullOwnerAccess,
} from './permissions';

/**
 * A signed-in person at the restaurant in scope, with the permissions their role
 * assignments there hand them (ADR-0022). What a policy decides on.
 */
export type PersonHere = {
  identityId: string;
  permissions: ReadonlySet<string>;
};

/**
 * Whether the person may perform an action (ADR-0022). It checks permissions, never a
 * role's name. Records a restaurant owns are already limited to it by the scoping, so a
 * policy needs no record until an action must check one it does not cover.
 */
export type Policy = (person: PersonHere) => boolean;

const staffPermissions = [
  hasFullOwnerAccess,
  hasFullAdminAccess,
  hasFullCookAccess,
  hasFullAccountantAccess,
];

/**
 * Anyone who works at this restaurant: any one of the staff permissions (ML-0014
 * planning). For what every staff member may do — their session, signing out, the list
 * of what they may do.
 */
export const basePolicy: Policy = (person) =>
  staffPermissions.some((permission) => person.permissions.has(permission));
